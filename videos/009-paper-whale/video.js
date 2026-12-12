import { shots, shotAt } from './shots.js?v=55483027284a';
import { createStage } from './stage.js?v=55483027284a';
import { pond } from './pond.js?v=55483027284a';
import { alley } from './alley.js?v=55483027284a';
import { heights } from './heights.js?v=55483027284a';
import { workshop } from './workshop.js?v=55483027284a';
import { crossing } from './crossing.js?v=55483027284a';
import { atlas } from './atlas.js?v=55483027284a';

import { showStudy, studyGuide } from './behind.js?v=55483027284a';

export const study = studyGuide;
export const chapters = shots;
export const setup = createStage;

// 細小的紙邊、磚面和水珠接觸聲。主體的空間、泛音和餘響已寫入原創音軌。
export const audioCues = [
  { at: 2.11, sfx: 'pop', gain: .053, pitch: 1.3 },
  { at: 2.55, sfx: 'tick', gain: .045, pitch: .57 },
  { at: 3, sfx: 'tick', gain: .047, pitch: .76 },
  { at: 3.65, sfx: 'tick', gain: .046, pitch: .85 },
  { at: 24.35, sfx: 'tick', gain: .032, pitch: .44 },
  { at: 35.55, sfx: 'pop', gain: .042, pitch: 1.52 },
  { at: 49.48, sfx: 'whoosh', gain: .053, pitch: .61 },
  { at: 100.8, sfx: 'pop', gain: .055, pitch: 1.36 },
  { at: 103.55, sfx: 'impact', gain: .041, pitch: .54 },
  { at: 123.49, sfx: 'whoosh', gain: .037, pitch: .63 },
  { at: 142.5, sfx: 'tick', gain: .041, pitch: .43 },
  { at: 175.75, sfx: 'pop', gain: .044, pitch: 1.13 },
  { at: 176.2, sfx: 'pop', gain: .042, pitch: 1.51 },
  { at: 176.85, sfx: 'pop', gain: .042, pitch: 1.69 },
];

export function render(ctx, t, env, stage) {
  if (env.target.purpose === 'preview' && env.study) showStudy(ctx, t, stage, paint);
  else paint(ctx, t, stage);
}

function paint(ctx, t, stage) {
  const shot = shotAt(t);
  stage.frame(ctx, t);
  if (['bead', 'shelter', 'thread', 'leave', 'return', 'title'].includes(shot.id)) workshop(ctx, t, stage, shot.id);
  else if ((t >= 20 && t < 44.5) || (t >= 155 && t < 168.5)) pond(ctx, t, stage, shot.id);
  else if ((t >= 50 && t < 70) || (t >= 149 && t < 155)) alley(ctx, t, stage, shot.id);
  else if (['ridge', 'vast', 'resolve', 'pearl', 'storm'].includes(shot.id)) heights(ctx, t, stage, shot.id);
  else if (t >= 96 && t < 117.5) crossing(ctx, t, stage);
  else atlas(ctx, t, stage, shot.id);
}
