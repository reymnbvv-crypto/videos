// 從相機出發到真實表面為止，積分谷霧與陽光。每次由絕對秒數求前後光軸，不讀前一幀。
import { THREE as T } from '../../engine/three.js';
import { lanternMist } from './lamplight.js?v=56b5e6153531';
import { createPRNG } from '../../engine/core.js';
import { shutter } from './shutter.js?v=56b5e6153531';
import { pilot } from './flight.js?v=56b5e6153531';

function weather() {
  const n=96, data=new Uint8Array(n*n*n), r=createPRNG(15937);
  const values=Float32Array.from({length:64**3},()=>r()-.5);
  const lerp=(a,b,t)=>a+(b-a)*t;
  function field(size,x,y,z) {
    const a=size/n;
    x*=a; y*=a; z*=a;
    const x0=x|0, y0=y|0, z0=z|0;
    const i=(x0+1)%size, j=(y0+1)%size, k=(z0+1)%size;
    const u=x-x0,v=y-y0,w=z-z0;
    const p=y0*64,q=j*64,b=z0*4096,c=k*4096;
    const row=t=>lerp(values[t+x0],values[t+i],u);
    return lerp(lerp(row(b+p),row(b+q),v),lerp(row(c+p),row(c+q),v),w);
  }
  for(let z=0,i=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,i++) {
    const v=field(4,x,y,z)+.56*field(8,x,y,z)+.34*field(16,x,y,z)+.23*field(32,x,y,z)+.14*field(64,x,y,z);
    data[i]=Math.max(0,Math.min(255,127.5+v*171));
  }
  const map=new T.Data3DTexture(data,n,n,n);
  map.format=T.RedFormat;
  map.minFilter=map.magFilter=T.LinearFilter;
  map.wrapR=map.wrapS=map.wrapT=T.RepeatWrapping;
  map.needsUpdate=true;
  return map;
}
const vertex=/* glsl */`
varying vec2 tc;
void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const header=/* glsl */`
varying vec2 tc;
uniform highp sampler2D zbuf;
uniform highp sampler2D frame;
uniform mat4 unproject;
uniform vec3 origin;
uniform vec2 delta;
uniform vec2 cell;
uniform vec2 clipZ;
uniform float clock;
float distanceZ(vec2 uv) {
  // 偶數倍率下，縮圖中心正好落在深度格的交界。固定選同一側的紋素，
  // 避免浮點誤差讓水平面在法線重建時多出一列列接觸陰影。
  float z=texture(zbuf,uv+.26/vec2(textureSize(zbuf,0))).r;
  return clipZ.x/(1.-z*clipZ.y);
}
float hash(vec2 p){
  return fract(52.982*.001*1000.*fract(.06711056*p.x+.00583715*p.y));
}
vec3 direction(vec2 uv) {
  vec4 q=unproject*vec4(uv*2.-1.,1.,1.);
  return q.xyz;
}
float sat(float f){return clamp(f,0.,1.);}
`;

const vapour=header+/* glsl */`
uniform highp sampler3D clouds;
uniform highp sampler2DShadow umbra;
uniform mat4 lightVP;
uniform vec3 sun;
uniform float mistOn;
uniform float lightOn;
#ifdef CLOUD_SHADE
  uniform sampler2D sunfall;
  uniform float coverStrength;
#endif

float plume(vec3 p,float d) {
  vec3 q=p-vec3(clock*1.33,clock*.09,-clock*.54);
  float north=1.-smoothstep(-1770.,-1340.,p.z);
  float outer=smoothstep(-160.,94.,p.z);
  float valley=max(outer,north);
  float cap=58.+119.*valley+sin(p.z*.011)*42.+41.*smoothstep(700.,2300.,d);
  float bank=1.-smoothstep(0.,99.+valley*53.,abs(p.y-cap+25.*sin(p.x*.013)));
  float high=1.-smoothstep(0.,73.,abs(p.y-311.-p.x*.05-34.*cos(p.z*.007)));
  float m=texture(clouds,q*vec3(.0019,.0043,.00168)).x;
  float f=texture(clouds,q*vec3(.006,.012,.0071)+.0009*clock).x;
  float stratus=max(0.,m+.59*f-1.04+.245*bank);
  float distant=smoothstep(580.,2000.,d);
  float density=bank*stratus*(.00286+.0082*valley+.0043*distant);
  density+=high*max(.0,.81*m+.47*f-.836)*.0051;
  // 高處的雲縷另有風速和厚度，山肩會穿出雲帶。沿光線積到第一層實景為止。
  if(p.y>284.&&p.y<1050.&&d>800.){
    vec3 wind=p-vec3(clock*2.31,clock*.091,-clock*.73);
    float low=texture(clouds,wind*vec3(.00064,.00118,.00071)+.34).x;
    float lift=653.+103.*sin(q.x*.0028-q.z*.00132)+39.*sin(q.z*.00423-q.x*.00594);
    float hold=1.-smoothstep(7.,123.,abs(p.y-lift+145.*(low-.5)+51.*(m-.5)));
    float curl=texture(clouds,wind*vec3(.00123,.00571,.0013)-low*.112).x;
    float eddy=max(0.,low*.77+.71*curl+.51*m+.09*f-1.119+.096*hold);
    density+=smoothstep(800.,1630.,d)*hold*eddy*.0073;
  }
  return density*smoothstep(15.,140.,d);
}
void main() {
  vec3 ray=direction(tc);
  float limit=min(3700.,distanceZ(tc)*length(ray));
  vec3 rd=normalize(ray);
  float dust=hash(gl_FragCoord.xy);
  float remain=1.;
  vec3 color=vec3(0.);
  float lobe=pow(sat(dot(sun,rd)),3.);
  float sky=0.,occluded=0.;
  #ifdef CLOUD_SHADE
    vec2 originCloud=origin.xz+(3504.-origin.y)*sun.xz/sun.y-vec2(66.+6.6*clock,-760.-1.91*clock);
    vec2 cloudAxis=rd.xz-rd.y*sun.xz/sun.y;
  #endif
  for(int i=0;i<STEPS;i++) {
    float u=(float(i)+dust)/float(STEPS);
    float d=limit*(u*u*.84+.16*u);
    float len=limit*(1.68*u+.16)/float(STEPS);
    vec3 p=origin+rd*d;
    vec3 shadowPos=(lightVP*vec4(p,1.)).xyz*.5+.5;
    float shade=texture(umbra,shadowPos);
    if(any(lessThan(shadowPos,vec3(.0)))||any(greaterThan(shadowPos,vec3(1.)))) shade=1.;
    #ifdef CLOUD_SHADE
      float under=textureLod(sunfall,(originCloud+d*cloudAxis)/16384.,0.).r;
      shade*=1.-.62*under*coverStrength;
    #endif
    shade=mix(1.,shade,lightOn);
    float path=remain*len*exp(-.0013*d);
    sky+=path*shade;
    occluded+=path*(1.-shade);
    float f=plume(p,d);
    if(f>.00001) {
      float t=1.-exp(-f*len);
      float scatter=shade*(.26+.74*exp(-87.*plume(p+sun*49.,d)));
      vec3 c=mix(vec3(.345,.449,.562),vec3(.962,.911,.817),scatter);
      c+=lobe*vec3(.225,.131,.06);
      color+=remain*t*c;
      remain*=1.-t;
    }
  }
  color+=vec3(1.,.863,.59)*sky*(.00011+.000167*lobe);
  float shade=sat(occluded*(.000157+.000126*lobe));
  gl_FragColor=vec4(color*mistOn,(1.-remain*(1.-shade))*mistOn);
}
`;

const bright=header+/* glsl */`
// 從全尺寸畫面取四次雙線性樣本，覆蓋 4×4 像素。暖色的窗燈和金屬邊緣保留原本色相。
vec3 bright(vec2 d) {
  vec3 s=texture(frame,tc+d*delta).rgb;
  vec3 square=s*s;
  float power=dot(square,vec3(.232,.662,.106));
  return square*smoothstep(.218,.815,power+.121*max(s.r,max(s.g,s.b)));
}
void main(){
  vec3 c=bright(vec2(-1.,-1.))+bright(vec2(-1.,1.))+bright(vec2(1.,-1.))+bright(vec2(1.,1.));
  gl_FragColor=vec4(c*.25,1.);
}
`;
const soften=header+/* glsl */`
uniform sampler2D radiance;
uniform vec2 spread;
void main(){
  vec2 d=spread,q=vec2(d.x,-d.y);
  vec3 c=texture(radiance,tc).rgb*4.;
  c+=texture(radiance,tc+d).rgb+texture(radiance,tc-d).rgb+texture(radiance,tc+q).rgb+texture(radiance,tc-q).rgb;
  vec2 a=vec2(1.61*d.x,0.),b=vec2(0.,1.61*d.y);
  c+=texture(radiance,tc+a).rgb+texture(radiance,tc-a).rgb+texture(radiance,tc+b).rgb+texture(radiance,tc-b).rgb;
  gl_FragColor=vec4(c/12.,1.);
}
`;
const contact=/* glsl */`
// 取深度較連續的鄰點重建表面。朝六個方向找遮擋地平線，限制範圍以避免遠處山影染黑近物。
vec3 slopeAt(vec3 p,vec2 offset) {
  vec3 a=direction(tc+offset)*distanceZ(tc+offset)-p;
  vec3 b=p-direction(tc-offset)*distanceZ(tc-offset);
  return dot(a,a)<dot(b,b)?a:b;
}
float ambient(float z) {
  if(z>630.)return 1.;
  vec3 p=direction(tc)*z;
  vec3 x=slopeAt(p,vec2(delta.x,0.)), y=slopeAt(p,vec2(0.,delta.y));
  vec3 normal=cross(y,x);
  float n2=dot(normal,normal);
  if(n2<.000000000001)return 1.;
  normal*=inversesqrt(n2);
  if(dot(normal,p)>0.)normal=-normal;
  float pixel=max(.000001,length(direction(tc+vec2(0.,delta.y))*z-p));
  float size=clamp(.163*z,2.22,6.31);
  float spread=clamp(size/pixel,5.,46.);
  float occ=0.;
  vec2 angle=vec2(.914,.407);
  mat2 turn=mat2(.5,.8660254,-.8660254,.5);
  for (int i=0;i<6;i++) {
    float blocked=0.;
    for(int j=0;j<4;j++){
      float d=(float(j)+.87)*.25;
      vec2 uv=tc+round(angle*(1.02+spread*d*d))*delta;
      vec3 s=direction(uv)*distanceZ(uv)-p;
      float dist=length(s);
      float k=dot(normal,s)/max(.0001,dist);
      float area=1.-smoothstep(.21*size,1.43*size,dist);
      blocked=max(blocked,(k-.098-.031*pixel/max(dist,.001))*area);
    }
    angle=turn*angle;
    occ+=blocked;
  }
  return 1.-occ*.104*(1.-smoothstep(74.,611.,z));
}
`;
const finish=header+contact+/* glsl */`
uniform sampler2D fog;
uniform mat4 motionVP;
#ifdef SHUTTER
  uniform sampler2D velocity;
#endif
uniform float blur;
uniform float glass;
uniform sampler2D halo;
uniform sampler2D aura;
vec4 cloud(vec2 p,float z) {
  vec2 xy=tc/cell-.5;
  vec2 base=(floor(xy)+.5)*cell;
  vec2 f=fract(xy);
  vec4 c=vec4(0.);
  float ws=0.;
  for(int i=-1;i<=2;i++) for(int j=-1;j<=2;j++) {
    vec2 offset=vec2(float(i),float(j)), uv=base+offset*cell;
    vec2 q=offset-f;
    float k=1.-min(1.,abs(z-distanceZ(uv))/(z*.23+1.2));
    float w=exp(-dot(q,q)*.82)*(.003+k*k);
    ws+=w;
    c+=texture(fog,uv)*w;
  }
  return c/max(.00001,ws);
}
vec2 trajectory(vec2 p,float z){
  vec3 ray=direction(p);
  vec4 past=motionVP*vec4(ray*z,1.);
  vec2 span=(past.xy/past.w*.5+.5-p)*blur;
  #ifdef SHUTTER
    vec4 flow=texture(velocity,p);
    vec3 bytes=round(flow.rgb*255.);
    vec2 travel=(bytes.xy*16.+vec2(mod(bytes.z,16.),floor(bytes.z/16.))-2048.)/32.;
    span=mix(span,travel*delta*(blur/(1080.*delta.y)),flow.a);
  #endif
  return span;
}
#ifdef SHUTTER
// 取鄰近最前面的輪緣和飛羽，沿它在快門開啟期間的路徑取樣。
// 只將實際掃過當前像素的部分帶到後景，不用當前像素的速度拉長遠處的山。
vec3 crossing(vec3 base,float z){
  float closest=z;
  vec2 at=tc;
  vec2 reach=delta*(4.17/(1080.*delta.y));
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 point=tc+vec2(float(i),float(j))*reach;
    float d=distanceZ(point);
    if(d<closest){closest=d;at=point;}
  }
  float amount=1.-smoothstep(.61,.94,closest/z);
  if(amount<=0.)return base;
  vec2 d=trajectory(at,closest);
  float len=length(d/delta)*(1080.*delta.y);
  amount*=smoothstep(1.67,5.,len);
  if(amount<=0.)return base;
  d*=min(1.,19./len);
  float weight=0.;
  vec3 sum=vec3(0.);
  int n=len>15.*(1080.*delta.y)?24:12;
  for(int i=0;i<n;i++){
    vec2 sampleUV=tc+d*((float(i)+.5)/float(n)-.5);
    float depth=distanceZ(sampleUV);
    float cover=(1.-smoothstep(.07,.39,abs(closest-depth)/closest))*(1.-smoothstep(.82,1.,depth/z));
    sum+=texture(frame,sampleUV).rgb*cover;weight+=cover;
  }
  return mix(base,sum/max(.001,weight),amount*weight*(.876/float(n)));
}
#endif
void main() {
  float z=distanceZ(tc);
  vec4 front=texture(frame,tc);
  vec3 rgb=front.rgb;
  vec2 span=trajectory(tc,z);
  float pixels=length(span/delta);
  float scale=1./(1080.*delta.y);
  span*=min(1.,19.*scale/max(pixels,.01));
  // 只對瞬間近掠和散景邊緣取樣，在景深落差較大的位置拒絕背景漏色。
  float defocus=(1.-smoothstep(3.,26.,z))*glass*scale;
  float radius=pixels*.5+defocus*3.;
  if (radius>.125){
    float ws=1.;
    #ifdef SHUTTER
      int taps=radius>9.?32:radius>3.75?16:8;
    #else
      int taps=8;
    #endif
    for(int i=0;i<taps;i++) {
      float u=(float(i)+.5)/float(taps)-.5;
      vec2 uv=tc+span*u+defocus*delta*3.*vec2(cos(42.*u),sin(42.*u));
      float rel=(distanceZ(uv)-z)/z;
      float w=1.-.94*smoothstep(.1,.6,abs(rel));
      #ifdef SHUTTER
        w+=.831*smoothstep(.11,.71,rel)*smoothstep(1.67,5.,pixels/scale);
      #endif
      rgb+=texture(frame,uv).rgb*w;ws+=w;
    }
    // 略過靜止的像素。以連續權重淡入短軌跡，避免剛開始轉動時輪廓跳變。
    rgb=mix(front.rgb,rgb/ws,smoothstep(.125,.44,radius));
  }
  vec4 vap=cloud(tc,z);
  #ifdef SHUTTER
    vec3 c=crossing(rgb,z);
  #else
    float shade=ambient(z);
    vec3 c=rgb*mix(1.,shade,glass*front.a);
  #endif
  c=c*(1.-vap.a)+vap.rgb;
  // 光學柔化與高光溢出，保留亮部的顏色。
  vec3 glow=texture(halo,tc).rgb*.093+texture(aura,tc).rgb*.092;
  // 進入渡槽的陰影前平順開大光圈。依絕對機位控制，不讀前一格的平均亮度。
  float aperture=1.-smoothstep(64.,184.,origin.y);
  float l=dot(c,vec3(.2126,.7152,.0722));
  c*=1.+aperture*(.217-.197*smoothstep(.23,.77,l));
  l=dot(c,vec3(.2126,.7152,.0722));
  c+=glow*glass*(1.136+.481*aperture-(.981+.466*aperture)*smoothstep(.42,.84,l));
  float depth=smoothstep(68.,776.,z);
  c=mix(vec3(l),c,.925+.049*depth-.042*aperture);
  c=(c-.427)*1.148+.392;
  c+=vec3(.033,.051,.062)*(1.-smoothstep(.0,.48,l));
  c+=vec3(.033,.016,-.019)*smoothstep(.58,.96,l);
  vec3 hot=max(vec3(0.),c-.832);
  c=min(c,vec3(.832))+hot/(1.+hot*2.87);
  c*=1.-.283*dot(tc-.5,tc-.5);
  c+=(hash(gl_FragCoord.xy+317.)-.5)*.0073;
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}
`;

// 逐紋素將已做過色調映射的主場景近似還原到線性光，讓細小窗燈也能保留亮度。
// 每邊延伸一枚紋素。給邊界兩側連續的權重，減少斜索在移動時的明暗跳動。
// 透明物留下的遮蔽比例為線性數值。景深、光暈和霧仍使用成片的像素半徑。
const downsample=header+contact+/* glsl */`
uniform highp sampler2D full;
uniform float glass;
void main(){
  #if GRID == 2
    const float kernel[4]=float[4](.061,.439,.439,.061);
  #elif GRID == 3
    const float kernel[5]=float[5](.054,.274,.344,.274,.054);
  #else
    const float kernel[6]=float[6](.047,.203,.25,.25,.203,.047);
  #endif
  ivec2 start=ivec2(gl_FragCoord.xy)*GRID-1;
  ivec2 size=textureSize(full,0)-1;
  vec4 rgba=vec4(0.);
  for(int j=0;j<GRID+2;j++) for(int i=0;i<GRID+2;i++){
    vec4 s=texelFetch(full,clamp(start+ivec2(i,j),ivec2(0),size),0);
    rgba+=kernel[i]*kernel[j]*vec4(s.rgb*s.rgb,s.a);
  }
  rgba.rgb=sqrt(rgba.rgb);
  // 先合成接觸陰影，再一起進入快門。避免移動時窗框的暗線比窗框本身清楚。
  rgba.rgb*=mix(1.,ambient(distanceZ(tc)),glass*rgba.a);
  gl_FragColor=rgba;
}
`;

export function atmosphere(layer,light,env,fine){
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType);
  const grid=env.sampleGrid||1;
  const max=Math.min(8192,layer.renderer.capabilities.maxTextureSize);
  const base=new T.WebGLRenderTarget(1,1,{depthTexture:depth,samples:fine&&grid===1?4:0});
  const resolved=grid>1?new T.WebGLRenderTarget(1,1,{depthBuffer:false}):base;
  const mist=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const map=weather();
  const diffuse=Array.from({length:3},()=>new T.WebGLRenderTarget(1,1,{depthBuffer:false}));
  const uniforms={...light.uniforms,zbuf:{value:depth},frame:{value:resolved.texture},
    fog:{value:mist.texture},clouds:{value:map},unproject:{value:new T.Matrix4()},
    origin:{value:layer.camera.position},motionVP:{value:new T.Matrix4()},
    clipZ:{value:new T.Vector2()},delta:{value:new T.Vector2()},cell:{value:new T.Vector2()},
    blur:{value:1},glass:{value:1},halo:{value:diffuse[1].texture},aura:{value:diffuse[2].texture},
    radiance:{value:null},spread:{value:new T.Vector2()}};
  const lanterns=lanternMist(light.lamps,uniforms,env);
  const motion=grid>1?shutter(light.moving,env,uniforms):null;
  if(motion)uniforms.velocity={value:motion.texture};
  const material=(frag)=>new T.ShaderMaterial({vertexShader:vertex,fragmentShader:frag,uniforms,
    defines:{STEPS:fine?80:17,...(light.defines.CLOUD_SHADE?{CLOUD_SHADE:1}:{})},depthTest:false,depthWrite:false});
  const clouds=material(vapour),lens=material(finish),lamps=material(bright),diffusion=material(soften);
  if(motion)lens.defines.SHUTTER=1;
  const resolve=grid>1?new T.ShaderMaterial({vertexShader:vertex,fragmentShader:downsample,defines:{GRID:grid},
    uniforms:{...uniforms,full:{value:base.texture}},depthTest:false,depthWrite:false}):null;
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),clouds);
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const old=layer.camera.clone(),rotation=new T.Matrix4(),diff=new T.Vector3();
  const stats={};
  quad.frustumCulled=false;
  function compose(renderer,scene,eye,w,h) {
    if(grid>1&&Math.max(w,h)*grid>max)throw Error('超取樣尺寸超過可用範圍，請降低每軸倍率。');
    base.setSize(w*grid,h*grid);
    if(resolve)resolved.setSize(w,h);
    const stride=fine?3:4;
    mist.setSize(Math.ceil(w/stride),Math.ceil(h/stride));
    uniforms.delta.value.set(1/w,1/h);
    uniforms.cell.value.set(1/mist.width,1/mist.height);
    uniforms.clipZ.value.set(eye.near,1-eye.near/eye.far);
    uniforms.unproject.value.copy(eye.matrixWorld).setPosition(0,0,0).multiply(eye.projectionMatrixInverse);
    pilot(old,uniforms.clock.value-1/60);
    diff.subVectors(eye.position,old.position);
    rotation.copy(old.matrixWorld).setPosition(0,0,0).invert();
    uniforms.motionVP.value.copy(old.projectionMatrix).multiply(rotation).multiply(new T.Matrix4().makeTranslation(diff));
    const glass=env.target.purpose==='preview'&&env.study?.hidden?.glass?0:1;
    // 原生 60 fps 用 135 度快門。實際曝光長度 1/160 秒，與畫面解析度無關。
    uniforms.blur.value=glass*(fine?.375:.3);
    uniforms.glass.value=glass;
    renderer.setRenderTarget(base);
    renderer.render(scene,eye);
    Object.assign(stats,renderer.info.render,{grid});
    if(resolve){
      renderer.setRenderTarget(resolved);
      quad.material=resolve;
      renderer.render(quad,camera);
    }
    motion?.render(renderer,scene,eye,w,h);
    renderer.setRenderTarget(mist);
    quad.material=clouds;
    renderer.render(quad,camera);
    lanterns(renderer,eye);
    // 分別留下燈具附近的柔亮和半徑較大的薄霧光暈，不與前後幀混合。
    const r=fine?4:5;
    for(let i=0;i<diffuse.length;i++){
      const buffer=diffuse[i];
      buffer.setSize(Math.ceil(w/r),Math.ceil(h/r));
      renderer.setRenderTarget(buffer);
      if(i>0){
        uniforms.radiance.value=diffuse[i-1].texture;
        uniforms.spread.value.set(1/w,1/h).multiplyScalar((i===1?4.2:13.7)*w/1920);
      }
      quad.material=i===0?lamps:diffusion;
      renderer.render(quad,camera);
    }
    renderer.setRenderTarget(null);
    quad.material=lens;
    renderer.render(quad,camera);
  }
  compose.stats=stats;
  compose.capture=motion?.capture;
  env.onDispose(()=>{
    if(resolve){resolve.dispose();resolved.dispose();}
    base.dispose();mist.dispose();map.dispose();quad.geometry.dispose();
    clouds.dispose();lens.dispose();lamps.dispose();diffusion.dispose();
    for(const buffer of diffuse)buffer.dispose();
  });
  return compose;
}
