"""《雲山巨城》定點抽格。可用 --board 取出同秒分鏡，和原生算圖作對照。"""
import argparse
import asyncio
import base64
import json
from pathlib import Path
from render_mp4 import render_page, REPO_ROOT

SETUP = """async ({meta,width,board,mode,sampleGrid,hide=[]})=>{
 const baseUrl='./videos/010-cloud-city';
 const module=await import(baseUrl+(board?'/storyboard.js':'/video.js'));
 const {preloadVideoAssets}=await import('./engine/assets.js');
 const {createRenderSession}=await import('./engine/render-session.js');
 const assets=await preloadVideoAssets(meta,module,baseUrl);
 if(assets.errors.length) throw new Error(assets.errors.join(', '));
 const height=Math.round(width*9/16),canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(sampleGrid&&!module.sampleGrids?.includes(sampleGrid))throw Error('無法以這個倍率超取樣');
 if(hide.length) {
   for(const key of hide){
     if(!Object.hasOwn(module.study?.layers||{},key))throw Error('找不到這個幕後圖層 '+key);
   }
   mode||='film';
 }
 const env={meta,assets,baseUrl,sampleGrid,width:meta.width,height:meta.height,duration:meta.duration,fps:meta.fps,subtitles:[]};
 const start=performance.now();
 const session=await createRenderSession(module,env,{purpose:mode?'preview':'export',quality:'high',width,height});
 if(mode) session.env.study={mode,hidden:Object.fromEntries(hide.map(key=>[key,true])),orbit:-52,split:.5};
 window.dispose=()=>session.dispose();
 window.frame=(t)=>{
   const now=performance.now();
   session.paint(ctx,t,'off');
   ctx.getImageData(0,0,1,1);
   const stats=session.state.post?.stats??session.state.layer?.renderer.info.render;
   return {ms:Math.round(performance.now()-now),calls:stats?.calls,triangles:stats?.triangles,data:canvas.toDataURL().split(',')[1]};
 };
 return Math.round(performance.now()-start);
}"""


async def frames(opts):
    folder = REPO_ROOT / 'renders' / opts.out
    if not folder.resolve().is_relative_to((REPO_ROOT/'renders').resolve()):
        raise ValueError('限 renders 下的資料夾')
    folder.mkdir(parents=True, exist_ok=True)
    meta = json.loads((REPO_ROOT/'videos/010-cloud-city/meta.json').read_text())
    async with render_page(gl_egl=opts.gl_egl) as (page, server):
        errors = []
        page.on('console', lambda msg:errors.append(msg.text) if msg.type=='error' else None)
        page.on('pageerror', lambda error:errors.append(str(error)))
        page.on('console', lambda msg:print(msg.text[:2500],flush=True) if msg.type=='warning' else None)
        setup = await page.evaluate(SETUP, dict(meta=meta, width=opts.width, board=opts.board,
                                                mode=opts.mode, sampleGrid=opts.sample_grid,
                                                hide=getattr(opts, 'hide', [])))
        print(f'場景準備 {setup} ms',flush=True)
        for i,t in enumerate(opts.times):
            result=await page.evaluate('t=>window.frame(t)',t)
            if errors:
                raise RuntimeError(f'第 {t:.3f} 秒的瀏覽器錯誤，停止抽格\n'+'\n'.join(errors))
            dest=folder/f'{i:03}-{t:06.3f}.png'
            dest.write_bytes(base64.b64decode(result.pop('data')))
            print(dest.name,result,flush=True)


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--width',type=int,default=960)
    parser.add_argument('--out',default='stills')
    parser.add_argument('--sample-grid',type=int,choices=(2,3,4))
    parser.add_argument('--board',action='store_true')
    parser.add_argument('--gl-egl',action='store_true')
    parser.add_argument('--mode',default='')
    parser.add_argument('--hide', action='append', default=[], metavar='LAYER',
                        help='依劇院幕後設定關閉圖層，可重複指定。例 --hide glass --hide mist')
    parser.add_argument('times',type=float,nargs='+')
    args = parser.parse_args()
    if args.hide and (args.board or args.mode == 'board'):
        parser.error('分鏡沒有可關閉的實景圖層')
    asyncio.run(frames(args))
