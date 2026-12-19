import * as film from './film.js?v=7951cd6ad301';
import * as board from './storyboard.js?v=7951cd6ad301';
import { shots } from './shots.js?v=7951cd6ad301';

export const chapters=shots;
export const audioCues=[];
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
