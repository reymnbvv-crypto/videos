// 山稜和材質取樣共用固定雜訊。二維平鋪的長度是週期，每個方向各自包覆。
import { THREE as T } from '../../engine/three.js';
import { createPRNG } from '../../engine/core.js';

const rng=createPRNG(52741);
const field=Float32Array.from({length:65536},()=>rng()*2-1);
const mix=(a,b,q)=>a+(b-a)*q;
const smooth=x=>x*x*(3-2*x);
const clamp=x=>Math.max(0,Math.min(1,x));
function rnd(i,j) { return field[(i+256*j)&65535]; }
export function noise(x,y,mask=255) {
  const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
  const l=i&mask,r=(i+1)&mask,t=j&mask,b=(j+1)&mask;
  return mix(mix(rnd(l,t),rnd(r,t),u),mix(rnd(l,b),rnd(r,b),u),v);
}
export function fbm(x,y,octaves=5,decay=.51) {
  let f=0,s=1;
  for(let i=0;i<octaves;i++){
    f+=s*noise(x,y);
    const xx=x;
    x=1.79*x-.94*y+14.3;
    y=.94*xx+1.79*y+37.17;
    s*=decay;
  }
  return f;
}

function tex(data,n) {
  const map=new T.DataTexture(data,n,n,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipMapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

function fracture(u,v,size) {
  const x=u*size,y=v*size,ix=Math.floor(x),iy=Math.floor(y);
  let a=10,b=10,level=0;
  const mask=size-1;
  for(let i=ix-1;i<=ix+1;i++) for(let j=iy-1;j<=iy+1;j++){
    const k=i&mask,m=j&mask;
    const x0=i+.5+.43*rnd(k+10,m),y0=j+.5+.43*rnd(k,m+128);
    const d=(x-x0)**2+(y-y0)**2;
    if(d<a){ b=a;a=d;level=rnd(k+187,m+40); }
    else if(d<b)b=d;
  }
  const lip=clamp((Math.sqrt(b)-Math.sqrt(a))*8);
  return -.48*(1-lip)**2+level*.29;
}

// 三張程序紋理。R 與 G 存不同頻率的風化紋，B 存顆粒，A 存大尺度雲氣。
// 把侵蝕高度預先微分，近岩可作三平面取樣，遠處由 mipmap 穩定地收掉高頻。
export function patina(n=512) {
  const data=new Uint8Array(n*n*4),mineral=new Uint8Array(n*n*4);
  const height=new Float32Array(n*n),color=new Float32Array(n*n);
  const dice=createPRNG(1916);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const k=i+j*n,u=i/n,v=j/n;
    let f=0,g=0,a=0,s=1;
    for(let size=4;size<=256;size*=2){
      const b=noise(u*size+.47,v*size+.15,size-1);
      const c=noise(u*size+3.19,v*size+2.52,size-1);
      f+=s*b;
      g+=s*(.48-Math.abs(c));
      a+=s*c;
      s*=.63;
    }
    const grain=dice()-.5;
    const x=u+.055*f, y=v+.032*a+.11*f*.3;
    const chips=fracture(x,y,8)+.47*fracture(x+.017*g,y,32);
    const seam=noise(32*x,32*y,31);
    const flake=noise(128*x,128*y,127);
    const ridge=1-Math.abs(1.2*seam+.73*g);
    const h=chips*.68+.22*f+.13*ridge+.19*g+.09*flake+.074*grain;
    height[k]=h;
    color[k]=.54+.23*f+.15*ridge+.22*g+.15*a+.19*chips+.06*grain;
    data[4*k]=255*clamp(.5+.30*f);
    data[4*k+1]=255*clamp(.36+.56*g);
    data[4*k+2]=255*(grain+.5);
    data[4*k+3]=255*clamp(.5+.31*a);
  }
  const get=(x,y)=>height[(x+n)%n+((y+n)%n)*n];
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const k=i+j*n;
    const dx=(get(i-1,j)-get(i+1,j))*2.25;
    const dy=(get(i,j-1)-get(i,j+1))*2.25;
    const inv=1/Math.sqrt(1+dx*dx+dy*dy);
    mineral[4*k]=127.5*(1+dx*inv);
    mineral[4*k+1]=127.5*(1+dy*inv);
    mineral[4*k+2]=255*clamp(color[k]);
    mineral[4*k+3]=255*clamp(.46+height[k]*.8);
  }
  return {noise:tex(data,n),rock:tex(mineral,n)};
}
