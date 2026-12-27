// Timed cues run inside each desktop while the actor is moving, typing or reading.
(()=>{
  const host=desktop,jobs=new Map(),errors=[]
  let serial=0,sound=0
  function fx(kind,app,mouse){
    if(host.xpSound?.fx(kind,app,mouse))return
    if(sound)window.studioInputEvent({kind,gain:sound,at:performance.timeOrigin+performance.now(),...mouse})
  }
  const hearing=new WeakSet()
  const buttons=new Map()
  let gesture=0
  function listen(doc){
    if(!doc||hearing.has(doc))return
    hearing.add(doc)
    // File drags capture the pointer at the source, including across a
    // projected desktop. Play the release once, on pointerup, never on drop.
    doc.addEventListener('pointerdown',e=>{
      if(!e.isTrusted&&e.studioPointer===undefined)return
      buttons.delete(e.pointerId)
      if(e.button!==0||!e.target.closest?.('[data-drag-source]'))return fx('click')
      const pair=++gesture
      buttons.set(e.pointerId,{pair,start:performance.now()})
      fx('click',null,{pair})
    },true)
    doc.addEventListener('pointerup',e=>{
      const press=buttons.get(e.pointerId)
      if(!press||(!e.isTrusted&&e.studioPointer===undefined))return
      buttons.delete(e.pointerId)
      fx('release',null,{pair:press.pair,held:performance.now()-press.start})
    },true)
    doc.addEventListener('pointercancel',e=>buttons.delete(e.pointerId),true)
    doc.addEventListener('keydown',e=>{
      if(e.isTrusted&&!e.repeat&&e.key!=='Shift'&&e.key!=='Control')
        fx(['Enter','Backspace',' '].includes(e.key)?'heavy':'key')
    },true)
    if(host.ui.xp){
      doc.addEventListener('load',e=>{if(e.target.tagName==='IFRAME')listen(e.target.contentDocument)},true)
      for(const f of doc.querySelectorAll('iframe'))listen(f.contentDocument)
    }
  }
  listen(document)
  listen(document.querySelector('iframe[name=story]').contentDocument)
  addEventListener('machinephase',()=>{
    if(host.machine?.state().phase==='boot')fx('boot')
  })
  function schedule({after,app,verb='launch',data,cue}){
    if(!Number.isFinite(after)||after<0||after>86400000)throw Error('无效定时事件')
    const id=++serial
    jobs.set(id,setTimeout(()=>{
      try{
        host.tape?.emit({kind:'action',action:cue?{cue}:{app,verb,data}})
        if(cue)fx(cue)
        else host.apps.send(app,verb,data)
      }catch(error){errors.push({id,app,verb,error:error.message})}
      finally{jobs.delete(id)}
    },after))
  }
  function cancel(){
    for(const timer of jobs.values())clearTimeout(timer)
    jobs.clear();errors.length=0
  }
  function nativeSogou(input,text,py,options,highlight,exact){
    const scene=document.querySelector('iframe[name=story]').contentWindow
    const panel=document.importNode(scene.document.getElementById('ime-modern'),true)
    panel.removeAttribute('style')
    panel.classList.add('machine-ime')
    scene.paintSogou(panel,py,exact?options:scene.imeCandidates(py,options),highlight)
    document.body.append(panel)
    // Mirror the actual textarea's wrap width, padding and scroll offsets.
    // Anchoring to its bounding box put the list below the entire Notepad window.
    const mirror=document.createElement('div'),marker=document.createElement('span')
    const css=getComputedStyle(input),r=input.getBoundingClientRect()
    Object.assign(mirror.style,{position:'fixed',visibility:'hidden',pointerEvents:'none',
      left:(r.left+input.clientLeft)+'px',top:(r.top+input.clientTop)+'px',
      boxSizing:'border-box',width:input.clientWidth+'px',padding:css.padding,
      font:css.font,lineHeight:css.lineHeight,letterSpacing:css.letterSpacing,
      whiteSpace:input.tagName==='TEXTAREA'?css.whiteSpace:'pre',overflowWrap:'break-word',tabSize:css.tabSize})
    marker.textContent='\u200b'
    mirror.append(text,marker)
    document.body.append(mirror)
    const caret=marker.getBoundingClientRect()
    mirror.remove()
    const size=panel.getBoundingClientRect()
    const x=caret.left-input.scrollLeft,y=caret.bottom-input.scrollTop+5
    const pre=document.createElement('span')
    pre.className='machine-preedit'
    pre.textContent=scene.sogouSpelling(py)
    Object.assign(pre.style,{left:x+'px',top:caret.top-input.scrollTop+'px',font:css.font,
      color:css.color,maxWidth:Math.max(0,r.right-x-4)+'px'})
    document.body.append(pre)
    panel.style.left=Math.max(3,Math.min(x,innerWidth-size.width-6))+'px'
    panel.style.top=Math.max(3,y+size.height<innerHeight-50?y:caret.top-input.scrollTop-size.height-5)+'px'
  }
  function compose({target,text,py,options,highlight=1,exact=false}){
    host.tape?.emit({kind:'text',target,text,py,options,highlight,exact})
    const input=document.querySelector('[data-control="'+CSS.escape(target)+'"]')
    if(!input)return host.compose({target,text,py,options,highlight,exact})
    if(document.activeElement!==input||!input.setSelectionRange)throw Error('输入焦点不匹配 '+target)
    if(input.value!==text){
      input.value=text;input.setSelectionRange(text.length,text.length)
      input.dispatchEvent(new InputEvent('input',{bubbles:true,data:text}))
    }
    document.querySelector('.machine-ime')?.remove()
    document.querySelector('.machine-preedit')?.remove()
    if(!py)return
    if(!host.ui.xp)return nativeSogou(input,text,py,options,highlight,exact)
    const {node}=host.ui
    const panel=node('div','machine-ime'+(host.ui.xp?' classic':''))
    panel.append(node('div','',py+'│'))
    options.forEach((word,i)=>panel.append(node('span',i+1===highlight?'selected':'',(i+1)+'. '+word)))
    document.body.append(panel)
    const r=input.getBoundingClientRect()
    const ctx=document.createElement('canvas').getContext('2d')
    ctx.font=getComputedStyle(input).font
    const dx=ctx.measureText(text.split('\n').at(-1)).width
    panel.style.left=Math.max(2,Math.min(r.left+dx,innerWidth-panel.offsetWidth-6))+'px'
    panel.style.top=(r.bottom+panel.offsetHeight<innerHeight-48?r.bottom:r.top-panel.offsetHeight-2)+'px'
  }
  host.director={
    sound(value){
      if(!Number.isFinite(value)||value<0||value>1)throw Error('音效音量需要在 0 和 1 之间')
      sound=value
    },fx,schedule,cancel,compose,
    status:()=>({pending:jobs.size,errors:[...errors],sound})
  }
})()
