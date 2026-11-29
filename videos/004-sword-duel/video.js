/**
 * CodeReel Studio — 004-sword-duel
 * 無配音・無文字純視覺高速劍決動畫：暗夜巨月・斷柱石橋・雲海騰空（熾焰赤紅 vs 蒼藍雷光）
 * 決定性渲染：內建頓幀（Hit-Stop）、滯空慢動作（Bullet-Time）、黑白衝擊幀（Impact Frames）與電影破框（Break the Frame）特效。
 */

import { applyCamera, clamp, createPRNG, ease, invLerp, lerp } from '../../engine/core.js';
import {
  AERIAL_BEAMS,
  audioCues,
  chapters,
  DURATION,
  getCameraAt,
  getFlamePoseAtSim,
  getSceneMoodAt,
  getThunderPoseAtSim,
  IMPACT_EVENTS,
  IMPACT_FRAMES,
  mapRealToSimTime,
} from './choreography.js';
import { computeFighterSkeleton, drawFighter, drawFighterAfterimages } from './fighter-rig.js';
import {
  createStageData,
  drawAtmosphereParticles,
  drawCinemaLetterbox,
  drawCinematicVignette,
  drawGroundWorld,
  drawParallaxMountainsAndClouds,
  drawSkyAndMoon,
  getLetterboxScale,
  GROUND_Y,
} from './stage-world.js';
import {
  createVfxPool,
  drawAerialClashBeams,
  drawBladeTrail,
  drawChargeAura,
  drawFractalLightning,
  drawImpactEvents,
  drawImpactFrameOverlay,
  drawSpeedLines,
  hash01,
} from './vfx.js';

export { audioCues, chapters };

export function setup() {
  const rngStage = createPRNG(4041);
  const rngVfx = createPRNG(9097);
  return {
    stage: createStageData(rngStage),
    vfxPool: createVfxPool(rngVfx),
  };
}

/** 滯空慢動作（Bullet-Time）期間於雙劍交點繪製火電交織角力火花 */
function drawBulletTimeBladeLock(ctx, flameSkel, thunderSkel, realT, strength) {
  if (strength <= 0.02) return;
  const cx = (flameSkel.swordMid.x + thunderSkel.swordMid.x) * 0.5;
  const cy = (flameSkel.swordMid.y + thunderSkel.swordMid.y) * 0.5;
  const pulse = 0.85 + 0.15 * Math.sin(realT * 26);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 白熾交鋒核心
  const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, 118 * pulse);
  core.addColorStop(0, `rgba(255, 255, 255, ${0.95 * strength})`);
  core.addColorStop(0.28, `rgba(255, 160, 74, ${0.58 * strength})`);
  core.addColorStop(0.62, `rgba(68, 206, 255, ${0.42 * strength})`);
  core.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, 118 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // 慢速竄動的火舌與高壓電弧
  const bucket = Math.floor(realT * 16);
  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + realT * 0.85;
    const r = 95 + hash01(bucket * 13 + i * 7.1) * 75;
    drawFractalLightning(
      ctx,
      cx,
      cy,
      cx + Math.cos(ang) * r,
      cy + Math.sin(ang) * r,
      {
        seed: bucket * 2.1 + i * 11,
        jitter: 24,
        steps: 7,
        width: 2.3,
        colorOuter: i === 0 ? '#FF6B35' : '#38BDF8',
        colorCore: '#FFFFFF',
        alpha: 0.9 * strength,
        branches: 1,
      }
    );
  }

  // 慢動作懸浮飄散的拉長火星微粒
  for (let i = 0; i < 22; i++) {
    const u = ((realT * 0.55 + i * 0.137) % 1);
    const ang = (i / 22) * Math.PI * 2 + Math.sin(i * 3.1) * 0.3;
    const dist = lerp(12, 230, ease.outCubic(u));
    const px = cx + Math.cos(ang) * dist;
    const py = cy + Math.sin(ang) * dist - u * 42;
    const a = Math.sin(u * Math.PI) * strength;
    ctx.fillStyle = i % 2 === 0 ? `rgba(255, 138, 56, ${a})` : `rgba(96, 218, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(px, py, 2.0 + (1 - u) * 3.0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function render(ctx, t, env, state) {
  const { width, height } = env;
  const { stage, vfxPool } = state;
  const realT = clamp(t, 0, DURATION);
  const simT = mapRealToSimTime(realT);

  const cam = getCameraAt(realT);
  const mood = getSceneMoodAt(realT);
  const flamePose = getFlamePoseAtSim(simT);
  const thunderPose = getThunderPoseAtSim(simT);

  const redGroundProx = clamp(1 - Math.max(0, GROUND_Y - flamePose.y) / 280, 0, 1);
  const blueGroundProx = clamp(1 - Math.max(0, GROUND_Y - thunderPose.y) / 280, 0, 1);

  // 1. 夜空、星野與巨大滿月（螢幕空間視差）
  drawSkyAndMoon(ctx, width, height, stage, realT, cam, {
    redGlow: mood.redGlow,
    blueGlow: mood.blueGlow,
    cloudPart: mood.cloudPart,
  });

  // 2. 遠山剪影與翻湧雲海（穿雲急升與終極震散雲海）
  drawParallaxMountainsAndClouds(ctx, width, height, stage, realT, cam, {
    redGlow: mood.redGlow,
    blueGlow: mood.blueGlow,
    cloudPart: mood.cloudPart,
  });

  // 3. 世界座標主舞台（古風斷柱石橋、雙雄骨架、刀光、流光與世界空間衝擊特效）
  ctx.save();
  applyCamera(ctx, width, height, cam);

  drawGroundWorld(ctx, stage, realT, {
    groundCrack: mood.groundCrack,
    crackGlow: mood.crackGlow,
    redX: flamePose.x,
    blueX: thunderPose.x,
    redGroundProx,
    blueGroundProx,
    skidMarks: mood.skidMarks,
  });

  // 高空高速 Z 字與俯衝流光軌跡
  drawAerialClashBeams(ctx, AERIAL_BEAMS, realT);

  // 蓄力光柱與雷電領域（置於角色後方增強背光壓迫感）
  const flameSkelPre = computeFighterSkeleton(flamePose);
  const thunderSkelPre = computeFighterSkeleton(thunderPose);
  if (mood.chargeAura > 0.02) {
    drawChargeAura(ctx, 'flame', flameSkelPre, realT, mood.chargeAura);
    drawChargeAura(ctx, 'thunder', thunderSkelPre, realT, mood.chargeAura);
  }

  // 高速殘影剪影
  drawFighterAfterimages(ctx, 'flame', simT, getFlamePoseAtSim);
  drawFighterAfterimages(ctx, 'thunder', simT, getThunderPoseAtSim);

  // 弧形多層刀光絲帶（熾焰火舌 vs 蒼藍閃電）
  drawBladeTrail(ctx, 'flame', simT, getFlamePoseAtSim);
  drawBladeTrail(ctx, 'thunder', simT, getThunderPoseAtSim);

  // 繪製雙雄本體（帶飄帶／羽織／發光眼眸與長劍）
  const flameSkel = drawFighter(ctx, 'flame', simT, getFlamePoseAtSim);
  const thunderSkel = drawFighter(ctx, 'thunder', simT, getThunderPoseAtSim);

  // Bullet-Time 慢動作巨月雙刃角力特寫火花
  if (mood.bulletTimeLock > 0.02) {
    drawBulletTimeBladeLock(ctx, flameSkel, thunderSkel, realT, mood.bulletTimeLock);
  }

  // 世界空間碰撞爆發（火花、壓扁衝擊波、震地碎石與煞停塵浪）
  drawImpactEvents(ctx, IMPACT_EVENTS, realT, vfxPool, { breakFrameOnly: false });

  ctx.restore();

  // 4. 前景漂浮餘燼、放射速度線與電影暗角
  drawAtmosphereParticles(ctx, width, height, stage, realT, cam, mood.windBoost);
  if (mood.speedLine > 0.02) {
    drawSpeedLines(ctx, width, height, width * 0.5, height * 0.5, realT, vfxPool, mood.speedLine);
  }
  drawCinematicVignette(ctx, width, height, 0.44);

  // 5. 電影感窄黑邊（先繪製黑邊，讓下方大招層真正「突破黑邊」！）
  drawCinemaLetterbox(ctx, width, height, getLetterboxScale(realT, DURATION));

  // 6. 破框層（Break the Frame）：終極三層衝擊波、全畫面空間斬裂與黑白高反差衝擊幀！
  drawImpactEvents(ctx, IMPACT_EVENTS, realT, vfxPool, { breakFrameOnly: true });

  drawImpactFrameOverlay(ctx, width, height, IMPACT_FRAMES, realT, vfxPool, (bwMode) => {
    ctx.save();
    applyCamera(ctx, width, height, cam);
    drawFighter(ctx, 'flame', simT, getFlamePoseAtSim, { impactMode: bwMode });
    drawFighter(ctx, 'thunder', simT, getThunderPoseAtSim, { impactMode: bwMode });
    ctx.restore();
  });

  // 7. 電影開場淡入與收刀餘韻淡出（零文字純畫面收尾）
  const fadeIn = 1 - ease.outCubic(invLerp(0, 0.45, realT));
  const fadeOut = ease.inCubic(invLerp(DURATION - 0.75, DURATION, realT));
  const blackCover = Math.max(fadeIn, fadeOut);
  if (blackCover > 0.005) {
    ctx.save();
    ctx.fillStyle = `rgba(2, 3, 6, ${clamp(blackCover, 0, 1)})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
