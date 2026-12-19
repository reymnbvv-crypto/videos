// 斜剖面同時供建模、粒子起點、斬線與回燃取樣。長度以公尺計，時間以秒計。
import { Cuts, slope, transform, moved } from './fracture.js?v=7951cd6ad301';
import { M } from './materials.js?v=7951cd6ad301';
import { skylineSet, beacon } from './city.js?v=7951cd6ad301';
import { shelter,roof } from './street.js?v=7951cd6ad301';
import { office } from './facade.js?v=7951cd6ad301';
import { hits } from './shots.js?v=7951cd6ad301';
import { S, ramp } from './ink.js?v=7951cd6ad301';
const {sin,cos,min,max,abs}=Math;

export const awning=[1.8,.251,.065];
export const drum=[5.94,.276,-.036];
export const horizon=[80,.202,-.008];
export const grid=hits.grid.map((_,i)=>{
  // 兩組斜面分別相隔約八公尺，先後劃過仰拍鏡頭。
  const left=[49.1,40.9,73.7,81.9,57.3,65.5];
  const right=[52.5,68.9,85.3,44.3,77.1,60.7];
  return i%2?[right[i>>1],-.8,.078]:[left[i>>1],.84,-.071];
});
export function seam([height,dx,dz],x,z) {
  return [x,height+x*dx+z*dz,z];
}
export const splitShelter=m=>shelter(m,()=>new Cuts([slope(...awning,1,0xc9f6ff,M.steel,.3)]));
export const splitRoof=m=>roof(m,()=>new Cuts([slope(...drum,1,0xe6fbff,M.steel,.39)]));
export const splitFacade=m=>office(m,()=>new Cuts(grid.map((p,i)=>slope(...p,(i+1)/12,0xcddeee,M.slab,1.3))));
export const splitCity=m=>skylineSet(m,()=>new Cuts([slope(...horizon,.56,0xccd8e2,M.slab,6)]));

export function fall(parts,id,t){
  const upper=parts.part(1);
  if(id==='awning') {
    const age=t-hits.canopy/60;
    const push=S(.02,1.36,age), slip=ramp(.56,2.65,age);
    const tip=slip**3.4, kick=sin(Math.PI*push);
    const x=1.42*push+tip*.32;
    transform(upper,x,.251*x+.18*kick-.58*tip,.17*push+tip*2.38,
      .17*push+.72*tip,-.055*push,-.023*push-.126*tip);
  }else{
    const age=t-hits.tank/60;
    const v=ramp(.085,3.49,age), open=S(.085,1.9,age);
    const slide=1.5*open+5.3*v*v;
    transform(upper,-slide,.24*open-.23*slide+.29*sin(open*3.14)-2.95*v**4,
      -.26*open-.7*v*v,-.15*open,.22*v,.26*open+v**3*1.12);
  }
  return upper;
}

export function bridge({island,rail},t) {
  const a=max(0,t-hits.rail/60);
  const kick=min(1,a);
  rail.rotation.z=-.41*kick;
  rail.position.set(-4.05*kick+1.6*kick*kick,3.12*kick+2.8*kick-4.9*kick*kick,-8*kick);
  rail.visible=a<1.19;
  const age=max(0,t-hits.drop/60);
  const rock=S(0,1.54,age), fall=min(8.06,4.905*age*age);
  const rx=-.034*sin(rock*Math.PI), rz=-.057*sin(rock*Math.PI);
  island.rotation.set(rx,0,rz);
  island.position.set(9*rz+.32*rock,-fall-23*rx,-9*rx);
}

// 各道切口在敲落立面之前先鬆開一線，之後才下墜。返照時只保留火面經過的一瞬。
export function facadeAt(t) {return t>40?22.56+(t-42.25)*.63:t;}
export function tumble({pieces},time) {
  const t=facadeAt(time);
  for(const piece of pieces.children){
    const {center:v,id}=piece.userData;
    const sign=sin(id*5.521),force=.67+.25*cos(id*17.6)+.14*sin(v.y*8.8);
    const age=max(0,t-21.78-.42*force-.14*sign);
    const away=S(0,1.6,age);
    let x=0,y=0;
    for(const [i,frame] of hits.grid.entries()) {
      const side=id&(1<<i)?1:-1;
      const step=side*S(0,.32,t-frame/60)*(.032+.062*away);
      y+=step;
      x-=step*grid[i][1];
    }
    const z=age*age*(1.42+1.09*force);
    transform(piece,
      x+age*.76*sign+z*v.x*.114,
      y+age*force*2.34-4.905*age*age+1.43*z*(1-force)+(v.y-61)*away*.14,
      z*(1.06+.23*sign)+age*force*4.3,
      age*(sign*.48+.14),age*cos(id*1.255)*.38,age*sign*.45);
  }
}

// 紅燈跟隨塔樓上半部。滑移伊始讓上下緣沿切面平行，遠處城市逐排錯時。
export function separate({towers},time) {
  const t=time>40?31.68+.3*(time-43):time;
  for(const [i,tower] of towers.entries()){
    const high=tower.part(1),low=tower.part(0);
    if(!high)continue;
    const {x}=high.userData.center;
    const delay=i===0?0:.072+abs(x)*.0015;
    const smooth=S(28+delay,32.4+delay,t);
    const k=smooth*.73+.27*S(28+delay,29.48+delay,t);
    const slip=-(i===0?36:22+10*cos(i*17.1))*k;
    const gap=S(28.38+delay,32.23+delay,t);
    const dx=(i===0?5:3.2)*k;
    const pitch=i===0?-.065:.07*sin(i*2.5);
    transform(high,slip,slip*horizon[1]+gap*(i===0?6:3),-gap*3,
      pitch*gap,.022*gap,(.047+.037*sin(i*6))*gap);
    transform(low,dx,dx*horizon[1]-gap*(i===0?7.7:6.23),1.11*gap);
  }
  return moved(towers[0].part(1),beacon);
}
