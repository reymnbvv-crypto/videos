import { createThreeLayer, THREE as T } from '../../engine/three.js';
import { drawThemeBackground,getTheme } from '../../engine/themes.js';
import { shots,shotAt,hits } from './shots.js?v=26b90a1fd3ef';
import { W,H,S,paper,inkLayer,atmosphere,weather,rain,develop,halo } from './ink.js?v=26b90a1fd3ef';
import { cityInk } from './materials.js?v=26b90a1fd3ef';
import { skylineLens,towerLight } from './city.js?v=26b90a1fd3ef';

import { mirror } from './mirror.js?v=26b90a1fd3ef';
import { facadeCamera } from './facade.js?v=26b90a1fd3ef';
import { gesture,openingPalm } from './hand.js?v=26b90a1fd3ef';
import { figure } from './figure.js?v=26b90a1fd3ef';
import { place, screen } from './model.js?v=26b90a1fd3ef';
import { viaduct,underpass,driving,headlight } from './viaduct.js?v=26b90a1fd3ef';
import { streetCamera,streetLights } from './street.js?v=26b90a1fd3ef';

import { splitShelter,splitRoof,splitFacade,splitCity,fall,bridge,tumble,separate,seam,awning,drum,grid,horizon } from './damage.js?v=26b90a1fd3ef';

import { withDebris,dust,sparks } from './fragments.js?v=26b90a1fd3ef';
import { streetLines,officeLines,roadLines } from './blades.js?v=26b90a1fd3ef';
import { waterfall,waterSpray,flick,puddle } from './torrent.js?v=26b90a1fd3ef';
import { divide,impact } from './fault.js?v=26b90a1fd3ef';
import { reveal } from './domain.js?v=26b90a1fd3ef';
import { heldRain } from './stillness.js?v=26b90a1fd3ef';
import { setHeat,burn } from './afterglow.js?v=26b90a1fd3ef';
const scenery={
  awning:withDebris(splitShelter,'awning'),tank:withDebris(m=>({...splitRoof(m),...waterfall()}),'tank'),
  sky:withDebris(splitCity,'sky'),office:withDebris(splitFacade,'office'),
  road:withDebris(viaduct,'road'),under:withDebris(underpass,'under'),
};
export const chapters=shots;
export function setup(env) {
  const view=createThreeLayer(env,{near:.075,far:1250,fov:40});
  const {uniforms,material}=cityInk(), art=atmosphere();
  const sets={};
  function show(key,factory) {
    if(!sets[key]){
      const parts=factory(material), group=new T.Group();
      for(const item of Object.values(parts).flat()) if(item?.isObject3D) group.add(item);
      view.scene.add(group);
      sets[key]={group,parts};
    }
    for(const [k,s] of Object.entries(sets)) s.group.visible=k===key;
    return sets[key].parts;
  }
  return {view,uniforms,material,art,show,sets,theme:getTheme('cinema-dark')};
}

// 只在碰撞傳到鏡頭時晃動。每一筆是衝擊格、對應的角位移與阻尼。
const kicks=[
  [hits.canopy,.004,13],[468,.006,9],[hits.tank+2,.005,9],
  [hits.rail,.012,9],[hits.pavement,.018,8],[hits.drop,.025,6],[938,.029,7],
  [979,.016,6],...hits.grid.map((frame,i)=>[frame,.006+i*.00056,18]),
  [1343,.022,5.6],[hits.part+3,.008,7],[1756,.006,3.6],
];
function tremor(cam,t) {
  let x=0,y=0,z=0;
  for(const [frame,k,d] of kicks){
    const age=t-frame/60;
    if(age<0||age>1.45)continue;
    const scale=k*Math.exp(-age*d);
    y+=Math.sin(age*77+frame)*scale*.6;
    x+=Math.cos(age*43)*scale;
    z+=Math.sin(age*48+frame*.52)*scale*1.3;
  }
  if(x||y||z) {
    cam.rotateX(x);cam.rotateY(y);cam.rotateZ(z);cam.updateMatrixWorld(true);
  }
}

export function render(c,t,env,state) {
  const {view,show,uniforms:u,art}=state, {camera}=view;
  const shot=shotAt(t),id=shot.id;
  const frame=Math.floor(t*60+1e-5);
  const hidden=env.target.purpose==='preview'?env.study?.hidden:null;
  if(frame>=hits.fault&&frame<hits.part)t=hits.fault/60;
  drawThemeBackground(c,W,H,state.theme,t,{intensity:0});
  u.red.value=0;u.heat.value=0;u.ground.value=0;
  u.rift.value=id==='horizon'?S(29.3,32,t):id==='crown'?1:0;
  u.time.value=['mirror','echo','shard'].includes(id)?1.5:t;
  u.depth.value.set(180,234);
  u.fog.value.set(.32,.51,.62);
  u.source.value.set(0,1,0,0);
  weather(c,art,t);
  setHeat(c,u,id,t);
  if(['basin','rise','kindle','ember','bloom','wave'].includes(id)){
    reveal(c,state,id,t,env);
  }else if(['mirror','echo','shard'].includes(id)){
    mirror(c,state,t,id);
  }else if(id==='awning'||id==='tank'){
    const {parts,sample,jet}=show(id,scenery[id]);
    sample(t);jet?.(t);
    const upper=fall(parts,id,t);
    streetCamera(id,t,camera,u); tremor(camera,t);view.draw(c);
    streetLights(c,id,camera,t,upper);
    streetLines(c,art,camera,t,id);
    if(id==='awning') {
      const at=q=>seam(awning,q*9.8-4.9,-.81);
      sparks(c,art,camera,t,hits.canopy/60,at,3.1,.58,42);
      dust(c,art,camera,t,hits.canopy/60,at,.67,63,1.18,.36);
    }else{
      waterSpray(c,art,camera,t,upper);
      sparks(c,art,camera,t,hits.tank/60,q=>seam(drum,q*5.6-2.8,2.1),6,.62);
    }
  }else if(['climb','break','lattice'].includes(id)){
    const building=show('office',scenery.office);
    building.sample(t);
    tumble(building,t);
    facadeCamera(t,camera,u); tremor(camera,t);
    view.draw(c);
    for(const [i,frame] of hits.grid.entries()){
      const at=q=>seam(grid[i],q*34-17,.93);
      sparks(c,art,camera,t,frame/60,at,9,.59,40);
      dust(c,art,camera,t,frame/60,at,2.73,41,1.42,.26);
    }
    dust(c,art,camera,t,21.92,q=>[34*q-17,67+14*Math.cos(q*72),3],8.92,131,2.48,.26);
    officeLines(c,art,camera,t);
  }else if(id==='run'||id==='rails'){
    const road=show('road',scenery.road);
    road.sample(t);
    bridge(road,t);
    driving(t,camera,u); tremor(camera,t);
    view.draw(c);headlight(c,camera,t);
    roadLines(c,art,camera,t);
    const rail=q=>[7,11,22+q*35], near=q=>[q*14-7,10,-6], far=q=>[q*14-7,9.7,-40];
    sparks(c,art,camera,t,hits.rail/60,rail,12,.62,235);
    sparks(c,art,camera,t,hits.pavement/60,near,9,.76,162);
    sparks(c,art,camera,t,hits.drop/60,far,14,1.4,226);
    dust(c,art,camera,t,hits.pavement/60,near,3.47,70,1.03,.32);
    dust(c,art,camera,t,hits.drop/60,far,3.66,92,1.39,.41);
    dust(c,art,camera,t,15.48,q=>[(q<.5?-1:1)*(4+q*4),1.26,-42+13*q],5.26,81,1.04);
  }else if(['knock','pluck','turn'].includes(id)){
    // 手的特寫共用失焦的橋下空景。固定採樣時間，逆向拖曳也從同一格取景。
    if(!state.bg){
      show('under',scenery.under).sample(0);
      place(camera,[1.02,.61,5],[.5,.91,0],31,.13);
      u.time.value=0; u.depth.value.set(3,72);
      const scene=state.bg=paper(640,360);
      scene.setTransform(1/3,0,0,1/3,0,0);
      weather(scene,art,0);view.draw(scene);
    }
    c.save();c.filter='blur('+Math.max(2,11*c.canvas.width/W)+'px)';
    c.drawImage(state.bg.canvas,-64,-36,2048,1152);
    c.restore();
    halo(c,1240,280,1040,'105,179,219',.69);
    if(id==='turn'){
      halo(c,1461,97,1580,'255,36,6',.63*S(32.51,33.53,t));
      if(!hidden?.rain)heldRain(c,art,t,id);
      inkLayer(c,openingPalm,id,t);
      if(!hidden?.rain)heldRain(c,art,t,id,1);
    }else {
      const tip=inkLayer(c,gesture,id,t);
      flick(c,art,...tip,t);
    }
  }else if(id==='witness'){
    show('under',scenery.under).sample(t);
    place(camera,[1.02,.44,6-S(16.25,18,t)*2.4],[0,.98,0],39,-.05);
    tremor(camera,t);u.depth.value.set(3,74); view.draw(c);
    puddle(c,art,camera,t);
    const [x,y]=screen(camera,0,0,0);
    const [,top]=screen(camera,0,1.86,0);
    figure(c,t,x,y,(y-top)/800);
  }else{
    const city=show('sky',scenery.sky);
    city.sample(t);
    const lamp=separate(city,t);
    skylineLens(camera,t,id); tremor(camera,t);
    view.draw(c);
    towerLight(c,camera,lamp);
    divide(c,art,camera,t);
    for(const [x,w,z] of [[0,38,16],[-96,26,17],[83,24,1],[-141,43,-3],[131,47,24]]){
      dust(c,art,camera,t,28.05,q=>seam(horizon,x+w*(q-.5),z),9.7,54,3.26,.38);
    }
  }
  if(['rails','lattice','crown'].includes(id))burn(c,art,camera,id,t);
  if(!hidden?.rain&&(t<33.5||t>=48)) rain(c,art,t,1-S(32.74,33.16,t)+S(48.1,49.2,t));
  if(!hidden?.impact&&(frame===hits.fault||frame===hits.fault+1)) impact(c,art,camera,frame);
  else if(!hidden?.post) develop(c,art,t);
  if(frame>=3114){c.fillStyle='#000';c.fillRect(0,0,W,H);}
}
