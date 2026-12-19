// 瓷環的光先爬過食指，最後縮成一顆火種。失重的雨珠往鏡頭後方移，火種下墜。
import { TAU, frac, S, halo, draw, dot, ramp, lerp, inkLayer } from './ink.js?v=26b90a1fd3ef';
import { hits } from './shots.js?v=26b90a1fd3ef';
import { screen } from './model.js?v=26b90a1fd3ef';
import { shock } from './blades.js?v=26b90a1fd3ef';
const {PI,sin,cos,max}=Math;

function coal(c,art,x,y,w,t,blown=0) {
  if(w<=0)return;
  halo(c,x,y,w*16.3,'255,39,4',.73);
  halo(c,x,y,w*10,'247,76,1',.65,.18,-.18);
  halo(c,x,y,w*4.54,'255,82,8',.88);
  c.save();c.translate(x,y);
  const size=w*.01;
  c.scale(size,size);
  const drift=sin(t*22.71);
  c.rotate(.18*drift-.1*blown);
  for(let i=0;i<12;i++){
    const [u,v,a,b,z]=art.seeds[i+186];
    const k=frac(t*(1.56+1.31*v)+a);
    const X=154*(u-.5),L=118+224*b+94*blown;
    const dX=sin(t*13+z*8);
    c.save();c.translate(X,-36-k*k*L*.7);
    c.rotate(dX*.23);c.scale(.43+.71*(1-k),(.65+z)*sin(k*PI));
    draw(c,`M-29 82 Q-88 12 -6 -53 Q${14+33*dX} -81 ${60*dX} ${-L*.8}
             Q86 -4 29 39 Q36 27 45 -4 Q70 98 -29 82Z`,
        z>.73?'#ffe650':i%3===1?'#ff8122':'#ff3408');
    c.restore();
  }
  const f=37*sin(t*19.74);
  draw(c,`M-72 73 C-138 9 -47 -46 ${-29-f} -171 L-26 -141 Q29 -152 ${22+f} -248
    C99 -147 34 -89 65 -47 L89 -100 Q154 42 49 101 Q-36 134 -72 73Z`,'#ff6c0e');
  draw(c,`M-64 62 Q-118 -11 -32 -114 L-40 -70 Q15 -122 ${26+f*.48} -171
            C64 -111 36 -69 63 -35 Q42 -49 87 -66 Q107 -3 60 76 Q1 131 -64 62Z`,'#ffe44d');
  draw(c,'M-39 61 Q-65 37 -38 -56 L-26 -37 Q-11 -92 17 -106 Q11 -54 33 -21 L52 -39 Q77 63 23 76 Q-18 83 -39 61Z','#fffee9');
  halo(c,0,0,186,'255,183,39',.78);
  c.restore();
  for(let i=0;i<32;i++){
    const [u,v,q,h,z]=art.seeds[i+814];
    const a=frac(t*(.72+q)+u);
    const dx=(v-.5)*(1+8.9*a)*w;
    const dy=-(a+a*a)*w*(1.28+3.91*z)-w*.6;
    const r=(.54+q*q*w*.079)*sin(a*PI);
    if(r>0)dot(c,x+dx,y+dy,r,h>.6?'#fff3b6':'#ff9f17',r*(1+q),dx*.012);
  }
}

export function kindle(c,art,t,{tip,ring}){
  const age=t-hits.spark/60;
  const hot=S(-.28,0,age),travel=S(0,.44,age);
  const [x,y]=ring,[a,b]=tip;
  const X=lerp(x,a,travel),Y=lerp(y,b,travel)+54*sin(travel*PI);
  halo(c,x,y,246,'255,79,0',hot*(1-S(.03,.79,age)));
  halo(c,x,y,618,'255,124,28',hot*(1-S(.05,.32,age)),.025,-.13);
  if(age<0)return;
  if(age<.72)inkLayer(c,wick,ring,tip,travel,age);
  halo(c,X,Y,138,'255,107,7',.89);
  halo(c,X,Y,395,'255,62,7',.86,.052,.11);
  const w=32*S(.25,.834,age);
  coal(c,art,X+w*.36,Y+7+37*S(.79,.95,age),w,t);
}

// 兩道半透明的細線沿指節前進。單獨上墨，避免同一筆的內外邊緣刮到背景。
function wick(c,[x,y],[a,b],travel,age){
  c.globalAlpha=1-S(.31,.72,age);
  const p=new Path2D();
  for(let j=0;j<=56;j++){
    const q=travel*j/56;
    const X=lerp(x,a,q),Y=lerp(y,b,q)+56*sin(q*PI)+2.31*sin(19*q);
    if(j)p.lineTo(X,Y);else p.moveTo(X,Y);
  }
  draw(c,p,null,'#ff4213',13);
  draw(c,p,null,'#ffeb77',5.8);
}

export function descend(c,art,cam,t) {
  const k=ramp(39.75,41,t),age=t-41;
  const [endX,endY]=screen(cam,.319,.02,0);
  const contact=S(.52,1,k);
  const x=lerp(1183-194*S(0,.55,k)+13*sin(k*7),endX,contact);
  const y=lerp(659+85*k*k+11*sin(3.4*k),endY,k**3);
  if(age<0) {
    const r=32+20*S(0,.23,k)+12*sin(k*PI)-31*k**4;
    if(k>.72){
      const d=330*(1-S(.72,1,k));
      const a=S(.72,1,k);
      halo(c,x,endY+d,315,'255,66,4',a*.82,.48);
      halo(c,x,endY+d,180,'255,151,0',a,.068);
    }
    coal(c,art,x,y,r,t,k);
  }else{
    const k=age/.5;
    const radius=(age+.029)**.76*2181;
    halo(c,endX,endY,1162,'250,36,3',.53+.13*sin(age*44),.62);
    halo(c,endX,endY,881,'255,148,8',.91,.247);
    halo(c,endX,endY,461,'255,232,169',.91,.32);
    shock(c,art,endX,endY,k,.53,-.025,.25);
    c.save();c.translate(endX,endY);c.rotate(-.023);
    const white='#fffbc5';
    for(let i=0;i<11;i++){
      const [u,q,z,v]=art.seeds[i+323];
      c.beginPath();c.ellipse(0,0,radius*(1+u*.24),radius*(1+u*.21)*.19,0,TAU*z,TAU*z+q*5);
      c.strokeStyle=i%2?white:'#ff6d0a';c.lineWidth=1+v*7;c.stroke();
    }
    // 水冠。外圍拉伸成橙白的細絲，尾端落回水中。
    for(let i=0;i<139;i++){
      const [a,b,q,w,v]=art.seeds[i+956];
      const d=cos(TAU*a),f=sin(TAU*a);
      const h=(.21+b*b)*620*max(0,k*2.3-k*k*3.3+q*.12);
      const X0=radius*.66*d,Y0=radius*.139*f,X1=X0*(1+w*.53),Y1=Y0-h;
      const size=13*v*(1-S(.13,.83,k));
      const path=new Path2D();
      path.moveTo(X0-4*size,Y0);
      path.quadraticCurveTo(X0+size,Y0-9,X1,Y1);
      path.quadraticCurveTo(X0+2*size,Y0-4,X0+6*size,Y0);
      draw(c,path,i%2?'#ffca54c3':'#fffbd2dc');
      const X=X0*(.31+q)+k*884*d,Y=Y0-h-120*k*v;
      const r=(2+7*w*w)*(1-S(.31,1,k));
      dot(c,X,Y,r,white,2*r,d*.57);
    }
    c.restore();
    const pulse=1-S(.012,.138,age);
    halo(c,endX,endY,1762,'255,230,177',pulse,.073);
    halo(c,endX,endY,836,'255,233,191',pulse*.68);
  }
}
