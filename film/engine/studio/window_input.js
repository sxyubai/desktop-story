// Keyboard focus and split view share the window manager's visible order.
// Ctrl+F6 is local to the virtual desktop and leaves the host Alt+Tab alone.
window.installWindowInput=({host,wm,story,frame,sync,focus,entries})=>{
  const previous=new WeakMap(),docked=new Map()
  const selector='textarea,input,[contenteditable=true],.zf-item,.zf-grid,iframe[data-control="note.input"]'
  function current(){
    const list=entries()
    return list.find(w=>w.id===host.windows.front())
  }
  function paint(list,state){
    const live=new Set()
    for(const w of list){
      if(w.kind==='managed')continue
      const model=state.windows.find(m=>m.id===w.id)
      if(model?.stage!=='snapped')continue
      const {x,y,width,height}=model.bounds
      live.add(w.id)
      const key=[x,y,width,height].join(',')
      if(docked.get(w.id)?.key===key)continue
      docked.set(w.id,{...w,key})
      if(w.kind==='story')story.dock(w.id,model.bounds)
      else{
        w.el.dataset.studioSnap=model.snapZone
        for(const [k,n] of Object.entries({left:x,top:y,width,height}))
          w.el.style.setProperty('--studio-'+k,n+'px')
      }
    }
    for(const [id,w] of docked)if(!live.has(id)){
      docked.delete(id)
      if(w.kind==='story')story.dock(id,null)
      else{
        delete w.el.dataset.studioSnap
        for(const k of ['left','top','width','height'])w.el.style.removeProperty('--studio-'+k)
      }
    }
  }
  function restoreField(win){
    if(!win||win.id!==host.windows.front()||document.querySelector('dialog:modal,.zf-menu,.sys-snip'))return
    const el=win.el,remembered=previous.get(el)
    const target=remembered?.isConnected&&remembered.checkVisibility()?remembered:
      el.querySelector('[data-control="note.input"],.zf-item.zf-selected,.zf-grid [aria-selected=true]')||
      el.querySelector('.zf-grid,[data-control="wechat.input"],[contenteditable=true]')
    if(target?.matches('iframe[data-control="note.input"]')){
      target.contentWindow?.editor?.focus()
      return
    }
    if(target){target.focus({preventScroll:true});return}
    if(!el.hasAttribute('tabindex'))el.tabIndex=-1
    el.focus({preventScroll:true})
  }
  function cycle(reverse=false){
    sync()
    const list=entries().slice().sort((a,b)=>wm.get(a.id).openedSeq-wm.get(b.id).openedSeq)
    if(!list.length)return
    const index=list.findIndex(w=>w.id===host.windows.front())
    const win=list[(index+(reverse?-1:1)+list.length)%list.length]
    if(win.id!==host.windows.front()){
      if(win.kind==='shell'){
        const task=win.el.hasAttribute('program-id')?
          document.querySelector('.program-tile[program-id="'+CSS.escape(win.el.getAttribute('program-id'))+'"]'):
          document.querySelector('[data-control="task.'+CSS.escape(win.app)+'"]')
        task?.click()
      }
      if(win.kind==='story')story.action({target:win.app+'.front'})
      focus(win.id)
    }
    restoreField(win)
    return win.app
  }
  function snap(zone,app){
    if(!['left','right','restore'].includes(zone))throw Error('未知分屏位置')
    sync()
    const win=app?entries().find(w=>w.id===app||w.app===app):current()
    if(!win)return
    if(zone==='restore'){
      if(wm.get(win.id).stage==='snapped')wm.restore(win.id)
    }else wm.snap(win.id,zone)
    sync()
    return win.app
  }
  function keydown(e){
    if(!e.ctrlKey||e.isComposing||e.repeat||e.defaultPrevented||
       document.querySelector('dialog:modal,.zf-menu,.sys-snip')||
       host.machine&&host.machine.state().phase!=='desktop')return
    const zone=e.altKey&&({ArrowLeft:'left',ArrowRight:'right',ArrowDown:'restore'})[e.key]
    if(!zone&&(e.altKey||e.key!=='F6'))return
    e.preventDefault();e.stopImmediatePropagation()
    if(zone)snap(zone)
    else cycle(e.shiftKey)
  }
  function remember(e){
    const win=entries().find(w=>w.el.contains(e.target))
    if(win&&e.target.matches(selector))previous.set(win.el,e.target)
  }
  function release(e){
    const control=e.target.closest('[data-control]')?.dataset.control
    if(!control||!/\.(title|max|resize)$/.test(control))return
    const win=entries().find(w=>w.el.contains(e.target))
    if(win&&wm.get(win.id)?.stage==='snapped')snap('restore',win.id)
  }
  for(const doc of [document,frame.contentDocument]){
    doc.defaultView.addEventListener('keydown',keydown,true)
    doc.addEventListener('focusin',remember,true)
    doc.addEventListener('pointerdown',release,true)
  }
  // XP hosts Ace in its own same-origin frame.
  document.addEventListener('load',e=>{
    if(e.target.matches?.('iframe[data-control="note.input"],iframe[src*="notepad"]'))
      e.target.contentWindow.addEventListener('keydown',keydown,true)
  },true)
  document.addEventListener('click',e=>{
    const key=e.target.closest('[data-control]')?.dataset.control
    if(!key?.startsWith('task.'))return
    requestAnimationFrame(()=>{
      sync()
      const win=current()
      if(win&&key==='task.'+win.app)restoreField(win)
    })
  },true)
  return {paint,cycle,snap}
}
