// 水塔洩流。每個頂點依離開切口後的時間，沿圓柱法線拋射。
// 孔洞、反光和水沫都以水粒發射時刻取樣，紋理會跟著水走。
import { THREE as T } from '../../engine/three.js';
import { moved } from './fracture.js?v=4b36f9546f4d';
import { screen } from './model.js?v=4b36f9546f4d';
import { paper, grainField, S, dot, clamp, frac, TAU, line, poly, bell } from './ink.js?v=4b36f9546f4d';
import { drum,seam } from './damage.js?v=4b36f9546f4d';
import { hits } from './shots.js?v=4b36f9546f4d';
import { dust } from './fragments.js?v=4b36f9546f4d';
const {hypot,sin,cos,abs,min,max,atan2,PI}=Math;
function froth(){
  const c=paper(512,512);
  const p=c.createImageData(512,512),noise=grainField(8551);
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const u=x/512,v=y/512, w=256;
    const k=w*(v+.006*sin(TAU*(u*3+v*2))+.002*sin(TAU*(v*2-6*u)));
    const r=w*u+1.2*sin(TAU*(u+3*v))+.54*sin(TAU*(8*u-6*v));
    const n=noise(r,k)*.46+noise(r*.25,k*.25)*.36+noise(r*2,k*2)*.12;
    const big=noise(r/8,k/8),mid=noise(r/2,k/2);
    const i=4*(x+y*512);
    p.data[i]=128+n*370;p.data[i+1]=128+big*246;
    p.data[i+2]=128+mid*240;p.data[i+3]=255;
  }
  c.putImageData(p,0,0);
  const tex=new T.CanvasTexture(c.canvas);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  return tex;
}
export function waterfall(){
  const time={value:0},slope={value:new T.Vector3(...drum)};
  const mat=new T.ShaderMaterial({
    uniforms:{time,slope,foam:{value:froth()}},side:T.DoubleSide,
    transparent:true,
    vertexShader:`
      uniform float time; uniform vec3 slope;
      varying vec3 world;
      varying vec4 flow;
      varying float level;
      void main(){
        float a=uv.x*6.2831853;
        vec2 outward=vec2(cos(a),sin(a));
        float t=uv.y*min(time,1.49);
        float release=time-t;
        float head=(1.-smoothstep(1.14,3.71,release))*(.74+.26*sin(3.*a+1.6));
        float shape=cos(a*11.-release*4.2)*.14+.12*sin(a*23.-release*7.)+.07*cos(a*51.+release*12.);
        float speed=(3.1+shape*2.4)*(.24+.78*head);
        float distance=2.829+speed*t;
        float xx=2.83*outward.x,zz=2.83*outward.y;
        float y=slope.x+xx*slope.y+zz*slope.z;
        level=mix(7.24,5.035,smoothstep(.93,3.52,release))-y;
        float surge=1.75*head+.32*sin(a*7.+release*2.5)+shape;
        float fall=y+surge*t-4.905*t*t+.024*sin(27.*release+a*57.);
        world=vec3(distance*outward.x,max(.008,fall),distance*outward.y);
        flow=vec4(uv.x,release,t,head);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D foam;
      varying vec3 world;
      varying vec4 flow;
      varying float level;
      void main(){
        if(world.y<.027||level<-.18)discard;
        float t=flow.z,head=flow.w;
        vec2 uv=vec2(flow.x,flow.y);
        vec3 big=texture2D(foam,uv*vec2(1.,.111)).rgb;
        vec3 small=texture2D(foam,uv*vec2(4.,.243)+big.gb*.014).rgb;
        float tear=big.g*.48+small.b*.23+big.b*.17+small.r*.12;
        float cutoff=.27+t*.18+max(0.,.32-head)*.62;
        float rim=tear-cutoff+(.32-t)*.36;
        if(rim<-.11)discard;
        float pearl=big.r*.58+.3*small.g+.25*small.r+.21*big.b;
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        float spec=1.-abs(dot(n,normalize(cameraPosition-world)));
        vec3 col=mix(vec3(.055,.155,.244),vec3(.21,.46,.59),big.g);
        col+=vec3(.09,.21,.26)*smoothstep(.41,.55,pearl);
        col+=vec3(.23,.24,.21)*smoothstep(.71,.74,pearl);
        float sheen=.16*spec+.17*clamp(1.-t*7.,0.,1.);
        float lace=max(1.-smoothstep(.006,.037,rim),smoothstep(.83,.86,pearl+sheen));
        col=mix(col,vec3(.84,.98,1.),lace);
        col+=vec3(.21,.28,.32)*smoothstep(.93,.98,small.g+sheen);
        float edge=1.-smoothstep(.004,.027,t);
        col+=vec3(.18,.2,.19)*edge;
        float alpha=smoothstep(-.11,-.042,rim)*(.69+.3*lace);
        gl_FragColor=vec4(col,alpha*smoothstep(-.18,.01,level+.17*(big.g-.5)));
      }
    `,
  });
  const sheet=new T.Mesh(new T.PlaneGeometry(1,1,228,45),mat);
  sheet.frustumCulled=false;
  const pool=new T.Mesh(new T.CircleGeometry(2.747,84),new T.ShaderMaterial({
    uniforms:{time,foam:mat.uniforms.foam},side:T.DoubleSide,
    vertexShader:`
      varying vec2 P;
      void main(){
        P=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(P.x,0.,P.y,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D foam;
      varying vec2 P;
      uniform float time;
      void main(){
        float rim=length(P)/2.747;
        vec3 n=texture2D(foam,P*vec2(.047,.192)+vec2(time*.047,-time*.009)).rgb;
        float h=texture2D(foam,P*vec2(.11,.091)+vec2(-time*.018,time*.012)).g;
        float wave=length(P+vec2(2.4,.21))+.32*n.g-.25*h-time*1.61;
        float ripple=sin(21.*wave)*.5+.5;
        vec3 col=mix(vec3(.014,.047,.108),vec3(.172,.403,.51),n.g*.52+h*.48);
        col+=vec3(.058,.135,.17)*ripple;
        col+=vec3(.42,.55,.64)*smoothstep(.72,.8,n.r*.34+.2*ripple+.33*h+.097*rim);
        col+=vec3(.52,.66,.69)*smoothstep(.945,1.,rim+.086*n.g);
        gl_FragColor=vec4(col,1.);
      }
    `
  }));
  return {sheet,pool,jet(t){
    time.value=max(0,t-hits.tank/60-.075);
    sheet.visible=time.value>0;
    pool.visible=time.value>.06;
    pool.position.y=5.15-.175*S(1.8,3.47,time.value);
  }};
}

function splinter(c,x,y,w,h,theta,color) {
  const vx=cos(theta)*h, vy=sin(theta)*h,nx=-sin(theta)*w,ny=cos(theta)*w;
  poly(c,color,x+vx,y+vy,x+nx,y+ny,x-vx*.56,y-vy*.56,x-nx,y-ny);
}

export function waterSpray(c,art,cam,t,upper){
  const age=t-hits.tank/60-.068;
  if(age<0)return;
  const alpha=S(0,.14,age)*(1-.3*S(2.16,3.5,age));
  c.save();
  const theta=atan2(cam.position.z,cam.position.x);
  const jet=tick=>theta+(tick-.5)*PI*1.17;
  const floor=q=>[cos(jet(q))*5.74,.04,sin(jet(q))*5.74];
  dust(c,art,cam,age,.94,floor,1.48,78,2.14,.38);
  dust(c,art,cam,age,1.92,floor,1.34,71,2.15,.41);
  for(let i=0;i<1200;i++){
    const [a,b,q,w,u,z]=art.seeds[i+32];
    const k=frac(age*.68+b)*1.47;
    const born=age-k;
    if(born<0)continue;
    const f=jet(a);
    const force=1-.66*S(1.1,3.66,born);
    const v=(2.27+w*3.3)*force;
    const speed=(u*4.5-.66)*force;
    const [X,Y,Z]=seam(drum,cos(f)*2.86,sin(f)*2.86);
    if(Y>7.24-2.205*S(.93,3.52,born)+.32*u)continue;
    const x=X+cos(f)*k*v,y=Y+speed*k-4.905*k*k,z0=Z+sin(f)*k*v;
    if(y<0)continue;
    const [sx,sy,ok]=screen(cam,x,y,z0);
    if(!ok||sx< -75||sx>1995||sy< -75||sy>1155)continue;
    const D=.012+q**4*.052;
    const radius=min(19,max(.56,abs(sy-screen(cam,x,y+D,z0)[1])));
    const [tx,ty]=screen(cam,x+cos(f)*v*.015,y+(speed-9.81*k)*.015,z0+sin(f)*v*.015);
    const ang=atan2(ty-sy,tx-sx);
    const dy=radius*.41+hypot(tx-sx,ty-sy)*.52;
    c.globalAlpha=alpha*(.55+q*.41);
    splinter(c,sx,sy,radius,dy,ang,u>.45?'#c4eaffb6':'#376580b7');
    if(i%3===1)line(c,'#e7fffe',radius*.48,sx,sy,tx,ty);
    if(i%3===0||q>.78)dot(c,sx-radius*.41,sy-radius*.29,radius*.51,'#d6f9ff',max(radius*.51,dy*.61),ang-1.57);
  }
  // 上緣殘水跟隨移動中的鋼殼，水滴鬆脫後向下墜。
  for(let i=0;i<160;i++){
    const [u,b,r,v,w]=art.seeds[1200+i];
    const k=frac(t*(.91+r*.88)+b);
    if(age<.37||age<k)continue;
    const angle=u*TAU;
    const [x,y,z]=moved(upper,seam(drum,2.765*cos(angle),2.765*sin(angle)));
    const h=k*k*2.67;
    const [a1,b1,ok]=screen(cam,x,y-h,z);
    if(!ok)continue;
    const [a2,b2]=screen(cam,x+.03*k,y-h-.1*r-.27*k,z);
    c.globalAlpha=.78*(1-S(1.5,3.6,age))*sin(PI*k);
    line(c,'#b5eeff',1+v*1.6,a1,b1,a2,b2);
  }
  // 屋頂水花翻起。不同半徑的落點有時間差。
  if(age>1.04)for(let i=0;i<614;i++){
    const [a,b,q,w,u,z]=art.seeds[i+1378];
    const k=frac(b+age*(1.24+z)),f=jet(a);
    if(age<1.04+k*.48+u*.42||age>2.3&&cos(f)>.17&&age-2.33>z*.88)continue;
    const r=3.22+(2.73+w)*(.92-.25*S(2.23,3.6,age))+k*q*1.7;
    const x=cos(f)*r,y=.05+3.3*k*(1-k)*u*u,z0=sin(f)*r;
    const [sx,sy,ok]=screen(cam,x,y,z0);
    if(!ok)continue;
    c.globalAlpha=.49*bell(0,.19,.57,1,k);
    const sz=1+q**3*8;
    dot(c,sx,sy,sz,'#f9ffff',sz*(1+2*k),k*5);
  }
  c.restore();
}

// 指尖撥起的水珠與橋下積水，以相同的手繪高光收邊。
export function flick(c,art,x,y,t){
  const age=t-hits.pluck/60;
  if(age<0||age>.44)return;
  for(let i=0;i<87;i++){
    const [a,b,q,w,u,z]=art.seeds[1415+i];
    const k=age-a*.035;
    if(k<0)continue;
    const X=x+32*q+(b-.23)*3010*k,Y=y-25*q-(410+u*2820)*k+1060*k*k;
    const r=1.7+q**4*13;
    dot(c,X,Y,r*1.43,'#072235b7',r*1.54,k*6);
    dot(c,X,Y+r*.56,r,'#73cbf89e',r*.79);
    dot(c,X-2,Y-r*.82,r*.61,'#e4ffffed',r*.38,-.33);
    if(w>.66)line(c,'#dbf9ffb6',1.4,X,Y,X-(b-.23)*23,Y+19*u);
  }
}
export function puddle(c,art,cam,t){
  c.save();
  for(let i=0;i<75;i++){
    const [a,b,q,w,u,z]=art.seeds[345+i];
    const k=t-16.19-a*1.29;
    if(k<0||k>.92)continue;
    const x=6.7*(b-.5),y=-8*q+.93;
    const [sx,sy,ok]=screen(cam,x,.026,y);
    const [dx]=screen(cam,x+.032+k*(.46+w),.026,y);
    const r=abs(sx-dx);
    if(!ok||sx<-r||sx>1920+r||sy>1140)continue;
    c.globalAlpha=.85*(1-S(.022,.79,k));
    c.strokeStyle='#b3eaff';c.lineWidth=2.33;
    c.beginPath();c.ellipse(sx,sy,r,r*.081,-.049,0,TAU);c.stroke();
    for(let j=0;j<7;j++){
      const h=k*(1.1+sin(q*78+j))-4.905*k*k;
      if(h<0)continue;
      const [X,Y]=screen(cam,x+k*cos(j*2.6)*1.2,h+.021,y);
      dot(c,X,Y,(1+u*2.5),'#d7f7ffad',1.45+z*6,-.9*sin(j));
    }
  }
  c.restore();
}
