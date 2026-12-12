import { THREE as T, createThreeLayer } from '../../engine/three.js?v=20261213-1';
import { atmosphere } from './atmosphere.js?v=5b0028bcc2bb';
import { forest } from './pines.js?v=5b0028bcc2bb';
import { skeins } from './cranes.js?v=5b0028bcc2bb';
import { pilot } from './flight.js?v=5b0028bcc2bb';
import { sunlight } from './daylight.js?v=5b0028bcc2bb';
import { stoneForest } from './karst.js?v=5b0028bcc2bb';
import { harbour } from './harbour.js?v=5b0028bcc2bb';
import { airships } from './fleet.js?v=5b0028bcc2bb';
import { shipping } from './shipping.js?v=5b0028bcc2bb';
import { aqueduct, freight } from './aqueduct.js?v=5b0028bcc2bb';
import { workshops, skyroads } from './workshops.js?v=5b0028bcc2bb';
import { metropolis } from './city.js?v=5b0028bcc2bb';
import { waterworks } from './mill.js?v=5b0028bcc2bb';
import { river } from './cascade.js?v=5b0028bcc2bb';
export { chapters } from './shots.js?v=5b0028bcc2bb';
export const audioCues=[];

export async function setup(env){
  const fine=env.target.purpose==='export'||env.target.quality==='high';
  const layer=createThreeLayer(env,{near:.66,far:11500,antialias:false});
  const {scene}=layer;
  const light=sunlight(layer,env,fine);
  const world=new T.Group();
  const mountains=stoneForest(world,light,fine);
  const water=river(env,scene,light,fine);
  const [mills,ships]=await Promise.all([
    waterworks(env,world,scene,light,fine),airships(env,water,light,fine)
  ]);
  const town=metropolis(world,light,fine);
  const bridge=aqueduct(world,light,fine);
  const train=freight(water,light);
  const roads=skyroads(world,water,light);
  const plants=workshops(world,water,town,light,fine);
  const port=harbour(world,water,light,fine);
  const boats=shipping(water,light);
  const grove=forest(mountains,world,light,fine,town.trees);
  const birds=skeins(light,fine);
  light.bake(world,grove);
  const advance=t=>{
    pilot(layer.camera,t);
    light.uniforms.clock.value=t;
    birds.advance(t);
    mills.update(t);
    ships.update(t);
    port(t);
    boats(t);
    train(t);
  };
  return {layer,light,world,mills,ships,water,grove,birds,town,bridge,roads,plants,advance,post:atmosphere(layer,light,env,fine)};
}

export function render(ctx,t,env,{layer,light,water,advance,post}){
  advance(t);
  light.update(layer.camera);
  water.reflect(t,layer);
  layer.draw(ctx,post);
}
