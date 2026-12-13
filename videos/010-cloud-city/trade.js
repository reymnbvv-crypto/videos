// 隨船、貨架與港台移動的工人，足底為各自的局部原點。身高約 1.7 公尺。
import { smoothstep } from '../../engine/core.js';
import { THREE as T } from '../../engine/three.js';
import { value } from './masonry.js?v=56b5e6153531';
import { Shop, colors as C } from './architecture.js?v=56b5e6153531';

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

// 與逐格的布面檢查共用同一張裁片。
export function signalCut(u,v){
  return [1.167*u-.243*(1.-Math.abs(v*2-1))*smoothstep(.61,1,u),.41+.793*v,0];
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
    b.column(1,0,0,0,[[.028,-.21],[.024,1.264]],8,C.cedar);
    b.column(2,0,1.251,0,[[.036,-.042],[.053,.012],[.0,.117]],8,C.brass);
    cloth=b.mat.length;
    b.mode=6;
    b.grid(24,16,signalCut,
      (u,v,p,i,j)=>{
        const d=Math.hypot(i-9,j-8);
        const seam=j<2||j>14||i<2;
        if(deck)return d<3.76||seam?0xffefaa:0xe9190a;
        return d<2.88||Math.abs(d-5.43)<.87||seam?0xffdf88:0xe82d0e;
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
    // 從旗桿逐列沿經線積分。燕尾兩端按各自的裁片長度延伸，末端的反摺不會拉長布料。
    const breeze=.167*Math.sin(2.37*t+.9);
    let last=0,px=0,py=0,pz=0;
    for(const {pose:m,start,end} of bones)for(let i=start;i<end;i++){
      point.fromArray(b.xyz,i*3);
      if(i>=cloth){
        if((i-cloth)%25===0)last=px=py=pz=0;
        const dx=point.x-last,u=(point.x+last)/2.334;
        last=point.x;
        const angle=breeze+(.276+.422*u)*Math.sin(7.31*t-5.39*u+.11*point.y)
          +.143*u*Math.cos(10.17*t-8.86*u);
        const drop=.017+.012*Math.cos(7.31*t-4.63*u);
        px+=dx*Math.cos(angle)*Math.cos(drop);
        py-=dx*Math.sin(drop);
        pz+=dx*Math.sin(angle)*Math.cos(drop);
        point.set(px,point.y+py,pz);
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
  // 離線音效取迎風面末端的實際位移，避免另設一個布料時鐘。
  flutter.tip=(k,p)=>{
    const {first,rows,n}=boards[k];
    return p.fromBufferAttribute(attr,first+rows/2*(n+1)+n);
  };
  flutter(0);return flutter;
}

// 雲港岸側往返的腳夫。每步前半足底鎖在棧板上，後半以平滑的弧線提起。
// 在局部空間解膝角，以固定腿長接到腳踝。逆向拖動和超取樣共用相同姿態。
export function porters(parent,light,fine) {
  const troupe=new T.Group();troupe.name='埠頭行人';parent.add(troupe);
  const jobs=[];
  for(const dir of [-1,1])for(let i=0;i<6;i++){
    if(!fine&&i%2)continue;
    const b=new Shop(),bones=[];
    function part(draw){
      const start=b.mat.length,pose=new T.Matrix4();
      draw();bones.push({pose,start,end:b.mat.length});
      return pose;
    }
    const skin=0xa56040,ink=0x242c34;
    const coat=[C.turquoise,C.chalk,C.scarlet,C.cloud,0x455f78,C.red][(i+dir+1)%6];
    const pack=(i+dir+1)%3===0;
    const torso=part(()=>{
      b.column(6,0,0,0,[[.247,-.127],[.178,.102],[.221,.372],[.189,.45],[.118,.53]],9,coat);
      b.column(6,0,0,0,[[.218,.023],[.212,.114]],9,C.cypress);
      b.beamOf(6,[-.151,.456,.091],[.082,.113,.203],.057,pack?C.oiled:C.red);
      b.column(0,0,.563,.045,[[.079,-.069],[.087,.042],[.119,.088],[.128,.201],[.076,.277]],9,skin);
      b.column(6,0,.738,-.012,[[.131,-.049],[.145,.03],[.08,.119],[0,.136]],9,ink);
      if(i%3!==2){
        b.column(1,0,.759,0,[[.018,-.048],[.345,.004],[.345,.037],[.071,.187],[0,.197]],12,0xc89053);
      }else{
        b.column(6,0,.74,0,[[.141,-.027],[.147,.017]],10,C.chalk);
      }
      if(pack){
        b.column(1,0,.047,-.364,[[.173,-.113],[.241,.391],[.253,.422],[.212,.443],[0,.43]],9,C.oiled);
        for(const q of [0,.357])b.column(6,0,.047,-.364,[[.19+.177*q,q],[.198+.177*q,q+.044]],9,C.black);
        for(const s of [-1,1])b.beamOf(1,[s*.136,.353,-.36],[s*.183,.478,.059],.065,C.cedar);
      }
    });
    const legs=[-1,1].map(s=>{
      const thigh=part(()=>b.column(6,0,0,0,[[.088,-.477],[.125,-.041],[.111,.004]],8,ink));
      const calf=part(()=>{
        b.column(6,0,0,0,[[.061,-.441],[.092,-.184],[.088,.031]],8,ink);
        b.column(6,0,0,0,[[.069,-.395],[.088,-.222]],8,C.cypress);
      });
      const foot=part(()=>{
        b.block(1,0,-.043,.049,.162,.094,.282,C.soot,.141,.252);
        b.block(6,0,.01,0,.134,.087,.146,C.soot);
      });
      const sleeve=part(()=>{
        b.beamOf(6,[0,0,0],[s*.059,-.318,.011],.167,coat);
        b.beamOf(6,[s*.059,-.318,.011],[s*.074,-.55,.147],.139,coat);
        b.block(0,s*.074,-.567,.162,.102,.142,.125,skin);
      });
      return {s,thigh,calf,foot,sleeve};
    });
    const m=b.mesh(light.solid),g=m.geometry,p=g.attributes.position,n=g.attributes.normal;
    m.name='岸上腳夫';troupe.add(m);
    p.setUsage(T.DynamicDrawUsage);n.setUsage(T.DynamicDrawUsage);
    const normal=n.array.slice(),v=new T.Vector3();
    g.boundingSphere.set(new T.Vector3(0,.94,0),1.24);
    const speed=1.049+.071*Math.sin(6.178+2.685*i+dir);
    const z0=-1374+21.166*i+(dir>0?0:9.41)+2.473*Math.sin(i*3.846);
    const rate=.921+.038*Math.cos(1.67*i+dir);
    const stride=speed/rate;
    m.rotation.y=dir>0?0:Math.PI;
    m.position.set(dir>0?303.561:305.292,.091+282,z0);
    jobs.push(t=>{
      const phase=rate*t+.236*i+.29*dir;
      const bob=Math.sin(2*Math.PI*phase);
      const y=.861-.024*Math.cos(4*Math.PI*(phase-.036));
      m.position.z=z0+dir*speed*(t-27);
      torso.makeRotationX((pack?.131:.052)+.012*Math.cos(4*Math.PI*phase))
           .setPosition(.032*bob,y,0);
      for(const {s,thigh,calf,foot,sleeve} of legs){
        const cycle=phase+(s===1?.5:0),u=cycle-Math.floor(cycle);
        const z=stride*(.286-u+smoothstep(.572,1,u));
        const lift=.149*Math.sin(Math.PI*Math.max(0,(u-.572)/.428))**2;
        const down=y-.09-lift,alpha=Math.acos(Math.min(1,Math.hypot(down,z)/.886));
        const tilt=-Math.atan2(z,down),a=tilt-alpha;
        const x=.122*s;
        thigh.makeRotationX(a).setPosition(x,y,0);
        calf.makeRotationX(tilt+alpha).setPosition(x,y-.443*Math.cos(a),-.443*Math.sin(a));
        foot.makeTranslation(x,.09+lift,z);
        sleeve.makeRotationX(.347*Math.cos(2*Math.PI*u-.258)).setPosition(.182*s,.419,0).premultiply(torso);
      }
      for(const {pose,start,end} of bones)for(let j=start;j<end;j++){
        v.fromArray(b.xyz,j*3).applyMatrix4(pose);p.setXYZ(j,v.x,v.y,v.z);
        v.fromArray(normal,j*3).transformDirection(pose);n.setXYZ(j,v.x,v.y,v.z);
      }
      p.needsUpdate=n.needsUpdate=true;
    });
  }
  return t=>{for(const animate of jobs)animate(t)};
}
