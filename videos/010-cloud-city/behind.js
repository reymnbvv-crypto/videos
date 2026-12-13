// 預覽沿用同一個 WebGL context。航跡、取景框和速度圖都讀取正片的絕對時間。
import { THREE as T, disposeObject3D } from '../../engine/three.js';
import { flight, length, pilot } from './flight.js?v=cf48d3437245';
import { tide, ridges, mills, viaduct, wards, voyage, isles } from './layout.js?v=cf48d3437245';
import { capitals } from './highlands.js?v=cf48d3437245';
import { chapters } from './shots.js?v=cf48d3437245';
import { makeBoard } from './storyboard.js?v=cf48d3437245';

export const study={
  modes:{film:'成片',board:'分鏡',split:'左右比對',wire:'線框',clay:'素模',camera:'航線與速度'},
  layers:{town:'山城街屋',grove:'松林',wheels:'轉輪',ships:'飛艇',birds:'鶴群',
    water:'水與蒸汽',shadows:'投影',mist:'山霧',glass:'鏡頭效果'},
  hints:{
    board:'看同一秒的比例分鏡。鏡頭連續飛行，全片分成十段方便跳轉。',
    film:'關閉街屋或飛艇，看看留下的山峰有多高。固定物的投影可以另外關閉。',
    clay:'輪軸、岩壁和船體改用同一種素色材質。水和天空仍保留原色。',
    camera:'轉動觀察方向。金色框是相機的視野，青線是每秒取樣的航跡。高度從河面算起。',
    wire:'近處的線是模型三角面的邊。暫時隱去水霧和樹葉，方便看清機件。',
  },
  marks:[
    [3.68,'松梢露出瀑布'],[6.85,'飛過鶴群'],[10.1,'第一次收速'],[13.667,'掠過水輪'],
    [16.083,'山城展開'],[19.85,'列車鳴笛'],[21.24,'兩輛纜車交會'],[25.45,'橋洞下的紅帆'],[27.85,'渡槽下方'],
    [29.45,'轉入爬升'],[31.1,'上游輪機'],[33.0833,'貨廂報信'],[34.15,'升降軌道'],[37.8,'躍出雲港'],
    [40.75,'艇尾近景'],[42.3,'船艉回旗'],[44.53,'引風旗'],[50.4,'雲上群島'],[52.62,'子午儀與道觀'],[53.33,'遠城與船隊']
  ],
};

const tau=2*Math.PI;
const cream='#fff5dc',brass='#ffc674',teal='#69e0cf',water='#82abb4',ink='#091d27';
const label=(c,text,x,y,size,tint=cream,mono=false,align='left')=>{
  c.fillStyle=tint;
  c.textAlign=align;
  c.font='600 '+size+'px '+(mono?'"JetBrains Mono", monospace':'"Noto Sans TC", sans-serif');
  c.fillText(text,x,y);
};
function dot(c,[x,y],r,tint){
  c.fillStyle=tint;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function line(c,pts,tint,w=2,fill=null) {
  c.beginPath();
  for(const p of pts)c.lineTo(...p);
  if(fill){
    c.closePath();c.fillStyle=fill;c.fill();
  }
  if(w){c.strokeStyle=tint;c.lineWidth=w;c.stroke();}
}
function ring(n,point){
  return Array.from({length:n+1},(_,i)=>point(tau*i/n));
}
const track=Array.from({length:6*length+1},(_,i)=>flight(i/6));

function chart(c,t,pose){
  const at=s=>111+1742*s/length;
  const height=v=>986-v*1.85;
  const graph=track.map(({speed},i)=>[at(i/6),height(speed)]);
  const x=at(t),y=height(pose.speed);
  const wash=c.createLinearGradient(0,822,0,986);
  wash.addColorStop(0,'#57c5b053');wash.addColorStop(1,'#57c5b004');
  line(c,[[at(0),986],...graph,[at(length),986]],null,0,wash);
  for(const v of [0,40,80]){
    const h=height(v);
    label(c,v,86,h+9,26,water,true,'right');
    line(c,[[111,h],[1853,h]],'#5f96a868',1.6);
  }
  for(let s=0;s<=length;s+=6){
    const b=at(s);
    line(c,[[b,827],[b,996]],'#5f96a83f',1.5);
    label(c,s+'s',b,1034,26,water,true,'center');
  }
  line(c,graph,'#77a7b4',5);
  line(c,[...graph.slice(0,Math.ceil(t*6)),[x,y]],teal,6);
  line(c,[[x,820],[x,986]],brass,3.5);
  dot(c,[x,y],15,ink);dot(c,[x,y],9,brass);
  label(c,'飛行速度',51,788,34);
  label(c,'m/s',224,788,30,water,true);
  label(c,t.toFixed(2)+' s',1853,788,34,brass,true,'right');
}

// 地標輪廓採用配置圖的座標，山體省略風化細節，避免遠側航線被擋住。
function survey(c,t,eye,orbit){
  const az=orbit*tau/360,tilt=.51;
  const s=Math.sin(az),q=Math.cos(az),h=Math.sin(tilt),b=Math.cos(tilt);
  const project=({x,y,z})=>[x*q+z*s,(z*q-x*s)*h-b*y];
  const bounds=track.map(project);
  const corners=(cam)=>{
    const size=133*Math.tan(cam.fov*Math.PI/360);
    return [[-1,1],[1,1],[1,-1],[-1,-1]].map(([x,y])=>
      new T.Vector3(x*size*cam.aspect,y*size,-133).applyMatrix4(cam.matrixWorld));
  };
  // 把所有時刻的取景框都算進固定範圍，尾段抬頭仍能看到畫框頂邊。
  const guide=eye.clone(),extent=bounds.slice();
  for(let i=0;i<=length*2;i++){
    pilot(guide,i/2);extent.push(...corners(guide).map(project));
  }
  const xs=extent.map(p=>p[0]),ys=extent.map(p=>p[1]);
  const lo=Math.min(...xs),hi=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  const scale=Math.min(1063/(hi-lo),524/(bottom-top),.9);
  const fit=([u,v])=>[615+(u-(lo+hi)*.5)*scale,416+(v-(top+bottom)*.5)*scale];
  const p=v=>fit(project(v)),xy=(x,y,z)=>p({x,y,z});
  const base=({x,z})=>xy(x,tide,z);
  const ringAt=(x,y,z,rx,rz)=>ring(32,a=>xy(x+rx*Math.cos(a),y,z+rz*Math.sin(a)));
  c.save();
  c.beginPath();c.roundRect(50,124,1130,584,24);c.clip();
  const gradient=c.createLinearGradient(0,124,0,708);
  gradient.addColorStop(0,'#143c49');gradient.addColorStop(1,'#0c2b38');
  c.fillStyle=gradient;c.fillRect(50,124,1130,584);
  for(let i=-3400;i<=3400;i+=100){
    const tint=i%500?'#52869a26':'#629cb441';
    line(c,[xy(i,tide,-4050),xy(i,tide,2570)],tint,1.4);
    line(c,[xy(-3500,tide,i),xy(3500,tide,i)],tint,1.4);
  }
  for(const [x,y,z,rx,rz,k] of ridges.slice(0,39)){
    for(let j=0;j<=5;j++){
      const u=j/5, r=1-(1-k)*Math.pow(u,.78);
      line(c,ringAt(x,tide+u*(y-tide),z,rx*r,rz*r),'#79c5b426',1.7);
    }
  }
  for(const [x,z,y,rx,rz] of wards){
    for(let j=1;j<=3;j++){
      const u=j/3,r=1-.79*u;
      line(c,ringAt(x,y*u,z,rx*r,rz*r),'#eebd763e',1.6);
    }
    line(c,[xy(x,y,z),xy(x,y+49,z)],'#eebd767a',3.4);
  }
  for(const [x,y,z,a,w,d,,drop,,tower] of capitals){
    const s=Math.sin(a),k=Math.cos(a);
    for(const t of [0,.47,1]){
      const wall=ring(24,u=>{
        const v=d*(t+.129*Math.sin(u)),p=w*.47*Math.cos(u);
        return xy(x+k*p+s*v,y-drop*t-.29*Math.abs(p),z-s*p+k*v);
      });
      line(c,wall,'#eebd7645',1.6);
    }
    line(c,[xy(x,y,z),xy(x,y+tower,z)],'#eebd7688',3.4);
  }
  for(const [x,y,z,r,d] of isles){
    line(c,ringAt(x,y,z,r,r),'#b3b0a577');
    line(c,[xy(x-r,y,z),xy(x,y-d,z),xy(x+r,y,z)],'#b3b0a577');
  }
  for(const [x,y,z,r,a] of mills){
    line(c,ring(32,v=>xy(x+r*Math.cos(v)*Math.cos(a),y+r*Math.sin(v),z-r*Math.cos(v)*Math.sin(a))),'#f8b875a1',2.6);
    dot(c,xy(x,y,z),3.3,'#dab690');
  }
  const {x,z,cap,span}=viaduct;
  for(let i=-2.5;i<=2.5;i++){
    line(c,[xy(x+i*span,tide,z),xy(x+i*span,cap,z)],'#deba8aaa',3.5);
  }
  line(c,[xy(x-2.5*span,cap,z),xy(x+2.5*span,cap,z)],'#deba8aaa',4.5);
  const [ax,ay,az0,yaw]=voyage(0,t);
  line(c,ring(26,a=>xy(ax+75*Math.sin(yaw)*Math.cos(a),ay+22*Math.sin(a),az0+75*Math.cos(a)*Math.cos(yaw))),'#dd9d74ab',2,'#b7785066');
  c.setLineDash([7,9]);line(c,track.map(base),'#67c4c283',2.5);c.setLineDash([]);
  for(let j=0;j<track.length;j+=12)line(c,[p(track[j]),base(track[j])],'#78ead350',1.6);
  const path=bounds.map(fit);
  line(c,path,'#061e2ccb',12);line(c,path,'#6a97a9',6);
  const tip=p(eye.position);
  line(c,[...path.slice(0,Math.ceil(t*6)),tip],teal,7);
  for(let j=0;j<path.length;j+=6)dot(c,path[j],j%36?3.2:6,j<=t*6?'#c3fff2':'#ccdae1');
  const frame=corners(eye).map(p);
  for(const pt of frame)line(c,[pt,tip],'#ffc674aa',2.3);
  line(c,[tip,p(new T.Vector3(0,0,-133).applyMatrix4(eye.matrixWorld))],brass,3);
  line(c,frame,'#ffca7eb0',2.5,'#dfa96728');line(c,frame.slice(0,2),brass,5);
  line(c,[tip,base(eye.position)],'#ffdd9cbd',2.7);
  dot(c,tip,17,ink);dot(c,tip,12,brass);dot(c,tip,6,cream);
  c.restore();
}

function diagram(c,t,stage,orbit,paint){
  const shot=chapters.findLast(s=>s.start<=t);
  const pose=flight(t);
  c.save();
  c.fillStyle=ink;c.fillRect(0,0,1920,1080);
  c.lineJoin=c.lineCap='round';
  label(c,String(chapters.indexOf(shot)+1).padStart(2,'0'),53,84,43,teal,true);
  label(c,shot.title,142,84,44);
  label(c,'航跡每點相隔一秒',1177,82,28,water,false,'right');
  label(c,shot.lens,1236,82,36,brass);
  label(c,'觀察角 '+orbit+'°',1868,82,28,water,false,'right');
  c.save();c.translate(1231,124);c.scale(640/1920,640/1920);
  paint(c,t,stage);
  c.restore();
  survey(c,t,stage.layer.camera,orbit);
  const entries=[
    ['速率',pose.speed.toFixed(1)+' m/s'],['航程',Math.round(pose.distance)+' m'],
    ['離水面',Math.round(pose.y-tide)+' m'],['俯仰角',pose.pitch.toFixed(1)+'°'],
    ['垂直視角',pose.fov.toFixed(1)+'°'],['滾轉角',(Math.abs(pose.bank)<.05?0:pose.bank).toFixed(1)+'°']
  ];
  for(const [i,[key,value]] of entries.entries()){
    const x=1231+(i%2)*347,y=545+Math.floor(i/2)*71;
    label(c,key,x,y,29,water);
    label(c,value,x+293,y,32,i?cream:teal,true,'right');
  }
  line(c,[[51,738],[1870,738]],'#6395a977',2);
  chart(c,t,pose);
  c.restore();
}

function wirePass(env){
  // 先寫入深度，再畫三角形邊，以免整座城背面的密集線條疊在一起。
  const solid=new T.MeshBasicMaterial({color:0x0c2634,side:T.DoubleSide,toneMapped:false,
    polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  const edges=new T.ShaderMaterial({
    wireframe:true,depthWrite:false,
    vertexShader:`varying float z;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        z=-pos.z;gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`varying float z;
      void main(){
        vec3 line=mix(vec3(.94,.72,.44),vec3(.36,.83,.76),smoothstep(0.,128.,z));
        gl_FragColor=vec4(mix(line,vec3(.073,.21,.26),smoothstep(4.,403.,z)),1.);
      }`
  });
  const blue=new T.Color(0x081a26);
  env.onDispose(()=>{solid.dispose();edges.dispose();});
  return (renderer,scene,camera)=>{
    const {background,overrideMaterial}=scene;
    const clear=renderer.autoClear;
    try{
      scene.background=blue;scene.overrideMaterial=solid;
      renderer.render(scene,camera);
      renderer.autoClear=false;scene.background=null;scene.overrideMaterial=edges;
      renderer.render(scene,camera);
    } finally {
      renderer.autoClear=clear;scene.background=background;scene.overrideMaterial=overrideMaterial;
    }
  };
}

function plan(layer,env){
  const scene=new T.Scene();
  const board=makeBoard(scene),camera=layer.camera.clone();
  env.onDispose(()=>disposeObject3D(scene));
  return (ctx,t)=>{
    board.paint(t,camera);
    layer.draw(ctx,renderer=>{
      const saved=renderer.toneMappingExposure;
      try{
        renderer.toneMappingExposure=1.12;
        renderer.render(scene,camera);
      }finally{renderer.toneMappingExposure=saved;}
    });
  };
}

function splitView(ctx,x,story,t){
  ctx.save();
  ctx.beginPath();ctx.rect(0,0,x,1080);ctx.clip();
  story(ctx,t);
  ctx.restore();
  line(ctx,[[x,0],[x,1080]],cream,4.5);
  const badge=(value,x,tint)=>{
    ctx.fillStyle='#071a24df';ctx.beginPath();ctx.roundRect(x,42,146,62,12);ctx.fill();
    label(ctx,value,x+73,86,33,tint,false,'center');
  };
  if(x>207)badge('分鏡',44,teal);
  if(x<1713)badge('成片',1730,brass);
}

export function showStudy(ctx,t,env,stage,paint) {
  const {mode,hidden={},split=.5,orbit=-52}=env.study;
  const {layer,light,water,grove,ships,mills,birds,town}=stage;
  const board=()=>stage.story??=plan(layer,env);
  if(mode==='board')return board()(ctx,t);
  const wire=mode==='wire';
  const gone=[];
  const omit=(key,...parts)=>{
    if(hidden[key]||wire&&['water','grove','sky'].includes(key)){
      for(const part of parts)if(part.visible){part.visible=false;gone.push(part);}
    }
  };
  const {clay,lightOn,mistOn,lampStrength}=light.uniforms;
  try{
    omit('town',town.city,town.clock.moving,stage.islands.rings,stage.line.moving);
    omit('wheels',mills.wheels);
    omit('ships',ships.fleetRoot,ships.trails);
    omit('birds',birds.flock);
    omit('grove',grove.trees,...grove.trunks);
    omit('water',water.all);
    omit('sky',light.sky);
    clay.value=mode==='clay'?1:0;
    lightOn.value=hidden.shadows?0:1;
    lampStrength.value=hidden.town?0:1;
    mistOn.value=hidden.mist?0:1;
    if(mode==='camera')return diagram(ctx,t,stage,orbit,paint);
    if(wire){
      stage.advance(t);
      return layer.draw(ctx,stage.edges??=wirePass(env));
    }
    paint(ctx,t,stage);
    if(mode==='split')splitView(ctx,1920*T.MathUtils.clamp(split,0,1),board(),t);
  }finally{
    for(const part of gone)part.visible=true;
    clay.value=0;lightOn.value=mistOn.value=lampStrength.value=1;
  }
}
