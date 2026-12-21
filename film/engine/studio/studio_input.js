(() => {
  const host='https://studio.xgram.invalid'
  addEventListener('keydown',e=>{
    if(!['F9','F10'].includes(e.key)&&!window.castKeys?.includes(e.key))return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(e.repeat)return
    if(top===window)window.studio?.key(e.key)
    else top.postMessage({studioKey:e.key},host)
  },true)
  if(top===window)return
  // A virtual editor reports rendered changes only while the local recorder is armed.
  // Forward nested story and Notepad events within their own desktop origin.
  const owner=window.parent===top?window:window.frameElement?window.parent:null
  if(owner){
    for(const name of ['pointermove','pointerdown','pointerup','mousedown','mouseup','dblclick',
                       'click','wheel','beforeinput','input','keydown','paste','compositionstart']){
      addEventListener(name,e=>owner.desktop?.tape?.handle(e,window),{capture:true,passive:false})
    }
  }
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
