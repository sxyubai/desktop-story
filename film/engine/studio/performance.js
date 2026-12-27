// Installed on a virtual desktop. No host hooks. A take stores rendered drafts,
// never the physical keys that advanced a line of dialogue.
(()=>{
  if(desktop.tape)return
  const host='https://studio.xgram.invalid'
  const editors=/^(?:(?:wechat|qq|gpt|shop|note)\.input|(?:wechat|qq)\.(?:search|historySearch)|(?:files|web)\.(?:address|search)|files\.name)$/
  const confirm=/^(?:(?:files|web)\.(?:address|search)|files\.name)$/
  const chat=/^(wechat|qq|gpt)\.input$/
  const sends=/^(wechat|qq|gpt)\.send$/
  const value=el=>'value' in el?el.value:el.innerText
  const control=el=>el?.closest?.('[data-control]')?.dataset.control
  const stop=e=>{e.preventDefault();e.stopImmediatePropagation()}
  const segmenter=new Intl.Segmenter('zh',{granularity:'grapheme'})
  let recording=false,options=null,lines=new Map(),last=-Infinity,previous=null
  let played=0,sent=0,missed=0,internal=false,clickedSend=false
  function emit(event){
    if(recording)top.postMessage({performanceEvent:{...event,stamp:performance.timeOrigin+performance.now()}},host)
  }
  function editor(target){
    if(!editors.test(target))return null
    const selector='[data-control="'+target+'"]'
    const fields=[...document.querySelectorAll(selector),...document.querySelector('iframe[name=story]')?.contentDocument?.querySelectorAll(selector)||[]]
    let el=fields.find(n=>n.ownerDocument.activeElement===n)||fields.find(n=>n.getClientRects().length)
    if(el?.tagName==='IFRAME')el=el.contentDocument?.querySelector('textarea,[contenteditable=true]')
    return el
  }
  function targetOf(e,w){
    const name=control(e.target)
    return editors.test(name)?name:w!==window&&control(w.frameElement)==='note.input'?'note.input':null
  }
  function availableText(target){
    const el=editor(target)
    return (el&&value(el).trim())||(target==='gpt.input'&&desktop.story?.onGPT?.hasFile())
  }
  function focus(target,select=false){
    const el=editor(target)
    if(!el||!el.getClientRects().length||el.type==='password')return null
    if(el.ownerDocument.activeElement!==el){
      if(!select)return null
      if(el.isContentEditable&&el.ownerDocument!==document)el.click()
      el.focus({preventScroll:true})
    }
    return el
  }
  function apply(entry,select=false,audio=true){
    const {target,text,py='',options:words=[],highlight,exact}=entry
    const el=focus(target,select)
    if(!el)return false
    if((target==='note.input'&&desktop.ui.xp)||(!py&&!entry.options)){
      if('value' in el){
        el.value=text
        el.setSelectionRange?.(text.length,text.length)
      }else{
        el.innerText=text
        const sel=el.ownerDocument.getSelection()
        sel.selectAllChildren(el);sel.collapseToEnd()
      }
      el.dispatchEvent(new InputEvent('input',{bubbles:true,data:text}))
      emit({kind:'text',target,text})
    }else desktop.director.compose({target,text,py,options:words,highlight,exact})
    if(audio)desktop.director.fx(entry.heavy?'heavy':'key')
    return true
  }
  function send(target,select=false){
    if(!chat.test(target)&&!confirm.test(target))return false
    const el=focus(target,select)
    if(!el)return false
    internal=true
    try{
      document.querySelector('.machine-ime')?.remove()
      emit({kind:'send',target})
      el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true}))
      desktop.director.fx('heavy')
      sent++
    }finally{internal=false}
    return true
  }
  function steps(event){
    // Pasted lines and a director's single "text" action are also playable one character at a time.
    if(event.options||!event.insert||event.insert.length===1)return [event]
    const glyphs=Array.from(segmenter.segment(event.insert),s=>s.segment)
    if(glyphs.length===1)return [event]
    let written=event.before
    return glyphs.map(glyph=>({...event,text:(written+=glyph)+event.after}))
  }
  function arm(plan){
    lines=new Map();played=sent=missed=0
    options=plan.settings
    for(const event of plan.events){
      if(!editors.test(event.target))continue
      if(!lines.has(event.target))lines.set(event.target,[])
      const groups=lines.get(event.target)
      if(!groups.length||groups.at(-1).end)groups.push({items:[],index:0,auto:0})
      const line=groups.at(-1)
      if(event.kind==='send')line.end=event
      else line.items.push(...(options.typing==='rhythm'?steps(event):[event]))
    }
  }
  function advance(target){
    const line=lines.get(target)?.[0]
    if(!line||line.index>=line.items.length)return
    if(apply(line.items[line.index])){line.index++;played++}
  }
  function release(target,automatic){
    const groups=lines.get(target),line=groups?.[0]
    if(!automatic&&!availableText(target))return
    if(!send(target,automatic)){missed++;return}
    if(line)groups.shift()
    if(options.typing==='auto')flush(target)
  }
  function flush(target){
    const line=lines.get(target)?.[0]
    while(line&&line.index<line.auto){
      if(!apply(line.items[line.index],true)){missed++;return}
      line.index++;played++
    }
  }
  function play(event){
    if(!options){
      if(event.direct){
        desktop.apps.send(event.target.split('.')[0],event.kind==='send'?'send':'draft',{text:event.text})
        return true
      }
      return event.kind==='send'?send(event.target,true):apply(event,true,false)
    }
    const target=event.target,groups=lines.get(target)
    if(event.direct&&options.typing==='auto'&&!options.enter){
      desktop.apps.send(target.split('.')[0],event.kind==='send'?'send':'draft',{text:event.text})
      emit(event)
      if(event.kind==='send'){sent++;groups?.shift()}
      else if(groups?.length){groups[0].index++;played++}
      return true
    }
    if(event.kind==='send'){
      if(!options.enter)release(target,true)
    }else if(options.typing==='auto'&&groups){
      const line=groups.find(item=>item.items.some(e=>e.seq===event.seq))
      if(line){line.auto++;flush(target)}
    }
    return true
  }
  function keyboard(e,w){
    const target=targetOf(e,w)
    if(internal||e.target.type==='password')return
    if(e.type==='keydown'){
      if(options){
        // F7/F10 are consumed by the Studio hotkey handler. Do not let filler keys
        // reach a directory, the shell, or a browser shortcut while performing.
        if(e.key==='Enter'&&(chat.test(target)||confirm.test(target))&&!(options.typing==='free'&&e.shiftKey)){
          stop(e)
          if(options.enter&&!e.repeat&&!e.isComposing)release(target,false)
          return
        }
        if(options.typing!=='free'&&(target||options.typing==='rhythm'&&
           (e.key.length===1||e.key==='Process'||e.key==='Unidentified'))){
          stop(e)
          if(target&&options.typing==='rhythm')advance(target)
          return
        }
      }
      if(recording&&(chat.test(target)||confirm.test(target))&&e.key==='Enter'&&!e.shiftKey&&!e.repeat&&!e.isComposing&&availableText(target))
        emit({kind:'send',target})
      else if(recording&&!target&&e.ctrlKey&&!e.altKey&&['a','c','x','v','z','y'].includes(e.key.toLowerCase()))
        emit({kind:'command',command:'Control+'+e.key.toLowerCase()})
      else if(recording&&!target&&['Escape','Delete','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','F2'].includes(e.key))
        emit({kind:'command',command:e.key})
      return
    }
    if(!target)return
    if(options&&options.typing!=='free'){
      stop(e)
      return
    }
    if(!recording)return
    if(e.type==='beforeinput')previous=value(e.target)
    if(e.type==='input'){
      const text=value(e.target),old=previous??''
      let i=0,j=0
      while(i<old.length&&i<text.length&&old[i]===text[i])i++
      while(j<old.length-i&&j<text.length-i&&old.at(-j-1)===text.at(-j-1))j++
      const event={kind:'text',target,text,heavy:old.length>text.length}
      if(text.length-i-j>1){
        event.before=text.slice(0,i);event.insert=text.slice(i,text.length-j);event.after=text.slice(text.length-j)
      }
      emit(event)
      previous=null
    }
  }
  function handle(e,w){
    if(!e.isTrusted||internal)return
    if(window.retakePreparing){
      stop(e)
      return
    }
    if(!recording&&!options)return
    if(['keydown','beforeinput','input','paste','compositionstart'].includes(e.type))return keyboard(e,w)
    const id=control(e.target)
    if(options&&sends.test(id)&&['pointerdown','mousedown','click'].includes(e.type)){
      stop(e)
      return
    }
    if(!recording)return
    if(e.type==='pointerdown')clickedSend=sends.test(id)&&e.button===0
    if(e.type==='click'&&sends.test(id)){
      emit({kind:'send',target:id.replace('.send','.input')})
      return
    }
    if(clickedSend&&['pointerdown','pointerup'].includes(e.type))return
    const kind=({pointermove:'move',pointerdown:'down',pointerup:'up',wheel:'wheel',dblclick:'double'})[e.type]
    if(!kind)return
    const now=performance.now()
    if(kind==='move'&&now-last<16)return
    if(kind==='move')last=now
    let x=e.clientX,y=e.clientY
    if(w!==window){
      const el=w.frameElement
      if(!el)return
      const box=el.getBoundingClientRect()
      x+=box.left+el.clientLeft;y+=box.top+el.clientTop
    }
    const event={kind,x,y}
    if(kind==='wheel')Object.assign(event,{dx:e.deltaX,dy:e.deltaY})
    else if(kind!=='move'){
      event.button=e.button
      if(id)event.control=id
      if(e.shiftKey)event.shift=true
      if(e.ctrlKey)event.ctrl=true
    }
    emit(event)
  }
  desktop.tape={
    emit,handle,arm,play,
    record(on){recording=on;previous=null;last=-Infinity;clickedSend=false},
    stats:()=>({played,sent,missed,remaining:[...lines.values()].flat().reduce((n,l)=>n+l.items.length-l.index,0)})
  }
})()
