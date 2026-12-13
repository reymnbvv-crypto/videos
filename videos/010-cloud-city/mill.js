import { THREE as T } from '../../engine/three.js';
import { mills, tide } from './layout.js?v=6dc4a971a4a1';
import { foundry } from './model.js?v=6dc4a971a4a1';
import { Shop, colors as C, roof, lantern, pavilion } from './architecture.js?v=6dc4a971a4a1';
import { worker, crate } from './trade.js?v=6dc4a971a4a1';

// 主軸穿過兩道牌架。前架用較瘦的鐵肋，以免遮住正面的副齒輪。
function buildFrame(world,root,light,i,omega,bottom,fine) {
  const b=new Shop(),side=Math.sign(omega);
  const stone=0x756e61,iron=0x414849,brass=0xc78240,bronze=0x926143,
        red=0x873520,cedar=0x663b25,slate=0x27373b,jade=0x49726a;
  function box(m,x,y,z,w,h,d,c,w2=w,d2=d) {
    b.mode=m;b.box(x,y,z,w,h,d,c,0,w2,d2);
  }
  function strut(m,p,q,w,c,d=w) {b.mode=m;b.beam(p,q,w,d,c);}
  function bearing(x,y,z,r) {
    b.mode=3;
    b.grid(24,6,(s,t,k,j)=>{
      const a=s*2*Math.PI;
      const [l,h]=[[.77,-.32],[1.13,-.32],[1.22,-.21],[1.22,.07],[1.11,.18],[.86,.18],[.68,.09]][j];
      return [x+r*l*Math.sin(a),y+r*l*Math.cos(a),z+r*h];
    },iron,true,true);
    box(2,x,y-r*1.07,z-r*.12,r*3.5,r*.36,r*.87,brass);
    for(let i=-1;i<=1;i+=2)box(2,x+i*r*1.22,y-r*.83,z,r*.19,r*.36,r*.26,bronze);
  }
  for(const sign of [-1,1]){
    const x=sign<0?-35.1:39;
    const z=sign<0?-9:-15;
    box(7,x,(bottom-75)*.5-6,z,28,-bottom-63,61,stone,17,47);
    for(let h=-79;h>bottom;h-=23) {
      const f=(-h-75)/(-bottom-75);
      box(7,x,h,z,21+11*f,2.6,51+14*f,0x9a8c76);
      box(3,x,h-1.8,z,21+11*f,.89,51+14*f,slate);
      if(fine)for(let j=-1;j<=1;j++){
        box(7,x+6*j,h-12,z+25+f*7,2.2,18,3.5,0x746352);
      }
    }
    // 前面兩列用通長支腿，橫向連杆全部留在輪緣下方。
    for(const f of [-1,1]){
      const p=f===1?15.39:-18.82;
      const mid=[x,-37,p];
      const end=[x,-73.5,p];
      box(3,x,-71.5,p,15,7,11,iron,10,9);
      box(2,x,-68.5,p,12,1.62,10,brass);
      strut(1,[x,-71,p],mid,5.4,red,5.9);
      strut(3,mid,[0,-5.64,p],4.71,iron,4.8);
      strut(1,[x*1.09,-65,p+.1],[0,-5.5,p+.1],2.33,cedar,2.4);
      strut(2,[x,-35,p+2.28],[0,-4.4,p+2.28],.57,bronze,.93);
      box(2,x,-37,p,7,3.21,6.55,bronze);
      for(let y=-44;y>=-64;y-=7) box(3,x,y,p,6.33,1.13,6.45,iron);
      if(fine)for(let k=0;k<5;k++){
        const u=(k+.52)/5;
        strut(1,[x*(1-u),-37+u*31,p],[x*(1-u),-64+u*59,p],1.1,cedar,1.47);
      }
    }
    strut(3,[x,-72,16],[x,-72,-41],8.64,iron,4.2);
  }
  bearing(0,0,13.72,7.09);
  bearing(-35.07,-35.07,14.1,3.76);
  box(3,2,-75,1,101,3.4,39.5,slate);
  box(1,2,-72.92,1,104,.95,42,cedar);
  box(1,2,-83,-27,94,4,8,cedar);
  strut(3,[-35,-74,12],[39,-132,12],4,iron);
  strut(3,[39,-74,12],[-35,-132,12],4,iron);

  // 水槽上游先向後伸入山壁，出水端落在半徑六成處。最窄處的槽底比輪緣高 65 公分。
  const end=-38.08*side,x0=14*side,width=13.45,y=70.448;
  const endBack=[123,92,166,131,154,109,143,182][i];
  const channel=(x,z,w,d,axis)=>{
    box(1,x,y-1.39,z,w,.82,d,cedar);
    box(9,x,y-.094,z,w-.4,.18,d-.4,0x459b96);
    for(const s of [-1,1]){
      const dx=axis?s*(w/2-.28):0,dz=axis?0:s*(d/2-.28);
      box(1,x+dx,y+.16,z+dz,axis?.66:w,2.33,axis?d:.66,red);
      box(2,x+dx,y+1.36,z+dz,axis?.82:w,.25,axis?d:.82,bronze);
    }
  };
  channel((end+x0)*.5,0,Math.abs(end-x0),width,0);
  channel(x0+side*width*.5,(width*.5-endBack)*.5,width,endBack+width*.5,1);
  box(1,x0+side*7,y+.15,6.36,14.76,2.42,1.08,red);
  box(2,end+side*.55,y-1.23,0,1.19,1.13,14.88,brass);
  // 懸臂的托架伸在槽壁兩側，對準後方的柱頭。
  for(let k=0;k<=9;k++) {
    const x=end+side*(k*5.68+.6);
    for(const s of [-1,1]){
      box(3,x,y+.13,6.86*s,.85,3.43,.57,iron);
      box(2,x,y+1.54,6.86*s,.96,.53,.91,brass);
    }
    box(3,x,y-1.19,0,.85,1.05,14.8,slate);
    if(k%3===1){
      strut(1,[x,66,-17],[x,70,-5],1.7,cedar);
      // 讓斜撐收在輪側淨空以外。鐵座由上方扣進槽梁，避開護唇和外排鉚釘。
      strut(1,[x,57,-17],[x,69.61,-8.46],2,red);
      box(3,x,69.67,-7.91,2.54,.82,2.23,iron);
    }
  }
  for(let k=0;k<endBack-10;k+=12) {
    const z=-11.3-k, x=x0+side*width*.5;
    for(const s of [-1,1]){
      box(3,x+6.86*s,y+.13,z,.57,3.55,.88,iron);
      box(2,x+6.86*s,y+1.62,z,.98,.48,.98,brass);
    }
    box(3,x,y-1.38,z,14.92,1.35,.88,slate);
    if(k%36===0&&k>0){
      box(7,x,(y+bottom)*.5-4,z,13,y-bottom+2,14,stone,7.8,9.6);
      box(7,x,y-6,z,10,8,11,stone,17,15);
    }
  }
  for(const x of [-32*side,0,x0+side*width*.5]) {
    box(1,x,14,-18,4.6,112,4.4,red);
    for(let h=-29;h<70;h+=13) box(3,x,h,-18,5.21,1.25,5.21,iron);
    strut(1,[x,51,-18],[0,3,-18],2.8,cedar);
    strut(1,[x,18,-18],[0,-66,-18],3.3,cedar);
  }
  for(const h of [6,30,56,66]) box(1,-6*side,h,-18,66,3,5.9,cedar);
  // 工人步道、護欄和銅燈皆按人體比例。
  function walk(x,y,z,w,d){
    box(1,x,y,z,w,.59,d,cedar);
    box(3,x,y-.64,z,w-.5,.84,d-.4,iron);
    for(const s of [-1,1]){
      const edge=z+s*(d*.5-.13);
      box(2,x,y+1.55,edge,w,.143,.175,brass);
      box(3,x,y+.95,edge,w,.12,.12,iron);
      for(let k=-w*.5+.43,j=0;k<=w*.5;k+=2.81,j++){
        box(1,x+k,y+.95,edge,.185,1.33,.185,red);
        if(j%4===0){
          box(3,x+k,y+1.78,edge,.52,.43,.51,slate);
          box(5,x+k,y+2.26,edge,.49,.59,.49,0xffaf38);
          box(2,x+k,y+2.64,edge,.63,.24,.67,brass,.36,.36);
        }
      }
    }
  }
  walk(-35,-40.15,17.6,17,5.3);
  walk(0,-9.4,17.1,26,5.9);
  if(fine){
    walk(-8*side,69.31,8.64,60,3.5);
    walk(1,-71.8,20,95,4);
    for(let k=0;k<2;k++){
      const z=18.87+k*1.86;
      strut(3,[-35,-40,z],[-8.56,-9.41,z],.34,iron);
      strut(2,[-35,-38.52,z],[-8.56,-7.94,z],.15,brass);
      for(let s=0;s<14;s++){
        const t=s/14;
        box(1,-35+t*26.44,-39.24+30.59*t,z,.16,1.4,.16,cedar);
      }
    }
    for(let k=0;k<128;k++){
      const t=k/128;
      box(1,-35+t*26.44,-40+30.59*t,19.84,.33,.18,2.19,red);
    }
    for(const x of [-35.11,39]){
      for(let y=-43;y>-70;y-=1.07) box(3,x,y,18.4,1.21,.15,.35,brass);
      for(const s of [-1,1])box(3,x+s*.59,-55,18.47,.1,29,.36,iron);
    }
    // 上層巡水、下層檢修。細小的值班人物與上百公尺的輪面共用公尺制。
    worker(b,-7.34,-9.105,18.33,-.74,C.chalk,1);
    worker(b,-9.02,-9.105,18.9,-2.38,C.scarlet);
    worker(b,-35,-39.855,19.29,-2.79,C.oiled,2);
    worker(b,5.73*side,69.605,9.22,.35,C.turquoise,1);
    // 排水機房與窄屏門，下面留出穿越的石廊和懸掛式裝卸鉤。
    b.place(34,-71.45,17.75,0,()=>{
      pavilion(b,0,13.5,7,6.76,1,C.red,C.chalk);
      roof(b,0,6.32,0,17.23,10.8,4.17,C.tile,2,.61);
      lantern(b,-5.32,4.23,4.49,1.41);lantern(b,5.32,4.23,4.49,1.41);
    });
    for(let k=0;k<7;k++){
      const x=-41+4.71*k;
      crate(b,x,-71.515,20.33,3.36,1.76+.45*Math.sin(k),1.97,k%2===0);
    }
    for(const u of [-35.1,39]){
      for(const h of [-82,-105,-128,-151,-174,-197,-220,-243]){
        if(h<bottom+6.7)break;
        const t=(-h-75)/(-bottom-75);
        const reach=(u<0?-9:-15)+25+7*t;
        b.block(1,u,h-8.47,reach,14.6,12.5,2.41,C.cypress);
        b.block(13,u,h-6.43,reach+1.28,13.64,7.62,1.94,C.oiled);
        b.block(3,u,h-10.66,reach+1.17,19.72,1.67,5.14,C.iron);
        for(const s of [-1,1]){
          b.block(1,u+s*6.63,h-6.27,reach+2.14,.76,9.1,.88,C.red);
          b.beamOf(1,[u+s*5.71,h-15.65,reach],[u+s*5.71,h-11.11,reach+3.67],.86,C.oiled);
        }
      }
    }
    for(let k=0;k<4;k++){
      const u=18.52-6.58*k;
      b.block(1,u,-75,21,2.83,3.28,8.77,C.red);
      b.block(2,u,-75.6,25.41,2.05,1.76,.47,C.copper);
      b.block(3,u,-74.87,25.7,.82,.73,.37,C.iron);
    }
    for(const s of [-1,1]){
      const X=s<0?-28.5:26.3;
      const z=23.72;
      b.block(1,X,-65.91,z,.72,15,.72,C.cedar);
      b.beamOf(1,[X,-67,z],[X,-59.51,z+5.18],.64,C.cypress);
      b.block(1,X,-59.57,z+2.6,.91,.91,6.36,C.red);
      b.column(2,X,-58.42,z,[[.61,-.88],[.65,-.19],[.06,1.13]],8,C.brass);
      strut(3,[X,-59.67,z+5.05],[X,-69.21,z+5.05],.094,C.soot);
      lantern(b,X,-69.67,z+5.05,1.15);
      b.block(1,X,-74.26,z-2.18,.96,2.11,6.22,C.red);
    }
    b.mode=2;
    b.turn(40,0,-22,[[1.54,-66],[1.54,44],[2.38,46],[2.47,48],[1.84,48],[1.82,46]],16,jade);
    for(let y=-64;y<44;y+=7)b.turn(40,0,-22,[[1.89,y],[1.89,y+.6]],16,bronze);
  }
  const mesh=b.mesh(light.solid);
  mesh.name='水輪臺座 '+(i+1);
  mesh.position.copy(root.position);mesh.quaternion.copy(root.quaternion);mesh.scale.copy(root.scale);
  world.add(mesh);
}


export async function waterworks(env,world,scene,light,fine) {
  const glb=await foundry(env,'watermill.glb?v=2'),wheels=new T.Group();
  const rigs=mills.map(([x,y,z,r,yaw,omega],i)=>{
    const detailed=fine&&i!==2&&i!==7;
    const root=new T.Group();
    root.name='水輪 '+(i+1);
    root.position.set(x,y,z);
    root.rotation.y=yaw;
    root.scale.setScalar(r/68);
    const suffix=detailed?'':'Far';
    const finish=light.hydraulic([0x83351e,0x7d4625,0x27504c,0x603025,0x295452,0x6c3826,0x30635c,0x8a492c][i]);
    const drum=glb.part('Rotor'+suffix,finish);
    if(detailed&&[0,4,5,6].includes(i)){
      const plate=glb.part('Cladding',finish);
      drum.add(plate);
    }
    const pinion=glb.part('Output'+suffix,finish);
    root.add(drum,pinion);
    wheels.add(root);
    buildFrame(world,root,light,i,omega,(tide-y)*68/r,detailed);
    return {drum,pinion,omega};
  });
  light.moving.add(wheels);
  glb.done();
  return {
    wheels,
    update(t) {
      rigs.forEach(({drum,pinion,omega},i)=>{
        const angle=t*omega+i*.43;
        drum.rotation.z=angle;
        pinion.rotation.z=Math.PI/24-3*angle;
      });
    }
  };
}
