import { createThreeLayer, THREE as T } from '../../engine/three.js';
import { drawThemeBackground,getTheme } from '../../engine/themes.js';
import { shots,shotAt } from './shots.js?v=184ad8dc1337';
import { W,H,S,paper,atmosphere,weather,rain,develop,grad,fill,halo } from './ink.js?v=184ad8dc1337';
import { cityInk } from './materials.js?v=184ad8dc1337';
import { skylineSet,skylineLens,towerLight } from './city.js?v=184ad8dc1337';

import { mirror } from './mirror.js?v=184ad8dc1337';
import { office,facadeCamera } from './facade.js?v=184ad8dc1337';
import { gesture } from './hand.js?v=184ad8dc1337';
import { figure } from './figure.js?v=184ad8dc1337';
import { place, screen } from './model.js?v=184ad8dc1337';
import { viaduct,underpass,driving,headlight } from './viaduct.js?v=184ad8dc1337';
import { shelter,roof,streetCamera,streetLights } from './street.js?v=184ad8dc1337';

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

export function render(c,t,env,state) {
  const {view,show,uniforms:u,art}=state, {camera}=view;
  const shot=shotAt(t),id=shot.id;
  drawThemeBackground(c,W,H,state.theme,t,{intensity:0});
  u.time.value=['mirror','echo','shard'].includes(id)?1.5:t;
  u.depth.value.set(180,234);
  u.fog.value.set(.32,.51,.62);
  u.source.value.set(0,1,0,0);
  weather(c,art,t);
  if(['mirror','echo','shard'].includes(id)){
    mirror(c,state,t,id);
  }else if(id==='awning'||id==='tank'){
    show(id,id==='awning'?shelter:roof);
    streetCamera(id,t,camera,u); view.draw(c);
    streetLights(c,id,camera,t);
  }else if(['climb','break','lattice'].includes(id)){
    show('office',office);
    facadeCamera(t,camera,u);
    view.draw(c);
  }else if(id==='run'||id==='rails'){
    const {island}=show('road',viaduct);
    const v=Math.max(0,t-859/60);
    island.position.y=-Math.min(12,4.905*v*v);
    driving(t,camera,u);
    view.draw(c); headlight(c,camera,t);
  }else if(['knock','pluck','turn','kindle'].includes(id)){
    show('under',underpass);
    place(camera,[1.02,.61,5],[.5,.91,0],31,.13);
    u.depth.value.set(3,72);
    const scene=state.bg??=paper(640,360);
    scene.setTransform(1/3,0,0,1/3,0,0);
    weather(scene,art,t);view.draw(scene);
    c.save();c.filter='blur('+Math.max(2,11*c.canvas.width/W)+'px)';
    c.drawImage(scene.canvas,-64,-36,2048,1152);
    c.restore();
    halo(c,1240,280,1040,'105,179,219',.69);
    gesture(c,id,t);
  }else if(id==='witness'){
    show('under',underpass);
    place(camera,[1.02,.44,6-S(16.25,18,t)*2.4],[0,.98,0],39,-.05);
    u.depth.value.set(3,74); view.draw(c);
    const [x,y]=screen(camera,0,0,0);
    const [,top]=screen(camera,0,1.86,0);
    figure(c,t,x,y,(y-top)/800);
  }else{
    show('sky',skylineSet);
    skylineLens(camera,t,id);
    view.draw(c);
    towerLight(c,camera);
  }
  const hidden=env.target.purpose==='preview'?env.study?.hidden:null;
  if(!hidden?.rain) rain(c,art,t);
  if(!hidden?.post) develop(c,art,t);
}
