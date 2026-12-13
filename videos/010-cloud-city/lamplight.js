// 固定燈籠隨地景建立一次空間索引。每盞跨過格界的燈在相鄰兩格都有紀錄，
// 著色時用同一個世界座標求距離，不會因為相機移動而更換光源。
import { THREE as T } from '../../engine/three.js';

const extent=[56,40,168];
const corner=[-352,-112,-1904];
const step=16;
const stride=1024;
const radiusBase=2.39,radiusScale=5.04;

export function collectLights(group,env,uniforms){
  const [w,h,d]=extent;
  const cells=new Map(),lanterns=[];
  let entries=0,count=0,peak=0;
  const p=new T.Vector3(),pose=new T.Matrix4();
  const edge=(v,origin)=>Math.floor((v-origin)/step);
  const along=(coord,i,base)=>Math.max(0,Math.abs(coord-base-step*(i+.5))-step*.5);
  function add(x,y,z,k) {
    const r=radiusBase+radiusScale*k;
    const i0=Math.max(0,edge(x-r,corner[0])),i1=Math.min(w-1,edge(x+r,corner[0]));
    const j0=Math.max(0,edge(y-r,corner[1])),j1=Math.min(h-1,edge(y+r,corner[1]));
    const k0=Math.max(0,edge(z-r,corner[2])),k1=Math.min(d-1,edge(z+r,corner[2]));
    if(i1<i0||j1<j0||k1<k0)return;
    count++;
    const source=[x,y,z,k];
    lanterns.push(x,y,z,k);
    for(let v=k0;v<=k1;v++)for(let u=j0;u<=j1;u++)for(let t=i0;t<=i1;t++){
      const dx=along(x,t,corner[0]),dy=along(y,u,corner[1]),dz=along(z,v,corner[2]);
      if(dx*dx+dy*dy+dz*dz>r*r)continue;
      const id=t+w*(u+h*v);
      if(!cells.has(id))cells.set(id,[]);
      const points=cells.get(id);
      points.push(source);entries++;
      peak=Math.max(peak,points.length);
    }
  }
  group.updateWorldMatrix(true,true);
  group.traverseVisible(m=>{
    const points=m.geometry?.userData.wicks;
    if(!points)return;
    const instances=m.isInstancedMesh?m.count:1;
    for(let i=0;i<instances;i++){
      if(m.isInstancedMesh){
        m.getMatrixAt(i,pose);
        pose.premultiply(m.matrixWorld);
      }else pose.copy(m.matrixWorld);
      const scale=Math.cbrt(Math.abs(pose.determinant()));
      for(const [x,y,z,k] of points){
        p.set(x,y,z).applyMatrix4(pose);
        add(p.x,p.y,p.z,Math.min(2.78,k*scale));
      }
    }
  });
  if(peak>255||entries>stride*2048)throw Error('燈籠資料超出索引容量');
  const rows=Math.max(1,Math.ceil(entries/stride));
  const sources=new Float32Array(rows*stride*4);
  const indices=new Uint8Array(w*h*d*4);
  let offset=0;
  for(const [id,points] of cells){
    // RGB 記錄首盞燈的位址，A 記錄數量，空格留零。
    indices.set([offset&255,(offset>>8)&255,offset>>16,points.length],id*4);
    for(const point of points)sources.set(point,offset++*4);
  }
  const index=new T.Data3DTexture(indices,w,h,d);
  index.format=T.RGBAFormat;
  const emitters=new T.DataTexture(sources,stride,rows,T.RGBAFormat,T.FloatType);
  for(const t of [index,emitters]){
    t.minFilter=t.magFilter=T.NearestFilter;
    t.generateMipmaps=false;
    t.needsUpdate=true;
  }
  uniforms.byCell.value=index;
  uniforms.byLamp.value=emitters;
  env.onDispose(()=>{index.dispose();emitters.dispose()});
  return {count,entries,peak,occupied:cells.size,lights:new Float32Array(lanterns)};
}

export const lamplight=/* glsl */`
uniform highp sampler3D byCell;
uniform highp sampler2D byLamp;
uniform float lampStrength;
// 球形燈罩的半徑隨燈身縮放。近處保留反射的高光，遠處只見燈罩的自發光。
vec3 lanterns(vec3 p,vec3 n,vec3 ref,vec3 col,vec3 F,float rough,float metal) {
  float influence=lampStrength*lightOn*(1.-smoothstep(176.,292.,distance(p,cameraPosition)));
  if(influence<.0001)return vec3(0.);
  ivec3 cell=ivec3(floor((p-vec3(${corner.join(',')}))/${step}.));
  if(any(lessThan(cell,ivec3(0)))||any(greaterThanEqual(cell,textureSize(byCell,0))))return vec3(0.);
  ivec4 entry=ivec4(round(texelFetch(byCell,cell,0)*255.));
  int first=entry.x+256*entry.y+65536*entry.z;
  vec3 lit=vec3(0.);
  for(int i=first;i<first+entry.w;i++){
    vec4 bulb=texelFetch(byLamp,ivec2(i%${stride},i/${stride}),0);
    vec3 delta=bulb.xyz-p;
    float d2=dot(delta,delta),radius=${radiusBase}+${radiusScale}*bulb.w;
    if(d2>=radius*radius)continue;
    float area=bulb.w*bulb.w;
    float flux=sq(1.-d2/(radius*radius))*area/(d2+.349*area);
    vec3 l=delta*inversesqrt(max(d2,.0001));
    float cosine=sat(dot(n,l));
    float sharp=pow(sat(dot(ref,l)),2.+62.*sq(1.-rough));
    vec3 diff=col*(1.-metal*.68)*(.077+.93*cosine);
    vec3 glint=F*sharp*(.134+1.87*(1.-rough))*cosine;
    lit+=(diff+glint)*flux;
  }
  return lit*vec3(2.72,1.223,.394)*influence;
}
`;

// 在每盞燈周圍取一道球形水霧。只對視線實際通過、而且在第一個不透明表面之前的
// 線段積分 1/(d²+r²)。濕霧的散射加進體積光，不覆寫霧層原來的透光率。
const vertex=/* glsl */`
attribute vec4 emitter;
varying vec3 centre;
varying vec3 ray;
varying float size;
void main(){
  centre=(viewMatrix*vec4(emitter.xyz,1.)).xyz;
  size=emitter.w;
  float z=-centre.z;
  if(z<.5||z>354.){
    gl_Position=vec4(2.,2.,2.,1.);
    ray=vec3(0.,0.,-1.);
    return;
  }
  float r=4.32*size;
  float halfWidth=r*(z+length(centre.xy))/max(.5,z-r);
  vec3 cover=centre+vec3(position.xy*halfWidth,0.);
  ray=cover/z;
  gl_Position=projectionMatrix*vec4(cover,1.);
}
`;
const fragment=/* glsl */`
uniform highp sampler2D zbuf;
uniform vec2 cell;
uniform vec2 clipZ;
uniform float lampStrength;
varying vec3 centre;
varying vec3 ray;
varying float size;
void main(){
  vec3 dir=normalize(ray);
  float nearest=dot(dir,centre),r=size*4.32;
  vec3 offset=centre-nearest*dir;
  float d2=dot(offset,offset);
  if(d2>=r*r)discard;
  float span=sqrt(r*r-d2);
  vec2 uv=gl_FragCoord.xy*cell+.26/vec2(textureSize(zbuf,0));
  float z=texture(zbuf,uv).r;
  float end=clipZ.x*length(ray)/(1.-z*clipZ.y);
  float b=min(span,end-nearest);
  float a=max(-span,-nearest);
  if(b<=a)discard;
  float inner=sqrt(d2+.266*size*size);
  float energy=size*(atan(b/inner)-atan(a/inner))/inner;
  float w=1.-d2/(r*r);
  float fade=1.-smoothstep(184.,348.,length(centre));
  gl_FragColor=vec4(vec3(.057,.025,.0068)*lampStrength*w*w*energy*fade,0.);
}
`;

export function lanternMist(lamps,uniforms,env) {
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  g.setAttribute('emitter',new T.InstancedBufferAttribute(lamps.lights,4));
  g.setIndex([0,1,2,0,2,3]);
  g.instanceCount=lamps.count;
  const material=new T.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:fragment,depthTest:false,depthWrite:false,
    transparent:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor
  });
  const mesh=new T.Mesh(g,material);
  mesh.frustumCulled=false;
  const bulbs=new T.Scene();
  bulbs.add(mesh);
  env.onDispose(()=>{g.dispose();material.dispose()});
  return (renderer,eye)=>{
    if(!uniforms.mistOn.value||!uniforms.lightOn.value||!uniforms.lampStrength.value||uniforms.clay.value)return;
    const clear=renderer.autoClear;
    renderer.autoClear=false;
    try{renderer.render(bulbs,eye)}
    finally{renderer.autoClear=clear}
  };
}
