// Timed cues run inside each desktop while the actor is moving, typing or reading.
(()=>{
  const host=desktop,jobs=new Map(),errors=[]
  let serial=0,sound=0
  function fx(kind){
    if(sound)window.studioInputEvent({kind,gain:sound,at:performance.timeOrigin+performance.now()})
  }
  for(const doc of [document,document.querySelector('iframe[name=story]').contentDocument]){
    doc.addEventListener('pointerdown',e=>{if(e.isTrusted)fx('click')},true)
    doc.addEventListener('keydown',e=>{
      if(e.isTrusted&&!e.repeat&&e.key!=='Shift'&&e.key!=='Control')
        fx(['Enter','Backspace',' '].includes(e.key)?'heavy':'key')
    },true)
  }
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
    if(!py)return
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
