// Compile against real, visible controls. Store snapshots only at command boundaries.
// Seeking never simulates elapsed browser time or replays irreversible side effects.
window.desktopTimeline=function(ui){
  let frames=[],sounds=[],paths=[],camera,raf,version=0
  const ease=u=>u*u*(6-8*u+3*u*u)
  const stop=()=>cancelAnimationFrame(raf)
  function manual(){stop();frames=[];sounds=[];paths=[];ui.reset(true)}
  function load(steps,shot=()=>[1,0,0]){
    stop();ui.reset(false)
    camera=shot;version++;paths=[];sounds=[]
    frames=[{at:0,state:ui.snapshot()}]
    let pointer=[1234,360],free=0
    function push(at){
      const prev=frames.at(-1).state,state=ui.snapshot()
      if(state.audio?.at===at&&prev.audio?.at!==at)sounds.push([at,state.audio.offset===3?'replay':'recording'])
      if(state.scan===at&&prev.scan!==at)sounds.push([at,'scan'])
      frames.push({at,state})
    }
    try{
      for(const a of steps){
        const {at,target,duration=0}=a
        if(!Number.isFinite(at)||at<frames.at(-1).at||!Number.isFinite(duration)||duration<0)
          throw Error('操作时间无效、倒序或拖动重叠 '+at)
        if(a.event){
          ui.dispatch(a);push(at)
          if(a.event==='incoming')sounds.push([at,'qq'])
          continue
        }
        const keyboard=a.keyboard||a.text!==undefined
        if(keyboard&&!target.endsWith(a.keyboard?'.send':'.input'))throw Error('无效键盘目标 '+target)
        if(keyboard){
          const s=ui.snapshot()
          if(s.stack.at(-1)!==target.split('.')[0]||s.focus!==target.split('.')[0]+'.input')
            throw Error('输入焦点不匹配 '+target+' @ '+at)
          ui.dispatch(a);push(at)
          sounds.push([at,a.sound||(a.keyboard?'enter':'key')])
          continue
        }
        ui.paint(at)
        const to=ui.locate(target)
        const motion=window.pointerMotion.plan(pointer,to,ui.targetSize?.(target))
        const end=at-Math.min((at-free)*.2,motion.settle/1000)
        const start=Math.max(free,end-motion.ms/1000)
        const path={start,end,at,motion,to,duration}
        paths.push(path);sounds.push([at,'click'])
        pointer=to
        if(duration){
          if(!target.endsWith('.title')&&!['scan.crop','files.audio'].includes(target))throw Error('不可拖动 '+target)
          ui.dispatch({...a,begin:true})
          ui.paint(at)
          const dest=a.drop?ui.locate(a.drop):[to[0]+a.dx,to[1]+a.dy]
          const move=[dest[0]-to[0],dest[1]-to[1]]
          if(!move.every(Number.isFinite))throw Error('缺少拖动终点')
          push(at);frames.at(-1).drag={move,duration}
          path.dest=dest;pointer=dest
          ui.dispatch({at:at+duration,move,end:true,drop:a.drop})
          push(at+duration)
        }else{
          ui.dispatch(a);push(at)
        }
        free=at+duration
      }
    }catch(error){manual();throw error}
    document.querySelector('#stage').inert=true
    seek(0)
  }
  function seek(t){
    if(!frames.length||!Number.isFinite(t)||t<0)throw Error('请先加载有效的时间轴')
    const index=frames.findLastIndex(f=>f.at<=t)
    const f=frames[index]
    ui.restore(f.state)
    if(f.drag)ui.dispatch({at:t,move:f.drag.move.map(v=>v*ease((t-f.at)/f.drag.duration))})
    const view=camera(t)
    ui.paint(t,view)
    let x=1234,y=360,pressed=false
    for(const p of paths){
      if(t<p.start)break
      const drag=p.duration>0&&t>=p.at
      const u=drag?(t-p.at)/p.duration:(p.end===p.start?1:(t-p.start)/(p.end-p.start))
      if(drag){
        const frac=ease(Math.min(1,u))
        x=p.to[0]+(p.dest[0]-p.to[0])*frac;y=p.to[1]+(p.dest[1]-p.to[1])*frac
      }else [x,y]=window.pointerMotion.point(p.motion,u)
      pressed=t>=p.at&&t<p.at+(p.duration||.11)
    }
    ui.cur.style.transform='translate('+(x-4)+'px,'+(y-2)+'px) scale('+(pressed?.85:1)+')'
    ui.showFloat(x,y)
    ui.sub.textContent=camera===window.openingCamera?(t>=68.82&&t<72.68?'黄豆黄豆，躲进鞋口……':t>=73.13&&t<74.9?'老许，关了。':''):''
    ui.sub.style.opacity=ui.sub.textContent?1:0
    const s=f.state
    const moving=s.drag||ui.movingWindows(s,t)||
      (s.scan!==null&&t-s.scan<2)||(s.audio&&t-s.audio.at<s.audio.length)
    return [version,index,x,y,pressed,...view,ui.sub.textContent,moving?t:'',s.noticeUntil>t].join('/')
  }
  function play(until=frames.at(-1)?.at+1,onDone){
    stop()
    const start=performance.now()
    const step=now=>{
      const t=Math.max(0,(now-start)/1000)
      seek(Math.min(t,until))
      if(t<until)raf=requestAnimationFrame(step)
      else onDone?.()
    }
    raf=requestAnimationFrame(step)
  }
  return {manual,load,seek,play,stop,snapshot:ui.snapshot,events:()=>structuredClone(sounds)}
}
