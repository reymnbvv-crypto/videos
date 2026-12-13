// 以公尺為單位的清晨日照。所有不透明表面先留在線性空間計算，再加山谷散射與高光肩部。
import { THREE as T } from '../../engine/three.js';
import { collectLights,lamplight } from './lamplight.js?v=cf48d3437245';
import { patina, bedrock } from './erosion.js?v=cf48d3437245';

export const air = /* glsl */`
uniform sampler2D grain;
uniform sampler2D shale;
#ifdef KARST
  uniform sampler2D basalt;
#endif
uniform sampler2DShadow umbra;
uniform mat4 lightVP;
#ifdef FINE
  uniform sampler2DShadow contact;
  uniform mat4 contactVP;
  uniform mat4 streetVP;
  uniform sampler2DShadow street;
  uniform float streetStep;
#endif
uniform vec3 sun;
uniform float clock;
uniform float penumbra;
uniform float lightOn;
uniform float mistOn;
uniform float clay;
varying vec3 land;

float sat(float a){return clamp(a,0.,1.);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float sq(float x){return x*x;}
vec3 film(vec3 z) {
  z=max(z,vec3(0.));
  vec3 x=z*.77;
  vec3 mapped=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);
  return pow(clamp(mapped,0.,1.),vec3(.4545));
}
vec3 horizon(vec3 d) {
  float f=pow(sat(dot(d,sun)),4.);
  return mix(vec3(.598,.887,1.069),vec3(2.26,1.694,.927),f);
}
vec3 scatter(vec3 c,vec3 p) {
  vec3 rel=p-cameraPosition;
  float d=length(rel);
  vec3 v=rel/max(.1,d);
  float low=exp(-.0065*max(p.y+40.,0.));
  float nearAir=.338+.662*smoothstep(188.,756.,d);
  float a=1.-exp(-mistOn*nearAir*(d*.00045+low*(.00091*d+.089)));
  float sil=smoothstep(350.,4100.,d);
  float s=sat(dot(v,sun));
  vec3 haze=mix(vec3(.113,.203,.254),horizon(v),.103+.53*sil);
  haze+=vec3(1.,.64,.31)*(.117*pow(s,5.)+.42*pow(s,19.)+.63*pow(s,62.));
  return mix(c,haze,a);
}
float fixedShadow(vec3 p,vec3 n) {
  vec3 q=(lightVP*vec4(p+n*penumbra*.83,1.)).xyz*.5+.5;
  q.z-=.000105*penumbra;
  vec3 e=smoothstep(vec3(0.),vec3(.045),min(q,1.-q));
  float sample0=texture(umbra,q);
  #ifdef FINE
    vec2 stepUV=vec2(.73,.36)/vec2(textureSize(umbra,0));
    vec3 v=vec3(stepUV,0.);
    vec3 u=vec3(stepUV.y,-stepUV.x,0.);
    sample0=(sample0*2.+texture(umbra,q+v)+texture(umbra,q-v)+texture(umbra,q+u)+texture(umbra,q-u))/6.;
  #endif
  return mix(1.,sample0,e.x*e.y*e.z);
}
#ifdef FINE
float workshopShadow(vec3 p,vec3 n) {
  vec3 q=(streetVP*vec4(p+n*streetStep*.91,1.)).xyz*.5+.5;
  q.z-=.000123*streetStep;
  vec3 u=vec3(.97,.423,0.)*(streetStep/512.);
  vec3 v=vec3(u.y,-u.x,0.);
  float a=texture(street,q)*2.+texture(street,q+u)+texture(street,q-u);
  float b=texture(street,q+v)+texture(street,q-v);
  return (a+b)/6.;
}
#endif
float shadow(vec3 p, vec3 normal) {
  #ifdef FINE
    // 近處保留牆上的簷影。超過百餘公尺後，逐漸交給整座山谷的投影。
    float farField=smoothstep(121.,184.,distance(p,cameraPosition));
    float light;
    if(farField==0.)light=workshopShadow(p,normal);
    else if(farField==1.)light=fixedShadow(p,normal);
    else light=mix(workshopShadow(p,normal),fixedShadow(p,normal),farField);
    // 輻條、船體和飛鳥每格各自投影，兩張圖取較暗的部分。
    float size=672./float(textureSize(contact,0).x);
    vec3 p0=(contactVP*vec4(p+normal*(size*.932),1.)).xyz*.5+.5;
    p0.z-=.00044*size;
    vec3 e0=smoothstep(vec3(.0),vec3(.078),min(p0,1.-p0));
    float f=e0.x*e0.y*e0.z;
    if(f>.001){
      vec3 v0=vec3(1.02,.448,0.)/float(textureSize(contact,0).x),u0=vec3(v0.y,-v0.x,0.);
      float d=(2.*texture(contact,p0)+texture(contact,p0+v0)+texture(contact,p0-v0)+texture(contact,p0+u0)+texture(contact,p0-u0))/6.;
      light=min(light,mix(1.,d,f));
    }
    return mix(1.,light,lightOn);
  #else
    return mix(1.,fixedShadow(p,normal),lightOn);
  #endif
}
#ifdef SKY_FIELD
  uniform highp sampler2D probes;
  uniform float skyStrength;
  #ifdef SKY_SIDES
    uniform highp sampler2D skySides;
  #endif
  // 平鋪 16 × 24 層。XY 由 GPU 雙線性讀取，Z 只混合相鄰兩層。
  // 座標先限在最外層的像素中心，讓接縫旁的探針不會從相鄰圖塊滲色。
  vec2 planeUV(vec2 xy,float index) {
    vec2 corner=vec2(mod(index,16.),floor(index/16.))*vec2(192.,96.);
    return (corner+xy)/vec2(3072.,2304.);
  }
  vec3 indirectLight(vec3 p,vec3 n,vec3 base,vec3 key,out float reflected) {
    vec3 lo=(p+4.71*n-vec3(-763.,-59.,-2427.))*.125;
    vec3 size=vec3(191.,95.,383.);
    vec3 hi=size-lo;
    vec3 gap=min(lo,hi);
    float weight=skyStrength*lightOn*smoothstep(.0,9.,min(gap.x,gap.z))*
      smoothstep(-2.,5.,lo.y)*smoothstep(.0,7.,hi.y);
    vec3 u=clamp(lo,vec3(0.),size);
    vec2 xy=u.xy+.5;
    float z0=floor(u.z);
    vec2 a=planeUV(xy,z0),b=planeUV(xy,min(z0+1.,383.));
    vec3 field=mix(texture(probes,a).rgb,texture(probes,b).rgb,fract(u.z));
    // 朝上的面以餘弦權重看天空。沿東西和南北方向，依牆面法線找回各側的受光量。
    float sky=mix(field.r,field.g,sat(n.y));
    #ifdef SKY_SIDES
      vec3 diff=mix(texture(skySides,a).rgb,texture(skySides,b).rgb,fract(u.z))-128./255.;
      float bias=dot(diff.xy,n.xz)*(1.-.32*sat(n.y))+.5*diff.z*(n.x*n.x-n.z*n.z);
      sky=sat(sky+bias);
    #endif
    // 山壁反射以平方根存放，恢復能量後才加至漫射項。
    float open=.326+1.074*pow(sky,.714);
    reflected=mix(1.,min(1.096,open),weight);
    float stone=field.b*field.b/9.*(1.05+.433*sat(-n.y));
    return base*mix(1.,open,weight)+key*(stone*weight);
  }
#endif
#ifdef CLOUD_SHADE
  uniform sampler2D sunfall;
  uniform float coverStrength;
#endif
float cloudShade(vec3 p) {
  vec2 q=p.xz-p.y*sun.xz/sun.y;
  float f=textureLod(grain,q*.00049+vec2(.0017*clock,.271),1.).r;
  float light=.42+.58*smoothstep(.184,.539,f);
  #ifdef CLOUD_SHADE
    // 雲底海拔 3500 公尺，第一層中心在 3504。使用與穹頂同向、同速的平流。
    vec2 fix=q+3504.*sun.xz/sun.y-vec2(66.+6.6*clock,-760.-1.91*clock);
    float under=texture(sunfall,fix/16384.).r;
    float thin=mix(light,1.,.458);
    light=mix(light,thin*(1.-.62*under),coverStrength);
  #endif
  return mix(1.,light,lightOn);
}
#ifdef POLISH
uniform sampler2D reflections;
uniform float polish;
// 山壁和雲天在銅箍、鐵件、濕木與石面上的反光。球面折成八面體，
// 先沿粗糙度混合相鄰兩欄，再按南北位置混合兩列，保留完整的上下半球。
vec3 radiance(vec2 q, vec2 cell) {
  vec3 value=textureLod(reflections,(cell+q)/vec2(4.,12.),0.).rgb;
  return value*value*3.5;
}
vec3 environment(vec3 env,vec3 p,vec3 ref,float rough,float metal) {
  float weight=polish*lightOn*(1.-smoothstep(168.,510.,distance(p,cameraPosition)));
  weight*=1.-smoothstep(752.,1110.,abs(p.z+655.));
  weight*=1.-smoothstep(.56,.791,rough);
  weight*=mix(.592,1.,smoothstep(.27,.76,metal));
  if(weight<.002)return env;
  vec2 q=ref.xy/dot(abs(ref),vec3(1.));
  if(ref.z<0.)q=(1.-abs(q.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),q));
  q=(q*.5+.5)*(191./192.)+.5/192.;
  vec2 uv=clamp(vec2((rough-.17)*5.,(170.-p.z)/150.),vec2(0.),vec2(3.,11.));
  vec2 cell=min(floor(uv),vec2(2.,10.));
  vec2 w=uv-cell;
  vec3 nearSide=mix(radiance(q,cell),radiance(q,cell+vec2(1.,0.)),w.x);
  vec3 farSide=mix(radiance(q,cell+vec2(0.,1.)),radiance(q,cell+1.),w.x);
  vec3 valley=mix(nearSide,farSide,w.y);
  return mix(env,.193*env+1.141*valley,weight);
}
#endif

${lamplight}
vec3 surface(vec3 col, vec3 p,vec3 n,float rough,float metal,float openness,float leaf) {
  vec3 v=normalize(cameraPosition-p);
  float ndl=dot(n,sun);
  float bright=max(ndl,0.);
  float facing=sat(dot(n,v));
  float sh=shadow(p,n)*cloudShade(p);
  vec3 zenith=vec3(.378,.48,.619);
  vec3 fill=mix(vec3(.134,.124,.12),zenith,sat(.41+n.y*.62));
  vec3 sunRGB=vec3(3.576,2.581,1.594);
  vec3 bounce=vec3(.083,.076,.062)*max(0.,-n.y);
  float up=smoothstep(-115.,240.,p.y);
  vec3 direct=sunRGB*sh*(bright+leaf*(.31+.23*max(-ndl,0.)));
  vec3 indirect=fill*(.44+.56*up)+bounce;
  float reflected=1.;
  #ifdef SKY_FIELD
    indirect=indirectLight(p,n,indirect,sunRGB,reflected);
  #endif
  indirect*=openness;
  vec3 h=normalize(sun+v);
  float ndh=max(0.,dot(n,h));
  // GGX 的高光分佈與 Schlick 掠射反射。降低距離太小的尖峰，讓金屬邊緣通過逐格檢驗。
  float a=max(.09,rough*rough);
  float D=sq(a)/(3.14159*sq(ndh*ndh*(a*a-1.)+1.));
  float k=sq(rough+1.)*.125;
  float vis=.25/max(.018,mix(facing,1.,k)*mix(bright,1.,k));
  vec3 F=mix(vec3(.032),col,metal);
  vec3 S=mix(F,vec3(1.),pow(1.-max(.0,dot(h,v)),5.));
  vec3 ref=reflect(-v,n);
  vec3 env=mix(vec3(.12,.1,.082),vec3(.51,.69,.83),smoothstep(-.28,.35,ref.y));
  #ifdef POLISH
    env=environment(env,p,ref,rough,metal);
  #endif
  vec3 skyR=mix(F,vec3(1.),pow(1.-facing,5.))*openness*env*reflected*(1.-rough*.86);
  vec3 spec=min(vec3(4.),vis*D*S*bright*sunRGB*sh)+skyR;
  vec3 result=col*(1.-metal*.69)*(indirect+direct)+spec;
  result+=lanterns(p,n,ref,col,F,rough,metal)*(.32+.68*openness);
  return mix(result,vec3(.43,.42,.4)*(indirect+direct),clay);
}
`;

export const solidVert=/* glsl */`
attribute float kind;
#ifdef CANAL
  attribute vec4 stream;
  varying vec3 reach;
  varying vec2 course;
#endif
#if defined(HYDRAULIC) || defined(RIGGING)
  attribute vec4 cavity;
  varying vec4 openness;
#endif
varying float id;
varying vec3 tint;
varying vec3 N;
varying vec3 land;
varying vec3 objP;
varying vec3 objN;
flat varying vec2 lot;
#ifdef LUGSAIL
  varying vec2 sailFold;
#endif
void main(){
  lot=vec2(0.);
  tint=color;
  id=kind;
  #ifdef LUGSAIL
    sailFold=uv;
  #endif
  #ifdef CANAL
    float scale=length(modelMatrix[0].xyz);
    reach=vec3(stream.x,stream.y*scale,stream.z);
    course=(mat3(modelMatrix)*vec3(sin(stream.w),0.,cos(stream.w))).xz/scale;
  #endif
  #if defined(HYDRAULIC) || defined(RIGGING)
    openness=cavity;
  #endif
  objP=position;objN=normal;
  vec4 point=vec4(position,1.);
  vec3 n=normal;
  #ifdef USE_INSTANCING
    point=instanceMatrix*point;
    lot=floor(instanceMatrix[3].xz);
    mat3 m=mat3(instanceMatrix);
    n=m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
    #ifdef USE_INSTANCING_COLOR
      tint*=instanceColor;
    #endif
  #endif
  N=normalize(mat3(modelMatrix)*n);
  land=(modelMatrix*point).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;

export const solidFrag=air+/* glsl */`
varying vec3 tint;
varying vec3 N;
varying float id;
varying vec3 objP;
varying vec3 objN;
flat varying vec2 lot;
#ifdef LUGSAIL
  varying vec2 sailFold;
#endif
#ifdef CANAL
  varying vec3 reach;
  varying vec2 course;
  // 閘下、水輪上方和跨谷水道各有自己的流向。主波隨水下行，肩側的碎流較慢。
  vec3 flume(vec3 p){
    float edge=smoothstep(.66,1.,abs(reach.x));
    float lip=smoothstep(-22.,.41,reach.y);
    float downstream=reach.y-clock*reach.z;
    vec2 uv=vec2(reach.x*12.,downstream);
    vec4 swell=texture(grain,uv*vec2(.047,.014));
    vec2 curl=vec2(.548,.231)*(swell.ar-.5);
    vec4 wake=texture(grain,uv*vec2(.122,.057)+curl+clock*vec2(.006,.047));
    vec4 jet=texture(grain,uv*vec2(.394,.067)+.152*wake.ar+.055*swell.ra);
    vec2 slope=(.197*(swell.ra-.5)+.224*(wake.ra-.5)+.155*(jet.ag-.5))*(.63+.56*edge+.43*lip);
    vec2 side=vec2(course.y,-course.x);
    vec2 gradient=side*slope.x+course*slope.y;
    vec3 n=normalize(vec3(gradient.x,1.,gradient.y));
    vec3 view=normalize(cameraPosition-p),rd=reflect(-view,n);
    float light=shadow(p,vec3(0.,1.,0.))*cloudShade(p);
    float ndv=sat(dot(view,n));
    vec3 reflected=mix(vec3(.061,.102,.105),horizon(rd)*.51,smoothstep(-.17,.37,rd.y));
    #ifdef POLISH
      reflected=environment(reflected,p,rd,.238+.306*edge,0.);
    #endif
    float v=.42*swell.a+.38*wake.g+.20*jet.r;
    vec3 water=mix(vec3(.003,.024,.023),vec3(.012,.143,.114),v*(.24+light));
    float fresnel=.041+.73*pow(1.-ndv,5.);
    water=mix(water,reflected,fresnel*(1.-.69*edge));
    float glint=pow(sat(dot(rd,sun)),431.);
    water+=vec3(3.71,2.87,1.69)*glint*light;
    float froth=smoothstep(.673,.849,.52*jet.a+.28*wake.a+.20*swell.r+.148*edge+.194*lip);
    float white=sat((.061+.447*edge+.531*lip)*froth+.146*lip);
    vec3 foam=vec3(.149,.216,.226)+vec3(.724,.57,.374)*light;
    return mix(mix(water,foam,white),vec3(.29,.31,.32),clay);
  }
#endif
#ifdef TENEMENT
  uniform vec3 home;
  // 每一面窗依街址、樓高和開間決定明暗。同一盞燈也照到欄杆、窗桁與簷下。
  float occupied(vec2 flatID,float side){
    vec3 q=fract(vec3(flatID.x,flatID.y,side)*vec3(.1031,.103,.0973)+lot.xyx*vec3(.127,.131,.197));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float gleam(vec2 k,float side) {
    if(k.y<0.||k.y>=home.x)return 0.;
    return smoothstep(.796,.912,occupied(k,side)+.044*(home.y-1.));
  }
  vec2 address(vec3 p,bool lateral){
    return vec2(lateral?p.z/2.8675:p.x/3.09+.5,p.y/3.66);
  }
  float frontage(vec3 p,bool lateral){
    return lateral?(p.x>0.?1.:2.):(p.z>0.?3.:4.);
  }
  vec3 spill(vec3 p,vec3 n,vec3 col,float metal) {
    bool side=abs(p.x)*5.735>abs(p.z)*7.725;
    float wall=side?abs(p.x)-7.725:abs(p.z)-5.735;
    vec2 room=address(p,side)-.5;
    vec2 i=floor(room);
    vec2 u=fract(room);
    float angle=frontage(p,side);
    float x=mix(gleam(i,angle),gleam(i+vec2(1,0),angle),u.x);
    float y=mix(gleam(i+vec2(0,1),angle),gleam(i+vec2(1,1),angle),u.x);
    float glow=mix(x,y,u.y);
    float warmth=glow*.452/(1.+wall*wall*2.49);
    if(home.z>1.5&&mod(home.y,2.)<.5) {
      vec3 L=vec3(sign(p.x)*6.34,home.x*3.66-1.53,6.83)-p;
      float face=.281+.719*sat(dot(n,normalize(L)));
      warmth+=face*.854/(.676+dot(L,L));
    }
    return vec3(1.28,.481,.099)*warmth*(col+.052+metal*.061);
  }
#endif
#if defined(HYDRAULIC) || defined(RIGGING)
  varying vec4 openness;
  uniform vec3 paint;
#endif
#ifdef RIGGING
  uniform mat4 modelMatrix;
  // 三座艙樓用各自的窗格編號決定內光。玻璃映向天際，簾幕在窗框裡再退後一段。
  vec4 cabin(float z){
    return z< -11.?vec4(-29.2,9.46,12.76,5.22):
      z>16.?vec4(27.41,10.54,15.48,6.78):vec4(3.21,9.21,13.61,4.89);
  }
  vec3 salon(vec3 q,vec3 n,vec3 p,vec3 color){
    if(q.y< -31.2){
      float arc=.81+.19*sin(1.17*q.z+.4);
      return color*vec3(2.27,1.81,1.29)*arc;
    }
    vec4 loc=cabin(q.z);
    float u=loc.x/49.;
    vec3 pane=q-vec3(0.,-31.98+3.21*u*u+.86*sq(u*u)+loc.w*.53,loc.x);
    if(abs(pane.x)>.5*loc.y+.16||abs(pane.y)>.158*loc.w||abs(pane.z)>.5*loc.z+.16) {
      // 艙外的風燈較紅。背光側留下暖色亮芯，兩端可見收口。
      float facing=max(.0,dot(normalize(cameraPosition-p),n));
      float ribs=.94+.06*cos(42.*q.y);
      return vec3(2.71,1.05,.235)*(.34+.79*facing)*ribs;
    }
    bool side=abs(objN.x)>abs(objN.z);
    vec3 ray=normalize(cameraPosition-p);
    vec3 local=ray*mat3(modelMatrix);
    float parallax=dot(normalize(local),side?vec3(0,0,1):vec3(1,0,0));
    float x=side?(pane.z/loc.z+.5)*floor(loc.z/1.03):(pane.x/loc.y+.5)*floor(loc.y);
    float y=.5+pane.y/(loc.w*.295);
    vec3 r=fract(vec3(floor(x),loc.x,side?sign(q.x):sign(pane.z))*vec3(.673,.319,.213));
    r+=dot(r,r.yzx+17.81);
    float k=fract((r.x+r.y)*r.z);
    float slide=fract(x)-.285*parallax;
    float blind=mix(.12,.97,smoothstep(.16,.319,k));
    float gauze=smoothstep(.08,.31,slide+.19*k)*(1.-smoothstep(.75,1.06,slide));
    float shade=smoothstep(.16,.89,k)*.822+.318;
    float wood=1.-smoothstep(.298,.496,abs(y-.5));
    float wick=1./(1.+3.27*sq(slide-.5)+4.27*sq(y-.37));
    float pattern=.33+.252*wood+.327*gauze+.335*wick;
    float edge=clamp(.41*fwidth(x),.022,.27);
    float bars=smoothstep(.443-edge,.443+edge,abs(fract(3.*x)-.5));
    float dim=shade*pattern*(1.-.35*bars);
    float resolve=1.-smoothstep(.127,.81,fwidth(x));
    float glow=mix(.548,blind*dim,resolve);
    float reflection=1.-abs(dot(n,ray));
    vec3 sky=vec3(.039,.069,.071)*(.53+2.34*reflection*reflection);
    vec3 filterColor=mix(vec3(2.22,.51,.055),vec3(2.04,.976,.248),k);
    return sky+glow*filterColor*(.931+.128*texture(grain,pane.zy*.153).r);
  }
#endif
void main(){
  vec3 face=gl_FrontFacing?N:-N;
  vec3 n=normalize(face);
  vec3 col=tint;
  float o=1., metal=0., rough=.82, leaf=0.;
  vec3 lamps=vec3(0.);
  vec3 p=land;
  #ifdef CANAL
    if(id>8.5&&id<9.5){
      gl_FragColor=vec4(film(scatter(flume(p),p)),1.);
      return;
    }
  #endif
  // 岩層使用世界座標投影，山頂與山壁以法線的三次方混合。
  #ifdef KARST
    vec3 f=n*n;
    f*=f;
    f/=max(.001,f.x+f.y+f.z);
    vec2 st=vec2(p.x*.57+p.z*.83,p.y+.056*p.x-.091*p.z);
    vec4 climate=texture(grain,st*vec2(.0053,.0041)+vec2(.32,.116));
    vec4 run=texture(grain,st*vec2(.069,.0077)+.06*climate.rr);
    vec3 q=p*vec3(.0131,.0099,.0131);
    q.y+=.13*q.x-.113*q.z;
    q+=vec3(.047*climate.g,.046*climate.r,.039*climate.a);
    vec4 x=texture(basalt,q.zy),y=texture(basalt,q.xz),z=texture(basalt,q.xy);
    vec4 vein=f.x*x+f.y*y+f.z*z;
    vec3 offset=vec3(f.z*z.r+f.y*y.r,f.x*x.g+f.z*z.g,f.x*x.r+f.y*y.g)-.5*(1.-f);
    vec4 detail=texture(shale,st*vec2(.116,.106)+vec2(.03*climate.g,.02*run.r));
    vec3 grit=vec3(detail.r-.5,detail.g-.5,detail.r-.5);
    float sharp=1.-smoothstep(237.,1190.,length(cameraPosition-p));
    float streak=smoothstep(.39,.74,.82*run.r+.37*run.a+.18*vein.a-.19);
    float dry=smoothstep(.24,.85,climate.r+.37*run.g-.138);
    float stratum=smoothstep(.23,.78,climate.a+.137*vein.g-.071);
    float age=smoothstep(.13,.84,vein.b);
    // 水從縱向裂隙往下流，沉積物在層面間留下細白邊，露苔由受潮和坡向共同決定。
    vec2 sheetUV=vec2(st.x*.0087+.014*run.a,st.y*.021+.049*climate.g+.029*run.r);
    vec4 sheet=texture(basalt,sheetUV);
    float exposed=smoothstep(.289,.832,.66*sheet.b+.42*run.a+.22*climate.r);
    float scale=.38+.62*sharp;
    float seam=smoothstep(.27,.75,.72*sheet.b+.39*detail.a-.146);
    float power=(.167+1.324*vein.b)*(.47+.81*detail.b+.228*detail.a);
    power*=1.+scale*(.582*seam+.341*exposed-.435);
    power*=(.79+.36*dry+.137*stratum)*(1.07-.321*streak);
    // 水痕沿垂直裂面分岔，風化縫和淺灰礦脈受同一片層理控制。
    float damp=smoothstep(.035,.97,id*(.87+.34*run.r+.145*vein.b));
    float wet=sat(.113+.53*streak+vein.a*.47-.38*dry+.639*damp);
    float strike=p.y*.128+dot(p.xz,vec2(.018,-.027))+.67*climate.g+.113*vein.g+.31*sheet.b;
    float seamWidth=max(.028,.6*fwidth(strike));
    float line=1.-smoothstep(.021,.037+seamWidth,abs(fract(strike)-.5));
    float bed=(1.-smoothstep(.12,.43,seamWidth))*(1.-smoothstep(.16,.62,abs(n.y)));
    float rift=smoothstep(.486,.63,run.g+.38*sheet.a-.174)*bed;
    power*=mix(1.,.928-.343*line+.139*stratum,rift);
    power*=mix(.942,1.12,climate.r)*(1.-.31*damp);
    float slope=n.y;
    float moss=smoothstep(.642,1.026,.49*slope+.8*climate.g+.35*vein.a+.21*run.r+.18*detail.g-.083*seam);
    float lichen=smoothstep(.649,.806,.29*run.r+.19*detail.a+.53*detail.b+.11*climate.g);
    vec3 green=mix(vec3(.011,.024,.018),vec3(.067,.111,.057),.21+.71*climate.r);
    green=mix(green,vec3(.114,.145,.076),lichen*.51);
    green=mix(green,vec3(.042,.088,.025),damp*.77);
    moss=sat(moss+.32*damp*smoothstep(.23,.651,run.r));
    offset*=2.21-.249*moss;
    offset+=grit*(.375+.714*sharp);
    offset.y+=scale*(sheet.g-.5)*.728;
    n=normalize(n+offset-n*dot(offset,n));
    vec3 color0=mix(vec3(.59,.72,.81),vec3(1.18,1.01,.87),dry);
    col=col*color0*mix(vec3(1.),vec3(.59,.742,.783),wet);
    col=mix(col,vec3(.138,.151,.136),.381*lichen);
    col*=1.+line*bed*(.217-.589*rift);
    col=mix(col,green,moss)*power;
    o=(.318+.722*age)*(1.-.16*moss);
    rough=clamp(.746-.43*wet+.283*moss-.22*damp,.216,.94);
  #else
    // 材質號 0 灰泥，1 木，2 黃銅，3 鐵，4 瓦，5 窗燈，6 布，7 石砌，8 樹皮。
    // 9 明渠，14 燈紗，15 囊布，16 尾帆。10 到 13 的街屋立面依各自的公尺座標分間。
    vec3 a=abs(objN);
    vec2 uv=a.y>.62?objP.xz:vec2(a.x>.68?objP.z:objP.x,objP.y);
    vec4 dirt=texture(grain,uv*.135);
    vec4 fine=texture(shale,uv*.61);
    float weather=.55+.32*dirt.g+.46*fine.b+.28*(fine.a-.5);
    if(id>.5 && id<1.5 || id>7.5 && id<8.5) {
      vec4 fibre=texture(grain,uv*vec2(1.37,.057)+.011*dirt.ar);
      vec4 edge=texture(shale,uv*vec2(2.61,.376));
      weather*=.35+.72*fibre.r+.35*edge.a;
      col=mix(col,vec3(.34,.181,.072),smoothstep(.77,.97,dirt.a+edge.b*.14)*.66);
      rough=.69-fibre.r*.16;
    }
    if(id>1.5 && id<3.5) {
      metal=id<2.5?.81:.66;
      rough=.194+dirt.r*.35+.074*fine.g;
      weather+=.10;
      if(id<2.5) {
        float verdigris=smoothstep(.62,.92,dirt.a+.21*(fine.a-.38));
        col=mix(col,vec3(.036,.125,.111),verdigris);
        metal*=1.-verdigris*.62;
      }
      else col=mix(col,vec3(.176,.048,.021),smoothstep(.76,.93,dirt.a+.12*fine.b));
    }
    if(id>3.5&&id<4.5) {
      // 屋面按坡向排瓦，瓦隴兩側分別朝向天光與背光。遠處以紋素覆蓋面積逐漸合併。
      rough=.343+.19*dirt.r;
      vec2 roofUV=a.z>a.x?objP.xz:objP.zx;
      vec2 texel=roofUV*vec2(2.46,2.68);
      float near=1.-smoothstep(.188,.928,length(fwidth(texel)));
      float wave=texel.x*6.283;
      float roll=.5+.5*cos(wave);
      float lap=fract(texel.y);
      float fleck=.079*cos(dot(floor(texel),vec2(13.67,61.72)));
      float line=.437*roll*roll+.164*lap+fleck-.27*(1.-smoothstep(.01,.147,lap));
      vec3 axis=cross(vec3(0.,1.,0.),n);
      float pitch=length(axis);
      axis/=max(.007,pitch);
      n=normalize(n+near*axis*sin(wave)*roll*.652*smoothstep(.03,.143,pitch));
      weather*=(.79+.48*dirt.a)*mix(1.,.817+line,near);
      rough-=.109*roll*near;
    }
    if(id>5.5&&id<6.5) {rough=.91;leaf=.36;}
    if(id>6.5&&id<7.5){
      // 砌塊採公尺座標。立面細縫遠處交給預濾後的風化紋，大尺度仍保留潮痕與青苔。
      vec2 st=uv*vec2(.487,1.09);
      vec4 wall=texture(grain,uv*vec2(.063,.019)+.076*dirt.aa);
      vec4 damp=texture(shale,uv*vec2(.137,.042)+.086*wall.a);
      float erode=.23*damp.b+.31*wall.g+.71*wall.r-.12;
      float wet=1.-smoothstep(.18,.49,erode);
      vec2 seam=st+vec2(.037,.022)*(dirt.ga-.5)+.013*fine.ab;
      seam.x+=.5*mod(floor(seam.y),2.);
      vec2 s=fract(seam),border=.5-abs(s-.5);
      float edge=min(border.x,border.y);
      float phase=dot(mod(floor(seam),vec2(35.,99.)),vec2(32.841,47.376));
      float line=smoothstep(.005,.037,edge);
      float amplitude=1.-smoothstep(.193,.98,length(fwidth(st)));
      float shade=.841+.164*sin(phase)+.124*cos(phase*1.73);
      float relief=(1.-smoothstep(.017,.079,border.y))*(s.y>.5?1.:-1.);
      weather*=.71+.52*wall.a+.17*(damp.b-.5);
      weather*=mix(.82,shade*(.464+.512*line+.157*relief),amplitude);
      float drip=smoothstep(.24,.72,wall.a*.87+wall.g*.64+fine.a*.21-.19);
      float low=.23+.45*(1.-smoothstep(-44.,72.,p.y))+.41*wet;
      float moss=low*(1.-drip);
      col=mix(col,vec3(.057,.084,.041),moss*.77);
      col*=1.-.29*wet;
      o*=.816+.16*drip;
      rough=.818-.341*wet;
      n=normalize(n+vec3(damp.r-.5,damp.g-.5,damp.r-.5)*.261+
          vec3(.0,amplitude*relief*.396,.0));
    }
    if(id>9.5&&id<13.5&&a.y<.64){
      #ifdef TENEMENT
        vec2 room=address(objP,a.x>.68);
      #else
        vec2 room=uv/vec2(3.08,3.66);
      #endif
      vec2 window=fract(room);
      vec2 dist=abs(window-.5);
      float footprint=max(length(dFdx(room)),length(dFdy(room)));
      float edge=clamp(footprint*.49,.012,.15);
      float fade=1.-smoothstep(.257,.86,footprint);
      #ifdef TENEMENT
        float lantern=occupied(floor(room),frontage(objP,a.x>.68));
      #else
        vec2 key=floor(room)+floor(id+.3)*5.22+lot;
        vec3 code=fract(key.xyx*vec3(.1031,.103,.0973));
        code+=dot(code,code.yzx+33.33);
        float lantern=fract((code.x+code.y)*code.z);
      #endif
      float post=smoothstep(.446-edge,.446+edge,dist.x);
      float rim=smoothstep(.386-edge,.386+edge,dist.y);
      vec3 stud=mix(vec3(.064,.019,.008),vec3(.156,.029,.006),step(11.5,id));
      vec2 cell=vec2(2.+step(id,11.)*2.,3.)*window;
      vec2 line=abs(fract(cell)-.5);
      float bars=mix(.21,smoothstep(.379-edge,.382+edge,max(line.x,line.y)),1.-smoothstep(.041,.25,footprint));
      float span=.327-.121*step(id,10.5);
      float inside=(1.-smoothstep(span-edge,span+edge,dist.x))*(1.-smoothstep(.267-edge,.267+edge,dist.y));
      float shutter=step(.14,lantern);
      float lit=smoothstep(.796,.912,lantern+.044*(id-11.))*shutter;
      vec3 pane=vec3(.022,.032,.033)+vec3(.058,.047,.029)*dirt.g;
      col=mix(col,stud,max(rim,post));
      col=mix(col,mix(pane,stud,bars),inside*shutter);
      col=mix(tint*.61,col,fade);
      weather*=.72+.25*shutter;
      // 窗紙的不規則透光和天光的側斜反射。遠窗按整個開間混合，避免壓成一排跳動的亮點。
      vec3 paper=mix(vec3(1.14,.395,.092),vec3(1.32,.781,.389),sat(4.2*(lantern-.81)));
      float wick=.58+.69/(1.+18.*dot(window-vec2(.47,.58),window-vec2(.47,.58)));
      float curtain=(.47+.436*dirt.g+.13*window.y)*mix(.895,wick,fade);
      float size=mix(inside*(1.-bars),span*.819,smoothstep(.16,.57,footprint));
      lamps=paper*lit*max(.0,size)*curtain*fade;
      float facing=1.-abs(dot(n,normalize(cameraPosition-p)));
      lamps+=vec3(.017,.034,.043)*shutter*inside*fade*sq(facing)*(1.-lit);
      o*=mix(.89,.33,inside*shutter*.96);
    }
    #ifdef TENEMENT
      if(home.z>.5&&id<13.5&&id!=5.) {
        vec3 local=normalize(gl_FrontFacing?objN:-objN);
        lamps+=spill(objP,local,col,metal)*(1.-smoothstep(174.,452.,distance(cameraPosition,p)));
      }
    #endif
    #ifdef LIFT
      // 桁架上的光由固定燈籠照入。雨痕同時改變鋼軌的亮度和粗糙度。
      vec4 rain=texture(grain,vec2(uv.x*.83,uv.y*.048)+.014*fine.ga);
      weather*=.66+.582*rain.r+.19*rain.a;
      rough=clamp(rough-.09+.22*(rain.r-.54),.206,.946);
      o*=.81+.292*dirt.r;
    #endif
    #ifdef LUGSAIL
      // 日輪與縫線沿著未受力的布座標著色，讓圖案隨帆面彎曲。模糊寬度依當前像素大小決定。
      vec2 co=sailFold;
      vec2 d=(co-vec2(.5,.541))*vec2(1.,1.26);
      float r=length(d);
      float footprint=clamp(.527*length(fwidth(d)),.001,.29);
      float amp=1.-smoothstep(.037,.122,footprint);
      float ring=1.-smoothstep(.021-footprint,.021+footprint,abs(r-.187));
      float disc=1.-smoothstep(.096-footprint,.096+footprint,r);
      float radial=atan(d.y,d.x+.00001);
      float spoke=smoothstep(.68,.925,cos(12.*radial))*
        (1.-smoothstep(.283-footprint,.283+footprint,r))*smoothstep(.182,.208,r);
      float rays=max(ring,max(disc,spoke*mix(.24,1.,amp)));
      float edge=min(.5-abs(co.x-.5),(.5-abs(co.y-.5))*1.26);
      float stripe=1.-smoothstep(.012-footprint,.012+footprint,abs(edge-.054));
      float plain=smoothstep(.028-footprint,.028+footprint,edge);
      vec3 stamp=col.g>.21?vec3(.67,.036,.009):vec3(1.18,.651,.215);
      col=mix(vec3(.103,.013,.007),col,plain);
      col=mix(col,stamp,max(stripe,rays));
      vec4 flax=texture(grain,co*vec2(3.11,5.73));
      vec4 canvas=texture(shale,co*vec2(6.,10.));
      float line=fract(co.x*13.);
      float seam=(1.-smoothstep(.003,.079,min(line,1.-line)))*amp;
      float y=6.*co.y;
      float arch=sin(3.141593*fract(y));
      float slant=sin(86.*co.x+11.28*co.y+flax.a*3.64);
      weather=.86+.31*(flax.r-.5)+.26*(canvas.b-.5)+.075*amp*slant;
      weather*=.768+.321*arch+.172*seam;
      vec3 along=normalize(cross(vec3(.0,1.,.0),n));
      n=normalize(n+amp*along*(.136*slant-.072*seam)*arch);
      // 晨光透過單層油布。竹肋處有包邊，透光量較低。
      float glow=.146+.29*shadow(p,n)*cloudShade(p)*sat(-dot(n,sun));
      lamps+=vec3(.871,.782,.661)*col*glow*(.33+.71*arch)*(.598+.61*flax.a);
    #endif
    #ifdef HATCH
      // 同一側的簷燈、底燈分別照到榫座和承重桁。越靠近貨廂深處，天光越少。
      vec3 v=vec3(abs(objP.x),objP.y,abs(objP.z));
      vec3 high=vec3(5.194,5.81,4.17)-v;
      vec3 low=vec3(5.521,-1.91,4.36)-v;
      float inside=smoothstep(-.57,.18,v.y)*(1.-smoothstep(6.61,8.3,v.y));
      float front=smoothstep(1.61,4.03,v.z);
      vec3 axis=vec3(sign(objP.x),1.,sign(objP.z))*(gl_FrontFacing?objN:-objN);
      float top=(.45+.55*sat(dot(axis,normalize(high))))/(1.+dot(high,high)*.213);
      float floorLight=(.35+.65*sat(dot(axis,normalize(low))))/(1.+dot(low,low)*.452);
      float lamp=top*(.36+.64*inside)+floorLight*(1.-smoothstep(.21,1.71,v.y))*.834;
      o*=1.-.41*inside*(1.-front);
      if(id>1.5&&id<3.5) {
        vec4 run=texture(grain,uv*vec2(1.012,.13)+.021*dirt.ar);
        float edge=smoothstep(.57,.956,.768*run.a+.41*fine.b+.169*dirt.b);
        col*=.819+.242*run.r;
        col=mix(col,id<2.5?vec3(.053,.11,.097):vec3(.206,.076,.037),.691*edge);
        rough+=.113*edge;
        metal*=1.-.441*edge;
      }
      float silk=id>5.5&&id<6.5?1.:0.;
      lamps+=vec3(1.42,.75,.336)*(col+.014)*lamp*(2.33+1.04*silk);
      lamps+=vec3(.486,.243,.137)*col*inside*(.41+.59*front)*(.623+.804*silk);
    #endif
    #ifdef RIGGING
      if((id>5.5&&id<6.5)||id>14.5) {
        vec2 axis=vec2(objP.x,(objP.y+.56-.87*objP.z/71.)/.96);
        // 壓力囊和尾帆在 Blender 有各自的材質號。用面組識別，避免繡帶誤用底布的褶線。
        bool body=id>14.5&&id<15.5;
        bool tail=id>15.5;
        bool red=col.r>col.g*4.3&&col.b<.096;
        bool trim=!red&&!body&&!tail&&col.r>col.b*3.4;
        vec2 turn=vec2(objP.z/12.,atan(-axis.x,axis.y)*3.8197186);
        vec2 cloth=vec2(objP.z,turn.y*5.796);
        vec3 around=normalize(mat3(modelMatrix)*vec3(-axis.y,axis.x*.96,0.));
        vec3 along=normalize(mat3(modelMatrix)[2]);
        if(tail){
          // 展開的尾翼以舵根為放射中心。褶線順著受力的竹肋延伸。
          vec2 q=abs(objP.x)>13.?vec2(objP.z-42.,abs(objP.x)-9.):
            objP.y>0.?vec2(objP.z-45.,objP.y-11.):vec2(objP.z-48.,-objP.y-8.);
          cloth=vec2(length(q),atan(q.y,q.x)*14.);
          turn=cloth*vec2(.307,.218);
        }
        vec4 nap=texture(grain,cloth*vec2(.212,.529));
        vec4 stain=texture(grain,cloth*vec2(.039,.019)+.025*nap.ar);
        vec2 seam=abs(fract(turn+.5)-.5);
        float resolve=1.-smoothstep(.031,.172,length(fwidth(turn)));
        vec2 tension=exp(-seam*vec2(25.,17.));
        float edge=max(tension.x,tension.y);
        float rib=1.-smoothstep(.002,.019,min(seam.x,seam.y));
        vec4 wick=texture(grain,cloth*vec2(.119,.0136)+.019*stain.ra);
        float soil=smoothstep(.415,.915,stain.a*.71+nap.g*.16+wick.r*.397+.181*edge);
        float broken=smoothstep(.622,.866,wick.a*.74+nap.r*.31+.058*fine.r);
        float patina=1.-(gl_FrontFacing?openness.x:openness.z);
        float bleach=broken*(.142+.488*edge);
        if(red) {
          vec3 dye=paint*mix(.301,.921,sat(col.r*1.351))*(tail?.94:.881);
          col=mix(dye,vec3(.214,.142,.097),bleach*.744);
          col=mix(col,vec3(.031,.026,.022),.277*soil+.089);
        }else if(trim) {
          // 日輪和風尾用舊金箔。磨損處露出偏紅的底漆，讓高光在逆光面中斷。
          float leafLoss=smoothstep(.528,.884,.51*nap.a+.34*wick.r+.34*stain.a);
          col=mix(vec3(.541,.263,.079),vec3(.132,.052,.023),leafLoss);
          metal=.73*(1.-.719*leafLoss);
        }else{
          col*=vec3(.738,.773,.834);
          col=mix(col,vec3(.111,.058,.034),.386*soil+.288*patina);
          col=mix(col,vec3(.374,.269,.161),bleach);
        }
        weather=.828+.283*(nap.a-.5)+.313*(wick.r-.5)+.401*(stain.r-.5)+.119*(fine.b-.5);
        weather*=mix(.59,1.,smoothstep(-21.,15.,objP.y));
        weather*=1.-resolve*(.26*rib+.14*edge);
        if(body){
          // 箍帶兩側的束褶與雙道鎖線。使用囊體圓周座標，背面的接縫也維持週期連續。
          vec2 dart=fract(turn+.5)-.5;
          float crease=sin(109.*turn.x+3.26*nap.a+17.*dart.y)*tension.y;
          float pleat=sin(62.83185*turn.y+2.78*nap.g+15.*dart.x)*tension.x;
          vec2 stitch=1.-smoothstep(vec2(.0009),vec2(.006,.011),abs(seam-vec2(.013,.029)));
          float grainEdge=(.37+.63*nap.r)*max(stitch.x,stitch.y);
          float ripple=sin(3.6*cloth.x+1.37*cloth.y+stain.r*6.12+nap.g*1.21);
          n=normalize(n+resolve*(around*(.196*pleat+.107*crease+.052*ripple)
            +along*(.161*crease-.09*pleat+.031*ripple)));
          float band=sin(21.964*floor(turn.y+.5)+40.113*floor(turn.x+.5));
          weather*=1.+resolve*(.051*crease+.068*pleat+.328*grainEdge+.061*ripple)+.074*band;
        }else if(tail) {
          float wrinkle=sin(2.16*cloth.y+.16*cloth.x+.62*stain.a+.329*nap.g);
          vec3 span=cross(n,along);
          n=normalize(n+.119*wrinkle*span);
          weather*=.94+.134*wrinkle+.09*nap.g;
        }
        weather=max(.16,weather);
        rough=trim?.364+.21*wick.g:.766+.184*stain.a;
        leaf=trim?.0:tail?.135:.043;
        if(tail){
          // 紗面的背光穿透僅用在單層尾帆。上方受光透出暖紅，陰面保留編織層次。
          float above=smoothstep(-31.,32.,objP.y);
          float transmit=.22+.572*sat(-dot(n,sun));
          lamps+=col*vec3(1.51,.87,.52)*transmit*(.59+.41*above)*(.651+.493*nap.r);
        }
      }
      if(id>1.5&&id<3.5) {
        // 海拔高的船腹沿著鉚縫滲水。銅面與氧化斑保有各自的反射率。
        vec4 run=texture(grain,uv*vec2(.583,.061)+.025*dirt.gr);
        float pore=1.-(gl_FrontFacing?openness.x:openness.z);
        float worn=smoothstep(.551,.908,run.a*.74+dirt.g*.38+.162*fine.a+.253*pore);
        col*=id<2.5?vec3(.631,.571,.512):vec3(.802,.863,.869);
        col=mix(col,id<2.5?vec3(.032,.073,.063):vec3(.077,.041,.026),.699*worn);
        rough=min(.757,rough+.083+.11*worn);
        metal*=1.-.649*worn;
      }
      if(id>.5&&id<1.5) {
        col*=vec3(.63,.66,.7);
        float edge=smoothstep(.52,.83,.745*dirt.a+.23*fine.b);
        col=mix(col,vec3(.094,.044,.017),.367*edge);
      }
      // 燈映在艙壁和窗框，甲板上的身影仍能擋住它。
      if(objP.y< -21.&&objP.y> -34.&&abs(objP.z)<37.){
        vec4 loc=cabin(objP.z);
        vec2 dist=abs(objP.xz-vec2(0.,loc.x))-.5*loc.yz;
        float ratio=loc.x/49.;
        float alt=-31.98+3.21*sq(ratio)+.86*sq(sq(ratio))+.53*loc.w;
        float glow=1./(1.+2.41*dot(max(dist,vec2(0.)),max(dist,vec2(0.)))+.73*sq(objP.y-alt));
        lamps+=vec3(.436,.163,.043)*(col+.077)*glow;
      }
    #endif
    #ifdef HYDRAULIC
      float radius=length(objP.xy);
      float rim=smoothstep(51.,65.,radius);
      float phase=atan(objP.y,objP.x)/6.2831853;
      vec2 frame=gl_FrontFacing?openness.xy:openness.zw;
      // 輻木木紋順著半徑，輪緣改用沿圓周延伸的板材。接近軸心和板端處有油汙、水蝕。
      vec2 spoke=vec2(phase*64.,radius);
      vec2 hoop=vec2(radius+objP.z*.73,phase*12.);
      vec4 oil=texture(grain,hoop*vec2(.271,1.)+dirt.ar*.067);
      vec4 streak=texture(grain,spoke*vec2(1.,.032)+fine.ar*.038);
      float dirtLine=.471*oil.a+.366*dirt.r+.294*streak.a;
      float sludge=smoothstep(.401,.917,dirtLine+.21*(1.-frame.y));
      float wetness=sat(.067+.644*rim+.261*sludge+.147*oil.a-.093);
      if(id<1.5){
        if(tint.r>tint.g*4.1)col=mix(col,paint,.729);
        vec4 heart=texture(grain,spoke*vec2(2.,.133)+.029*streak.gr);
        vec4 end=texture(grain,hoop*vec2(2.87,1.)+.031*oil.ra);
        float fibre=mix(heart.r,end.a,rim);
        float bleach=smoothstep(.46,.77,.55*fine.a+.42*dirt.a+.17*fibre);
        float old=sin(8.56*floor(phase*24.+.5)+.47*floor(radius));
        col=mix(col,vec3(.123,.082,.059),.526*bleach);
        col=mix(col,vec3(.031,.027,.021),.34*sludge);
        weather*=.491+.348*fibre+.167*old;
        rough=mix(.741,.316,wetness);
      }else{
        float scale=smoothstep(.412,.791,.712*dirt.a+.257*oil.r+.247*(1.-frame.x)+.101*fine.a);
        vec3 oxide=id<2.5?vec3(.033,.099,.081):vec3(.149,.044,.017);
        col=mix(col,oxide,.602*scale);
        // 銅圈擦亮的平行細紋只在近處出現，以免高速移動時閃爍。
        float rings=sin(radius*68.4+.4*fine.a)*(1.-smoothstep(.014,.081,fwidth(radius)));
        col*=mix(.804,1.103,streak.a)+.084*rings;
        metal*=1.-.616*scale;
        rough=mix(rough+.118*scale,.197+.083*oil.g,wetness*.746)-.045*rings;
        weather*=.794-.139*sludge;
      }
      weather*=1.-.328*wetness;
      o*=.782+.166*abs(objN.z)+rim*.042;
    #endif
    vec3 n0=vec3(fine.r-.5,fine.g-.5,fine.r-.5);
    n=normalize(n+(n0-n*dot(n0,n))*(metal>.2?.085:.27));
    #if defined(HYDRAULIC) || defined(RIGGING)
      // 正反面分開投射。近層對應箍件、索具下的小溝，遠層用來壓住梁架下的天光。
      vec2 access=gl_FrontFacing?openness.xy:openness.zw;
      float pinch=1.-access.x;
      o*=mix(.286,1.,dot(access,vec2(.366,.634)));
      weather*=1.-.316*pinch-.104*(1.-access.y);
      rough=min(.99,rough+.094*pinch);
    #endif
    col*=weather;
  #endif
  vec3 lit=surface(col,p,n,rough,metal,o,leaf)+lamps*(1.-clay);
  if(id>13.5&&id<14.5){
    float face=sat(dot(n,normalize(cameraPosition-p)));
    float wick=face*face;
    float fold=.90+.07*cos(137.*objP.y)+.061*texture(grain,objP.xy*.713).r;
    vec3 silk=mix(vec3(.48,.066,.008),vec3(3.38,1.09,.224),wick)*fold;
    lit=mix(silk,lit,clay);
  }
  if(id>4.5&&id<5.5){
    #ifdef RIGGING
      lit=mix(salon(objP,n,p,col),lit,clay);
    #else
      lit=mix(col*vec3(3.1,2.3,1.45),lit,clay);
    #endif
  }
  gl_FragColor=vec4(film(scatter(lit,p)),1.);
}
`;

const skyVert=/* glsl */`
varying vec3 land;
void main() {
  land=position;
  vec4 s=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
  gl_Position=s.xyww;
}
`;
const skyFrag=air+/* glsl */`
#ifdef CLOUD_DECK
  uniform sampler2D deck;
#endif
float hazeLayer(vec2 uv) {
  vec4 a=texture(grain,uv*vec2(.61,1.)*.73);
  vec2 p=uv+.183*a.ag;
  vec4 b=texture(grain,p*vec2(1.87,1.43));
  vec4 c=texture(grain,p*vec2(5.6,4.27));
  return a.a+.41*b.r+.215*c.g+.096*c.a+.055*texture(grain,p*31.).g;
}
void main() {
  vec3 v=normalize(land);
  float z=smoothstep(-.025,.675,v.y);
  float glare=max(0.,dot(sun,v));
  float d=sqrt(max(0.,2.-2.*glare));
  float sunset=pow(glare,4.);
  vec3 zenith=vec3(.04,.137,.238);
  vec3 rim=mix(vec3(.578,.811,.962),vec3(1.374,.914,.555),sunset);
  vec3 sky=mix(rim,zenith,pow(z,.38));
  vec2 q=v.xz/(.273+max(.0,v.y))*.227+clock*vec2(.000584,-.000358);
  float c=hazeLayer(q);
#ifdef CLOUD_DECK
  // 以雲帶質心高度做視差校正。體積取樣記錄自雲底看上去的總遮蔽、日光和天光。
  vec3 offset=cameraPosition-vec3(66.+6.6*clock,190.,-760.-1.91*clock);
  vec3 angle=normalize(v*(4010.-cameraPosition.y)+offset*max(0.,v.y));
  vec2 st=vec2(.5+atan(angle.x,-angle.z)*.2387324146,asin(clamp(angle.y,.0,1.))*.63661977);
  // 高度場以上的紊流只改變遠雲外緣，兩層小渦順風緩慢移動。
  vec2 air=st*vec2(8.2,3.075);
  vec4 eddy=texture(grain,air+.00051*clock);
  vec4 curl=texture(grain,air*4.931+.0027*clock+eddy.ag*.217);
  vec4 dust=texture(grain,air*11.824+.0041*clock+curl.ra*.121);
  vec2 fringe=.67*(eddy.ra-.5)+.307*(curl.ar-.5)+.139*(dust.ra-.5);
  vec2 axis=vec2(.00761,.02029);
  vec3 cloudData=texture(deck,st+axis*fringe).rgb;
  float noise=.487*eddy.g+.293*curl.a+.22*dust.r;
  cloudData*=1.+(.72*noise-.32)*(1.-cloudData.r);
  float f=smoothstep(.038,.671,cloudData.r);
  cloudData.g*=1.+(noise-.439)*(.61+.477*f);
  float cover=cloudData.r;
  float clear=smoothstep(.028,.48,angle.y);
  float weight=cover*(.73+.27*clear);
  // 高處的細卷雲先在積雲後方接光。
  float filament=smoothstep(.592,1.034,c)*smoothstep(.0,.36,v.y);
  sky=mix(sky,vec3(.844,.854,.892)*(.91+.47*sunset),.106*filament);
  vec3 base=vec3(.084,.139,.231)*cover;
  vec3 ambient=vec3(.315,.357,.472)*cloudData.b;
  vec3 sunward=vec3(1.412,1.173,.903)*cloudData.g*(.763+1.169*sunset);
  // 雲腹保留藍色的散射，迎著晨光的薄緣則有更亮的銀邊。
  float fringeLight=texture(deck,st+axis*fringe+vec2(.00174,-.0046)).r;
  sunward*=1.+.286*(cover-fringeLight)+.631*(1.-cover)*clear;
  vec3 cloud=base+ambient+sunward;
  cloud=mix(rim*cover*.927,cloud,.795+.205*clear);
  sky=sky*(1.-weight)+cloud*(.73+.27*clear);
#else
  float c1=hazeLayer(q+sun.xz*.013);
  float shade=smoothstep(-.07,.124,c-c1);
  float weight=smoothstep(.662,.958,c)*smoothstep(-.01,.18,v.y);
  vec3 underside=mix(vec3(.34,.476,.57),vec3(1.343,1.116,.976),shade);
  vec3 cloud=underside*(.91+.31*c+.39*sunset)+vec3(.94,.68,.35)*pow(glare,9.)*.71;
  sky=mix(sky,cloud,weight);
#endif
  float glow=.011/(d*d+.0093)+.347*pow(glare,18.)+.119*pow(glare,2.);
  sky+=vec3(1.63,1.067,.512)*glow*(1.-.66*weight);
  sky+=vec3(1.173,1.084,.611)*8.1*(1.-smoothstep(.0071,.009,d))*(1.-.97*weight);
  gl_FragColor=vec4(film(sky),1.);
}
`;

// 固定建築的近景陰影在日照平面上移動，每跳 128 公尺才需重繪。圖邊保留 72 公尺，
// 在兩張圖的共用部分用整數紋素對齊。同一時刻從前後方向進入都能取得同一片投影。
function streetShadows(renderer,env,fine,ortho,shadow,sun,uniforms){
  if(!fine)return null;
  const width=Math.min(renderer.capabilities.maxTextureSize,env.sampleGrid?4096:3072);
  const camera=new T.OrthographicCamera(-256,256,256,-256,3,6600);
  camera.quaternion.copy(ortho.quaternion);
  const target=new T.WebGLRenderTarget(width,width,{depthBuffer:true});
  const depth=new T.DepthTexture(width,width,T.UnsignedIntType);
  depth.magFilter=depth.minFilter=T.LinearFilter;
  depth.compareFunction=T.LessEqualCompare;
  target.depthTexture=depth;
  uniforms.street={value:depth};
  uniforms.streetStep={value:512/width};
  uniforms.streetVP={value:new T.Matrix4()};
  const stationary=new T.Scene();
  let leaves;
  // 複本共用同一組頂點。幕後關閉某一層時，不會改動下一次回到成片的陰影。
  function include(group,material) {
    group.updateWorldMatrix(true,true);
    group.traverseVisible(m=>{
      if(!m.isMesh)return;
      const copy=m.isInstancedMesh?m.clone(false):new T.Mesh(m.geometry,material);
      copy.material=material;
      copy.matrixAutoUpdate=false;
      copy.matrix.copy(m.matrixWorld);
      stationary.add(copy);
    });
  }
  function fill(world,grove){
    include(world,shadow);
    leaves=new T.MeshBasicMaterial({map:grove.map,alphaTest:.44,side:T.DoubleSide,colorWrite:false});
    include(grove.trees,leaves);
  }
  const u=new T.Vector3().setFromMatrixColumn(ortho.matrixWorld,0);
  const v=new T.Vector3().setFromMatrixColumn(ortho.matrixWorld,1);
  let previousX,previousY;
  function update(eye){
    const center=eye.position;
    const x=Math.round(center.dot(u)/128);
    const y=Math.round(center.dot(v)/128);
    if(x===previousX&&y===previousY)return;
    camera.position.copy(sun).multiplyScalar(3370).addScaledVector(u,x*128).addScaledVector(v,y*128);
    camera.updateMatrixWorld();
    uniforms.streetVP.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const old=renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.render(stationary,camera);
      previousX=x;previousY=y;
    }finally{renderer.setRenderTarget(old);}
  }
  env.onDispose(()=>{
    leaves?.dispose();
    for(const m of stationary.children)if(m.isInstancedMesh)m.dispose();
    stationary.clear();
    target.dispose();
  });
  return {fill,update};
}

export function sunlight(layer, env, fine) {
  const {renderer,scene}=layer;
  const maps=patina();
  const sun=new T.Vector3(-.96126,.64941,-.27564).normalize();
  const w=fine?Math.min(4096,renderer.capabilities.maxTextureSize):1536;
  const size=3130;
  const ortho=new T.OrthographicCamera(-size*.5,size*.5,size*.5,-size*.5,3,6600);
  const focus=new T.Vector3(14,185,-790);
  ortho.up.set(0,0,-1);ortho.position.copy(focus).addScaledVector(sun,3370);
  ortho.lookAt(focus);ortho.updateMatrixWorld();
  const target=new T.WebGLRenderTarget(w,w,{depthBuffer:true});
  const depth=new T.DepthTexture(w,w,T.UnsignedIntType);
  depth.magFilter=depth.minFilter=T.LinearFilter;
  depth.compareFunction=T.LessEqualCompare;
  target.depthTexture=depth;
  const uniforms={
    clock:{value:0},basalt:{value:bedrock(fine?768:384)},grain:{value:maps.noise},shale:{value:maps.rock},sun:{value:sun},
    byCell:{value:null},byLamp:{value:null},lampStrength:{value:1},
    lightOn:{value:1},clay:{value:0},mistOn:{value:1},penumbra:{value:size/w},
    umbra:{value:depth}, lightVP:{value:new T.Matrix4().multiplyMatrices(ortho.projectionMatrix,ortho.matrixWorldInverse)}
  };
  const moving=new T.Scene();
  scene.add(moving);
  // 覆蓋隔河舷側和兩個輪緣，保留母帶約 17.5 公分的紋素間距。
  const local=new T.OrthographicCamera(-336,336,336,-336,.1,1600);
  const localW=fine?Math.min(renderer.capabilities.maxTextureSize,env.sampleGrid?3840:2560):4;
  const detail=new T.WebGLRenderTarget(localW,localW,{depthBuffer:true});
  const contact=new T.DepthTexture(localW,localW,T.UnsignedIntType);
  contact.minFilter=contact.magFilter=T.LinearFilter;
  contact.compareFunction=T.LessEqualCompare;
  detail.depthTexture=contact;
  uniforms.contact={value:contact};
  uniforms.contactVP={value:new T.Matrix4()};
  const defines=fine?{FINE:1}:{};
  const shade=env.assets?.getImage?.('sunfall');
  if(shade?.img&&shade.width===1024&&shade.height===1024){
    const shadowMap=new T.Texture(shade.img);
    shadowMap.wrapS=shadowMap.wrapT=T.RepeatWrapping;
    shadowMap.flipY=false;
    shadowMap.colorSpace=T.NoColorSpace;
    shadowMap.needsUpdate=true;
    defines.CLOUD_SHADE=1;
    uniforms.sunfall={value:shadowMap};
    uniforms.coverStrength={value:1};
    env.onDispose(()=>shadowMap.dispose());
  }
  const reference=env.assets?.getImage?.('skylight');
  if(reference?.img&&reference.width===3072&&reference.height===2304&&renderer.capabilities.maxTextureSize>=3072){
    const field=img=>{
      const volume=new T.Texture(img);
      volume.flipY=false;
      volume.colorSpace=T.NoColorSpace;
      volume.minFilter=volume.magFilter=T.LinearFilter;
      volume.generateMipmaps=false;
      volume.needsUpdate=true;
      env.onDispose(()=>volume.dispose());
      return {value:volume};
    };
    defines.SKY_FIELD=1;
    uniforms.probes=field(reference.img);
    uniforms.skyStrength={value:1};
    const side=env.assets.getImage('lateral');
    if(side?.img&&side.width===reference.width&&side.height===reference.height){
      defines.SKY_SIDES=1;
      uniforms.skySides=field(side.img);
    }
  }
  const reflections=env.assets?.getImage?.('reflections');
  if(fine&&reflections?.img&&reflections.width===768&&reflections.height===2304&&renderer.capabilities.maxTextureSize>=2304){
    const cube=new T.Texture(reflections.img);
    cube.flipY=false;
    cube.colorSpace=T.NoColorSpace;
    cube.minFilter=cube.magFilter=T.LinearFilter;
    cube.generateMipmaps=false;
    cube.needsUpdate=true;
    defines.POLISH=1;
    uniforms.reflections={value:cube};
    uniforms.polish={value:1};
    env.onDispose(()=>cube.dispose());
  }
  const build=(vertexShader,fragmentShader,extra={})=>new T.ShaderMaterial({
    uniforms,defines,vertexShader,fragmentShader,...extra
  });
  const rock=build(solidVert,solidFrag,{vertexColors:true,defines:{...defines,KARST:1},side:T.DoubleSide});
  const solid=build(solidVert,solidFrag,{vertexColors:true,side:T.DoubleSide});
  const canal=build(solidVert,solidFrag,{vertexColors:true,defines:{...defines,CANAL:1},side:T.DoubleSide});
  const homes=(floors,front,q)=>build(solidVert,solidFrag,{vertexColors:true,defines:{...defines,TENEMENT:1},
    uniforms:{...uniforms,home:{value:new T.Vector3(floors,front,q)}},side:T.DoubleSide});
  const hydraulic=(color)=>build(solidVert,solidFrag,{vertexColors:true,defines:{...defines,HYDRAULIC:1},
    uniforms:{...uniforms,paint:{value:new T.Color(color)}},side:T.DoubleSide});
  const fabric=(color)=>build(solidVert,solidFrag,{vertexColors:true,defines:{...defines,RIGGING:1},
    uniforms:{...uniforms,paint:{value:new T.Color(color)}},side:T.DoubleSide});
  const skyOpts={side:T.BackSide,depthWrite:false};
  const bank=env.assets?.getImage?.('cloudband');
  if(bank?.img&&bank.width===4096&&bank.height===1536){
    const deck=new T.Texture(bank.img);
    deck.colorSpace=T.NoColorSpace;
    deck.flipY=false;
    deck.needsUpdate=true;
    skyOpts.defines={...defines,CLOUD_DECK:1};
    skyOpts.uniforms={...uniforms,deck:{value:deck}};
    env.onDispose(()=>deck.dispose());
  }
  const sky=new T.Mesh(new T.BoxGeometry(2,2,2),build(skyVert,skyFrag,skyOpts));
  sky.frustumCulled=false;sky.renderOrder=500;scene.add(sky);
  const shadow=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});
  const street=streetShadows(renderer,env,fine,ortho,shadow,sun,uniforms);
  // 固定的陽光、靜態的山谷。只在裝載後做一次深度測量，移動中的模型另行處理。
  const lamps={};
  function bake(group,grove) {
    Object.assign(lamps,collectLights(group,env,uniforms));
    const old=renderer.getRenderTarget();
    const shadowScene=new T.Scene();
    shadowScene.overrideMaterial=shadow;
    shadowScene.add(group);
    renderer.setRenderTarget(target);
    renderer.render(shadowScene,ortho);
    if (grove) {
      const leaves=new T.MeshBasicMaterial({map:grove.map,alphaTest:.44,side:T.DoubleSide,colorWrite:false});
      shadowScene.remove(group);
      shadowScene.add(grove.trees);
      shadowScene.overrideMaterial=leaves;
      const clear=renderer.autoClear;
      renderer.autoClear=false;
      renderer.render(shadowScene,ortho);
      renderer.autoClear=clear;
      leaves.dispose();
      scene.add(grove.trees);
    }
    renderer.setRenderTarget(old);
    scene.add(group);
    street?.fill(group,grove);
  }
  const point=new T.Vector3(),across=new T.Vector3(),up=new T.Vector3();
  across.setFromMatrixColumn(ortho.matrixWorld,0);
  up.setFromMatrixColumn(ortho.matrixWorld,1);
  function update(eye) {
    if(!fine)return;
    street.update(eye);
    eye.getWorldDirection(point).multiplyScalar(145).add(eye.position);
    // 把視錐對齊陰影紋素。靜物的影子不會隨鏡頭移動打顫。
    for(const u of [across,up]){
      const k=point.dot(u),scale=672/localW;
      point.addScaledVector(u,Math.round(k/scale)*scale-k);
    }
    local.position.copy(point).addScaledVector(sun,806);
    local.quaternion.copy(ortho.quaternion);
    local.updateMatrixWorld();
    uniforms.contactVP.value.multiplyMatrices(local.projectionMatrix,local.matrixWorldInverse);
    const old=renderer.getRenderTarget();
    moving.overrideMaterial=shadow;
    renderer.setRenderTarget(detail);
    renderer.render(moving,local);
    renderer.setRenderTarget(old);
    moving.overrideMaterial=null;
  }
  env.onDispose(()=>{
    detail.dispose();
    target.dispose();shadow.dispose();maps.noise.dispose();maps.rock.dispose();uniforms.basalt.value.dispose();
  });
  return {uniforms,defines,lamps,build,rock,solid,canal,homes,hydraulic,fabric,sky,bake,sun,moving,update};
}
