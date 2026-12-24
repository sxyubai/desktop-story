// Each machine owns its virtual devices. Hardware events keep their native IDs and capture.
(()=>{
  const host=desktop,devices=new Map(),captures=new Map(),tracks=new Map()
  const keyboardId='keyboard',colors=['#00d6a1','#ffbc45','#8ab4ff','#ff8dbb','#d4a3ff']
  let serial=1000000,keyboard=false
  const story=()=>document.querySelector('iframe[name=story]')
  const available=()=>!host.machine||host.machine.state().phase==='desktop'
  const control=el=>el?.closest('[data-control]')?.dataset.control
  const editor=el=>el?.matches('textarea,input,[contenteditable=true],[contenteditable=plaintext-only]')
  let composing=false
  function device(id){
    if(devices.has(id))return devices.get(id)
    const cursor=document.createElement('div')
    cursor.dataset.studioPointer=id
    cursor.setAttribute('aria-hidden','true')
    cursor.style.cssText='position:fixed;top:0;left:0;z-index:2147483647;pointer-events:none;filter:drop-shadow(0 1px 2px #0007);user-select:none;line-height:0'
    cursor.style.color=colors[devices.size%colors.length]
    cursor.innerHTML='<svg width="20" height="26" viewBox="0 0 20 26"><path d="M2 2V21L7 16L11 25L15 23L11 14H18Z" fill="currentColor" stroke="white" stroke-linejoin="round" stroke-width="1.5"/></svg>'
    document.body.append(cursor)
    const p={id,cursor,number:++serial,x:0,y:0,buttons:0,at:0}
    devices.set(id,p)
    captures.set(p.number,p)
    return p
  }
  function hit(x,y){
    const node=document.elementFromPoint(x,y)
    if(node&&node===story())return node.contentDocument.elementFromPoint(x,y)
    return node
  }
  function position(key){
    if(typeof key!=='string'||!key)throw Error('无效指针目标')
    const sel='[data-control="'+CSS.escape(key)+'"]'
    for(const doc of [document,story()?.contentDocument]){
      if(!doc)continue
      for(const el of doc.querySelectorAll(sel)){
        const r=el.getBoundingClientRect()
        if(!r.width||!r.height)continue
        for(const u of [.5,.2,.8,.05,.95]){
          const x=r.left+r.width*u,y=r.top+r.height/2
          if(el.contains(hit(x,y)))return {x,y}
        }
      }
    }
    throw Error('指针目标未显示或被遮挡 '+key)
  }
  function event(p,el,type,detail=0,relatedTarget=null){
    if(!el?.isConnected)return
    const w=el.ownerDocument.defaultView
    const init={view:w,bubbles:!type.endsWith('enter')&&!type.endsWith('leave'),cancelable:true,
      clientX:p.x,clientY:p.y,buttons:p.buttons,button:type==='pointermove'?-1:0,detail,
      pointerId:p.number,pointerType:'mouse',isPrimary:false,relatedTarget,
      ctrlKey:p.ctrl,shiftKey:p.shift}
    const C=type.startsWith('mouse')||type==='dblclick'?w.MouseEvent:w.PointerEvent
    const e=new C(type,init)
    Object.defineProperty(e,'studioPointer',{value:p.id})
    return el.dispatchEvent(e)
  }
  function capture(el,number){
    const p=captures.get(number)
    if(!p)return el.setPointerCapture(number)
    p.capture=el
    event(p,el,'gotpointercapture')
  }
  function release(el,number){
    const p=captures.get(number)
    if(!p){
      if(el.hasPointerCapture(number))el.releasePointerCapture(number)
      return
    }
    if(el&&p.capture===el){p.capture=null;event(p,el,'lostpointercapture')}
  }
  function hover(p,to){
    if(p.over===to)return
    const old=p.over
    p.over=to
    // :hover follows the hardware mouse only. Count virtual pointers separately.
    const prior=p.hovered
    p.hovered=to?.closest('[data-control]')
    for(const el of new Set([prior,p.hovered]))if(el){
      el.toggleAttribute('data-pointer-hover',[...devices.values()].some(v=>v.hovered===el))
    }
    if(old){
      event(p,old,'pointerout',0,to)
      event(p,old,'mouseout',0,to)
      event(p,old,'pointerleave',0,to)
    }
    if(to){
      event(p,to,'pointerover',0,old)
      event(p,to,'mouseover',0,old)
      event(p,to,'pointerenter',0,old)
    }
  }
  const model=createVirtualPointers(({id,x,y,type,detail,buttons,at})=>{
    const p=device(id)
    Object.assign(p,{x,y,at,buttons})
    p.cursor.style.transform='translate('+x+'px,'+y+'px)'
    p.cursor.firstChild.style.transform=buttons?'scale(.88)':''
    const target=p.capture||p.hit
    if(type==='cancel'||type==='up'){
      event(p,target,type==='cancel'?'pointercancel':'pointerup',detail)
      if(type==='up')event(p,target,'mouseup',detail)
      release(p.capture,p.number)
      if(type==='cancel'){
        hover(p,null)
        p.cursor.remove()
        devices.delete(id);captures.delete(p.number)
      }else hover(p,p.hit)
      return
    }
    if(!target?.isConnected)return
    if(!p.capture)hover(p,target)
    if(type==='move'||type==='down'){
      if(event(p,target,'pointer'+type,detail))event(p,target,'mouse'+type,detail)
    }else event(p,target,type,detail)
  })
  function locate(a){
    if(a.color!=null&&!/^#[0-9a-f]{6}$/i.test(a.color))throw Error('光标颜色需要 #RRGGBB 格式')
    const point=a.target?position(a.target):a
    const {x,y}=point
    if(![x,y].every(v=>Number.isFinite(v)&&v>=0)||x>=innerWidth||y>=innerHeight)
      throw Error('指针超出虚拟桌面范围')
    const el=hit(x,y)
    return {...a,x,y,el}
  }
  function apply(a){
    const {id,type,el}=a
    if(type!=='cancel'&&!available())throw Error('当前电脑未进入桌面')
    // A modal opened by the preceding click must not be clicked through.
    const modal=document.querySelector('dialog:modal')
    if(modal&&!modal.contains(el)&&type!=='cancel'&&type!=='move')throw Error('指针目标被对话框遮挡')
    const field=document.activeElement
    const protect=editor(field)&&!field.contains(el)
    if(protect&&composing&&type!=='move'&&type!=='cancel')throw Error('请先结束输入法组词')
    const p=device(id)
    p.hit=el
    p.source=tracks.has(id)?'script':keyboard&&id===keyboardId?'keyboard':'input'
    p.ctrl=!!a.ctrlKey;p.shift=!!a.shiftKey
    if(a.color)p.cursor.style.color=a.color
    model.apply({...a,target:el?.closest('[data-control]')||el})
    if(protect&&field!==document.activeElement&&field.isConnected&&!document.querySelector('dialog:modal'))
      field.focus({preventScroll:true})
  }
  function dispatch(batch){
    const applied=[]
    try{
      for(const action of batch){
        if(!action.el?.isConnected&&action.type!=='cancel')throw Error('指针目标已消失 '+action.id)
        apply(action)
        const {id,type,x,y,ctrlKey,shiftKey,color}=action
        const entry={id,type,x,y}
        if(ctrlKey)entry.ctrlKey=true
        if(shiftKey)entry.shiftKey=true
        if(color)entry.color=color
        applied.push(entry)
      }
    }finally{
      // Store one local-coordinate batch, so separate mice never become a single pointer.
      if(applied.length)host.tape?.emit({kind:'pointers',actions:applied})
    }
  }
  function replay(actions,at){
    const batch=actions.map(({id,type,x,y,ctrlKey,shiftKey,color})=>
      type==='cancel'?{id,type,x,y,at}:locate({id,type,x,y,at,ctrlKey,shiftKey,color}))
    dispatch(batch)
  }
  function remove(id){
    const p=devices.get(id)
    if(p)dispatch([{id,type:'cancel',at:p.at,x:p.x,y:p.y,el:p.hit}])
  }
  function clear(){
    for(const track of new Set(tracks.values()))track.abort()
    for(const id of [...devices.keys()])remove(id)
    keyboard=false
  }
  function input(a){
    if(!a||typeof a.id!=='string'||!a.id.trim())throw Error('无效指针编号')
    if(tracks.has(a.id))throw Error('指针正由轨迹控制 '+a.id)
    if(a.type==='cancel'){remove(a.id);return}
    const action=locate({...a,at:a.at??performance.now()})
    try{dispatch([action])}catch(error){
      if(!devices.get(a.id)?.buttons)remove(a.id)
      throw error
    }
  }
  function motionPlan(actions){
    const plan=createPointerPlan(actions.map(a=>a?.target?{...a,x:0,y:0}:a))
    if(!actions.some(a=>a.smooth))return plan
    const previous=new Map(),samples=[]
    // Smooth segments use the endpoints visible at the beginning of this cue.
    for(const group of plan)for(const a of group.actions){
      const start=previous.get(a.id)
      if(a.smooth){
        if(a.type!=='move'||!start||start.type==='cancel'||a.at===start.at)
          throw Error('平滑移动需要先指定起点和不同的结束时间')
        const from=locate(start),to=locate(a)
        const frames=Math.min(3600,Math.ceil((a.at-start.at)*60/1000))
        for(let i=1;i<frames;i++){
          const t=i/frames,k=t*t*(3-2*t)
          samples.push({id:a.id,type:'move',at:start.at+t*(a.at-start.at),
            x:from.x+(to.x-from.x)*k,y:from.y+(to.y-from.y)*k,shiftKey:a.shiftKey,ctrlKey:a.ctrlKey})
        }
      }
      previous.set(a.id,a)
      samples.push(a)
    }
    return createPointerPlan(samples)
  }
  async function play(actions,{keep=false}={}){
    if(!Array.isArray(actions))throw Error('需要指针轨迹')
    const plan=motionPlan(actions)
    const ids=new Set(actions.map(a=>a.id))
    for(const id of ids)if(tracks.has(id)||devices.get(id)?.buttons||keyboard&&id===keyboardId)
      throw Error('指针正忙 '+id)
    const track=new AbortController()
    for(const id of ids){remove(id);tracks.set(id,track)}
    const start=performance.now()
    let completed=false
    try{
      for(const group of plan){
        const wait=start+group.at-performance.now()
        if(wait>0)await new Promise(done=>{
          const timer=setTimeout(finish,wait)
          function finish(){
            clearTimeout(timer)
            track.signal.removeEventListener('abort',finish);done()
          }
          track.signal.addEventListener('abort',finish,{once:true})
        })
        if(track.signal.aborted)return false
        // Hit-test one timestamp before any click changes stacking or visibility.
        dispatch(group.actions.map(a=>locate({...a,at:start+group.at})))
      }
      completed=true
      return true
    }finally{
      for(const id of ids){tracks.delete(id);if(!completed||!keep)remove(id)}
    }
  }
  function state(){
    return [...devices.values()].map(({id,x,y,buttons,over,number,source})=>
      ({id,x,y,buttons,hover:control(over)||null,pointerId:number,source}))
  }
  const directions={Numpad1:[-1,1],Numpad2:[0,1],Numpad3:[1,1],Numpad4:[-1,0],
    Numpad6:[1,0],Numpad7:[-1,-1],Numpad8:[0,-1],Numpad9:[1,-1]}
  function toggleKeyboard(){
    if(tracks.has(keyboardId))return
    keyboard=!keyboard
    if(keyboard)input({id:keyboardId,type:'move',x:innerWidth/2,y:innerHeight/2})
    else remove(keyboardId)
  }
  function keys(e){
    if(e.isComposing||!available())return
    const key=e.code
    const toggle=e.ctrlKey&&e.altKey&&key==='KeyM'
    if(!toggle&&(!keyboard||!(key in directions||key==='Numpad5'||key==='NumpadAdd')))return
    e.preventDefault();e.stopImmediatePropagation()
    if(toggle){
      if(e.type==='keyup'||e.repeat||tracks.has(keyboardId))return
      toggleKeyboard()
      return
    }
    const p=devices.get(keyboardId)
    if(!p)return
    const command={id:keyboardId,x:p.x,y:p.y}
    if(key==='Numpad5'){
      if(e.repeat||!!p.buttons===(e.type==='keydown'))return
      command.type=p.buttons?'up':'down'
    }else if(e.type==='keyup')return
    else if(key==='NumpadAdd'){
      if(p.buttons||e.repeat)return
      command.type='dblclick'
    }else{
      const [dx,dy]=directions[key],speed=e.ctrlKey?1:e.shiftKey?36:10
      command.type='move'
      command.x=Math.max(0,Math.min(innerWidth-1,p.x+dx*speed))
      command.y=Math.max(0,Math.min(innerHeight-1,p.y+dy*speed))
    }
    try{input(command)}catch(error){remove(keyboardId);keyboard=false;host.menu.notice(error.message)}
  }
  const bound=new WeakSet()
  function bind(win){
    if(!win||bound.has(win.document))return
    bound.add(win.document)
    for(const name of ['keydown','keyup'])win.addEventListener(name,keys,true)
    win.addEventListener('compositionstart',()=>{composing=true},true)
    win.addEventListener('compositionend',()=>{composing=false},true)
  }
  bind(window)
  document.addEventListener('load',e=>{
    if(e.target.matches?.('iframe[name=story],iframe[src*="notepad"]'))bind(e.target.contentWindow)
  },true)
  addEventListener('machinephase',e=>{if(e.detail!=='desktop')clear()})
  addEventListener('blur',()=>{if(keyboard&&!document.hasFocus()){remove(keyboardId);keyboard=false}})
  host.pointers=Object.freeze({capture,release,isVirtual:id=>captures.has(id),input,position,play,replay,clear,state,
    get keyboard(){return keyboard},toggleKeyboard})
})()
