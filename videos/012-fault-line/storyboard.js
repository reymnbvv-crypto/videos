// 12 fps 色塊初剪。以紅燈位置、物體進出方向與留白排定鏡頭。
import { createPRNG, smoothstep as ease, clamp } from '../../engine/core.js';
import { drawThemeBackground, getTheme } from '../../engine/themes.js';
import { hits, shots, shotAt } from './shots.js?v=184ad8dc1337';

export const chapters = shots;
export function setup() {
  const rnd = createPRNG(1207);
  return { theme: getTheme('cinema-dark'), points: Array.from({length: 180}, () => [rnd(), rnd(), rnd()]) };
}

const { PI, sin, cos, abs } = Math;
const ink = '#0b1421', lead = '#2c4860', blue = '#72acc2', pale = '#cff5ea', red = '#ff4741', heat = '#ffb329';
export function render(c, seconds, env, state) {
  const t = Math.min(52, Math.floor(seconds * 12 + 1e-5) / 12);
  const shot = shotAt(t), u = (t - shot.start) / (shot.end - shot.start);
  const { id } = shot, a = ease(0, 1, u);
  const at = (b, d) => ease(b, d, t);
  const fire = t >= 41 && t < 48;
  const realm = t >= 32 && t < 48;
  const fault = Math.abs(t - hits.fault / 60) < .04;
  const sky = fault ? pale : fire ? '#f47935' : realm ? '#b72e40' : blue;
  const edge = fire ? heat : pale;
  const { points } = state;
  drawThemeBackground(c, env.width, env.height, state.theme, t);
  c.save();
  c.scale(2, 2);
  c.lineJoin = 'round';
  const rect = (x,y,w,h,col) => { c.fillStyle=col; c.fillRect(x,y,w,h); };
  function pen(fill, stroke, width = 2) {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
  }
  function oval(x,y,w,h,col,stroke,width) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,PI*2); pen(col,stroke,width);
  }
  function path(xy,col,stroke,width) {
    c.beginPath(); c.moveTo(xy[0],xy[1]);
    for (let i=2; i<xy.length; i+=2) c.lineTo(xy[i],xy[i+1]);
    if (col) c.closePath();
    pen(col,stroke,width);
  }
  const line = (xy,col,w=2) => path(xy,null,col,w);
  function group(x,y,k,angle,draw) {
    c.save(); c.translate(x,y); c.rotate(angle); c.scale(k,k); draw(); c.restore();
  }
  function town(shift, base, size, tone, lamp) {
    for (let i=0; i<36; i++) {
      const [p,q,r] = points[i], x = (60*i+shift+2200)%2160-400;
      const h = size*(.12+.87*p), w = 24+q*64;
      rect(x,base-h,w,h+184,tone);
      rect(x+12,base-h-9, .36*w,10,tone);
      if (r>.5) line([x+16,base-h-7,x+16,base-h-32],tone);
      for(let j=0;j<6;j++) if (points[i+j][2]>.45) rect(x+4,base-h+j*h/7+3,w*(j%2?.2:.6),2,lamp);
    }
  }
  function city() {
    town(-4*t,375,248,realm ? '#682539' : '#476a80',sky);
    town(-10*t,510,288,lead,pale);
    rect(-200,510,1400,330,ink);
  }
  function figure(x,y,k) {
    group(x,y,k,0,()=>{
      for(const s of [-1,1]) path([0,-65,s*23,-75,s*31,-3,s*41,0,s*14,0],ink);
      path([-7,-132,19,-132,50,-102,46,-71,76,-44+sin(t*5)*13,2,-20,-52,-38,-37,-87,-44,-99],ink,edge);
      path([-27,-114, -21,-152, -4,-173,17,-158,29,-122,16,-104],ink,edge);
      line([-35,-102,-16,-93,26,-102,44,-88],lead,6);
      line([2,-85,-7,-29],red,3);
    });
  }
  function hand(spark) {
    group(472,246,1+u*.12,id==='turn' ? a*.98-.7 : .12,()=>{
      const tap=id==='knock' ? at(.36,1.25)-at(1.25,1.56) : a;
      path([-580,10,-160,-60,29,-41,210,-74,276,-59,277,-39,72,8,10,136,-164,124,-540,260],ink,edge,4);
      for(let i=2;i>=0;i--) group(-34,32+i*38,1-i*.08,.16+i*.16,()=>{
        path([-40,-28,105,-31,158,45,133,64,70,15,-14,27],ink,lead,4);
      });
      path([40,-53,68,-61,75,13,45,16],pale);
      group(-123,15,1,.7*tap,()=>path([-60,-14,9,-88,79,-159,124,-142,93,-96,43,-29,53,14],ink,edge,4));
      if(spark) oval(268,-41,24*at(38.7,39.5),28*at(38.7,39.5),heat,pale);
    });
  }
  function light(x,y) {
    oval(x,y,24,24,'#fb514437'); oval(x,y,9,9,red); oval(x,y,3,3,'#fff');
  }
  function tower() {
    rect(395,190,175,500,ink);
    rect(410,156,144,43,ink);
    rect(475,108,10,59,ink);
    for(let i=0;i<21;i++) rect(405,207+i*19,146,4,i%4 ? lead : blue);
    light(480,111);
  }
  function split() {
    const d=at(28,31.97);
    const y=394-45*d;
    for(const s of [1,-1]){
      c.save(); path([0,y,960,y-220,960,300+640*s,0,300+640*s],ink);
      c.clip(); rect(0,0,960,540,sky);
      group(s*(fault ? 31 : d*66),-s*4*d,1,0,()=>{city(); tower();});
      c.restore();
    }
    if(t>=hits.fault/60) line([0,y,960,y-220],fault?ink:fire?heat:pale,fault?18:fire?17:3);
    if(d>0) path([0,y,960,y-220,700,y-160-22*d,290,y-70-51*d],realm?red:ink);
  }
  function plaza() {
    c.save();
    c.translate(480,210); c.rotate(PI); c.translate(-480,-210);
    town(14*t,466,173+at(33,44)*100,ink,red);
    c.restore();
    rect(0,348,960,250,ink);
    for(let i=0;i<13;i++){
      const k=at(32.9+i*.45,34.3+i*.71);
      if(!k) break;
      const w=(342-i*21)*k, y=368-i*19*k;
      path([480-w,y,480,y-9,480+w,y,480,y+25],ink,fire?heat:red,4);
    }
    for(let i=0;i<38;i++) {
      const [x,y,k]=points[i];
      group(960*x,385-(y+.16*t)%1*335,k,.6*t+i,()=>path([-8,0,4,-23,9,21],pale));
    }
    for(let i=1;i<8;i++) oval(480,409,38*i+25*u,6*i+5*u,null,realm?red:lead);
    figure(480,444,.68);
  }
  rect(-10,-10,980,560,sky);
  if (['knock','turn','pluck','kindle'].includes(id)) {
    if(realm) plaza(); else city();
    hand(id==='kindle');
  } else if (id==='mirror'||id==='echo'||id==='shard') {
    city();
    if(id==='echo') figure(948-260*u,495,1.3);
    group(480,268, id==='shard' ? .32+1.02*a : .86+ .12*(id==='echo'?1-a:a),id==='shard'? (1-a)*1.6:0,()=>{
      if(id!=='shard'){
        rect(-14,241,28,175,ink);
        oval(0,0,256,256,null,ink,16); oval(0,0,242,242,null,red,9);
      }
      for (let i=0;i<2;i++) {
        const slip = i*(id==='shard'?0:at(1.83,2.5)*.05+at(3,4.6)*.16);
        c.save(); c.translate(625*slip,192*slip);
        const low = id==='echo'? 40 : -151;
        if(i&&id==='echo'){ c.restore(); continue; }
        path([-320,low+59,320,low-59,320,i?325:-354,-320,i?359:-374],null);
        c.clip();
        if(id==='shard') path([-290,-160,38,-250,390,-54,104,287,-201,140],blue,pale);
        else oval(0,0,234,234,blue,pale,4);
        c.clip();
        group(-480,-262+(id==='echo'?a*250:0),1,0,()=>{city();tower();});
        c.restore();
      }
    });
  } else if(id==='awning') {
    group(194-164*a,100,1,-.08,()=>{
      city(); rect(72,50,625,300,'#ebffff4e');
      for(let i=0;i<6;i++) rect(72+i*125,49,6,310,ink);
      const shift=at(5.8,7.35);
      group(119*shift,74*shift,1,.25*shift,()=>path([0,38,612,-33,765,0,115,87],ink,pale,4));
      if(shift>0) line([45,285,786,42],pale,4);
    });
  } else if(id==='tank') {
    city();
    group(480,217,1+u*.24,-.14,()=>{
      const d=at(8.64,11.2);
      for(let i of [-136,116]) rect(i,100,22,300,ink);
      rect(-182,0,364,139,ink); oval(0,139,182,39,ink);
      group(-115*d,-68*d,1,-.34*d,()=>{
        rect(-182,-122,364,124,ink);
        oval(0,-122,182,39,lead,ink,3); oval(0,0,182,30,ink,pale,4);
      });
      for(const [p,q,r] of points) {
        const x=(p-.5)*364;
        if(d>0) line([x,0,x+Math.sign(x)*r*80*d,420*d*q],r<.6 ? pale : blue,6);
      }
    });
  } else if(id==='run'||id==='rails') {
    city();
    group(480,158-115*a,1,.23-.36*a,()=>{
      path([0,0,810,610,-810,610],ink);
      for(const j of [-1,1]) {
        line([0,0,j*740,590],edge,10);
        for(let i=0;i<13;i++) {
          const z=((i/13+u)%1)**2;
          line([j*z*780,610*z,j*z*780,401*z],ink,2+29*z);
          line([j*z*310,z*610,j*z*351,z*676],edge,3+z*13);
        }
      }
      if(t>13.61) path([-640,344,580,116,740,132+240*at(14.3,16.1),-600,416+260*at(14.3,16.1)],sky,edge,5);
    });
  } else if(id==='witness') {
    city(); path([0,120,960,-35,960,88,0,257],ink);
    figure(542,454,1.15+.7*a);
  } else if(['climb','break','lattice'].includes(id)) {
    group(450,248,id==='climb' ? 1.42-u*.44 : 1-.35*a,.21-.42*a,()=>{
      for(let j=-4;j<6;j++) for(let i=-3;i<=3;i++) {
        const d = fire ? .21 : at(21.54+.03*i,24);
        group(125*i+i*d*62,102*j+263*d*points[8*j+i+50][1]+(id==='climb'?310*u:0),1,d*i*.28,()=>{
          rect(-60,-48,124,99,ink); rect(-54,-43,114,62,lead); rect(-54,21,42,6,edge);
        });
      }
    });
    for(const [i,f] of hits.grid.entries()) if((t*60>=f&&t<23.75)||fire) {
      const h=points[i][0]*455;
      line([0,h,960,h+450*(i%2?-1:1)],fire?heat:i%2?pale:ink,fire?10:3);
    }
  } else if(id==='horizon'||id==='crown') split();
  else if(id==='ember'){
    rect(0,426,960,180,ink);
    const y=76+351*at(39.75,41)**2;
    oval(480,y,28,34,heat,pale,6);
    oval(480,428,at(41,41.5)*462,at(41,41.5)*72,null,heat,7);
  } else {
    plaza();
    if(fire) {
      for(const [x,y,z] of points) {
        const r=(33+y*118)*at(44,44.6);
        oval(x*960,369-y*125+44*sin(8*t+z*19),r,r*1.35,y>.66?red:heat);
      }
      figure(480,488, id==='wave'? 2.1+u*.5:1.15-a*.6);
    }
  }
  for(const [x,y,z] of points){
    const Y=(y+Math.min(t,33.7)*(.75+z))%1*540;
    if(realm) oval(960*x,Y,1+z*4,1+z*4,fire?heat:'#f4ffffa6');
    else line([960*x,Y,960*x-4,Y+z*23],'#c1ecff70',1);
  }
  c.restore();
}
