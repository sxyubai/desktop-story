// A transparent interaction surface for mixed control. Only the Studio tab is affected.
// Native pointer events pass straight through when both controls are manual.
settings=>{
  const queue=[]
  if(settings.move&&settings.click)return
  const overlay=document.createElement('div')
  overlay.style.cssText='position:fixed;inset:0;z-index:2147483630;cursor:none;background:transparent'
  document.body.append(overlay)
  studio.pointerLayer={
    moves:settings.move,
    drain(){return queue.splice(0)},
    pass(on){overlay.style.pointerEvents=on?'none':'auto'}
  }
  let previous
  for(const [name,kind] of Object.entries({pointermove:'move',pointerdown:'down',pointerup:'up',wheel:'wheel'})){
    overlay.addEventListener(name,e=>{
      e.preventDefault();e.stopImmediatePropagation()
      if(!(kind==='move'?settings.move:settings.click))return
      const event={kind,button:e.button,x:e.clientX,y:e.clientY,shift:e.shiftKey,ctrl:e.ctrlKey}
      if(kind==='wheel'){event.dx=e.deltaX;event.dy=e.deltaY}
      if(kind==='down'){
        const at=performance.now()
        event.count=previous&&previous.button===e.button&&at-previous.at<450&&previous.count===1?2:1
        previous={at,button:e.button,count:event.count}
      }
      if(kind==='up')event.count=previous?.count||1
      if(kind==='move'&&queue.at(-1)?.kind==='move')queue.pop()
      queue.push(event)
    },{passive:false})
  }
  overlay.oncontextmenu=e=>e.preventDefault()
}
