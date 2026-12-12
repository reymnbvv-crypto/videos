import { THREE as T, createThreeLayer } from '../../engine/three.js?v=20261213-1';
import { atmosphere } from './atmosphere.js?v=402cb1b488f8';
import { forest } from './pines.js?v=402cb1b488f8';
import { pilot } from './flight.js?v=402cb1b488f8';
import { sunlight } from './daylight.js?v=402cb1b488f8';
import { stoneForest } from './karst.js?v=402cb1b488f8';
import { waterworks } from './mill.js?v=402cb1b488f8';
import { river } from './cascade.js?v=402cb1b488f8';
export { chapters } from './shots.js?v=402cb1b488f8';
export const audioCues=[];

export async function setup(env){
  const fine=env.target.purpose==='export'||env.target.quality==='high';
  const layer=createThreeLayer(env,{near:.66,far:11500,antialias:false});
  const {scene}=layer;
  const light=sunlight(layer,env,fine);
  const world=new T.Group();
  const mountains=stoneForest(world,light,fine);
  const water=river(scene,light,fine);
  const mills=await waterworks(env,world,scene,light,fine);
  const grove=forest(mountains,world,light,fine);
  light.bake(world,grove);
  const advance=t=>{
    pilot(layer.camera,t);
    light.uniforms.clock.value=t;
    mills.update(t);
  };
  return {layer,light,world,mills,water,grove,advance,post:atmosphere(layer,light,env,fine)};
}

export function render(ctx,t,env,{layer,light,advance,post}){
  advance(t);
  light.update(layer.camera);
  layer.draw(ctx,post);
}
