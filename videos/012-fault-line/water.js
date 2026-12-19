// 黑水的倒影以鏡射攝影機重新投影，保留上下不同的透視。
// 反射只需要半尺寸。漣漪從靴底擴張，火種落水後才有第二道波前。
import { THREE as T } from '../../engine/three.js';
import { V } from './model.js?v=26b90a1fd3ef';
import { grainField,paper,clamp,S } from './ink.js?v=26b90a1fd3ef';
const {sin,min,max,round,PI}=Math;

export function fieldTexture(){
  const noise=grainField(2461);
  const size=512,c=paper(size,size),data=c.createImageData(size,size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;
    let n=0,r=0,h=0;
    for(let i=1;i<=32;i*=2){
      n+=noise(5.3*i*u,7.6*i*v)/i**.79;
      r+=noise(14*i*u,18*i*v)/i**.63;
      h+=noise(6.1*i*u,19*i*v)/i**.77;
    }
    // 四周交叉淡化，重複取樣沒有直線接縫。
    const k=4*(y*size+x);
    const amp=S(0,.053,min(u,1-u,v,1-v))*159;
    data.data[k]=128+n*amp;data.data[k+1]=128+r*amp;
    data.data[k+2]=128+h*amp;data.data[k+3]=255;
  }
  c.putImageData(data,0,0);
  const texture=new T.CanvasTexture(c.canvas);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  return texture;
}

export function extent(t) {
  const d=max(0,t-33);
  return 2.3*d+1.83*d*d;
}

export function reservoir(env,params){
  const target=new T.WebGLRenderTarget(640,360,{depthBuffer:true,stencilBuffer:false});
  env.onDispose(()=>target.dispose());
  const virtual=new T.PerspectiveCamera();
  const mirror=new T.Matrix4();
  const mat=new T.ShaderMaterial({
    uniforms:{...params, waterMap:{value:target.texture},mirror:{value:mirror}},
    vertexShader:`
      uniform mat4 mirror;
      varying vec3 P;
      varying vec4 refl;
      void main(){
        vec4 pos=modelMatrix*vec4(position,1.);
        P=pos.xyz;
        refl=mirror*pos;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }
    `,
    fragmentShader:`
      varying vec3 P;
      varying vec4 refl;
      uniform sampler2D waterMap,field;
      uniform float time,radius,flame;
      float sf(float v){return clamp(v,0.,1.);}
      float band(float x,float s){return exp(-abs(x)*s);}
      void main(){
        vec2 p=P.xz;
        float d=length(p);
        float r=d-radius;
        float glow=sf(time-32.72);
        float edge=1.-smoothstep(-.4,.6,r);
        vec2 uv=refl.xy/refl.w*.5+.5;
        float t=time-32.;
        float waterT=t+sin(t*.46);
        vec2 flow=vec2(.036,.025)*waterT;
        vec3 noise=texture2D(field,p*vec2(.059,.161)+flow).rgb-.5;
        vec3 grain=texture2D(field,p*vec2(.46,.97)-flow*.43).rgb-.5;
        float wave=.64*noise.g+.54*grain.g+.36*noise.r;
        float crawl=sin(d*29.-waterT*5.+noise.g*6.);
        float crest=sin(r*6.-noise.g*3.)*band(r,.59);
        vec2 ripple=vec2(.014,.047)*wave*vec2(.56,1.);
        ripple+=normalize(p+vec2(.001))*(.06*crest+crawl*.00085);
        float oblique=sf((length(p-cameraPosition.xz)-5.)*.035);
        ripple*=.98-.68*oblique;
        vec2 coord=clamp(uv+ripple,.002,.998);
        vec3 base=texture2D(waterMap,coord).rgb;
        vec3 dusk=vec3(.019,.043,.099)+vec3(.04,.084,.14)*(wave+.09*crawl);
        vec3 col=mix(dusk,base*.81+vec3(.018,.01,.045),edge*.96);
        float white=sf(.15+crawl*.063+grain.g*.68+noise.b);
        col+=vec3(.13,.28,.46)*white*white*(1.-edge*.68);
        vec3 energy=mix(vec3(.34,.73,1.),vec3(1.,.06,.095),smoothstep(33.15,35.,time));
        col+=glow*energy*(.67*band(r,1.34)+1.53*band(r,13.)+.36*crest*crest);
        float trace=band(r+.46,25.)+band(r-.25,34.)+.33*band(r+1.31,9.);
        col+=glow*trace*vec3(.96,.86,.66);
        float circle=d-1.5-fract(t*.53)*6.;
        col+=vec3(.16,.26,.43)*band(circle,26.)*(1.-fract(t*.53));
        float fromAltar=length(p-vec2(0.,-45.));
        float ring=fromAltar-22.-fract(time*.68)*6.;
        col+=vec3(.39,.049,.086)*band(ring+noise.r*.39,5.)*edge*(1.-fract(time*.68));
        float apron=band(fromAltar-21.,.43);
        col+=vec3(.64,.018,.017)*apron*edge*(.59+wave);
        float spark=length(p-vec2(.34,0.));
        float hot=smoothstep(40.8,41.26,time);
        col+=vec3(1.,.32,.07)*hot*exp(-spark*.72);
        col+=vec3(1.,.31,.02)*flame*(.25+.42*wave+.44*noise.r);
        gl_FragColor=vec4(col,1.);
      }
    `,
  });
  const water=new T.Mesh(new T.PlaneGeometry(560,560),mat);
  water.rotation.x=-PI/2;
  water.renderOrder=9;
  function compose(renderer,scene,camera,width,height){
    const w=min(960,round(width*.49)),h=min(540,round(height*.49));
    target.setSize(w,h);
    const eye=virtual.position.copy(camera.position);
    eye.y=-eye.y;
    const forward=camera.getWorldDirection(new V());
    forward.y=-forward.y;
    virtual.up.set(0,1,0).applyQuaternion(camera.quaternion);
    virtual.up.y=-virtual.up.y;
    virtual.lookAt(forward.add(eye));
    virtual.projectionMatrix.copy(camera.projectionMatrix);
    virtual.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    virtual.updateMatrixWorld(true);
    mirror.multiplyMatrices(virtual.projectionMatrix,virtual.matrixWorldInverse);
    water.visible=false;
    try{
      renderer.setRenderTarget(target);
      renderer.render(scene,virtual);
    }finally{
      renderer.setRenderTarget(null);water.visible=true;
    }
    renderer.render(scene,camera);
  }
  return {water,compose};
}
