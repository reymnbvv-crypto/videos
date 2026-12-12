import { THREE as T, createThreeLayer } from '../../engine/three.js?v=20261213-1';
import { showStudy } from './behind.js?v=9413a5367f1b';
export { study } from './behind.js?v=9413a5367f1b';
import { atmosphere } from './atmosphere.js?v=9413a5367f1b';
import { forest } from './pines.js?v=9413a5367f1b';
import { sanctuaries } from './islands.js?v=9413a5367f1b';
import { skeins } from './cranes.js?v=9413a5367f1b';
import { pilot } from './flight.js?v=9413a5367f1b';
import { sunlight } from './daylight.js?v=9413a5367f1b';
import { stoneForest } from './karst.js?v=9413a5367f1b';
import { harbour } from './harbour.js?v=9413a5367f1b';
import { airships } from './fleet.js?v=9413a5367f1b';
import { shipping } from './shipping.js?v=9413a5367f1b';
import { aqueduct, freight } from './aqueduct.js?v=9413a5367f1b';
import { workshops, skyroads } from './workshops.js?v=9413a5367f1b';
import { metropolis } from './city.js?v=9413a5367f1b';
import { waterworks } from './mill.js?v=9413a5367f1b';
import { river } from './cascade.js?v=9413a5367f1b';
export { chapters } from './shots.js?v=9413a5367f1b';
// 極近的棘爪、窗鈴和水珠另留給播放器。距離、長尾與都卜勒聲已隨三條分軌輸出。
export const audioCues=[
  {at:9.968,sfx:'pop',gain:.024,pitch:1.41},
  {at:13.229,sfx:'pop',gain:.032,pitch:1.78},
  {at:13.448,sfx:'tick',gain:.039,pitch:.52},
  {at:14.036,sfx:'tick',gain:.03,pitch:.46},
  {at:26.454,sfx:'tick',gain:.051,pitch:.64},
  {at:26.957,sfx:'tick',gain:.05,pitch:.49},
  {at:27.932,sfx:'chime',gain:.03,pitch:.56123},
  {at:30.868,sfx:'tick',gain:.057,pitch:.59},
  {at:31.608,sfx:'tick',gain:.044,pitch:.43},
  {at:32.848,sfx:'tick',gain:.042,pitch:.82},
  {at:34.962,sfx:'tick',gain:.052,pitch:.67},
  {at:51.899,sfx:'chime',gain:.024,pitch:1.12246},
];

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
  const islands=sanctuaries(town.city,world,light,fine);
  const grove=forest([...mountains,...islands.parcels],world,light,fine,town.trees.concat(islands.trees));
  const birds=skeins(light,fine);
  light.bake(world,grove);
  const advance=t=>{
    pilot(layer.camera,t);
    light.uniforms.clock.value=t;
    birds.advance(t);
    mills.update(t);
    ships.update(t);
    islands.update(t);
    port(t);
    boats(t);
    train(t);
  };
  return {layer,light,world,islands,mills,ships,water,grove,birds,town,bridge,roads,plants,advance,post:atmosphere(layer,light,env,fine)};
}

function paint(ctx,t,{layer,light,water,advance,post}){
  advance(t);
  light.update(layer.camera);
  water.reflect(t,layer);
  layer.draw(ctx,post);
}

export function render(ctx,t,env,stage){
  if(env.target.purpose==='preview'&&env.study)return showStudy(ctx,t,env,stage,paint);
  paint(ctx,t,stage);
}
