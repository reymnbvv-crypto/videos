// 在同一個 WebGL context 上做第二次合成，輸入是已含紙鯨、山城及倒影的畫幅。
// 水位沿用 CPU 端的輪廓，分形高度場只補短波、焦散及透鏡的局部曲率。
import { THREE, disposeObject3D } from '../../engine/three.js';
import { createPRNG, clamp, lerp } from './art.js?v=a2391a5ecd9d';

// 無接縫的六個頻帶。預存高度與曲率，片段著色器沿兩個水流方向重取樣。
function makeFlow() {
  const n = 512, field = new Float32Array(n * n);
  const rand = createPRNG(27519);
  const smooth = x => x * x * (3 - 2 * x);
  for (let side = 8; side <= 256; side *= 2) {
    const values = Float32Array.from({ length: side * side }, () => rand() - .5);
    const w = .72 * Math.pow(8 / side, .693);
    for (let j = 0; j < n; j++) {
      const y = j * side / n, v = Math.floor(y), fy = smooth(y - v);
      const row = v * side, next = (v + 1) % side * side;
      for (let i = 0; i < n; i++) {
        const x = i * side / n, u = Math.floor(x), fx = smooth(x - u);
        const k = (u + 1) % side;
        field[j * n + i] += w * lerp(lerp(values[row + u], values[row + k], fx),
          lerp(values[next + u], values[next + k], fx), fy);
      }
    }
  }
  const bytes = new Uint8Array(4 * n * n);
  const texel = (i, j) => field[(i & 511) + (j & 511) * n];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = (i + j * n) * 4;
    bytes[k] = 255 * clamp(.5 + 4.3 * (texel(i - 2, j) - texel(i + 2, j)));
    bytes[k + 1] = 255 * clamp(.5 + 4.3 * (texel(i, j - 2) - texel(i, j + 2)));
    bytes[k + 2] = 255 * clamp(.5 + texel(i, j));
    bytes[k + 3] = 255 * rand();
  }
  const map = new THREE.DataTexture(bytes, n, n);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipMapLinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

const fragmentShader = `
  varying vec2 tex;
  uniform sampler2D plate, flow, waterline;
  uniform float t, roll, lens, micro, depth;
  uniform vec2 centre;
  const vec2 size = vec2(1920.,1080.);
  float bell(float a, float w) { return exp(-a*a/(w*w)); }
  float fade(float a, float b, float c, float d) {
    return smoothstep(a, b, t) - smoothstep(c, d, t);
  }
  float heightAt(float x) {
    vec2 v = texture2D(waterline, vec2(.5 + x/2304.,.5)).rg;
    return dot(v,vec2(255.*16.,16.))-2048.;
  }
  vec3 sampleFrame(vec2 p) {return texture2D(plate, p / size + .5).rgb;}

  // atan 的分界上角度會跳一圈。取週期內最短的紋理導數，避免切錯 mip 層露出水平接縫。
  vec4 cylinder(vec2 uv) {
    vec2 a = dFdx(uv), b = dFdy(uv);
    a.x -= floor(a.x+.5);
    b.x -= floor(b.x+.5);
    return textureGrad(flow,uv,a,b);
  }
  void main() {
    vec2 p = (tex-.5)*size;
    mat2 toWorld = mat2(cos(roll), -sin(roll), sin(roll), cos(roll));
    vec2 s = toWorld*p;
    float top = heightAt(s.x);
    float d = top-s.y;
    bool nearWater = d > -48. && d < 355.;
    vec2 offset = vec2(0.);
    float sheen = 0., rim = 0., glint = 0., dark = 0.;
    float wet = smoothstep(-3., 13., d);
    if (nearWater) {
      vec4 a = texture2D(flow,vec2(.0011*s.x-.043*t,.0029*d+.055*t));
      vec4 b = texture2D(flow,vec2(.0028*s.x+.08*t,-.0084*d-.045*t)+a.rg*.043);
      vec4 h = texture2D(flow,s*.012+.051*t+b.rg*.018);
      float j = .7*a.b+.3*b.b-.5;
      d += 17.*j + 4.*(h.b-.5);
      vec2 slope = (a.rg-.5)*1.29+(b.rg-.5)*.46;
      float edge = bell(d-17.,34.+micro*16.);
      float glass = exp(-abs(d)*.016);
      offset += (slope*(26.+micro*17.)+vec2(4.*sin(.12*d+t*1.48),-9.))
        *(glass + .12*wet*(1.-smoothstep(42.,184.,d)))*smoothstep(-48.,-10.,d);
      offset += (a.rg-.5)*1.16*smoothstep(129.,289.,d);
      offset.y += 16.*edge;
      float crest = d-13.-a.b*2.+6.*(b.b-.5);
      rim = .45*bell(d,2.1)+.34*bell(crest,3.4)+.12*glass;
      dark = .43*bell(crest-7.,5.)+.16*bell(d+8.,7.);
      float cap = .86*b.b+.41*h.b+.23*slope.x;
      sheen = smoothstep(.68,.95,cap)*edge + .18*glass;
      glint = bell(crest + 16.*a.b, 1.+4.*h.b)*smoothstep(.29,.65,b.b)
        + .6*glass*smoothstep(.78,1.,a.g+b.g*.42);
    } else if (d>0.) {
      vec2 current = texture2D(flow,vec2(.0011*s.x-.043*t,.0029*d+.055*t)).rg;
      offset += (current-.5)*1.16;
    }
    float plume = 0., tunnel = 0., flash = 0., foam = 0., wall = 0., lensGlint = 0.;
    vec2 axis = p-centre;
    float r = length(axis);
    vec2 radial = axis/max(r,1.);
    if (lens>0.) {
      // 由鏡頭望入中空的水柱。流場沿圓周閉合，倒半徑給出透視深度。
      float a = atan(axis.y,axis.x)/6.2831853+.5;
      float z = 178./(r+155.);
      vec2 q = vec2(a*2.+.18*z+.057*t,z+.56*(t-7.5));
      vec4 w = cylinder(q);
      vec4 w2 = cylinder(vec2(a*5.-.093*t,z*1.6+.89*t)+.086*w.rg);
      vec4 w3 = texture2D(flow,p*.005+vec2(-t*.18,t*.16)+w2.rg*.059);
      float f = (w.b-.5)*.78+(w2.b-.5)*.44+(w3.b-.5)*.33;
      float sheet = 1.-smoothstep(.025,.44,abs(f));
      float surge = fade(7.22,7.6,7.83,9.54);
      float membrane = fade(7.43,7.57,7.591,7.88);
      float opening = 92.+smoothstep(7.54,8.68,t)*369. + smoothstep(8.4,9.45,t)*440.;
      float front = r - (t-7.35)*2130. + f*441.;
      wall = smoothstep(opening+34.,opening+437.,r+f*395.)*surge;
      tunnel = wall*(.34+.50*w.b+.25*w2.b);
      float tear = bell(front,124.)*fade(7.38,7.58,7.87,8.25);
      // 水膜只短暫越過焦點。大水體內含乳白泡沫和較深的含氣凹槽。
      plume = .57*membrane + .27*tear + .76*wall;
      float fold = 1.-smoothstep(.00,.076,abs(f+.018));
      foam = smoothstep(.03,.39,f+.12*w2.g)*plume + .16*fold*wall;
      float spec = smoothstep(.47,.98,w.g*.39+w2.g*.53+w3.r*.26);
      lensGlint = (.63*spec + .32*fold*spec + .31*tear)*plume;
      flash = .29*bell(t-7.556,.041)*(.59+.6*w.b)+.19*tear;
      offset += (w.rg-.5)*42.*plume+(w2.rg-.5)*32.*membrane;
      offset += radial*((54.+134.*f)*tear+(32.*sheet-27.)*wall);
    }
    vec2 refractAt = p + offset*toWorld;
    vec3 col = sampleFrame(refractAt);
    if (plume>.01) {
      vec2 v = radial*plume*(8.+r*.03);
      vec3 a = sampleFrame(refractAt+v);
      vec3 b = sampleFrame(refractAt-v);
      col = mix(col, (a+b+sampleFrame(refractAt-v*.36)+sampleFrame(refractAt+v*.36))*.25, .51*min(1., plume));
      col.rb = mix(col.rb, vec2(a.r,b.b),.31*min(1.,plume));
    }
    col *= 1.-dark;
    col = mix(col,vec3(.38,.92,.85),min(.41,sheen*.55));
    col += vec3(.69,.97,.80)*(rim+.32*sheen)+vec3(.95,1.,.87)*glint;
    col = mix(col,vec3(.014,.166,.265),clamp(tunnel*.93,0.,.96));
    col += vec3(.024,.33,.41)*tunnel;
    col = mix(col,vec3(.63,.94,.96),min(1.,foam*.89));
    col += vec3(.63,1.,.96)*lensGlint + vec3(.82,1.,.89)*flash;
    col += depth*vec3(.004,.015,.024);
    // 將浪尖最亮的白色柔和壓回可見範圍，保留泡沫的孔隙。
    vec3 excess = max(col-vec3(.84),vec3(0.));
    col = min(col,vec3(.84)) + .155*(1.-exp(-6.45*excess));
    gl_FragColor=vec4(col,1.);
  }
`;

export function createOptics(stage) {
  const plate = new THREE.CanvasTexture(document.createElement('canvas'));
  plate.generateMipmaps = false;
  plate.flipY = false;
  plate.minFilter = plate.magFilter = THREE.LinearFilter;
  const samples = 1152;
  const bytes = new Uint8Array(samples * 4);
  const waterline = new THREE.DataTexture(bytes, samples, 1);
  waterline.minFilter = waterline.magFilter = THREE.LinearFilter;
  const uniforms = {
    plate: { value: plate }, waterline: { value: waterline }, flow: { value: makeFlow() },
    t: { value: 0 }, roll: { value: 0 }, lens: { value: 0 }, depth: { value: 0 },
    micro: { value: 0 }, centre: { value: new THREE.Vector2() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms, toneMapped: false, depthWrite: false, depthTest: false,
    vertexShader: `varying vec2 tex;
    void main() {tex=vec2(uv.x,1.-uv.y); gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader,
  });
  const post = new THREE.Scene(), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  stage.env.onDispose(() => disposeObject3D(post));
  // 1024 級以上的水位不能只用單一 8 位元通道。分成整格與格內小數以保留次像素精度。
  return (ctx, image, t, shot, wave) => {
    for (let i = 0; i < samples; i++) {
      const h = (2048 + shot.sea + wave(i * 2 - 1151, t)) / 16;
      bytes[i * 4] = Math.floor(h);
      bytes[i * 4 + 1] = Math.round((h - Math.floor(h)) * 255);
      bytes[i * 4 + 3] = 255;
    }
    waterline.needsUpdate = true;
    plate.image = image;
    plate.needsUpdate = true;
    uniforms.t.value = t;
    uniforms.roll.value = shot.roll;
    uniforms.lens.value = t > 7.12 && t < 9.54 ? 1 : 0;
    uniforms.micro.value = shot.setup === 1 ? 1 : 0;
    uniforms.depth.value = shot.dive;
    uniforms.centre.value.set(shot.axis[0] - 960, shot.axis[1] - 540);
    const { renderer } = stage;
    renderer.render(post, ortho);
    ctx.drawImage(renderer.domElement, 0, 0, 1920, 1080);
  };
}
