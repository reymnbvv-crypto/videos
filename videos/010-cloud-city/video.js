import { THREE as T, createThreeLayer } from '../../engine/three.js?v=20261213-2';
import { showStudy } from './behind.js?v=cf48d3437245';
export { study } from './behind.js?v=cf48d3437245';
import { atmosphere } from './atmosphere.js?v=cf48d3437245';
import { forest } from './pines.js?v=cf48d3437245';
import { sanctuaries } from './islands.js?v=cf48d3437245';
import { skeins } from './cranes.js?v=cf48d3437245';
import { pilot } from './flight.js?v=cf48d3437245';
import { sunlight } from './daylight.js?v=cf48d3437245';
import { stoneForest } from './karst.js?v=cf48d3437245';
import { harbour } from './harbour.js?v=cf48d3437245';
import { airships } from './fleet.js?v=cf48d3437245';
import { shipping } from './shipping.js?v=cf48d3437245';
import { aqueduct, freight, standards } from './aqueduct.js?v=cf48d3437245';
import { workshops, skyroads } from './workshops.js?v=cf48d3437245';
import { ropeway } from './ropeway.js?v=cf48d3437245';
import { metropolis } from './city.js?v=cf48d3437245';
import { waterworks } from './mill.js?v=cf48d3437245';
import { river } from './cascade.js?v=cf48d3437245';
export { chapters } from './shots.js?v=cf48d3437245';
// 極近的棘爪、窗鈴和水珠另留給播放器。距離、長尾與都卜勒聲已隨三條分軌輸出。
export const audioCues=[
  {at:9.968,sfx:'pop',gain:.024,pitch:1.41},
  {at:13.353,sfx:'tick',gain:.039,pitch:.52},
  {at:13.634,sfx:'pop',gain:.032,pitch:1.78},
  {at:13.972,sfx:'tick',gain:.03,pitch:.46},
  {at:26.475,sfx:'tick',gain:.051,pitch:.64},
  {at:27.032,sfx:'tick',gain:.05,pitch:.49},
  {at:28.012,sfx:'chime',gain:.03,pitch:.56123},
  {at:30.725,sfx:'tick',gain:.057,pitch:.59},
  {at:31.467,sfx:'tick',gain:.044,pitch:.43},
  {at:32.861,sfx:'tick',gain:.042,pitch:.82},
  {at:34.939,sfx:'tick',gain:.052,pitch:.67},
  {at:51.899,sfx:'chime',gain:.024,pitch:1.12246},
];

// 劇院與離線匯出共用同一組主場景超採樣。播放時沿用較輕量的取樣。
export const sampleGrids=[2,3,4];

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
  const line=ropeway(town.city,light,fine);
  const bridge=aqueduct(world,light,fine);
  const train=freight(water,light);
  const sway=standards(bridge,light,fine);
  const roads=skyroads(world,water,light);
  const plants=workshops(world,water,town,light,fine);
  const port=harbour(world,water,light,fine);
  const boats=shipping(water,light,fine);
  const islands=sanctuaries(town.city,world,light,fine);
  const grove=forest([...mountains,...islands.parcels],world,light,fine,town.trees.concat(islands.trees),env.sampleGrid);
  const birds=skeins(light,fine);
  light.bake(world,grove);
  const advance=t=>{
    pilot(layer.camera,t);
    light.uniforms.clock.value=t;
    birds.advance(t);
    mills.update(t);
    ships.update(t);
    islands.update(t);
    town.clock.update(t);
    port(t);
    boats(t);
    train(t);
    line.update(t);
    sway(t);
  };
  return {layer,light,world,islands,mills,ships,water,grove,birds,town,line,bridge,roads,plants,advance,post:atmosphere(layer,light,env,fine)};
}

function paint(ctx,t,{layer,light,water,advance,post}){
  if(post.capture){
    advance(Math.max(0,t-1/60));
    post.capture(layer.camera);
  }
  advance(t);
  light.update(layer.camera);
  water.reflect(t,layer);
  layer.draw(ctx,post);
}

export function render(ctx,t,env,stage){
  if(env.target.purpose==='preview'&&env.study)return showStudy(ctx,t,env,stage,paint);
  paint(ctx,t,stage);
}
