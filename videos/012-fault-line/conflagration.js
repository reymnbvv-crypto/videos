// 把火線置於祭壇前後三個深度，和城市共用深度測試及水中倒影。
// 遠處兩面由中央往上下兩城推開，近處沿積水追上攝影機。
import { THREE as T } from '../../engine/three.js';
import { screen } from './model.js?v=4b36f9546f4d';
import { shrineZ } from './altar.js?v=4b36f9546f4d';
import { S, ramp, bell, frac, clamp, TAU, grad, fill, draw, line, dot, halo, poly } from './ink.js?v=4b36f9546f4d';
import { rush,shock } from './blades.js?v=4b36f9546f4d';
import { motes } from './afterglow.js?v=4b36f9546f4d';
const {sin,cos,abs,min,max,PI,exp}=Math;

function billow(params,layer){
  const mat=new T.ShaderMaterial({
    uniforms:{...params,layer:{value:layer}},side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 P;
      uniform float time,layer;
      void main(){
        vec4 v=modelMatrix*vec4(position,1.);
        v.z-=.008*v.x*v.x;
        P=v.xyz;
        gl_Position=projectionMatrix*viewMatrix*v;
      }
    `,
    fragmentShader:`
      varying vec3 P;
      uniform float layer,time,flame;
      uniform sampler2D field;
      float sat(float x){return clamp(x,0.,1.);}
      vec3 fire(vec2 p,float speed){
        float z=layer;
        float t=(time-44.)*speed;
        vec2 h=p;
        h.y=.82*p.y-.17*t;
        h.x+=.024*sin(23.*h.y-3.5*t)+.038*sin(13.*h.y+5.*p.x-1.5*t);
        vec3 a=texture2D(field,.67*h+vec2(.067*t,.03*t)+.41*z).rgb-.5;
        h+=vec2(.145*a.b+.041*a.r,.12*a.r);
        vec3 b=texture2D(field,vec2(h.x*.9,h.y*.58)-vec2(.11*t,.064*t)+z*1.13).rgb-.5;
        vec2 g=h+vec2(.082*b.r,-.06*b.g);
        vec3 f=texture2D(field,g*1.76+vec2(.0,.104*t)).rgb-.5;
        vec3 d=texture2D(field,g*4.1+.044*f.rg-vec2(.047*t,.13*t)).rgb-.5;
        return vec3(.42*a.r+.45*b.g+.27*f.r+.23*d.g,
                    .64*b.b+.33*f.r+.2*d.r,
                    .67*a.g+.37*b.r+.27*f.b+.12*d.g);
      }
      vec3 ramp(float n, float g, float contour){
        vec3 ash=vec3(.125,.016,.059)+g*vec3(.12,.028,.019);
        vec3 red=vec3(.68,.045,.023);
        vec3 orange=vec3(1.,.202,.009);
        vec3 gold=vec3(1.,.596,.037);
        vec3 cream=vec3(1.,.927,.49);
        vec3 hot=vec3(1.,.994,.926);
        vec3 color=mix(ash,red,smoothstep(.019,.05,n));
        color=mix(color,orange,smoothstep(.113,.13,n));
        color=mix(color,gold,smoothstep(.24,.26,n));
        color=mix(color,cream,smoothstep(.394,.43,n));
        color=mix(color,hot,smoothstep(.59,.71,n));
        color+=vec3(.54,.096,.015)*exp(-abs(contour)*115.);
        color+=vec3(.47,.11,.015)*exp(-abs(n-.114)*67.);
        return color;
      }
      void main(){
        if(P.y<0.)discard;
        float x=P.x,y=P.y, t=max(0.,time-44.);
        float bank=step(.6,layer), near=step(1.5,layer);
        float age=t-(bank*.67+near*.83);
        if(age<=0.)discard;
        float reach=age*mix(74.,54.,bank);
        float front=abs(x)-reach;
        if(front>13.)discard;
        float altitude=y-22.-x*.154;
        float ground=abs(altitude);

        vec2 p=vec2(x,ground);
        if(layer<.5){
          // 燃燒的接縫同時向上與向下。偏斜兩片火雲使中心留出白熱縫。
          p.y+=sin(x*.34+t)*1.23;
          p.x+=sign(altitude)*4.64;
        }else{
          p.y=y;
          p.x+=sin(y*.27-t*3.2)*1.57;
        }
        float span=mix(64.,33.,bank)*(1.-.526*near);
        vec2 uv=p/span;
        vec3 a=fire(uv,1.02+.28*bank+near*.24);
        float grow=sat((reach-abs(x)+4.8*a.r)/12.);
        float mass=0.;
        if(layer<.5){
          mass=(age*67.-length(vec2(x*.865,ground*1.15)))/12.+.47*a.z;
          mass=min(mass,1.-ground/43.);
          mass=.708*mass+.31*(.33+.67*exp(-ground*.096));
          mass-=.23*smoothstep(1.12,2.2,t);
        }else{
          float wave=1.-exp(-age*2.5);
          float size=wave*span*(.72+.105*sin(.31*x+t*3.)+.15*cos(.14*x-t*2.));
          float corner=smoothstep(4.,23.,abs(x));
          size*=.71+corner*.54;
          mass=(.64-y/max(.03,size))*.82+.11*corner;
          mass=min(mass,(reach-abs(x))/9.);
          mass-=.1*near;
        }
        float cut=mass+.77*a.y+.28*a.x;
        float crest=1.-smoothstep(.014,.15,abs(cut));
        float texture=a.x*.64+a.z*.31+.09*sin(a.y*17.);
        float lace=smoothstep(.14,.27,a.z)*smoothstep(-.16,.16,cut)*crest;
        float n=cut+.71*texture+.16*lace;
        n+=.21*exp(-abs(a.z+a.y*.38-.1)*28.)*crest;
        float smoke=smoothstep(-.13,-.047,cut+.08*a.r);
        float alpha=smoke*sat(.84+cut*2.+.28*grow);
        if(alpha<.01)discard;
        vec3 col=ramp(n,a.r,cut);
        col+=vec3(.27,.041,.016)*crest;
        if(layer<.5){
          col+=vec3(.46,.57,.38)*exp(-ground*.26)*grow;
        }
        gl_FragColor=vec4(col,alpha);
      }
    `,
  });
  const fire=new T.Mesh(new T.PlaneGeometry(245,132,50,1),mat);
  fire.renderOrder=11+layer;
  return fire;
}

export function conflagration(params) {
  const fronts=[0,1,2].map(i=>billow(params,i));
  function ignite(t){
    const age=t-44;
    for(const [j,mesh] of fronts.entries()){
      const z=[-68+18*S(0,.88,age),-52+32*S(.67,2.47,age),-24+23*S(1.5,3.92,age)][j];
      mesh.visible=age>[0,.67,1.5][j];
      mesh.position.set(0,65.98,z);
    }
  }
  return {fronts,ignite};
}

// 祭壇排開積水。濺起的絲線有速度、重力與離水時間，按透視投影成弧線。
export function wash(c,art,cam,t){
  c.save();
  const k=bell(35.25,35.56,37.52,38.1,t);
  for(let i=0;i<569;i++){
    const [a,b,r,q,u,d]=art.seeds[536+i];
    const phase=frac(t*(.85+.62*d)+a);
    const side=i%2?1:-1,vel=(7+7*q)*(.36+.64*u);
    const angle=PI*(.049+.4*b);
    const point=s=>{
      const size=14+r*5+6*s;
      return screen(cam,side*size*cos(angle),s*vel*(1-s),shrineZ+size*sin(angle)+3);
    };
    const [x,y,ok]=point(phase);
    if(!ok)continue;
    const [xx,yy]=point(phase-.014-.044*u);
    c.globalAlpha=clamp((1-phase**3)*k*.71);
    line(c,r>.35?'#ffafae9c':'#fff4dcb5',.58+1.82*d,x,y,xx,yy);
    if(r>.63)dot(c,x,y,.6+q*1.6,'#f6f3ff');
    if(i%12===0)halo(c,x,y,95,'230,56,84',.22,.6);
  }
  c.restore();
}

// 從畫面切縫中心向外噴出的焦屑，速度越大，曝光的尾巴越長。
function ash(c,art,t,x,y,front){
  const k=bell(44,44.12,47.72,48.29,t);
  if(k<=0)return;
  c.save();
  for(let i=0;i<(front?117:345);i++){
    const [a,b,r,q,v,w]=art.seeds[i+(front?623:842)];
    const angle=TAU*a+(t-44)*(.34-v*.61);
    const age=frac(b+(t-44)*(.63+q*.97));
    const d=(front?380:34)+(front?1590:1470)*age**2.17;
    const sx=cos(angle),sy=sin(angle)*.69;
    const u=x+d*sx, m=y+d*sy;
    if(u< -67||u>1987||m< -63||m>1144)continue;
    const width=(.7+r**4*(front?17:10))*(.24+age);
    const length=(d*.018+2+56*age*w*w)*(front?1.4:1);
    c.globalAlpha=k*clamp(sin(PI*age)*2.25)*(front?.91:.76);
    const tip=u+sx*length,end=m+sy*length;
    const dark=w>.66;
    poly(c,dark?'#260717':'#ffe5a7',u,m,tip-sy*width,end+sx*width,tip+sx*width,end+sy*width,tip+sy*width,end-sx*width);
    line(c,dark?'#ff4911':'#ffffef',width*.33,u,m,tip-sy*width,end+sx*width);
    if(i%15===4)halo(c,tip,end,66,'255,83,8',.79);
  }
  c.restore();
}

// 一片從水上捲起的殘鏡。正對光源時短暫映出天際線，最後一個高光接回街鏡。
function sliver(c,art,t){
  const age=ramp(47.47,48,t);
  if(!age)return;
  const k=age*age;
  const x=2210-1490*age,y=780-524*age;
  const rot=-.95+1.23*age;
  const h=37+354*k;
  const q=cos(5.72*age);
  c.save();c.translate(x,y);c.rotate(rot);c.scale(max(.012,abs(q)),1);
  const face=new Path2D();
  face.moveTo(-h,-h*.15);face.lineTo(.44*h,-.75*h);face.lineTo(.78*h,-.51*h);
  face.lineTo(.69*h,.21*h);face.lineTo(-.77*h,.91*h);face.closePath();
  const f=bell(.61,.724,.757,.875,age)+S(.88,1,age);
  draw(c,face,grad(c,0,-h,0,h,'#150718','#661b25','#ffae34','#ffa14c','#2a1124'),'#fff4be',4.5);
  c.clip(face);
  const g=1520*(.934-age);
  for(let i=0;i<17;i++){
    const [a,b,r]=art.seeds[i+1];
    const ox=(i-8)*h*.19;
    const top=h*(.238-.74*b);
    const w=h*(.069+.14*r);
    fill(c,a<.44?'#280d1a9e':'#642024a9',ox,top,w,h*1.4);
    line(c,'#ffb867cc',1.9,ox,top+h,ox,top,ox+w,top);
  }
  poly(c,'#fff4d6ec',g-420,h,g,-h,g+110,-h,g-256,h);
  halo(c,0,0,1280,'255,206,95',f*.932);
  c.restore();
  halo(c,x,y,1304,'255,173,44',f*.78,.048,rot-.44);
  halo(c,x,y,578,'255,133,55',f*.83);
}

function steam(c,art,cam,t){
  const k=bell(45.73,46.41,47.5,48.17,t);
  if(k<=0)return;
  c.save();
  for(let i=0;i<143;i++){
    const [a,b,r,q,v]=art.seeds[i+639];
    const age=frac(t*(.76+.53*q)+r);
    const x=(i%2?-1:1)*(.46+3.94*b*b+age*(1.3+v)),z=-1.9*a+age*.84;
    const [X,Y,ok]=screen(cam,x,(.12+q)*age*age,z);
    if(!ok||X<-149||X>2119||Y>1390)continue;
    const size=(27+138*age)*(1+q);
    c.globalAlpha=clamp(sin(PI*age)*k);
    halo(c,X,Y,size,'255,221,161',.26,.73);
    const r1=size*(.36+.16*a);
    c.beginPath();c.ellipse(X,Y,r1,r1*.46,-.8*v,PI*.84,PI*(1.26+.61*r));
    c.strokeStyle='#fff5db73'; c.lineWidth=1.15+3.77*v;c.stroke();
  }
  c.restore();
}

export function blast(c,art,cam,t,front=false){
  const age=t-44;
  let [x,y]=screen(cam,0,21,shrineZ-5.74);
  if(t>=45.5){x=960;y=427+61*sin(t*4.2);}
  if(front){
    ash(c,art,t,x,y,true);
    if(t>=45.5){
      motes(c,art,t,883,1198,2110,1481,393,.89,205,153);
      sliver(c,art,t);
    }
    return;
  }
  if(age<1.5){
    const k=1-S(0,.306,age);
    const a=-.192+.116*S(0,.24,age);
    halo(c,x,y,1850,'255,48,11',k*.91,.53,a);
    halo(c,x,y,1712,'255,177,37',k,.124,a);
    halo(c,x,y,1812,'255,249,198',k,.026,a);
    halo(c,x,y,462,'255,231,153',k);
    shock(c,art,x,y,age/.335,.68,a,.82);
    rush(c,art,t,x,y,.51*bell(44.02,44.17,44.33,44.91,t));
  }else{
    steam(c,art,cam,t);
  }
  ash(c,art,t,x,y,false);
}
