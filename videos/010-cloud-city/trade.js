// 隨船、貨架與港台移動的工人，足底為各自的局部原點。身高約 1.7 公尺。
import { smoothstep } from '../../engine/core.js';
import { THREE as T } from '../../engine/three.js';
import { value } from './masonry.js?v=87780d20f821';
import { Shop, colors as C } from './architecture.js?v=87780d20f821';

export function worker(b,x,y,z,yaw,coat=C.scarlet,job=0) {
  const skin=0xb16c42,cloth=0x32333b;
  b.place(x,y,z,yaw,()=>{
    b.column(6,0,0,0,[[.287,.54],[.189,.937],[.236,1.276],[.162,1.392],[.117,1.421]],10,coat);
    b.column(1,0,0,0,[[.224,.918],[.222,1.022]],10,cloth);
    b.column(0,0,0,.042,[[.096,1.318],[.11,1.455],[.132,1.49],[.135,1.628],[.082,1.714]],9,skin);
    b.column(6,0,0,0,[[.142,1.553],[.151,1.677],[.101,1.724],[0,1.76]],9,C.soot);
    if(job!==1){
      b.column(1,0,0,0,[[.053,1.56],[.326,1.627],[.323,1.66],[.076,1.826],[0,1.837]],13,0xc49a61);
    }else{
      b.column(6,0,0,-.131,[[.061,1.588],[.096,1.672],[0,1.76]],8,0x35222a);
      b.column(6,0,0,.02,[[.156,1.609],[.157,1.655]],8,C.chalk);
    }
    b.beamOf(6,[-.154,1.34,.117],[.136,1.009,.181],.053,C.chalk);
    for(const k of [-1,1]){
      const step=.141*k;
      b.beamOf(6,[k*.13,.69,0],[step,.112,step],.163,cloth);
      b.block(1,step,.067,step+.046,.171,.133,.305,C.cypress);
      const up=k===1&&job===1,carry=job===2;
      const elbow=[k*.324,up?1.43:1.019,up?.116:carry?.162:.085];
      const hand=[k*(up?.323:carry?.201:.276),up?1.772:carry?1.027:.831,up?.361:carry?.407:.209];
      b.beamOf(6,[k*.15,1.337,0],elbow,.188,coat);
      b.beamOf(6,elbow,hand,.156,coat);
      b.block(0,...hand,.123,.164,.17,skin);
    }
    if(job===2)b.block(1,0,1.043,.394,.422,.46,.353,C.oiled);
  });
}

// 貨廂與船艉各有一名信號工。骨架在本地座標求值，衣袖與前臂共用肘點。
// 把動作寫回同一份可變形網格，投影和快門都讀得到旗面與手腕的實際位置。
export function signalman(parent,material,x,y,z,yaw,deck=false){
  const b=new Shop(),bones=[],skin=0x985b3b,ink=0x172327;
  const coat=deck?C.turquoise:C.chalk;
  function part(draw){
    const start=b.mat.length;
    draw();
    const pose=new T.Matrix4();
    bones.push({pose,start,end:b.mat.length});
    return pose;
  }
  const legs=part(()=>{
    for(const k of [-1,1]){
      const step=.127*k;
      const knee=[step,.49,step*.67+.037];
      b.beamOf(6,[.108*k,.89,0],knee,.173,ink);
      b.beamOf(6,knee,[.178*k,.094,step],.141,ink);
      b.block(1,.178*k,.083,step+.046,.148,.107,.268,C.soot,.141,.215);
      b.block(1,.178*k,.024,step+.046,.149,.047,.265,C.soot);
      b.column(6,.178*k,.16,step,[[.089,-.069],[.094,.079]],9,C.cypress);
    }
    b.column(6,0,.891,0,[[.278,-.283],[.281,-.239],[.187,.05]],13,coat);
    b.column(6,0,.891,0,[[.285,-.245],[.28,-.198]],13,C.red);
  });
  const chest=part(()=>{
    b.column(6,0,0,0,[[.197,-.043],[.171,.085],[.218,.318],[.211,.41],[.12,.486]],13,coat);
    b.column(6,0,.04,0,[[.204,-.046],[.206,.046]],11,C.cypress);
    b.beamOf(6,[-.12,.435,.139],[-.037,.29,.217],.045,C.red);
    b.beamOf(6,[-.037,.29,.217],[.136,.081,.158],.047,C.scarlet);
    b.beamOf(6,[.129,.437,.131],[-.021,.288,.209],.052,C.red);
    b.block(2,-.063,.041,.209,.083,.064,.038,C.brass);
    b.block(1,.162,.032,.168,.122,.136,.084,C.cedar);
    b.block(3,.162,.071,.21,.127,.028,.012,C.iron);
    b.column(6,0,.45,0,[[.141,-.037],[.119,.054]],11,C.red);
    b.beamOf(6,[-.158,.39,.051],[-.296,.141,.123],.147,coat);
    b.beamOf(6,[-.296,.141,.123],[-.209,.092,.305],.127,coat);
    b.block(0,-.191,.103,.322,.087,.105,.117,skin);
  });
  const head=part(()=>{
    b.column(0,0,.04,0,[[.073,-.067],[.076,.046],[.119,.106],[.117,.201],[.079,.27]],11,skin);
    b.column(6,0,.242,0,[[.126,-.056],[.128,.011],[.091,.077],[0,.101]],12,ink);
    b.column(6,0,.232,0,[[.134,-.052],[.131,.007]],12,deck?C.chalk:C.scarlet);
    b.column(6,0,.283,-.068,[[.051,.018],[.061,.074],[.038,.116],[0,.124]],8,ink);
    b.column(1,0,.325,-.068,[[.064,0],[.063,.015]],9,C.gold);
    for(const s of [-1,1]){
      b.block(0,.112*s,.163,.003,.037,.062,.037,skin);
      b.block(6,.047*s,.184,.111,.042,.009,.013,ink);
      b.beamOf(6,[.023*s,.199,.117],[.082*s,.209,.087],.014,ink);
    }
    b.column(0,0,.161,.111,[[.016,-.014],[.019,0],[.004,.036]],5,skin);
    b.block(0,0,.128,.111,.048,.007,.012,C.red);
  });
  const upper=part(()=>{
    b.column(6,0,0,0,[[.093,-.345],[.091,-.072],[.103,.018],[.059,.063]],11,coat);
  });
  const arm=part(()=>{
    b.column(6,0,0,0,[[.071,-.275],[.101,-.06],[.094,.04]],11,coat);
    b.column(6,0,0,0,[[.074,-.261],[.089,-.211]],10,C.red);
    b.block(0,0,-.311,0,.099,.132,.087,skin);
  });
  let cloth;
  const pole=part(()=>{
    b.column(1,0,0,0,[[.021,-.175],[.019,.847]],8,C.cedar);
    b.column(2,0,.835,0,[[.027,-.024],[.037,.011],[.0,.091]],8,C.brass);
    cloth=b.mat.length;
    b.mode=6;
    b.grid(24,16,(u,v)=>[.66*u-.164*(1.-Math.abs(v*2-1))*smoothstep(.67,1,u),.387+.411*v,0],
      (u,v,p,i,j)=>{
        const d=Math.hypot(i-9,j-8);
        return j<2||j>14||i<2||d<2.5||Math.abs(d-5)<.8?0xffc44e:0xc72b17;
      });
  });
  const mesh=b.mesh(material);
  mesh.name=deck?'船艉接旗':'貨廂報信';
  parent.add(mesh);
  const g=mesh.geometry,position=g.attributes.position;
  position.setUsage(T.DynamicDrawUsage);
  g.attributes.normal.setUsage(T.DynamicDrawUsage);
  g.boundingSphere.set(new T.Vector3(x,y+1.392,z),2.61);
  const rot=new T.Euler(),point=new T.Vector3();
  function pose(out,parent,x,y,z,rx,ry,rz){
    out.makeRotationFromEuler(rot.set(rx,ry,rz,'YXZ')).setPosition(x,y,z);
    if(parent)out.premultiply(parent);
  }
  pose(legs,null,x,y,z,0,yaw,0);
  return t=>{
    const u=t-(deck?40.17:32.08);
    const active=smoothstep(-.28,deck?.92:.49,u)*(1.-smoothstep(deck?3.94:1.45,deck?4.79:2.31,u));
    const swing=Math.sin(u*(deck?4.41:6.57));
    const wave=active*swing;
    const face=.23*Math.sin((u-.135)*1.67);
    pose(chest,legs,0,.892,0,.061-.073*active,.047*Math.sin(t)-.15*active,-.046*wave);
    pose(head,chest,0,.463,0,-.074+(deck?.241:-.238)*active,face+.18*wave,.04*wave);
    pose(upper,chest,.176,.398,.032,-.315,.0,.372+1.655*active+.221*wave);
    pose(arm,upper,0,-.312,0,.054,.0,.736+.31*active+.093*wave);
    pose(pole,arm,0,-.315,0,-.115,.0,-1.67-1.636*active-.039*wave);
    for(const {pose:m,start,end} of bones)for(let i=start;i<end;i++){
      point.fromArray(b.xyz,i*3);
      if(i>=cloth){
        const d=point.x/.653;
        point.z=.172*d*Math.sin(7.31*t-4.2*d+2.74*point.y);
        point.x*=.972+.019*Math.cos(6.71*t+7.42*d);
        point.y+=d*(.043*Math.sin(6.24*t-5.16*d)-.121);
      }
      point.applyMatrix4(m);
      position.setXYZ(i,point.x,point.y,point.z);
    }
    position.needsUpdate=true;
    g.computeVertexNormals();
  };
}

export function crate(b,x,y,z,w,h,d,trim=true,c=C.oiled) {
  b.block(1,x,y+h*.5,z,w,h,d,c);
  const e=Math.min(.17,w*.046);
  for(const a of [-.36,.36])b.block(3,x+a*w,y+h*.5,z,e,h+e*.81,d+e*.66,C.iron);
  for(const a of [-.41,.41])b.block(1,x,y+h*(.5+a),z,w+.13,e*.89,d+.15,C.cedar);
  if(trim)for(const s of [-1,1]){
    b.beamOf(1,[x-.32*w,y+.096*h,z+s*d*.5],[x+.32*w,y+.91*h,z+s*d*.5],e,C.cedar);
    b.block(0,x+.172*w,y+.67*h,z+s*(d*.5+.023),e*2.26,e*1.51,.058,C.chalk);
  }
}

// 把多面旗幟縫成一份可變形網格。以弧長積分布面切線，減少橫風吹動時的不自然拉伸。
export function pennants(parent,light,list) {
  const b=new Shop();
  const boards=[];
  for(const [x,y,z,span,height,wind,seed,hue=C.scarlet] of list) {
    const first=b.mat.length;
    const rows=8,n=30;
    b.mode=6;
    b.grid(n,rows,(u,v)=>[span*u,height*(v-.5),0],(u,v,p,i,j)=>{
      if(i===3||i===5||j===1||j===rows-1)return 0xb48345;
      if(j===0||j===rows||i<2)return 0x562324;
      if((Math.abs(i-12)+Math.abs(j-4)*1.6)<3)return 0xc29c68;
      return value(hue,.684+.122*Math.sin(2.62*i+.82*j)+.116*Math.cos(1.612*j));
    });
    boards.push({x,y,z,span,height,wind,seed,first,rows,n});
  }
  const flag=b.mesh(light.solid);flag.name='引風旗';parent.add(flag);
  const geom=flag.geometry,attr=geom.attributes.position;
  attr.setUsage(T.DynamicDrawUsage);
  geom.attributes.normal.setUsage(T.DynamicDrawUsage);
  function flutter(t){
    for(const {x,y,z,span,height,wind,seed,first,rows,n} of boards) {
      for(let j=0;j<=rows;j++){
        const v=j/rows-.5;
        let X=x,Y=y+v*height,Z=z;
        for(let i=0;i<=n;i++){
          const u=i/n,phase=9.2*u-t*4.67+seed+.41*v;
          const yaw=wind+Math.sin(seed+t*1.63)*.117+.535*Math.sin(phase)*u+.103*Math.sin(phase*2.71);
          const tilt=-.063+.157*Math.cos(phase*.62+.99)*u+.088*Math.sin(phase*1.18-v*.515);
          const l=span/n*(1.-.126*(1.-Math.abs(2*v)));
          if(i){
            X+=l*Math.sin(yaw)*Math.cos(tilt);
            Y+=l*Math.sin(tilt)-v*height*.41/n;
            Z+=l*Math.cos(yaw)*Math.cos(tilt);
          }
          attr.setXYZ(first+j*(n+1)+i,X,Y,Z);
        }
      }
    }
    attr.needsUpdate=true;
    geom.computeVertexNormals();geom.computeBoundingSphere();
  }
  flutter(0);return flutter;
}
