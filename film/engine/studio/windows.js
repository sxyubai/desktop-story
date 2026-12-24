// Shared stacking for native shell windows, the film iframe and standalone apps.
// A single z-index on the iframe cannot interleave its windows with Explorer.
window.installWindows=({host,story,frame,buttons,xp,bar})=>{
  const d=frame.contentDocument, nativeSnapshot=host.snapshot
  const taskbar=xp?bar:bar.closest('.taskbar')
  const viewport=()=>({width:innerWidth,height:Math.round(taskbar.getBoundingClientRect().top || innerHeight-(xp?30:48))})
  const wm=wmkit.createWindowManager({viewport:viewport(),historyLimit:0})
  const player=document.createElement('section')
  player.hidden=true
  player.dataset.app='music'
  player.id='studioMusic'
  player.className=xp?'classic':'modern'
  document.body.append(player)
  host.music=installMusic(player,xp,()=>{
    if(!wm.serialize().windows.some(v=>v.id==='music'))host.toggleWindow('music')
    else focus('music')
  })
  const managed=new Map([['music',player]])
  const remote=buttons.has('remote')?installRemote(host,buttons.get('remote'),()=>focus('remote')):null
  if(remote)managed.set('remote',remote.el)
  const nativeSelector='.window[program-id],.floatTab[data-hide]'
  // The guest is a sibling iframe projected by the stage. Host overlays need
  // holes in that projection even when they do not belong to a managed window.
  const overlaySelector='.sys-activity,.sys-center,.zf-menu,.machine-ime,dialog,.video-full,.startMenu[data-hide=false],#start-menu'
  const ids=new WeakMap()
  const pinned=new Set()
  let focused,input
  let serial=0,previous=new Set(),oldTop='',entries=[],pending=0
  function nativeId(el){
    if(!ids.has(el))ids.set(el,'shell:'+ ++serial)
    return ids.get(el)
  }
  const rect=el=>el.getBoundingClientRect()
  const valid=r=>r.width>0&&r.height>0
  function subtract(r,b){
    const l=Math.max(r.left,b.left),t=Math.max(r.top,b.top)
    const x=Math.min(r.right,b.right),y=Math.min(r.bottom,b.bottom)
    if(x<=l||y<=t)return [r]
    return [new DOMRect(r.left,r.top,r.width,t-r.top),new DOMRect(r.left,y,r.width,r.bottom-y),
      new DOMRect(r.left,t,l-r.left,y-t),new DOMRect(x,t,r.right-x,y-t)].filter(valid)
  }
  // Rectangle fragments are still useful for hit reports. Paint the actual
  // curved silhouette instead, including holes cut by other windows and toasts.
  function shape(el,r=rect(el)){
    const s=el.ownerDocument.defaultView.getComputedStyle(el)
    const k=r.width/(el.offsetWidth||r.width||1)
    const radius=v=>Math.min(r.width/2,r.height/2,parseFloat(v)*(v.endsWith('%')?r.width/100:k)||0)
    return {r,tl:radius(s.borderTopLeftRadius),tr:radius(s.borderTopRightRadius),
      bl:radius(s.borderBottomLeftRadius),br:radius(s.borderBottomRightRadius)}
  }
  function silhouette(base,cover,area){
    const {r}=base,top=Math.max(r.top,0),bottom=Math.min(r.bottom,area.height)
    if(top>=bottom||r.right<=0||r.left>=area.width)return []
    const blockers=cover.filter(({r:b})=>b.top<bottom&&b.bottom>top&&b.right>r.left&&b.left<r.right)
    const levels=new Set([top,bottom])
    function edge(y,radius,sign){
      if(y>top&&y<bottom)levels.add(y)
      if(radius>0)for(let i=1;i<=6;i++){
        const v=y+sign*radius*(1-Math.cos(Math.PI*i/12))
        if(v>top&&v<bottom)levels.add(v)
      }
    }
    for(const {r:b,tl,tr,bl,br} of [base,...blockers]){
      edge(b.top,tl,1);edge(b.bottom,bl,-1)
      if(tl!==tr)edge(b.top,tr,1)
      if(bl!==br)edge(b.bottom,br,-1)
    }
    const ys=[...levels].sort((a,b)=>a-b)
    function inset(d,radius){
      return d>=radius?0:radius-Math.sqrt(Math.max(0,d*(2*radius-d)))
    }
    function span({r:b,tl,tr,bl,br},y){
      return [Math.max(0,b.left+inset(y-b.top,tl)+inset(b.bottom-y,bl)),
        Math.min(area.width,b.right-inset(y-b.top,tr)-inset(b.bottom-y,br))]
    }
    // A band has straight sides between adjacent arc samples. The subpaths
    // share edges in a single nonzero clip, so there are no alpha seams.
    const strips=[]
    for(let i=1;i<ys.length;i++){
      const a=ys[i-1],b=ys[i],mid=(a+b)/2
      if(b-a<.0001)continue
      let slices=[[...span(base,a),...span(base,b)]]
      for(const block of blockers){
        if(mid<=block.r.top||mid>=block.r.bottom)continue
        const [l,r]=span(block,a),[u,v]=span(block,b)
        slices=slices.flatMap(([x,y,z,w])=>[
          [x,Math.min(y,l),z,Math.min(w,u)],
          [Math.max(x,r),y,Math.max(z,v),w]
        ]).filter(([x,y,z,w])=>x+z<y+w)
      }
      for(const [x,y,z,w] of slices)if(x+z<y+w)strips.push([a,b,x,Math.max(x,y),z,Math.max(z,w)])
    }
    return strips
  }
  function mask(el,strips,x=0,y=0){
    const path=strips.map(([t,b,l,r,p,q])=>
      'M'+(l-x)+' '+(t-y)+'H'+(r-x)+'L'+(q-x)+' '+(b-y)+'H'+(p-x)+'Z').join(' ')
    el.style.clipPath=path?'path("'+path+'")':'inset(100%)'
  }
  function sync(){
    const native=[...document.querySelectorAll(nativeSelector)].filter(el=>
      el.checkVisibility({checkVisibilityCSS:true,checkOpacity:true})&&
      !el.matches('[data-hide=true],[data-max=false],.opacity-0')&&valid(rect(el)))
      .sort((a,b)=>+getComputedStyle(a).zIndex-+getComputedStyle(b).zIndex)
    const {stack,windows}=story.snapshot()
    const list=native.map(el=>({el,id:nativeId(el),app:el.dataset.app||el.id||'program',kind:'shell'}))
    for(const app of stack)list.push({app,id:app,kind:'story',el:d.querySelector('[data-app="'+app+'"]')})
    const live=new Set(list.map(v=>v.id))
    for(const id of previous)if(!live.has(id))wm.close(id)
    for(const {id,el} of list)if(!previous.has(id)){
      const {x,y,width,height}=rect(el)
      wm.open({id,x,y,width,height})
    }
    previous=live
    if(stack.at(-1)&&stack.at(-1)!==oldTop&&stack.includes(oldTop))wm.focus(stack.at(-1))
    oldTop=stack.at(-1)
    const state=wm.serialize()
    for(const [id,el] of managed){
      const win=state.windows.find(w=>w.id===id)
      el.hidden=!win||win.stage==='minimized'
      if(el.hidden)continue
      const {x,y,width,height}=win.bounds
      Object.assign(el.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'})
      list.push({id,app:id,el,kind:'managed'})
    }
    const order=state.order
    entries=list.sort((a,b)=>order.indexOf(b.id)-order.indexOf(a.id))
    focused=entries[0]?.id
    if(pinned.size)entries.sort((a,b)=>Number(pinned.has(b.id))-Number(pinned.has(a.id)))
    input?.paint(entries,state)
    const above=[],paths=[],area=viewport()
    let remoteBase,remoteCover
    for(const win of entries){
      const r=win.r=rect(win.el)
      const right=Math.min(area.width,r.right),bottom=Math.min(area.height,r.bottom)
      const left=Math.max(0,r.left),top=Math.max(0,r.top)
      let parts=[new DOMRect(left,top,right-left,bottom-top)].filter(valid)
      for(const b of above)parts=parts.flatMap(p=>subtract(p,b.r))
      win.parts=parts
      const bounds=shape(win.el,r)
      if(win.kind==='story')paths.push(...silhouette(bounds,above,area))
      if(win.kind==='managed')mask(win.el,silhouette(bounds,above,area),r.x,r.y)
      if(win.id==='remote'){remoteBase=bounds;remoteCover=above.slice()}
      above.push(bounds)
    }
    if(entries[0]?.kind==='story')for(const el of d.querySelectorAll('.classic-composition,#ime-modern')){
      const r=rect(el)
      if(valid(r))paths.push(...silhouette(shape(el,r),[],{width:innerWidth,height:innerHeight}))
    }
    mask(frame,paths)
    host.qqForeground?.(focused==='qq')
    host.wechatForeground?.(focused==='wechat')
    if(remote){
      let parts=entries.find(v=>v.id==='remote')?.parts||[]
      if(remoteBase){
        for(const overlay of document.querySelectorAll(overlaySelector)){
          if(overlay.inert)continue
          const b=rect(overlay)
          if(valid(b)&&overlay.checkVisibility({checkVisibilityCSS:true})){
            remoteCover.push(shape(overlay,b))
            parts=parts.flatMap(p=>subtract(p,b))
          }
        }
      }
      remote.publish(parts,!!document.querySelector('dialog:modal,.sys-snip'),
        remoteBase?silhouette(remoteBase,remoteCover,area):[])
    }
    for(const [id,btn] of buttons){
      const running=managed.has(id)?state.windows.some(win=>win.id===id):!windows[id].closed
      if(btn.dataset.taskAlias){
        btn.dataset.open=String(running)
        btn.dataset.active=String(id===focused)
      }else btn.hidden=!running
      btn.classList.toggle('on',id===focused)
    }
  }
  function schedule(){
    if(!pending)pending=requestAnimationFrame(()=>{pending=0;sync()})
  }
  const observer=new MutationObserver(schedule)
  observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-hide','data-max','class']})
  const moves=new MutationObserver(records=>{
    if(records.some(r=>r.target.matches(overlaySelector)||
        r.attributeName==='style'&&r.target.matches(nativeSelector)))schedule()
  })
  moves.observe(document.body,{subtree:true,attributes:true,attributeFilter:['style','hidden','open']})
  for(const el of d.querySelectorAll('[data-app],#ime-modern'))observer.observe(el,{attributes:true,attributeFilter:['style']})
  observer.observe(d.querySelector('#camera'),{childList:true})
  addEventListener('resize',()=>{wm.setViewport(viewport());schedule()})
  document.addEventListener('transitionend',schedule,true)
  function focus(id){
    sync()
    if(previous.has(id)||managed.has(id))wm.focus(id)
    sync()
  }
  d.addEventListener('pointerdown',e=>{
    const app=e.target.closest('[data-app]')?.dataset.app
    if(app)focus(app)
  },true)
  document.addEventListener('pointerdown',e=>{
    const el=e.target.closest(nativeSelector)
    if(el)focus(nativeId(el))
  },true)
  // A shell task button may think its app is foreground while covered by QQ.
  document.addEventListener('click',e=>{
    const key=e.target.closest('[data-control]')?.dataset.control
    if(!key?.startsWith('task.'))return
    const win=entries.find(v=>v.kind==='shell'&&v.app===key.slice(5))
    if(win&&win.id!==focused){
      if(win===entries.find(v=>v.kind==='shell')){
        e.stopImmediatePropagation();e.preventDefault()
      }
      focus(win.id)
    }
  },true)
  const configs=new Map()
  host.toggleWindow=id=>{
    sync()
    if(managed.has(id)){
      const music=wm.serialize().windows.find(v=>v.id===id)
      if(!music)wm.open(id==='remote'?remote.initial(viewport()):configs.get(id)?.initial||{id,x:70,y:125,width:440,height:290,minSize:{width:356,height:220}})
      else if(focused===id)wm.minimize(id)
      else wm.focus(id)
    }else{
      story.action({target:focused===id?id+'.min':id+'.front'})
      sync()
      if(previous.has(id))wm.focus(id)
    }
    sync()
  }
  function bindPanel(id,panel){
    let drag
    panel.onpointerdown=e=>{
      focus(id)
      const key=e.target.dataset.control
      if(drag||e.button!==0||![id+'.title',id+'.resize'].includes(key))return
      const m=wm.serialize().windows.find(v=>v.id===id)
      if(m.stage!=='normal')return
      host.pointers.capture(panel,e.pointerId)
      drag={key,pointerId:e.pointerId,x:e.clientX,y:e.clientY,b:m.bounds}
    }
    panel.onpointermove=e=>{
      if(!drag||drag.pointerId!==e.pointerId)return
      const {key,b,x,y}=drag,dx=e.clientX-x,dy=e.clientY-y
      if(key===id+'.title')wm.move(id,b.x+dx,b.y+dy)
      else wm.resize(id,{width:b.width+dx,height:b.height+dy})
      sync()
    }
    panel.onlostpointercapture=e=>{if(e.pointerId===drag?.pointerId)drag=null}
    panel.onclick=e=>{
      const op=e.target.dataset.control
      if(op===id+'.min')wm.minimize(id)
      if(op===id+'.max')wm.toggleMaximize(id)
      if(op===id+'.close'){if(id==='music')host.music.stop();configs.get(id)?.close?.();wm.close(id)}
      sync()
    }
    panel.ondblclick=e=>{
      if(e.target.dataset.control===id+'.title'){wm.toggleMaximize(id);sync()}
    }
  }
  for(const [id,panel] of managed)bindPanel(id,panel)
  host.windows={
    syncOverlays:sync,
    add(id,panel,button,initial,close){
      if(buttons.has(id))throw Error('窗口已存在 '+id)
      managed.set(id,panel);buttons.set(id,button)
      configs.set(id,{initial:{...initial,id},close})
      bindPanel(id,panel)
      sync()
    },
    show(id){
      if(!managed.has(id))throw Error('未知窗口 '+id)
      if(!wm.serialize().windows.some(w=>w.id===id))host.toggleWindow(id)
      else focus(id)
    },
    place(id,{x,y,width,height}){
      if(!managed.has(id)||![x,y,width,height].every(Number.isFinite)||width<=0||height<=0)
        throw Error('请指定窗口和有效的位置、尺寸')
      this.show(id)
      if(wm.get(id).stage!=='normal')wm.restore(id)
      wm.move(id,0,0)
      wm.resize(id,{width,height})
      wm.move(id,x,y)
      sync()
      return {...wm.get(id).bounds}
    },
    maximize(id){wm.toggleMaximize(id);sync()},
    front:()=>focused,
    inFront:el=>entries.some(win=>win.id===focused&&win.el===el),
    pin(id,value){
      if(!managed.has(id))throw Error('未知窗口 '+id)
      if(value)pinned.add(id)
      else pinned.delete(id)
      sync()
    },
    pinned:id=>pinned.has(id),
    close(id){
      if(!managed.has(id))return
      configs.get(id)?.close?.()
      wm.close(id);sync()
    }
  }
  input=installWindowInput({host,wm,story,frame,sync,focus,entries:()=>entries})
  Object.assign(host.windows,{cycle:input.cycle,snap:input.snap})
  host.saveLayout=()=>{
    sync()
    const {stack,windows}=story.snapshot()
    return {os:xp?'xp':'w11',layout:wm.serialize(),pinned:[...pinned],icons:host.iconLayout?.snapshot(),story:{stack,windows},
      native:entries.filter(v=>v.kind==='shell').map(({id,app,el})=>({
        id,app,full:el.dataset.size==='full',geometry:Object.fromEntries(['left','top','width','height'].map(k=>[k,el.style[k]]))
      }))}
  }
  host.rebindNative=data=>{
    sync()
    const current=entries.filter(w=>w.kind==='shell')
    if(current.length!==data.native.length)throw Error('原生窗口数量未恢复')
    const mapping=new Map()
    for(const v of data.native){
      const i=current.findIndex(w=>v.app===w.app)
      if(i===-1)throw Error('无法恢复原生窗口 '+v.app)
      const w=current.splice(i,1)[0]
      mapping.set(v.id,w.id)
      v.id=w.id
    }
    const order=entries.filter(w=>w.kind==='shell').map(w=>w.id)
    data.native.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id))
    for(const w of data.layout.windows)w.id=mapping.get(w.id)||w.id
    data.layout.order=data.layout.order.map(id=>mapping.get(id)||id)
    return data
  }
  host.restoreLayout=data=>{
    sync()
    const native=entries.filter(v=>v.kind==='shell')
    if(data.os!==(xp?'xp':'w11')||data.native.length!==native.length||
      data.native.some((v,i)=>v.id!==native[i].id))
      throw Error('请先恢复原生窗口及其顺序')
    native.forEach(({el},i)=>Object.assign(el.style,data.native[i].geometry))
    if(data.icons)host.iconLayout.restore(data.icons)
    story.restoreLayout(data.story)
    pinned.clear()
    for(const id of data.pinned||[])pinned.add(id)
    wm.hydrate(data.layout)
    previous=new Set(data.layout.windows.map(v=>v.id).filter(id=>!managed.has(id)))
    oldTop=data.story.stack.at(-1)
    sync()
    for(const panel of managed.values())if(!panel.hidden){
      const pin=panel.querySelector('[data-control$=".pin"]')
      pin?.setAttribute('aria-pressed',String(pinned.has(panel.dataset.app)))
    }
  }
  host.snapshot=()=>{
    sync()
    const native=nativeSnapshot(),s=story.snapshot()
    const windows=entries.map(({app,id,r,parts},i)=>({app,id,z:entries.length-i,
      box:[r.x,r.y,r.width,r.height].map(Math.round),focused:id===focused,
      visibleArea:Math.round(parts.reduce((sum,p)=>sum+p.width*p.height,0))}))
    const controls=[...d.querySelectorAll('[data-app] [data-control]')].filter(el=>{
      const r=rect(el),x=r.x+r.width/2,y=r.y+r.height/2
      return document.elementFromPoint(x,y)===frame&&el.contains(d.elementFromPoint(x,y))
    }).map(el=>el.dataset.control)
    for(const panel of managed.values())for(const el of panel.querySelectorAll('[data-control]')){
      const r=rect(el)
      if(el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))controls.push(el.dataset.control)
    }
    return {...native,windows,controls:[...new Set([...native.controls,...controls])],
      chat:s.chat,drafts:s.drafts,messages:s.messages,thread:s.thread,attached:s.attached,ime:s.ime,music:host.music.state(),audio:s.audio||host.music.state().playing}
  }
  sync()
}
