// 離線超取樣時，為近景的動物、機械和船隊重算前一時刻的位置。
// 兩個時刻都由時間軸求值。前後兩次畫同一秒，或倒拖過來，不會讀到不同的拖影。
import { THREE as T } from '../../engine/three.js';

const vertex=/* glsl */`
uniform mat4 earlier;
varying vec4 before;
#ifdef DEFORM
  attribute vec3 previousPosition;
#endif
void main(){
  #ifdef DEFORM
    before=earlier*vec4(previousPosition,1.);
  #else
    before=earlier*vec4(position,1.);
  #endif
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}
`;
const fragment=/* glsl */`
uniform highp sampler2D zbuf;
uniform vec2 delta;
uniform vec2 clipZ;
varying vec4 before;
void main(){
  vec2 uv=gl_FragCoord.xy*delta;
  float depth=1./gl_FragCoord.w;
  float seen=clipZ.x/(1.-texture(zbuf,uv+.26/vec2(textureSize(zbuf,0))).r*clipZ.y);
  if(abs(seen-depth)>.023+.011*depth||before.w<=0.)discard;
  // 位移按 1080 行換算後以每軸十二位元編碼，4K 放映也保留同一段快門軌跡。
  vec2 motion=(before.xy/before.w*.5+.5-uv)*(1080.*delta.y)/delta;
  // 參照尺寸下能分辨 1/32 像素。A 保存遠處的過渡。
  vec2 code=round(2048.+motion*min(32.,2046./max(.001,length(motion))));
  vec2 low=mod(code,16.);
  gl_FragColor=vec4(floor(code/16.),low.x+low.y*16.,255.*(1.-smoothstep(271.,409.,depth)))/255.;
}
`;

export function shutter(moving,env,uniforms) {
  const layer=new T.Scene();
  const target=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const view=new T.Matrix4(),sphere=new T.Sphere();
  const links=[];
  moving.traverse(m=>{
    if(!m.isMesh||m.material.transparent)return;
    const g=m.geometry,position=g.attributes.position;
    const animated=position.usage===T.DynamicDrawUsage;
    if(animated&&!g.attributes.previousPosition){
      g.setAttribute('previousPosition',position.clone().setUsage(T.DynamicDrawUsage));
    }
    const earlier=new T.Matrix4();
    const mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
      uniforms:{zbuf:uniforms.zbuf,delta:uniforms.delta,clipZ:uniforms.clipZ,earlier:{value:earlier}},
      defines:animated?{DEFORM:1}:{}});
    const copy=new T.Mesh(g,mat);
    copy.matrixAutoUpdate=false;
    copy.matrixWorldAutoUpdate=false;
    layer.add(copy);
    if(!g.boundingSphere)g.computeBoundingSphere();
    links.push({copy,m,earlier,position,previous:animated?g.attributes.previousPosition:null});
  });
  function capture(eye){
    view.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse);
    moving.updateMatrixWorld(true);
    for(const {m,earlier,position,previous} of links){
      earlier.multiplyMatrices(view,m.matrixWorld);
      if(previous){
        previous.array.set(position.array);
        previous.needsUpdate=true;
      }
    }
  }
  function render(renderer,scene,eye,w,h){
    target.setSize(w,h);
    renderer.setRenderTarget(target);
    if(moving.parent!==scene||!moving.visible){
      renderer.clear();
      return;
    }
    for(const {copy,m} of links) {
      sphere.copy(m.geometry.boundingSphere).applyMatrix4(m.matrixWorld);
      copy.visible=sphere.distanceToPoint(eye.position)<413;
      if(copy.visible)copy.matrixWorld.copy(m.matrixWorld);
    }
    renderer.render(layer,eye);
  }
  env.onDispose(()=>{
    for(const {copy} of links)copy.material.dispose();
    layer.clear();
    target.dispose();
  });
  return {capture,render,texture:target.texture};
}
