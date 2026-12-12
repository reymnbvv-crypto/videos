// 《紙鯨》01:36–01:51 獨立預映，沿用正片的三維場景和分鏡時間。
import { shots } from './shots.js?v=47a3895bfe57';
import { createStage } from './stage.js?v=47a3895bfe57';
import { crossing } from './crossing.js?v=47a3895bfe57';

export const chapters = shots.filter(s => s.start >= 96 && s.end <= 111)
  .map(s => ({ ...s, start: s.start - 96, end: s.end - 96 }));
export const setup = createStage;
export const audioCues = [
  { at: 4.8, sfx: 'pop', gain: .055, pitch: 1.36 },
  { at: 7.55, sfx: 'impact', gain: .041, pitch: .54 },
];
export function render(ctx, t, env, stage) {
  stage.frame(ctx, t + 96);
  crossing(ctx, t + 96, stage);
}
