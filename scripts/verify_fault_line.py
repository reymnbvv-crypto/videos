"""《錯層》匯出路徑抽查。順序與倒拖共用同一渲染工作階段，比對鏡頭、繪圖座標與像素。"""
import argparse
import asyncio
from render_mp4 import render_page

CHECK = """async ({width, stamps}) => {
    const {preloadVideoAssets} = await import('./engine/assets.js');
    const {createRenderSession} = await import('./engine/render-session.js');
    const baseUrl = './videos/012-fault-line';
    const meta = await (await fetch(baseUrl+'/meta.json')).json();
    const subtitles = await (await fetch(baseUrl+'/subtitles.json')).json();
    const video = await import(baseUrl+'/video.js?v='+meta.moduleVersion);
    const shots = video.chapters;
    if (meta.hasVoiceover || subtitles.length || meta.duration !== 52 || meta.fps !== 60 ||
        shots.length !== 22 || shots[0].start !== 0 || shots.at(-1).end !== meta.duration ||
        shots.some((s,i) => s.end <= s.start || (i && shots[i-1].end !== s.start))) {
      throw Error('影片規格或剪接點已改變');
    }
    const assets = await preloadVideoAssets(meta,video,baseUrl);
    if (assets.errors.length) throw Error(assets.errors.join(', '));
    const env = { meta, assets, baseUrl, subtitles, fps:meta.fps, width:meta.width,
                  height:meta.height, duration:meta.duration };
    const c = document.createElement('canvas');
    c.width = width;
    c.height = Math.round(width * 9/16);
    const ctx=c.getContext('2d',{willReadFrequently:true});
    const r = await createRenderSession(video,env,{purpose:'export',quality:'high',width,height:c.height});
    const set = stamps.length ? stamps : shots.map(s => (s.start + s.end)/2);
    const times = [], diffs = [], samples = [];
    // 另記錄構圖指令。Chrome 的旋轉曲線抗鋸齒在相同指令下仍有少量邊界差異。
    const {view}=r.state.film, draw=view.draw;
    const coords=[];
    for(const op of ['translate','rotate','scale','transform','ellipse','arc','moveTo','lineTo',
                      'bezierCurveTo','quadraticCurveTo','fillRect','drawImage']){
      const action=ctx[op];
      ctx[op]=function(...args){
        coords.push(op,...(op==='drawImage'?args.slice(1):args));
        return action.apply(this,args);
      };
    }
    view.draw=(canvas,...args)=>{
      if(canvas===ctx){
        const {camera,scene}=view;
        coords.push(...camera.matrixWorld.elements,...camera.projectionMatrix.elements);
        scene.updateMatrixWorld(true);
        scene.traverseVisible(o=>{if(o.isMesh)coords.push(o.id,...o.matrixWorld.elements);});
      }
      return draw(canvas,...args);
    };
    function frame(t) {
      coords.length=0;
      const start=performance.now();
      r.paint(ctx,t,'auto');
      const data=ctx.getImageData(0,0,c.width,c.height).data;
      const ms=performance.now()-start;
      if (ctx.isContextLost()) throw Error('畫布失效');
      let bright=0, dark=255;
      // 裁切錯誤有時只影響一行或一列像素，透明度不可隔點抽查。
      for(let i=3;i<data.length;i+=4) {
        if(data[i]!==255) throw Error('畫面未完整合成 '+t+' 秒，像素 '+(i>>2));
      }
      for(let i=0;i<data.length;i+=4*101) {
        const brightness=(data[i]+data[i+1]+data[i+2])/3;
        bright=Math.max(bright,brightness); dark=Math.min(dark,brightness);
      }
      if (t<51.9 ? bright-dark<15 : bright>0) throw Error('空白影格或切黑點異常 '+t);
      return {data,ms,pose:JSON.stringify(coords)};
    }
    try {
      for (const t of set) samples.push(frame(t));
      for (let i=set.length-1;i>=0;i--) {
        const t=set[i], prev=samples[i].data, {data,ms,pose}=frame(t);
        if(pose!==samples[i].pose) throw Error('倒拖後相機或物件座標不同 '+t);
        let peak=0,pixels=0,total=0;
        for (let j=0;j<data.length;j+=4) {
          const d=Math.max(Math.abs(data[j]-prev[j]),Math.abs(data[j+1]-prev[j+1]),Math.abs(data[j+2]-prev[j+2]));
          if(d>16) pixels++;
          total+=d;
          peak=Math.max(d,peak);
        }
        times.unshift([t,Math.round(ms)]);
        if(peak) diffs.push({t,pixels,peak,mae:total/(c.width*c.height),
                              changed:pixels/(c.width*c.height)});
      }
      return {diffs,times};
    } finally { r.dispose(); }
}"""


async def check(args):
    async with render_page(gl_egl=args.gl_egl) as (page, _):
        result = await page.evaluate(CHECK, vars(args))
    print("反向抽格含讀回，單位 ms", result["times"])
    diffs = result["diffs"]
    if diffs:
        print("最大平均色差（0–255）", round(max(d["mae"] for d in diffs), 5),
              "色差超過 16 的最大面積比", f'{max(d["changed"] for d in diffs):.4%}')
    if any(d["mae"] > .1 or d["changed"] > .002 for d in diffs):
        raise ValueError(f'倒拖前後畫面超出容差 {diffs}')
    print(f'{len(result["times"])} 個時點倒拖構圖座標一致，畫面檢查通過')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--gl-egl', action='store_true')
    parser.add_argument('--width', type=int, default=640)
    parser.add_argument('stamps', type=float, nargs='*')
    asyncio.run(check(parser.parse_args()))
