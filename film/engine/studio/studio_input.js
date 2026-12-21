(() => {
  const host='https://studio.xgram.invalid'
  addEventListener('keydown',e=>{
    if(!['F9','F10'].includes(e.key))return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(e.repeat)return
    if(top===window)window.studio?.key(e.key)
    else top.postMessage({studioKey:e.key},host)
  },true)
  if(top===window)return
  if(location.origin==='https://xp.xgram.invalid')
    addEventListener('pointerdown',()=>top.postMessage({guestDown:true},host),true)
  addEventListener('pointermove',e=>{
    if(!e.isTrusted)return
    let x=e.clientX,y=e.clientY
    for(let w=window;w.parent!==top;w=w.parent){
      const el=w.frameElement
      if(!el)return
      const r=el.getBoundingClientRect()
      x+=r.left+el.clientLeft
      y+=r.top+el.clientTop
    }
    top.postMessage({studioPoint:[x,y]},host)
  },true)
})()
