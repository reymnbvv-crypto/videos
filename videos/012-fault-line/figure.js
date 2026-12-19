// 人物採逐層描繪的背面原畫。足底為局部原點，身高 800 單位、頭長約 104。
// 衣襬上的每一條折線固定在肩胛，風隨布料離肩的距離傳到末端。
import { bell, draw, dot, line, grad, halo, poly } from './ink.js?v=4b36f9546f4d';
const {sin,cos}=Math;
const coal='#050811', wine='#661933',steel='#34475d', navy='#121a2c';
function shoes(c,direction,swivel,edge){
  c.save(); c.scale(direction,1);
  c.translate(24,0); c.rotate(swivel*.018);
  draw(c,'M-36 -344 L54 -347 Q44 -260 62 -194 L56 -177 L60 -164 L58 -150 L75 -52 L68 -30 L24 -32 L12 -137 L6 -155 L13 -167 L4 -183 L4 -212 L-17 -283 Z',coal,edge,2);
  draw(c,'M-30 -344 L42 -325 L51 -207 L32 -195 L42 -220 L36 -259 L35 -235 L-1 -291 L13 -239 L5 -208 Z',navy);
  draw(c,'M53 -185 L18 -170 L26 -187 L11 -181 L7 -192 Z M26 -161 L58 -165 L36 -153 L55 -87 Z',steel);
  draw(c,'M19 -135 L57 -142 L74 -44 L81 -29 L112 -14 Q122 -11 119 -1 L84 0 L69 -3 L63 -1 L27 -1 L25 -18 L30 -28 Z',coal,edge,1.7);
  draw(c,'M32 -114 L56 -133 L61 -97 L53 -67 L59 -110 L39 -85 Z M56 -45 L71 -47 L77 -26 L96 -14 L63 -21 Z',navy);
  line(c,steel,3,28,-121,60,-126); line(c,steel,2,29,-108,61,-113);
  line(c,'#b9b29a',1.7,26,-16,52,-13,57,-21);
  line(c,wine,3,26,-99,62,-101);
  draw(c,'M22 -139 L42 -144 L32 -133 Z',edge);
  c.restore();
}

function cord(c,x,y,length,t,wind,width,colour,lag) {
  // 沿帶子兩邊取樣，翻轉處縮成細線。
  const pts=[], reverse=[];
  for(let i=0;i<=34;i++){
    const k=i/34, theta=7*k-t*5+lag, lift=k*wind;
    const px=x+length*(k*(.17+.48*wind)+sin(theta)*k*.062+lift*k*.34);
    const py=y+length*(k*(.71-.38*wind)+k*k*.13+wind*k*.13*sin(theta)*k-wind*k*k*.38);
    const w=width*(.84+.36*cos(k*11+lag-t*4));
    pts.push(px-w,py-w*wind); reverse.unshift(px+w,py+w*wind*k);
  }
  poly(c,colour,...pts,...reverse);
}
function cape(c,t,wind,edge,fire) {
  const flutter=sin(6.1*t)+.5*sin(8*t-.32)+.26*sin(14*t);
  const gust=wind*(.84+.14*sin(t*4.4-1.1));
  const hx=(170+193*gust+8*flutter),hy=-317-209*gust+flutter*(8+10*gust);
  const tailY=-186-88*gust+18*sin(4.71*t);
  // 右片內裡露出一道朱色弧線
  draw(c,`M-79 -616 Q30 -730 119 -626 L${hx} ${hy} Q${hx-80} ${hy+61} 31 ${tailY} L-127 -285Z`,wine,coal,4);
  draw(c,`M28 -454 Q131 -401 ${hx} ${hy} C${hx-155} ${hy-9} 177 -256 31 ${tailY}Z`,fire?'#d23b27':'#9b1b36');
  draw(c,`M-73 -629 L-114 -588 L-139 -463 L-132 -450 Q-146 -416 -162 -354 L-91 -390 Z`,
    grad(c,-166,0,-67,0,steel,coal,navy),coal,3);
  draw(c,'M-137 -461 L-118 -490 L-138 -422 L-155 -372 L-145 -444 Z M-128 -536 L-117 -591 L-95 -608 Z',steel);
  draw(c,'M-152 -361 L-140 -336 L-147 -307 L-127 -283 L-104 -309 L-99 -348 L-111 -371Z',coal,edge,2);
  draw(c,'M91 -604 L119 -586 L144 -478 L137 -456 L152 -382 L120 -363 L81 -483 Z',navy,coal,4);
  const hem=-276-13*flutter-45*gust;
  const coat=draw(c,`M-46 -671 L-111 -631 Q-131 -622 -137 -594 L-179 -419 L-167 -393
      L-171 ${hem} L-131 ${hem-14} L-102 ${hem+4} Q-48 ${hem-16} 7 ${tailY}
      C74 ${tailY-70} ${hx-126} ${hy+37} ${hx-71} ${hy+16} L${hx-25} ${hy+7}
      L${hx-43} ${hy-12} L${hx+8} ${hy-4} Q${hx-83} ${hy-93} 124 -604
      Q118 -628 86 -641 L36 -672Z`,grad(c,-160,-596,hx,-410,'#2e4156','#0d1426','#050811','#141a29'),edge,2.6);
  c.save(); c.clip(coat);
  draw(c,`M-112 -622 L-78 -505 L-109 ${hem-90} L-135 -318 L-121 -427 L-144 -400 L-159 -330 L-150 -490 Z`,navy);
  draw(c,`M-57 -639 L-23 -572 L-47 -382 L-66 ${hem+32} L-52 -540 L-78 -585 Z
     M65 -636 Q134 -471 ${hx} ${hy+17} L${hx-72} ${hy+55} Q125 -366 65 -636`,coal);
  draw(c,`M-12 -567 L3 -532 L31 -354 L21 ${tailY+19} L51 ${tailY-31} L66 ${hem-3} L114 ${hem-45} L93 -418 L128 -403 L65 -570 L45 -603 L-21 -575Z`,coal);
  draw(c,`M-138 -597 L-168 -385 L-164 ${hem} L-121 -655 Z M-90 -602 L-75 -524 L-83 -407 L-69 -521 Z M-66 -570 L-18 -537 L-52 -539 Z`,fire?'#723230':steel);
  draw(c,`M82 -627 Q146 -522 ${hx+14} ${hy} L${hx-80} ${hy-9} L142 -498 L152 -450Z`,
    grad(c,95,-542,hx,hy,fire?'#992e2a':steel,navy,fire?'#ff8142':'#3e6172'));
  draw(c,`M-103 -627 L-91 -625 L-55 -314 L-66 -230 L-81 -382 Z`,'#04071086');
  for(let i=0;i<17;i++){
    const k=i/16;
    line(c,'#a8d1e625',1,-160+17*k,hem-47,-151+12*k,-366-53*k);
    line(c,'#abb5ca12',1.4,44+36*k,-523,85+66*k,hem-90+30*k);
  }
  line(c,fire?'#f47032':'#982838',6,-170,hem-15,-126,hem-27,-99,hem-12,-65,hem-21,-18,tailY-59,10,tailY-19,47,tailY-55);
  line(c,'#a7a4a5',1.4,-142,-526,-153,-437,-149,-403);
  // 濕布上掠過的反光
  for(let i=0;i<24;i++){
    const k=(i*73%97)/97;
    const x=-156+k*278,y=-605+((i*93+t*74)%315);
    line(c,'#b2cfee55',1,x,y,x-.5,y+5+(i%3)*4);
  }
  c.restore();
  // 披肩、領口與固定扣
  draw(c,`M-127 -612 L-177 -476 L-159 -478 L-85 -508 L-10 -499 L${153+gust*57} ${-527-10*gust}
    L114 -625 L27 -676 L-65 -665Z`,grad(c,-100,-634,146,-550,steel,navy,coal),coal,3.5);
  draw(c,`M-117 -611 L-146 -506 L-112 -559 L-73 -547 L-91 -583 L-15 -548 L58 -574 L-14 -549 L-76 -636Z`,navy);
  draw(c,`M-114 -604 Q-24 -481 ${146+gust*54} -555 Q7 -533 -114 -604`,fire?'#ad392b':'#34455b');
  draw(c,`M-118 -624 L-94 -636 L-127 -577 L-167 -492 Z M72 -640 L117 -619 L${146+gust*57} -542 L111 -586 Z`,edge);
  draw(c,`M-176 -474 L-87 -505 L-13 -497 L${153+gust*57} ${-525-10*gust}`,null,'#bcb290',2);
  draw(c,'M-58 -672 L-88 -688 L-79 -645 L-44 -613 L-2 -597 L75 -636 L99 -683 L74 -677 L19 -694Z',coal,edge,2);
  draw(c,'M-85 -676 L-65 -646 L-3 -620 L38 -638 L-2 -610 L-70 -640Z',steel);
  line(c,'#8f2336',4,-85,-667,-64,-642,-4,-616,68,-650,89,-679);
  dot(c,-6,-564,14,'#a87a4e'); dot(c,-6,-564,11,coal);
  dot(c,-6,-564,7,'#f3e2c8'); dot(c,-6,-564,5,coal);
  line(c,'#f8bc7e',2,-6,-568,-6,-579);
  cord(c,-6,-556,202,t,wind*.66,3.5,'#981332',.64);
  cord(c,-6,-556,143,t,wind,2,'#fe5138',1.8);
}
function head(c,t,wind,edge) {
  c.save();
  c.translate(0,-704); c.rotate(.082+.065*sin(t*1.52));
  draw(c,'M-44 2 L-41 -31 Q-30 -71 12 -62 L42 -52 L52 -14 L44 20 L60 30 L24 39 L-28 31 Z',navy,edge,3);
  // 頭巾外層沿著髮際折回，遮住側臉。留一小束細碎飛髮。
  draw(c,'M-51 15 L-60 -18 Q-47 -75 -22 -82 Q-4 -97 30 -76 L52 -61 L72 -22 L65 2 L84 26 L53 56 L7 66 L-47 42 L-68 53 L-53 23 Z',grad(c,0,-83,-24,52,steel,navy,coal),coal,4);
  draw(c,'M-56 -12 L-41 -53 L-7 -78 L11 -83 L-26 -48 L-45 -15 L-29 -32 L-55 14 Z M21 -78 L37 -72 L55 -55 L68 -22 L60 -32 Z',edge);
  draw(c,'M-14 -68 L5 -75 L-29 -21 L-20 2 L-8 -39 Z M-51 33 L-31 22 L42 46 L-7 31 L-26 12 L-46 16 Z M44 -49 L47 3 L61 25 L36 7 Z',steel);
  draw(c,'M-48 -11 Q-40 30 22 26 L65 14 L79 25 L53 48 L-2 31 L-41 21 Z',coal);
  draw(c,'M-60 23 Q-18 50 52 34 L66 39 Q-4 61 -60 23',wine);
  line(c,edge,1.5,25,-66,34,-52,36,-31,38,-11,56,19);
  for(let i=0;i<9;i++){
    const k=i/8, x=55-k*22;
    const dx=wind*(38+k*24)+4*sin(t*8+k);
    draw(c,`M${x} ${-10-6*k} q${9+dx*.33} 32 ${22+dx} ${59-33*wind+k*9} q${-37-dx} -19 ${-22-dx} ${-59+33*wind-k*9}`,coal);
  }
  c.restore();
}

function actor(c,t,fire,wind,edge) {
  shoes(c,1,1,edge); shoes(c,-1,1.5,edge);
  c.save();
  c.translate(0,1.5*sin(3*t)); c.rotate(.009*sin(t*1.7)+wind*.022);
  cape(c,t,wind,edge,fire); head(c,t,wind,edge);
  c.restore();
}

export function figure(c,t,x,foot,scale,options={}){
  const hot=t>43&&t<48;
  const wind=options.wind??(.23+.17*sin(t*4)+.67*bell(44,45.84,48,51,t)
    +.32*bell(45.75,45.98,46.09,46.74,t)+.13*sin(16*t)*bell(45.73,46.27,47.84,48.51,t));
  const edge=hot?'#ffb853':'#88bfd4';
  c.save();
  c.translate(x,foot); c.scale(scale,scale);
  if(options.lean)c.rotate(options.lean);
  c.lineJoin='round'; c.lineCap='round';
  if(options.reflect!==false) {
    c.save(); c.scale(1,-.69); c.globalAlpha=.45; actor(c,t,hot,wind,edge); c.restore();
  }
  dot(c,0,0,186,'#020812ad',18);
  if(!hot) halo(c,0,-486,498,'71,158,224',.27);
  actor(c,t,hot,wind,edge);
  if(hot) {
    const curl=.21+.19*sin(19*t+.41*sin(13*t));
    halo(c,-70,-742,243,'241,68,8',.31+.31*curl);
    halo(c,78,-667,192,'255,92,13',curl);
    halo(c,-141,-542,241,'244,71,9',.39*curl);
    halo(c,163,-481,299,'205,48,18',.35);
  }
  c.restore();
}

// 俯瞰時以兜帽頂點與兩肩構成輪廓，前臂和衣襬的長度隨俯角縮短。
export function overhead(c,t,scale){
  c.save();c.scale(scale,scale);
  c.rotate(.09*sin(t*2));
  const wind=.43+.32*sin(t*4.61);
  dot(c,0,44,98,'#03041779',113);
  draw(c,`M-27 -19 Q-100 -45 -145 24 L-95 54 L-151 118 L-103 108 L-85 159 L-26 134 L18 184 Q65 ${137+26*wind} ${157+wind*47} 117 L144 43 L120 -5 L53 -19Z`,grad(c,0,-23,0,125,navy,coal,'#291229'),'#9fbed4',3);
  draw(c,'M-92 82 L-80 146 L-56 125 L12 139 L51 124 L19 161 L-54 127 L-86 156Z M70 56 L125 74 L182 117 L103 89Z','#b1092e');
  draw(c,'M-45 -58 Q-92 -42 -131 6 L-114 68 L-63 35 L-21 84 L21 69 L46 72 L121 42 L96 -26 L38 -62Z',grad(c,-68,-50,-39,68,steel,navy,coal),'#92c3db',3.5);
  draw(c,'M-39 -4 L-6 42 L55 13 L39 53 L-1 62 L-24 27Z',wine);
  draw(c,'M-61 -27 Q-46 -88 7 -85 Q50 -76 59 -32 L48 15 L9 51 L-51 22Z',grad(c,-60,-62,51,32,'#a8d1d5','#34495e',navy,coal),coal,4);
  draw(c,'M-47 -63 L-22 -31 L-34 -51 L12 -22 L-5 -52 L41 -65 L-1 -82Z','#467292');
  line(c,'#f85853',4,63,19,94,32,131,78,172,93);
  dot(c,75,17,7,'#f8dfb3');
  c.restore();
}
