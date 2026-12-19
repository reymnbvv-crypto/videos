import * as film from './film.js?v=26b90a1fd3ef';
import * as board from './storyboard.js?v=26b90a1fd3ef';
import { shots, hits } from './shots.js?v=26b90a1fd3ef';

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
// 分享連結會保留四位小數。往上取整，避免 515/60 被截到接觸前一格。
const mark = (frame,label) => [Math.ceil(frame * 10000 / 60) / 10000,label];
export const study={
  modes:{film:'正片',board:'分鏡',split:'左右比對'},
  layers:{rain:'近景雨滴',impact:'漫畫衝擊格',post:'暈光與顆粒'},
  marks:[
    mark(hits.knock,'瓷環輕響'), mark(hits.glass,'凸面鏡'), mark(hits.canopy,'雨棚'),
    mark(hits.tank,'水塔斷開'), mark(717,'水塔內壁與退水'), mark(hits.drop,'橋面'),
    mark(hits.pluck,'撥指'), mark(hits.grid[0],'連斬起手'), mark(hits.grid.at(-1),'第十二刀'),
    mark(1485,'鏡中紅燈'), mark(hits.fault,'漫畫第一格'), mark(hits.fault+1,'漫畫第二格'),
    mark(1915,'天際線錯開'), mark(2010,'止雨'), mark(2208,'倒城'),
    mark(hits.spark,'一點火'), mark(hits.water,'落水'), mark(2560,'幕牆回燃'),
    mark(hits.fire,'火浪'), mark(2767,'迎風'), mark(hits.last,'餘雨'),
  ],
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
