// The native Win11 reference is at 4/3 of the stage scale. Draw in those
// pixels, and leave the button, the six stops and all hit testing in the DOM.
window.installCodexEffort=({win,doc,compose,engine,elem,icon,button})=>{
  const levels=['low','medium','high','veryHigh','max','ultra']
  const labels=['轻度','中','高','极高','Max','Ultra']
  const label=l=>l==='persistent'?'Persistent':labels[levels.indexOf(l)]
  const last=levels.length-1
  const clamp=v=>Math.min(1,Math.max(0,v))
  const picker=elem('section','cx-picker')
  const heading=elem('div','cx-heading'),title=elem('strong','')
  const description=elem('div','cx-sub'),modelText=elem('span','')
  const warning='使用额度消耗更快'
  const notice=elem('div','cx-warning',warning)
  const flash=button('flash','fast','1.5 倍速度',()=>effort({fast:!fast}))
  const reset=button('reset','effortReset','恢复高强度',()=>effort({level:'high'}))
  const infinity=button('infinity','persistent','Persistent',()=>effort({level:level==='persistent'?previous:'persistent'}))
  const control=elem('div','cx-scale'),track=elem('div','cx-track')
  const fill=elem('div','cx-fill'),field=elem('canvas','cx-particles')
  const ticks=elem('div','cx-ticks'),knob=elem('div','cx-knob')
  const engineFlash=icon('flash'),chipModel=doc.createTextNode(''),chipLevel=elem('span','cx-label')
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
  let model='GPT-6.3 Astra',level='persistent',previous='high',fast=false,drag=null
  let noticeTimer=0

  function tooltip(parent,caption,sub,key){
    const tip=elem('span','cx-tip',caption)
    tip.setAttribute('aria-hidden','true')
    if(sub)tip.append(elem(key?'kbd':'small','',sub))
    parent.removeAttribute('title')
    parent.append(tip)
  }
  engine.type='button'
  engine.dataset.control='gpt.effort'
  engine.setAttribute('aria-haspopup','dialog')
  engine.setAttribute('aria-keyshortcuts','Control+Shift+M')
  engineFlash.classList.add('cx-engine-flash')
  engine.replaceChildren(engineFlash,chipModel,chipLevel)
  tooltip(engine,'选择推理强度','Ctrl+Shift+M',true)
  picker.hidden=true
  picker.setAttribute('role','dialog')
  picker.setAttribute('aria-label','推理强度')
  flash.classList.add('cx-flash')
  reset.classList.add('cx-reset')
  infinity.classList.add('cx-infinity')
  tooltip(flash,'1.5 倍速度','用量更多')
  tooltip(infinity,'Persistent')
  description.append(modelText,icon('next'))
  heading.append(title,description)
  track.dataset.control='gpt.intensity'
  track.setAttribute('role','slider')
  track.tabIndex=0
  track.setAttribute('aria-label','推理强度')
  track.setAttribute('aria-valuemin','0')
  track.setAttribute('aria-valuemax',String(last))
  for(const _ of levels)ticks.append(elem('i','cx-tick'))
  field.width=648
  field.height=72
  field.hidden=true
  field.setAttribute('aria-hidden','true')
  fill.append(field)
  track.append(fill,ticks,knob)
  control.append(track,infinity)
  picker.append(flash,heading,reset,notice,control)
  compose.append(picker)
  const lights=makeLights(field)

  function hideNotice(){
    clearTimeout(noticeTimer)
    description.classList.remove('cx-temporary')
    modelText.textContent=model
  }
  function toggle(open){
    if(!open){
      cancelDrag()
      hideNotice()
    }
    picker.hidden=!open
    engine.setAttribute('aria-expanded',String(open))
    animate()
  }
  function animate(){
    lights.show(!picker.hidden&&win.classList.contains('gpt-effort-enabled')&&picker.getClientRects().length?picker.dataset.level:null,fast,reduced.matches)
  }
  reduced.addEventListener('change',animate)
  // Window minimisation and session restore can hide the whole app at once.
  new ResizeObserver(animate).observe(picker)
  function display(active,position){
    const index=levels.indexOf(active==='persistent'?previous:active)
    const text=label(active)
    track.setAttribute('aria-valuenow',String(index))
    if(picker.dataset.level!==active){
      hideNotice()
      picker.dataset.level=active
      title.textContent=text
      track.setAttribute('aria-valuetext',text)
      animate()
    }
    track.style.setProperty('--pos',position??index/last)
  }
  function effort(data={}){
    const {level:next,model:name,fast:speed,open}=data
    if(next!==undefined&&next!=='persistent'&&!levels.includes(next))throw Error('无效的推理强度')
    if(name!==undefined&&(typeof name!=='string'||!name.trim()))throw Error('请指定模型名称')
    if(speed!==undefined&&typeof speed!=='boolean')throw Error('加速状态必须为布尔值')
    if(next!==undefined||name!==undefined||speed!==undefined){
      cancelDrag()
      const changed=next!==undefined&&next!==level
      if(name!==undefined)model=name
      if(speed!==undefined)fast=speed
      if(next!==undefined)level=next
      if(level!=='persistent')previous=level
      picker.classList.toggle('cx-fast',fast)
      flash.setAttribute('aria-pressed',String(fast))
      infinity.setAttribute('aria-pressed',String(level==='persistent'))
      display(level)
      if(changed||name!==undefined)hideNotice()
      if(changed&&level==='persistent'&&!picker.hidden&&open!==false){
        description.classList.add('cx-temporary')
        modelText.textContent=warning
        noticeTimer=setTimeout(hideNotice,2000)
      }
      engine.dataset.level=level
      engineFlash.classList.toggle('cx-on',fast)
      chipModel.data=model
      chipLevel.textContent=label(level)
      engine.setAttribute('aria-label',model+' '+label(level)+(fast?'，1.5 倍速度':''))
      if(changed&&!reduced.matches&&!picker.hidden)
        chipLevel.animate([{opacity:.3,filter:'blur(2px)'},{opacity:1,filter:'none'}],{duration:150})
      animate()
    }
    if(open!==undefined)toggle(!!open)
    return {level,model,fast,open:!picker.hidden}
  }

  // Keep the underlying chip and saved preferences committed while scrubbing.
  // The thumb uses the continuous coordinate, only the title uses the nearest stop.
  const fraction=e=>{
    const bounds=ticks.getBoundingClientRect()
    return clamp((e.clientX-bounds.left)/bounds.width)
  }
  function slide(e){
    const position=fraction(e)
    drag.level=levels[Math.round(position*last)]
    display(drag.level,position)
  }
  function release(){
    const id=drag.id
    drag=null
    picker.classList.remove('cx-scrubbing')
    if(window.studioPointers)window.studioPointers.release(track,id)
    else if(track.hasPointerCapture(id))track.releasePointerCapture(id)
  }
  function cancelDrag(){
    if(!drag)return
    release()
    display(level)
  }
  track.onpointerdown=e=>{
    if(e.button!==0||drag)return
    if(window.studioPointers)window.studioPointers.capture(track,e.pointerId)
    else track.setPointerCapture(e.pointerId)
    drag={id:e.pointerId}
    picker.classList.add('cx-scrubbing')
    slide(e)
  }
  track.onpointermove=e=>{if(drag?.id===e.pointerId)slide(e)}
  track.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    slide(e)
    const next=drag.level
    release()
    effort({level:next})
  }
  track.onpointercancel=track.onlostpointercapture=e=>{if(drag?.id===e.pointerId)cancelDrag()}
  track.onkeydown=e=>{
    const value=levels.indexOf(previous)
    const step={ArrowLeft:value-1,ArrowDown:value-1,ArrowRight:value+1,ArrowUp:value+1,Home:0,End:last}[e.key]
    if(step===undefined)return
    e.preventDefault()
    e.stopPropagation()
    effort({level:levels[Math.max(0,Math.min(step,last))]})
  }
  engine.onclick=e=>{e.stopPropagation();toggle(picker.hidden)}
  picker.onclick=e=>e.stopPropagation()
  doc.addEventListener('pointerdown',e=>{
    if(!picker.hidden&&!picker.contains(e.target)&&!engine.contains(e.target))toggle(false)
  },true)
  doc.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!picker.hidden){toggle(false);engine.focus({preventScroll:true})}
    if(e.ctrlKey&&e.shiftKey&&!e.altKey&&e.code==='KeyM'&&engine.getClientRects().length&&win.contains(doc.activeElement)){
      e.preventDefault()
      toggle(picker.hidden)
      if(!picker.hidden)track.focus({preventScroll:true})
    }
  })
  effort({level,model,open:false})
  return {effort,close:()=>toggle(false),preferences:()=>({level,model,previous,fast}),
    restore(data={}){
      cancelDrag()
      previous=levels.includes(data.previous)?data.previous:'high'
      effort({model:data.model||'GPT-6.3 Astra',level:data.level||'persistent',fast:data.fast===true,open:false})
    }}

  // Nine colour samples across the lit portion, in sRGB. The first stops are
  // from the two PNGs, the moving highlights from the 60 fps screen recording.
  function makeLights(canvas){
    const ctx=canvas.getContext('2d')
    ctx.scale(2,2)
    function palette(rows){
      return rows.map(row=>row.split(' ').map(hex=>[0,2,4].map(i=>parseInt(hex.slice(i,i+2),16))))
    }
    const ultra=palette([
      '305ae8 4357e8 5e5ff3 7f70ff 977bff a076ff a267ff 975fff 885afb',
      '2149da 3b50e1 5e60f6 8375fe 9a80fd a884fd b07dfe a06dfe 8455f7',
      '3660ee 485cee 5e5ef3 7c6bfe 8f72fe 976bfe 9c5dfe 9459fe 8959fc',
      '5a81ff 6a7afe 7373fe 7665fd 7958f7 8351f5 914ff8 8f54fb 8958fc',
      '8aa4fe 9aa6fe 9a9afd 877bfe 795af7 7543e6 7e3ce5 8147ed 8352f5',
      '8ca6fd a5adfd acacfe a69afe 9276fe 814ff3 813ee7 7b41e8 7a4aed',
      '87a2fe 93a1fe a6a7fc b1a7fd af98ff a17afd 9857fe 8247ed 7444e5',
      '7c99fd 8d98fd 9898fd a094fe a289fd a47cfd a167fd 9054fc 7d4cef',
      '587efd 7485fd 8787fd 9082ff 967afe 9b71fd 9f63fe 9157fe 8050f3',
      '2a53e3 3f52e6 5655e9 6c5df6 8768fe 9e73fe ac79fd aa7cfd 9c74fd',
      '1c48d7 3749dc 4d4de2 6858f2 8667fe 9a6cfe 9f66fc 9c69fe 9a71fd'
    ])
    const persistent=palette([
      '40236b 40236b 4d2f7b 613f96 724dab 7655a7 684b93 3e2169 371864',
      '4f327a 4f3179 573584 644098 734cac 7453a8 54377f 2e105a 2d0f59',
      '5c3e88 563881 583986 664399 6f49a6 5f3f91 472971 3f2169 472973',
      '54377e 54367e 573885 633e97 6740a0 533287 45276e 482a72 51337d',
      '41236b 462870 53357f 67449a 6c46a5 614093 583a82 54367e 543781',
      '56377f 5c3e86 583a86 5a368e 5a3493 583687 55377f 55377f 573983',
      '785aa2 8062aa 7a5ca8 67459c 522b8b 47277a 492b73 4e3078 51337d',
      '76569f 795ba3 8163b1 7d5ab2 6b45a5 553386 482a72 472972 492b74',
      '71539b 72549c 7758a3 7754ab 744dad 624296 513079 482a72 482a74',
      '51327b 5a3c85 624390 67449b 6943a1 5f3f93 553680 4a2c74 452771'
    ])
    function glow(stops,phase,width){
      const n=Math.floor(phase),from=stops[n%stops.length],to=stops[(n+1)%stops.length]
      const f=phase-n
      const gradient=ctx.createLinearGradient(8,0,width-4,0)
      from.forEach((rgb,i)=>{
        const c=rgb.map((channel,j)=>Math.round(channel+(to[i][j]-channel)*f))
        gradient.addColorStop(i/(from.length-1),'rgb('+c.join(',')+')')
      })
      ctx.fillStyle=gradient
      ctx.fillRect(0,0,324,36)
      // The rim is cooler at the top left, warmer under the moving crest.
      const light=ctx.createRadialGradient(width*.61,46,0,width*.61,46,100)
      light.addColorStop(0,'rgba(255,233,255,.12)')
      light.addColorStop(1,'rgba(255,233,255,0)')
      ctx.fillStyle=light
      ctx.fillRect(0,0,324,36)
    }
    // The shorter trail travels left. A few motes bob across the stream.
    // The longer trail has two opposing currents and uses nearly all 36 px.
    const stream=[[11,10],[27,23],[27,27],[36,12],[51,27],[67,7],[76,27],
      [91,10],[100,26],[114,26],[115,9],[130,17],[140,8],[155,20],[179,22],
      [180,14],[194,22],[204,24],[211,13],[219,20],[245,17],[263,9],[275,26]]
    const orbit=[[24,13],[39,12],[42,19],[51,11],[54,8],[55,21],[68,14],[70,31],
      [74,25],[79,15],[85,25],[91,28],[125,3],[127,8],[130,3],[132,27],[137,33],
      [157,29],[159,3],[163,27],[184,3],[198,27],[207,11],[208,28],[214,21],
      [220,7],[226,9],[226,25],[251,14],[264,10],[272,19],[288,21],[293,18],
      [306,10],[314,25],[321,16]]
    function stars(points,t,isPersistent){
      const w=isPersistent?324:280
      ctx.fillStyle=isPersistent?'#e0c6ff':'#fff'
      points.forEach(([x0,y0],i)=>{
        const phase=i*2.4,speed=.74+(i%7)*.096
        let x,y
        if(isPersistent){
          x=x0+59*(Math.sin(t*speed+phase)-Math.sin(phase))
          y=18+(y0-18)*Math.cos(t*speed*.74)+Math.sin(t*speed*.74)*Math.cos(phase)*12
        }else if(i%5===0){
          x=x0+8*(Math.sin(t*1.7+phase)-Math.sin(phase))
          y=18+(y0-18)*Math.cos(t*2.1)+Math.sin(t*2.1)*Math.cos(phase)*8
        }else{
          x=x0-t*40
          y=y0
        }
        x=(x%w+w)%w
        const wave=.5+.5*Math.cos(phase+t*speed*2)
        const radius=1.05+(i*7%11)*.068+.33*wave
        ctx.globalAlpha=(isPersistent?.34+.49*wave:.47+.5*wave)*clamp(Math.min(x,w-x)/10)
        ctx.beginPath()
        ctx.arc(x+.5,y, radius,0,Math.PI*2)
        ctx.fill()
      })
      ctx.globalAlpha=1
    }
    let mode=null,speed=false,frame=0,elapsed=0,then=0,still=false
    function draw(now){
      frame=0
      if(!mode)return
      elapsed+=Math.max(0,now-then)*.001
      then=now
      ctx.clearRect(0,0,324,36)
      const full=mode==='persistent'
      if(full)glow(persistent,elapsed,303)
      if(mode==='ultra')glow(ultra,elapsed/.78,250)
      stars(full?orbit:stream,elapsed*(speed?(full?1.5:3.6):1),full)
      if(!still)frame=requestAnimationFrame(draw)
    }
    return {show(active,fast,paused){
      const next=active==='persistent'||active==='ultra'?active:active&&fast&&active!=='low'?'blue':null
      if(mode===next&&speed===fast&&still===paused)return
      const sameMode=mode===next
      cancelAnimationFrame(frame)
      mode=next
      still=paused
      speed=fast
      // A speed toggle changes the clock rate. Keep the phase and particle
      // positions so Persistent accelerates in place instead of becoming a
      // second visual template.
      if(!sameMode)elapsed=0
      then=performance.now()
      canvas.hidden=!mode
      if(mode)draw(then)
    }}
  }
}

