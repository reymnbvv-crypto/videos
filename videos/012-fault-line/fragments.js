// 小碎片也在三維場景中，落至水面和橋面時先彈一下。火星和碎霧另在合成層畫。
import { THREE as T } from '../../engine/three.js';
import { Model,V,screen,swatch as p } from './model.js?v=859300eb053e';
import { M } from './materials.js?v=859300eb053e';
import { seam,drum,awning,horizon,grid,facadeAt } from './damage.js?v=859300eb053e';
import { hits } from './shots.js?v=859300eb053e';
import { paper,grainField,grad,stops,fill,clamp,S,bell,frac,TAU,dot,halo,poly,line,createPRNG } from './ink.js?v=859300eb053e';
const {abs,sin,cos,floor,sqrt,hypot,exp,min,max,PI}=Math;

function chip(material,glass,count) {
  const body=new Model(),cut=p(0xaeebff,0,1.34);
  if(glass) {
    const face=p(0xc3ddfa,M.glass);
    const a=[-.48,-.34,0],b=[1,.12,0],d=[-.18,.58,.02],e=[-.36,.06,0];
    body.quad(a,b,d,e,face,.39,.22);
    body.quad(a,b,[1,.17,-.048],[-.48,-.37,-.06],cut);
    body.quad(b,d,[-.18,.55,-.066],[.96,.09,-.028],p(0xd1e4ea,M.steel));
  }else{
    const face=p(0xa4adb7,M.stone);
    body.rod([-.43,0,0],[.5,.14,.06],.58,face,5,.28);
  }
  const geo=body.finish(material).geometry;
  const mesh=new T.InstancedMesh(geo,material,count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;
  return mesh;
}
function debris(material,bits) {
  const glass=chip(material,true,bits.length),concrete=chip(material,false,bits.length);
  const dummy=new T.Object3D();
  function pose(t) {
    glass.count=0;concrete.count=0;
    for(const grain of bits) {
      const {start,origin,velocity,g,floorY,size,spin,life,shiny,weight}=grain;
      const age=t-start;
      if(age<=0||age>life)continue;
      const [x,y,z]=origin,[vx,vy,vz]=velocity;
      let X=x+vx*age, Y=y+vy*age-g*age*age, Z=z+vz*age;
      let rot=age;
      if(Y<floorY) {
        const hit=(vy+sqrt(vy*vy+4*g*max(0,y-floorY)))/(2*g);
        const dt=age-hit;
        X-=vx*dt*.79; Z-=vz*dt*.79;
        Y=max(floorY,floorY+(2*g*hit-vy)*dt*.23-g*dt*dt);
        rot=hit+min(.1,dt)*.45;
      }
      const s=size*(1-S(life-.19,life,age));
      dummy.scale.set(s,s*weight,s);
      dummy.position.set(X,Y,Z);
      dummy.rotation.set(spin[0]+rot*spin[1],rot*spin[2],spin[0]+rot*spin[3]);
      dummy.updateMatrix();
      const target=shiny?glass:concrete;
      target.setMatrixAt(target.count++,dummy.matrix);
    }
    glass.instanceMatrix.needsUpdate=concrete.instanceMatrix.needsUpdate=true;
  }
  return {glass,concrete,pose};
}

export function withDebris(factory,key) {
  return material=>{
    const model=factory(material),bits=[],r=createPRNG(339+key.length*7);
    const signed=()=>r()*2-1;
    function add(start,origin,velocity,size,shiny=true,floorY=.02,g=4.905,life=3) {
      const spin=[r()*TAU,signed()*13,signed()*9,signed()*7];
      bits.push({start,origin,velocity,size,spin,shiny,g,floorY,life,weight:.29+r()*.76});
    }
    if(key==='awning'){
      for(let i=0;i<428;i++) {
        const x=signed()*4.9;
        add(hits.canopy/60+.36*r()**3+.045*(x+5)/10,seam(awning,x,-.83),
          [r()*1.58-.15,signed()*2.17,.35+r()**2*3.58],.006+r()**4*.149,i%9!==0,.18);
      }
      for(let i=0;i<164;i++) {
        const x=signed()*5.1;
        add(6.12+1.47*r(),[x,3.13,1.57],[r()*2,r()-.6,.49+r()*2],.009+r()**4*.17,i%7!==0,.025);
      }
    }else if(key==='tank'){
      for(let i=0;i<195;i++){
        const a=TAU*r(),x=2.83*cos(a),z=2.83*sin(a);
        add(hits.tank/60+r()*.19,seam(drum,x,z),
          [x*r()*1.2-1,signed()*3,z*r()*1.42],.014+r()**4*.18,i%3===0);
      }
    }else if(key==='road'){
      for(let i=0;i<122;i++) {
        const z=20+37*r();
        add(hits.rail/60+.21*r(),[7,11,z],[-r()*5,r()*5,-6*r()],.016+r()**4*.26,i%2===0,10);
      }
      for(const [frame,z] of [[hits.pavement,-6],[hits.drop,-40]]) {
        for(let i=0;i<406;i++) {
          const x=signed()*7;
          add(frame/60+.18*r(),[x,10.015,z],
            [signed()*3.9,2+r()**2*9.3,signed()*6],.033+r()**4*.42,i%6===0,
            z===-6?0:2,6.5,1.8+r()*.54);
        }
      }
    }else if(key==='under'){
      for(let i=0;i<171;i++){
        const x=signed()*4.21;
        add(15.43+r()*1.08,[x,4+r()*3,-4.15+signed()*4.63],[signed()*1.1,-2-r()*3,signed()*2],
          .021+r()**4*.25,i%7===0,.019,5.21,2.38);
      }
    }else if(key==='office'){
      for(const [i,pt] of grid.entries()){
        for(let j=0;j<128;j++) {
          const x=signed()*17.24, origin=seam(pt,x,.94);
          if(origin[1]<32||origin[1]>93.8)continue;
          const v=i%2?1:-1;
          const big=j%7===0;
          add(hits.grid[i]/60+r()*.24+.05*(1-v*x/18),origin,
            [v*(1+r()*4.73)+x*.25,signed()*7.6,2+r()**2*13],.028+r()**3*(big?.86:.32),
            j%6!==0,0,5,3);
        }
      }
      for(let i=0;i<642;i++){
        const x=signed()*16.84;
        add(21.94+1.28*r(),[x,32+r()*62,1.45],[x*.48+signed()*8,r()*5,2+r()*17],.07+r()**5*1.22,i%5!==0);
      }
    }else if(key==='sky'){
      for(const [x,width,z] of [[0,41,16],[-96,25,17],[-141,42,-4],[83,27,1],[131,47,24]]){
        for(let j=0;j<316;j++){
          const X=x+signed()*width*.5;
          add(28.03+r()**2*2.24+abs(x)*.001,seam(horizon,X,z),
            [-2+signed()*6, signed()*6.8, r()*13],.042+r()**4*.94,j%3!==0,0,4.905,3.9);
        }
      }
    }
    const {glass,concrete,pose}=debris(material,bits);
    return {...model,glass,concrete,sample:t=>pose(key==='office'?facadeAt(t):t)};
  };
}

// 不規則的煙塵輪廓含明暗兩面，粒子使用不同尺寸、翻面與轉角。
export function smokeArt(){
  const noise=grainField(19213);
  const out=[];
  for(let k=0;k<3;k++){
    const c=paper(192,192),p=c.createImageData(192,192);
    for(let j=0;j<192;j++)for(let i=0;i<192;i++){
      const x=(i-96)/96,y=(j-96)/96;
      const v=(x+3*k)*2,w=y*2;
      const n=noise(v,w)+noise(v*2,w*2)*.62+noise(v*4,w*4)*.38+noise(v*8,w*8)*.26+noise(v*16,w*16)*.12;
      const r=hypot(x,y)+.29*n;
      const lum=clamp(.46-n*.36-y*.43);
      const alpha=clamp((.92-r)*2)*clamp(1-abs(y)**7-abs(x)**7);
      const h=4*(j*192+i);
      p.data[h]=32+lum*146;
      p.data[h+1]=48+lum*173;
      p.data[h+2]=72+lum*173;
      p.data[h+3]=255*alpha*(.47+.45*S(.2,.25,lum));
    }
    c.putImageData(p,0,0);out.push(c.canvas);
  }
  return out;
}
export function dust(c,art,camera,t,start,at,radius,count=60,time=2.3,alpha=.46){
  const d=t-start;
  if(d<0||d>time*1.55)return;
  const texture=art.smoke??=smokeArt();
  c.save();
  for(let i=0;i<count;i++){
    const [u,v,q,w,r,z]=art.seeds[480+i];
    const age=(d-.41*time*v*v)/time;
    if(age<=0||age>=1)continue;
    const [X,Y,Z]=at(u);
    const steps=radius*age;
    const y=Y+steps*(q-.24)*1.6,x=X+steps*(w-.5)*1.5;
    const worldZ=Z+z*steps;
    const [a,b,ok]=screen(camera,x,y,worldZ);
    if(!ok)continue;
    const w0=radius*(.33+r*.81)*sqrt(age);
    const size=min(1560,abs(screen(camera,x,y+w0,worldZ)[1]-b));
    if(a< -size||a>1920+size||b< -size||b>1080+size||size<1)continue;
    c.save(); c.translate(a,b); c.rotate(4.42*r+age*(w-.5));
    c.globalAlpha=alpha*bell(0,.09,.38,1,age)*(.56+.38*r);
    c.drawImage(texture[i%3],-size,-size,size*2,size*2);
    c.restore();
  }
  c.restore();
}

export function sparks(c,art,camera,t,start,at,speed,reach,count=100){
  if(t<start||t>start+reach)return;
  c.save(); c.globalCompositeOperation='lighter';
  for(let i=0;i<count;i++) {
    const [u,v,q,w,r,z]=art.seeds[830+i],age=t-start-reach*.23*r;
    const extent=reach*(.23+.74*z);
    if(age<=0||age>extent)continue;
    const [X,Y,Z]=at(u);
    const pt=a=>screen(camera,X+(w-.5)*speed*a,Y+speed*(q-.24)*a-6.3*a*a,Z+speed*a*v);
    const [x,y,ok]=pt(age),[x2,y2]=pt(age-.021);
    if(!ok||x<-50||x>1970||y<-50||y>1130)continue;
    const sz=.6+1.7*r;
    c.globalAlpha=1-S(.31,1,age/extent);
    line(c,'#de4613',sz*2.4,x,y,x2,y2);
    line(c,'#ffed9c',sz,x,y,x2,y2);
    if(r>.68)halo(c,x,y,sz*14,'249,88,19',.77);
  }
  c.restore();
}
