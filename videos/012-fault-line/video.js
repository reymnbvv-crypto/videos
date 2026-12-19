import * as film from './film.js?v=4b36f9546f4d';
import * as board from './storyboard.js?v=4b36f9546f4d';
import { shots, hits } from './shots.js?v=4b36f9546f4d';

export const chapters=shots;
// 合成混音已有完整材質聲。額外以劇院的短脈衝標出接觸瞬間，音高隨刀路改變。
const contact = (frame, sfx, gain, pitch) => ({at:frame / 60, sfx, gain, pitch});
export const audioCues=[
  contact(hits.knock,'tick',.054,1.396),
  contact(hits.glass,'type',.043,1.68),
  contact(hits.canopy,'tick',.033,1.32),
  contact(hits.tank,'type',.053,.85),
  contact(hits.rail,'tick',.04,.83),
  contact(hits.pavement,'type',.045,.69),
  contact(hits.drop,'type',.057,.52),
  contact(hits.pluck,'tick',.048,1.43),
  ...hits.grid.map((f,i) => contact(f,'type',.031+.002*i,i===11 ? .71 : 1.1+.08*(i%4))),
  contact(hits.fault,'tick',.06,1.396),
  contact(hits.turn,'pop',.016,1.46),
  contact(hits.spark,'tick',.046,1.396),
  contact(hits.release,'type',.021,1.67),
  contact(hits.water,'pop',.032,1.69),
  ...hits.ignite.map((f,i) => contact(f,'type',.033,[.75,1.29,.64][i])),
  contact(hits.fire,'type',.042,1.34),
  contact(hits.last,'pop',.028,1.56),
];
export const study={
  modes:{film:'正片',board:'分鏡',split:'左右比對'},
  layers:{rain:'近景雨滴',impact:'漫畫衝擊格',post:'暈光與顆粒'},
  marks:[[1.25,'瓷環輕響'],[1.8,'凸面鏡'],[8.58,'水塔'],[14.32,'橋面'],[18.83,'撥指'],
    [24.75,'鏡中紅燈'],[27.5,'切開畫幅'],[33.5,'止雨'],[36.8,'倒城'],[38.8,'一點火'],[41,'落水'],[44,'火浪'],[51.2,'餘雨']],
};

export function setup(env) {
  return {board:board.setup(env),film:film.setup(env)};
}

export function render(c,t,env,state) {
  const mode=env.target.purpose==='preview'&&env.study?.mode;
  if(mode==='board') return board.render(c,t,env,state.board);
  film.render(c,t,env,state.film);
  if(mode==='split'){
    const x=1920*env.study.split;
    c.save();c.beginPath();c.rect(0,0,x,1080);c.clip();
    board.render(c,t,env,state.board);
    c.restore();
    c.fillStyle='#eaf8ff'; c.fillRect(x-1,0,2,1080);
  }
}
