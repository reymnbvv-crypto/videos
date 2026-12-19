// 將街屋、辦公室、瀝青和金屬細節畫進同一張材質圖。各區塊不使用字型。
import { THREE as T } from '../../engine/three.js';
import { paper, grad, fill, line, poly, dot, createPRNG, grainField } from './ink.js?v=26b90a1fd3ef';
const tile=512;
const { floor, min, max }=Math;
export const M={ paint:0, offices:1, louver:2, flats:3, stone:4, steel:5, road:6,
  windows:7, glass:8, alloy:9, grille:10, slab:11, neon:12, brass:13, black:14, water:15 };

function facade(c,kind,r) {
  const homes=kind===3, detail=kind===7, glass=kind===8;
  const rows=homes?7:detail?4:12, cols=homes?4:detail?6:16, w=512/cols, h=512/rows;
  fill(c,grad(c,0,0,512,0,'#263750','#566374','#243149'),0,0,512,512);
  for(let y=0;y<rows;y++) {
    const open=r(), inner=r()>.28;
    for(let x=0;x<cols;x++) {
      c.save(); c.translate(x*w,y*h);
      const bright=r()<(open>.8?.84:open>.38?.33:.055);
      const warm=inner&&r()<.25;
      const factor=bright?(r()*.57+.39):r()*.18;
      fill(c,'#10192a',0,0,w,h);
      fill(c,grad(c,0,0,0,h,'#6a8199','#1c2c48','#101829'),1,4,w-2,h*.75);
      c.globalAlpha=factor;
      fill(c,warm?'#ffb986':'#9cdeed',1,4,w-2,h*.74);
      if(bright){
        fill(c,warm?'#ffefbb':'#ebffff',1,h*.1,w-2,h*.085);
        fill(c,'#0c1323',w*.09,h*.43,w*.05,h*.4);
        for(let z=0;z<4;z++){
          const dh=r()*h*.27;
          fill(c,'#1a2842',r()*w,h*.77-dh,w*(.06+r()*.26),dh);
        }
        if(r()>.67) for(let y=9;y<h*.65;y+=4) fill(c,'#0d193660',0,y,w,2);
        if(r()>.73) fill(c,'#1c223c94',3,4,w*r(),h*.72);
      }
      c.globalAlpha=1;
      const metal=homes?'#435571':'#313f52';
      fill(c,metal,0,h*.8,w,h*.19);
      fill(c,'#74869a',0,h*.79,w,1.3);
      fill(c,'#0c1022',0,h*.94,w,h*.07);
      fill(c,'#8fbad2',1,2,1,h*.8);
      if(homes){
        fill(c,'#0b1224',0,h*.81,w,h*.12);
        for(let i=0;i<14;i++) fill(c,'#05122a',i*w/14,h*.555,1.7,h*.28);
        fill(c,'#182432',0,h*.55,w,4);
        fill(c,'#637590',0,h*.535,w,1.7);
        if(r()>.37) {
          fill(c,'#697583',8,h*.56,26,14); dot(c,17,h*.65,5,'#34364a');
        }
      }
      c.restore();
    }
  }
  if(glass||detail){
    c.globalCompositeOperation='screen';
    for(let i=0;i<40;i++){
      const x=r()*840;
      poly(c,i%3?'#97e5ff0a':'#dafaff11',x,0,x+r()*45,0,x-300,512,x-330,512);
    }
    c.globalCompositeOperation='source-over';
  }
}

export function atlas() {
  const sheet=paper(tile*4,tile*4), rnd=createPRNG(12068);
  const n=grainField(885);
  for(let i=0;i<16;i++) {
    const c=paper(tile,tile,true);
    fill(c,'#ffffff',0,0,tile,tile);
    if([1,3,7,8].includes(i)) facade(c,i,rnd);
    if([2,10,11].includes(i)){
      const s=i===2?16:i===11?64:8;
      fill(c,'#192336',0,0,512,512);
      for(let j=0;j<512;j+=s) {
        fill(c,grad(c,0,j,0,j+s,'#161d2b','#5c687b','#273140','#0d1422'),0,j,512,s);
        fill(c,'#a8bcd5',0,j,512,i===11?4:1);
        if(i===11) for(let x=0;x<512;x+=48) {
          fill(c,'#080f1b',x+5,j+10,39,38);
          fill(c,'#2a3745',x+6,j+16,37,4);
        }
      }
      for(let x=0;x<512;x+=128) {
        fill(c,'#131e2b',x,0,6,512);
        fill(c,'#7f8e9a',x+6,0,2,512);
      }
    }
    if([4,5,9,13,14].includes(i)) {
      const concrete=i===4, black=i===14, bronze=i===13;
      fill(c, concrete?'#87969f':black?'#1a1a26':bronze?'#956244':
        grad(c,0,0,512,0,'#6a7d98','#b2dff2','#506174','#354c6c','#869eb3','#455675','#6a7d98'),0,0,512,512);
      if (i!==9) for(let y=0;y<512;y+=128) {
        fill(c,'#07102491',0,y,512,4);
        fill(c,black?'#5f4f55':'#e6fafca9',0,y+4,512,1.8);
        for(let x=0;x<512;x+=256){
          fill(c,'#07132b71',x,y,3,128);
          for (const dx of [14,242]) for (const dy of [18,106]){
            dot(c,x+dx,y+dy+1,3.4,'#c4e3ec77');
            dot(c,x+dx,y+dy,3,'#061528b5');
          }
        }
        for(let j=0;j<70;j++){
          const x=rnd()*512, h=rnd()**2*124;
          fill(c,grad(c,0,y,0,y+h,'#0806152a','#13101b00'),x,y,rnd()*6,h);
        }
      }
      if(black||bronze) for(let j=0;j<130;j++){
        const x=rnd()*512, y=rnd()*512, r=rnd()*55;
        line(c,'#20111d66',1.3,x,y,x+r*.36,y-r*.14,x+r*.66,y+r*.1,x+r,y-r*.27);
      }
    }
    if(i===6||i===15) fill(c,i===6?'#24334a':'#293c53',0,0,512,512);
    if(i===12) {
      fill(c,grad(c,0,0,0,512,'#4a6b9c','#9bc4d9','#eefcff','#9ac4d9','#4874a5'),0,0,512,512);
      for(let x=0;x<512;x+=64) fill(c,'#080f2526',x,0,2,512);
    }
    if(i) {
      const data=c.getImageData(0,0,512,512);
      for(let y=0,j=0;y<512;y++) for(let x=0;x<512;x++,j+=4) {
        let v=(rnd()-.5)*(i===6?37:i===4?31:12);
        if([4,5,6,9,13,14,15].includes(i)) {
          const ratio=i===15?.18:i===5||i===9?4:1;
          v+=n(x*.032*ratio,y*.03)*18+n(x*.18*ratio,y*.12)*14;
          if(i===4||i===6) v+=n(x*.65,y*.45)*28;
        }
        for(let k=j;k<j+3;k++) data.data[k]+=v;
      }
      c.putImageData(data,0,0);
    }
    sheet.drawImage(c.canvas,(i%4)*tile,floor(i/4)*tile);
  }
  const texture=new T.CanvasTexture(sheet.canvas);
  texture.flipY=false;
  texture.anisotropy=1;
  return texture;
}

export function cityInk() {
  // 直接在顯示色域畫賽璐璐色階，窗格、背光邊和雨霧各自有獨立明度。
  const uniforms={
    sheet:{value:atlas()}, fog:{value:new T.Vector3(.29,.45,.58)},
    depth:{value:new T.Vector2(20,155)}, time:{value:0}, red:{value:0}, heat:{value:0},
    rift:{value:0},cutScene:{value:0},cutWave:{value:0},
    planes:{value:new Float32Array(12*4)}, flash:{value:0}, glowing:{value:-1}, ground:{value:0},
    source:{value:new T.Vector4(0,1,0,0)}, light:{value:new T.Vector3(.22,.6,.74)},
  };
  const material=new T.ShaderMaterial({
    uniforms, side:T.DoubleSide, toneMapped:false,
    vertexShader:`
      attribute vec3 rest;
      varying vec3 start;
      attribute vec4 coat;
      attribute vec2 marks;
      varying vec2 tileUV;
      varying vec3 P, N;
      varying vec4 tint;
      varying vec2 ink;
      void main(){
        mat4 world=modelMatrix;
        #ifdef USE_INSTANCING
          world*=instanceMatrix;
        #endif
        vec4 pos=world*vec4(position,1.);
        P=pos.xyz;start=rest;
        N=mat3(world)*normal;
        tint=coat;
        ink=marks;
        tileUV=uv;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }
    `,
    fragmentShader:`
      varying vec3 start;
      uniform float cutScene,cutWave;
      uniform vec4 planes[12];
      uniform sampler2D sheet;
      uniform vec3 fog,light;
      uniform vec2 depth;
      uniform float time,red,heat,flash,glowing,ground,rift;
      uniform vec4 source;
      varying vec2 tileUV;
      varying vec3 P,N;
      varying vec4 tint;
      varying vec2 ink;
      float sat(float x){return clamp(x,0.,1.);}
      void main(){
        if(ground>.5 && P.y<-.001)discard;
        vec3 eye=cameraPosition-P;
        float d=length(eye);
        vec3 view=eye/max(.001,d), n=normalize(N);
        float facing=abs(dot(n,view));
        float mat=floor(tint.a+.5);
        vec2 address=vec2(mod(mat,4.),floor(mat/4.));
        vec2 du=dFdx(tileUV), dv=dFdy(tileUV);
        vec2 coord=(address+fract(tileUV)*.976+.012)*.25;
        vec3 paint=mat==0.?vec3(1.):textureGrad(sheet,coord,du*.244,dv*.244).rgb;
        float cold=.54+.25*n.y+.19*n.z-.26*n.x;
        float lamp=max(0.,ink.x);
        vec3 albedo=tint.rgb*paint;
        vec3 col=albedo*mix(cold,1.,min(lamp,1.));
        float edge=pow(max(0.,1.-facing),4.);
        if(mat==1. || mat==3. || mat==7. || mat==8.){
          vec3 v=reflect(-view,n);
          float glass=float(mat==7. || mat==8.);
          float sh=sat(.54+v.y*1.9+v.x*.31);
          float clouds=smoothstep(-.1,.24,v.y+sin(v.x*8.)*.04+sin(v.x*17.)*.02);
          float lit=smoothstep(.37,.83,paint.g);
          float blinds=.67+.32*sin(floor(P.y*.29)*8.15+.7*floor(P.z*.24)+floor(P.x*.27)*11.);
          albedo*=mix(1.,blinds,lit); col*=mix(1.,blinds,lit);
          col+=albedo*lit*.73;
          col+=vec3(.25,.52,.68)*(.13+.22*glass)*(sh+clouds*.36)*(.36+.64*sat(.7+n.x))*(1.-lit);
          col+=edge*.28*vec3(.32,.75,1.);
          col+=vec3(.27,.48,.65)*glass*.075*sin(P.x*.41+P.z*.59+P.y*.24);
        }
        if(mat==5. || mat==9. || mat==13. || mat==14.){
          vec3 v=reflect(-view,n);
          float k=pow(abs(sin(4.6*v.x+v.y*2.9)),14.);
          col+=vec3(.34,.58,.74)*(edge*.48+k*.22+smoothstep(.1,.15,v.y)*.11);
        }
        if(mat==6. || mat==15.){
          float ripple=dot(paint-vec3(.14,.2,.29),vec3(.5));
          float x=P.x+sin(P.z*3.)*.005+ripple*.9;
          float shimmer=(.64+2.45*ripple)*sat(.43+(1.-facing)*.58);
          shimmer*=.79+.18*sin(1.43*P.z+P.x*.5)+.19*sin(.47*P.z+3.*P.x)+.18*sin(.33*P.z+P.x)+.31*sin(9.*P.z+P.x);
          x+=ripple*.72;
          if(mat==15. && view.z<.3) x=P.z;
          float sky=exp(-abs(x-1.)*.29);
          col+=vec3(.16,.33,.43)*shimmer*(sky+.13);
          col+=vec3(.17,.78,1.)*shimmer*exp(-abs(abs(x)-5.)*2.8);
          col+=vec3(1.,.24,.12)*shimmer*exp(-abs(x+3.3)*3.8);
          col*=.89+sin(P.z*38.+time*2.)*.04;
          if(n.y<0.) col=albedo*.42;
        }
        float dst=length(P-source.xyz)/max(.01,source.w);
        col+=light*max(0.,1.-dst)*max(0.,1.-dst)*(.36+.64*sat(dot(n,normalize(source.xyz-P))));
        float mist=1.-exp(-max(d-depth.x,0.)/depth.y);
        float air=sat(.65+.31*sin(P.x*.021+P.y*.08+P.z*.009));
        vec3 haze=fog*(.68+.31*air);
        col=mix(col,haze,mist);
        col+=albedo*(max(lamp-1.,0.))*(1.-mist*.47);
        if(red>0.){
          float v=dot(col,vec3(.24,.64,.12));
          float spill=max(ink.x-1.,0.);
          vec3 violet=vec3(v*1.1,v*.27,v*.42)+vec3(.039,.002,.013)*mist;
          if(ground>.5){
            float sheen=smoothstep(.38,.58,v)*paint.g;
            violet*=.81+.27*sheen;
            violet+=vec3(.006,.008,.042)+vec3(.23,.12,.031)*sheen;
            violet+=vec3(.66,.077,.014)*spill;
            violet+=vec3(.12,.011,.056)*edge*sat(n.y+.62);
            if(mat==14. || mat==13.)violet+=vec3(.43,.076,.021)*pow(1.-facing,4.);
          }
          col=mix(col,violet,red);
        }
        if(rift>0.){
          float dist=P.y-.202*P.x-80.;
          float rim=exp(-abs(dist)*.046);
          float light=pow(sat(.35-.65*sign(dist)*n.y+.36*edge+paint.g*.5),2.);
          col=mix(col,col*vec3(1.,.72,.78),rift*.75);
          col+=vec3(.96,.12,.06)*rift*rim*(light+.21);
          col+=vec3(.47,.09,.1)*rift*rim*smoothstep(.48,.72,paint.b);
        }
        if(ink.y>0. && glowing>=0.){
          float burn=smoothstep(ink.y-.27,ink.y+.01,glowing);
          col+=vec3(1.,.19,.03)*burn+vec3(.5,.64,.22)*burn*burn*burn;
        }
        col+=vec3(1.,.29,.052)*heat*(edge+.24*mist+.2*max(n.y,0.));
        col+=flash*vec3(.44,.72,.94)*max(0.,.26+.65*n.y+.48*n.z);
        // 每個碎塊帶著變形前的座標，播回燃燒段時仍沿原本的斷面計算亮邊。
        if(cutScene>0.){
          float heatLine=0.,haze=0.,spread=0.;
          if(cutScene<1.5 && abs(P.x)<7.4 && P.y>7.9 && P.y<11.65){
            float gap=min(abs(P.z+6.),abs(P.z+40.));
            float pass=(P.x+7.48)*.049+step(P.z,-9.)*.18;
            spread=smoothstep(pass-.08,pass+.22,cutWave);
            heatLine=spread*exp(-13.*gap);
            haze=spread*exp(-gap*1.1);
          }else if(cutScene>1.5 && cutScene<2.5 && start.y>28.){
            for(int j=0;j<12;j++){
              vec4 plane=planes[j];
              float gap=abs(start.y-plane.x-start.x*plane.y-start.z*plane.z);
              float pass=plane.w*.54+.29*sat((start.x*sign(plane.y)+17.)/34.);
              float burn=smoothstep(pass-.11,pass+.07,cutWave);
              heatLine=max(heatLine,burn*exp(-gap*3.81));
              haze=max(haze,burn*exp(-gap*.87));
            }
          }else if(cutScene>2.5 && start.y>0.){
            float gap=abs(start.y-80.-start.x*.202+start.z*.008);
            float pass=abs(start.x)*.0042;
            spread=smoothstep(pass-.13,pass+.15,cutWave);
            heatLine=spread*exp(-gap*1.32);
            haze=spread*exp(-gap*.15);
          }
          col+=vec3(.98,.112,.011)*haze+vec3(1.,.54,.036)*heatLine;
          col+=vec3(1.,.53,.39)*heatLine*heatLine*1.68;
        }
        if(ink.x < -1.) {
          vec3 R=reflect(-view,n);
          float sun=pow(sat(dot(R,normalize(vec3(-.21,.24,-.89)))),9.);
          float bright=exp(-abs(R.y-.23)*3.);
          float shine=smoothstep(.12,.34,R.y-.11*sin(floor(R.x*33.)));
          vec3 sky=vec3(.086,.021,.072)+vec3(.96,.17,.13)*bright;
          vec3 mirror=sky*(.35+.54*shine)+vec3(1.,.74,.47)*sun;
          vec2 u=(vec2(3.,1.)+.034+fract(vec2(R.x,R.y)*.74+tileUV*.55)*.93)*.25;
          mirror+=texture2D(sheet,u).rgb*vec3(.65,.25,.3)*(1.-shine);
          mirror+=vec3(1.,.63,.35)*pow(abs(R.x),19.);
          col=mirror*(.52+.41*facing)+vec3(.13,.029,.08)*edge;
          float band=sin(dot(R,vec3(13.,18.,.4))+.37*sin(R.x*40.));
          col+=vec3(1.,.53,.026)*heat*(.21+sun+bright);
          float reflection=smoothstep(.08,.16,band)*(.56+.44*sat(R.y+.57));
          col+=vec3(1.24,.72,.23)*heat*reflection;
          col+=vec3(1.5,.88,.56)*heat*(exp(-abs(band-.15)*30.)+.35*sun);
        }
        gl_FragColor=vec4(col,1.);
      }
    `,
  });
  material.defaultAttributeValues.rest=[0,0,0];
  return {material,uniforms};
}
