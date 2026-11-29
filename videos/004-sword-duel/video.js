/**
 * CodeReel Studio — 004-sword-duel（v2 精修版）
 * 無配音・無文字純視覺高速劍決動畫：暗夜巨月・斷柱石橋・雲海騰空（熾焰赤紅 vs 蒼藍雷光）
 * v2 整合：2.B 斜切分割特寫＋劈開轉場、全橋左中右高速追逐、動態鎖高防升空出框、
 * 近中遠三層雲海與延遲推雲回捲、高空紅藍分叉弧線、雙向角力慢動作、1.A 唯一互貫換邊落地與 42 幀真實漸進入鞘。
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
  drawNearForegroundClouds,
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
  drawSplitScreenStandoff,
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

/**
 * 滯空慢動作（Bullet-Time）期間於雙劍實際交點繪製「收斂型高銳度火電角力火花」
 * 刻意收斂中心白暈半徑，讓雙人肩線、交劍點、紅藍邊光與布料緩移保持極高可讀性！
 */
function drawBulletTimeBladeLock(ctx, flameSkel, thunderSkel, realT, strength) {
  if (strength <= 0.02) return;
  const cx = (flameSkel.swordMid.x + thunderSkel.swordMid.x) * 0.5;
  const cy = (flameSkel.swordMid.y + thunderSkel.swordMid.y) * 0.5;
  const pulse = 0.88 + 0.12 * Math.sin(realT * 24);
  // 17.5→18.45 紅焰佔優，18.45→19.45 蒼雷反推佔優
  const thunderSurge = ease.inOutQuad(invLerp(18.35, 19.25, realT));

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 收斂核心交鋒點（48px 精緻光核，絕不把兩把劍與雙肩洗白）
  const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, 56 * pulse);
  core.addColorStop(0, `rgba(255, 255, 255, ${0.95 * strength})`);
  core.addColorStop(0.32, thunderSurge > 0.5
    ? `rgba(82, 214, 255, ${0.58 * strength})`
    : `rgba(255, 146, 62, ${0.58 * strength})`);
  core.addColorStop(0.70, thunderSurge > 0.5
    ? `rgba(255, 96, 42, ${0.24 * strength})`
    : `rgba(56, 196, 255, ${0.24 * strength})`);
  core.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, 56 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // 細銳竄動火舌與電弧（後半段蒼雷反推時電弧明顯增強）
  const bucket = Math.floor(realT * 16);
  const arcCount = thunderSurge > 0.5 ? 4 : 2;
  for (let i = 0; i < arcCount; i++) {
    const ang = (i / arcCount) * Math.PI * 2 + realT * 0.9;
    const r = 68 + hash01(bucket * 13 + i * 7.1) * 58;
    drawFractalLightning(
      ctx,
      cx,
      cy,
      cx + Math.cos(ang) * r,
      cy + Math.sin(ang) * r,
      {
        seed: bucket * 2.1 + i * 11,
        jitter: 18,
        steps: 6,
        width: 1.8,
        colorOuter: i === 0 && thunderSurge < 0.6 ? '#FF6B35' : '#38BDF8',
        colorCore: '#FFFFFF',
        alpha: 0.85 * strength,
        branches: 1,
      }
    );
  }

  // 慢動作朝下與外側飄散的拉長火花（呈現雙方持續施壓摩擦）
  for (let i = 0; i < 18; i++) {
    const u = ((realT * 0.58 + i * 0.137) % 1);
    const ang = (i / 18) * Math.PI * 2 + Math.sin(i * 3.1) * 0.25;
    const dist = lerp(14, 175, ease.outCubic(u));
    const px = cx + Math.cos(ang) * dist;
    const py = cy + Math.sin(ang) * dist + u * 26;
    const a = Math.sin(u * Math.PI) * strength * 0.92;
    ctx.fillStyle = (i % 2 === 0 && thunderSurge < 0.65)
      ? `rgba(255, 138, 56, ${a})`
      : `rgba(96, 218, 255, ${a})`;
    ctx.beginPath();
    ctx.arc(px, py, 1.8 + (1 - u) * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function render(ctx, t, env, state) {
  const { width, height } = env;
  const { stage, vfxPool } = state;
  const realT = clamp(t, 0, DURATION);
  const simT = mapRealToSimTime(realT);

  // QA 專用純位移檢核模式（網址帶 ?bare=1 時關閉刀光、殘影、速度線、衝擊波與震屏，供純粹核對角色大位移）
  const bareMode = Boolean(
    env?.bareMode ||
    (typeof window !== 'undefined' && window.location && window.location.search.includes('bare=1'))
  );

  const flamePose = getFlamePoseAtSim(simT);
  const thunderPose = getThunderPoseAtSim(simT);
  const cam = getCameraAt(realT, flamePose, thunderPose, { disableShake: bareMode });
  const mood = getSceneMoodAt(realT);

  const redGroundProx = clamp(1 - Math.max(0, GROUND_Y - flamePose.y) / 280, 0, 1);
  const blueGroundProx = clamp(1 - Math.max(0, GROUND_Y - thunderPose.y) / 280, 0, 1);

  // 1. 夜空、星野與巨大滿月（螢幕空間視差）
  drawSkyAndMoon(ctx, width, height, stage, realT, cam, {
    redGlow: bareMode ? 0.15 : mood.redGlow,
    blueGlow: bareMode ? 0.15 : mood.blueGlow,
    cloudPartFar: mood.cloudPartFar,
  });

  // 2. 遠山剪影、遠層高空雲海與中層穿雲雲帶
  drawParallaxMountainsAndClouds(ctx, width, height, stage, realT, cam, {
    redGlow: bareMode ? 0.15 : mood.redGlow,
    blueGlow: bareMode ? 0.15 : mood.blueGlow,
    cloudPartFar: mood.cloudPartFar,
    cloudPartMid: mood.cloudPartMid,
  });

  // 3. 世界座標主舞台（古風長橋地標、雙雄骨架、刀光、獨立分叉流光與世界空間衝擊）
  ctx.save();
  applyCamera(ctx, width, height, cam);

  drawGroundWorld(ctx, stage, realT, {
    groundCrack: mood.groundCrack,
    crackGlow: bareMode ? 0.15 : mood.crackGlow,
    redX: flamePose.x,
    blueX: thunderPose.x,
    redGroundProx,
    blueGroundProx,
    skidMarks: mood.skidMarks,
  });

  if (!bareMode) {
    // 高空紅藍獨立分叉曲線流光
    drawAerialClashBeams(ctx, AERIAL_BEAMS, realT);

    // 蓄力淚滴火舌光柱與蒼雷領域
    const flameSkelPre = computeFighterSkeleton(flamePose);
    const thunderSkelPre = computeFighterSkeleton(thunderPose);
    if (mood.chargeAura > 0.02) {
      drawChargeAura(ctx, 'flame', flameSkelPre, realT, mood.chargeAura);
      drawChargeAura(ctx, 'thunder', thunderSkelPre, realT, mood.chargeAura);
    }

    // 高速色偏殘影
    drawFighterAfterimages(ctx, 'flame', simT, getFlamePoseAtSim);
    drawFighterAfterimages(ctx, 'thunder', simT, getThunderPoseAtSim);

    // 弧形多層刀光絲帶
    drawBladeTrail(ctx, 'flame', simT, getFlamePoseAtSim);
    drawBladeTrail(ctx, 'thunder', simT, getThunderPoseAtSim);
  }

  // 繪製雙雄本體（依景深 scale 排序，較近者繪於上方增強前後景錯層感！）
  let flameSkel;
  let thunderSkel;
  if (flamePose.scale <= thunderPose.scale) {
    flameSkel = drawFighter(ctx, 'flame', simT, getFlamePoseAtSim);
    thunderSkel = drawFighter(ctx, 'thunder', simT, getThunderPoseAtSim);
  } else {
    thunderSkel = drawFighter(ctx, 'thunder', simT, getThunderPoseAtSim);
    flameSkel = drawFighter(ctx, 'flame', simT, getFlamePoseAtSim);
  }

  if (!bareMode) {
    if (mood.bulletTimeLock > 0.02) {
      drawBulletTimeBladeLock(ctx, flameSkel, thunderSkel, realT, mood.bulletTimeLock);
    }
    drawImpactEvents(ctx, IMPACT_EVENTS, realT, vfxPool, { breakFrameOnly: false });
  }

  ctx.restore();

  // 3B. 前景高速近雲（穿雲升空急墜與高潮震波優先推散的近景雲層！）
  drawNearForegroundClouds(ctx, width, height, stage, realT, cam, {
    cloudPartNear: mood.cloudPartNear,
  });

  // 4. 2.B 開場斜切雙人分割特寫（1.58–3.76s，於 3.48s 拔刀一刀劈開！）
  if (!bareMode) {
    drawSplitScreenStandoff(ctx, width, height, realT, simT, getFlamePoseAtSim, getThunderPoseAtSim);
    drawAtmosphereParticles(ctx, width, height, stage, realT, cam, mood.windBoost);
    if (mood.speedLine > 0.02) {
      drawSpeedLines(ctx, width, height, width * 0.5, height * 0.5, realT, vfxPool, mood.speedLine);
    }
  }
  drawCinematicVignette(ctx, width, height, 0.44);

  // 5. 電影感窄黑邊（破框大招層於此之後繪製）
  drawCinemaLetterbox(ctx, width, height, getLetterboxScale(realT, DURATION));

  // 6. 破框層（Break the Frame）：終極三層衝擊波、全畫面空間斬裂與精準 60fps 黑白衝擊幀
  if (!bareMode) {
    drawImpactEvents(ctx, IMPACT_EVENTS, realT, vfxPool, { breakFrameOnly: true });

    drawImpactFrameOverlay(ctx, width, height, IMPACT_FRAMES, realT, vfxPool, (bwMode) => {
      ctx.save();
      applyCamera(ctx, width, height, cam);
      drawFighter(ctx, 'flame', simT, getFlamePoseAtSim, { impactMode: bwMode });
      drawFighter(ctx, 'thunder', simT, getThunderPoseAtSim, { impactMode: bwMode });
      ctx.restore();
    });
  }

  // 7. 電影開場淡入與收刀餘韻淡出（100% 純畫面無文字）
  const fadeIn = 1 - ease.outCubic(invLerp(0, 0.42, realT));
  const fadeOut = ease.inCubic(invLerp(DURATION - 0.72, DURATION, realT));
  const blackCover = Math.max(fadeIn, fadeOut);
  if (blackCover > 0.005) {
    ctx.save();
    ctx.fillStyle = `rgba(2, 3, 6, ${clamp(blackCover, 0, 1)})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
