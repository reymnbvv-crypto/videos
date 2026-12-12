// 低負載合成測試。全螢幕三角形僅繪製移動色帶，無模型、深度、陰影或後製。
// 兩條路徑均計入中心像素回讀，讓瀏覽器交付結果。數值包含同步成本，不能視為播放幀率。
const VERTEX = `#version 300 es
  out vec2 uv;
  void main() {
    uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
  }`;

const FRAGMENT = `#version 300 es
  precision highp float;
  in vec2 uv;
  uniform float marker;
  out vec4 color;
  void main() {
    color = vec4(marker, uv.x, fract(uv.y + 3.0 * marker), 1.0);
  }`;

function summarize(times) {
  times.sort((a, b) => a - b);
  const n = times.length;
  const median = (times[(n - 1) >> 1] + times[n >> 1]) / 2;
  return {
    samples: n,
    medianMs: Number(median.toFixed(3)),
    p95Ms: Number(times[Math.ceil(n * 0.95) - 1].toFixed(3)),
  };
}

function measureSize(gl, marker, ctx, width, height) {
  gl.canvas.width = ctx.canvas.width = width;
  gl.canvas.height = ctx.canvas.height = height;
  gl.viewport(0, 0, width, height);
  const canvas2d = [];
  const webgl2 = [];
  const warmup = 6;
  for (let i = 0; i < warmup + 30; i++) {
    // 交替先後次序。兩路的紅色通道各自遞增且範圍不重疊，便於識別空白或舊幀。
    for (const composite of i % 2 ? [true, false] : [false, true]) {
      const red = (composite ? 140 : 16) + 3 * i;
      const start = performance.now();
      if (composite) {
        gl.uniform1f(marker, red / 255);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        ctx.drawImage(gl.canvas, 0, 0);
      } else {
        ctx.fillStyle = `rgb(${red}, 90, 180)`;
        ctx.fillRect(0, 0, width, height);
      }
      const pixel = ctx.getImageData(width >> 1, height >> 1, 1, 1).data;
      const elapsed = performance.now() - start;
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) {
        throw new Error(`WebGL 2 繪製失敗或上下文遺失（${width}×${height}，第 ${i} 格）`);
      }
      if (pixel[3] !== 255 || Math.abs(pixel[0] - red) > 1) {
        throw new Error(`合成畫面錯誤（${width}×${height}，第 ${i} 格，預期 R=${red}，實際 RGBA=${pixel}）`);
      }
      if (i >= warmup) (composite ? webgl2 : canvas2d).push(elapsed);
    }
  }
  return { width, height, canvas2d: summarize(canvas2d), webgl2: summarize(webgl2) };
}

export function benchmarkWebGL() {
  const source = document.createElement('canvas');
  const gl = source.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!gl) return { available: false, reason: '無法建立 WebGL 2 上下文', sizes: [] };

  const target = document.createElement('canvas');
  const program = gl.createProgram();
  try {
    const ctx = target.getContext('2d');
    for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw new Error(message);
      }
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const marker = gl.getUniformLocation(program, 'marker');
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      available: true,
      renderer: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      maxRenderbufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      maxSamples: gl.getParameter(gl.MAX_SAMPLES),
      colorBufferFloat: Boolean(gl.getExtension('EXT_color_buffer_float')),
      timerQuery: Boolean(gl.getExtension('EXT_disjoint_timer_query_webgl2')),
      sizes: [[1280, 720], [1920, 1080]].map(([w, h]) => measureSize(gl, marker, ctx, w, h)),
    };
  } finally {
    gl.useProgram(null);
    gl.deleteProgram(program);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    target.width = target.height = 0;
  }
}
