// Shared clipboard and context commands. A guest never reads the host clipboard.
(()=>{
  const host=window.desktop, fs=host.files, xp=!!document.querySelector('#work-space')
  const listeners=new Set(),providers=new Map(),documents=new WeakSet()
  let incoming=null,text=null,menu=null,focusBefore,revision=0
  function notice(message){
    if(host.notifications)return host.notifications.push({title:'系统',message})
    const n=document.createElement('div')
    n.style.cssText='position:fixed;bottom:52px;right:18px;z-index:2147483646;background:#252526;color:white;border:1px solid #8886;padding:12px 18px;pointer-events:none;border-radius:6px;font:14px Microsoft YaHei UI'
    n.textContent=message;document.body.append(n)
    setTimeout(()=>n.remove(),2600)
  }
  function files(items,movable=false){
    if(!items.length)throw Error('请选择文件')
    const refs=items.map(host.apps.reference)
    const single=items.length===1
    return {kind:single?(items[0].dir?'folder':'file'):'files',refs,ref:single?refs[0]:undefined,
      name:single?items[0].name:items.length+' 个项目',movable}
  }
  function resolve(data){
    if(data?.entries)return data.entries.map(e=>({...e,dir:e.dir||!!e.children}))
    if(!['file','files','folder'].includes(data?.kind))return []
    return (data.refs||[data.ref]).map(ref=>host.apps.lookup({ref}))
  }
  function accepts(data,predicate=f=>!f.dir){
    try{
      const items=resolve(data)
      return items.length>0&&items.every(predicate)
    }catch{return false}
  }
  function read(){
    if(incoming)return incoming
    if(text!==null)return {kind:'text',text}
    const clip=fs.clipboard()
    if(!clip)return null
    const items=clip.ids.map(id=>host.apps.lookup({ref:{machine:fs.machineId,id}}))
    return files(items,clip.cut)
  }
  function write(data,cut=false){
    if(data.kind==='text'){
      if(typeof data.text!=='string')throw Error('剪贴板需要文本')
      incoming=null;text=data.text
      fs.clearClipboard()
      host.cross?.publish(read())
    }else{
      const items=resolve(data)
      if(!items.length)throw Error('不支持此剪贴板格式')
      fs.stage(items.map(v=>v.id),cut)
    }
  }
  fs.subscribe(({op})=>{
    if(!['restore','stage','copy','cut','paste','clearClipboard','batch','delete','undelete','purge','undo','redo'].includes(op))return
    if(['restore','stage','copy','cut','paste','clearClipboard'].includes(op))revision++
    if(['restore','stage','copy','cut'].includes(op)){text=null;incoming=null}
    if(['stage','copy','cut'].includes(op))host.cross?.publish(read())
    for(const fn of listeners)fn()
  })
  function clear(){incoming=null;text=null;fs.clearClipboard()}
  function receive(data){
    incoming=data;text=null;fs.clearClipboard()
  }
  function pasteAt(path,options){
    if(options?.revision!==undefined&&options.revision!==revision)throw Error('剪贴板已更改，请重新粘贴')
    if(incoming?.entries)return fs.importFiles(path,incoming.entries,{...options,undoable:true})
    return fs.paste(path,options)
  }
  function hasFiles(){return !!(incoming?.entries||fs.clipboard())}
  // Directory drops alone can consume source files. App attachments are read-only offers.
  function directoryEffect(data,items,dest,event){
    if(!data.movable)return 'copy'
    if(event.type==='paste')return 'move'
    if(event.ctrlKey)return 'copy'
    if(event.shiftKey)return 'move'
    const drive=path=>path.slice(0,2).toUpperCase()
    return items.every(f=>drive(f.path)===drive(dest))?'move':'copy'
  }
  host.transfer=Object.freeze({files,resolve,accepts,directoryEffect})
  host.clipboard=Object.freeze({read,write,clear,receive,pasteAt,hasFiles,get revision(){return revision},
    disconnect(){if(incoming)clear()},subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)}})
  host.apps.register('clipboard',{label:'剪贴板',actions:{
    text:({text})=>write({kind:'text',text}),
    copy:({paths,cut})=>write(files(paths.map(p=>fs.stat(p))),cut),
    paste:({path})=>pasteAt(path),clear,
    state:()=>incoming?.entries?{kind:incoming.kind,names:incoming.entries.map(e=>e.name)}:read()
  }})
  function close(restore=false){
    if(!menu)return
    menu.remove();menu=null
    if(restore&&focusBefore?.isConnected)focusBefore.focus({preventScroll:true})
    focusBefore=null
  }
  function open(e,items,scope='system',context={}){
    for(const fn of providers.get(scope)||[])items=items.concat(fn(context)||[])
    items=items.filter(Boolean)
    if(!items.length)return
    e.preventDefault?.();e.stopPropagation?.()
    close()
    focusBefore=e.target?.ownerDocument.activeElement
    const box=menu=makeMenu(items,scope,context.layout)
    const dialog=document.querySelector('dialog[open]')
    ;(dialog||document.body).append(box)
    const frame=e.target?.ownerDocument.defaultView.frameElement
    const r=frame?.ownerDocument===document?frame.getBoundingClientRect():{left:0,top:0}
    position(box,e.clientX+r.left-(context.center?box.offsetWidth/2:0),e.clientY+r.top)
  }
  function position(box,x,y){
    box.style.left=Math.max(0,Math.min(x,innerWidth-box.offsetWidth-3))+'px'
    box.style.top=Math.max(0,Math.min(y,innerHeight-box.offsetHeight-3))+'px'
  }
  function makeMenu(items,scope,layout){
    const box=document.createElement('div')
    box.className='zf-menu '+(xp?'zf-xp':'zf-win')
    box.dataset.scope=scope
    if(layout)box.dataset.layout=layout
    box.setAttribute('role','menu')
    box.onmousedown=e=>e.preventDefault()
    box.oncontextmenu=e=>e.preventDefault()
    let sub,owner
    box.collapse=()=>{
      sub?.remove()
      owner?.setAttribute('aria-expanded','false')
      sub=owner=null
    }
    for(const entry of items){
      if(!entry)continue
      if(entry.separator){box.append(document.createElement('hr'));continue}
      const b=document.createElement('button')
      b.type='button';b.disabled=!!entry.disabled
      b.dataset.control=entry.control||scope+'.menu.'+entry.id
      b.setAttribute('role','menuitem')
      if(entry.icon)b.append(entry.icon)
      if(entry.checked!==undefined){
        b.setAttribute('role','menuitemcheckbox')
        b.setAttribute('aria-checked',String(entry.checked))
      }
      if(layout==='tools'){
        b.title=entry.label
        b.setAttribute('aria-label',entry.label)
      }else b.append(entry.label)
      if(entry.hint){
        const hint=document.createElement('small')
        hint.textContent=entry.hint;b.append(hint)
      }
      if(entry.children){
        b.setAttribute('aria-haspopup','menu')
        b.setAttribute('aria-expanded','false')
        b.expand=(focus=false)=>{
          if(owner!==b){
            box.collapse()
            owner=b
            b.setAttribute('aria-expanded','true')
            sub=makeMenu(entry.children,scope,entry.layout)
            sub.returnTo=()=>{box.collapse();b.focus({preventScroll:true})}
            box.append(sub)
            const r=box.getBoundingClientRect()
            position(sub,r.right+sub.offsetWidth>innerWidth?r.left-sub.offsetWidth+4:r.right-4,
              b.getBoundingClientRect().top-4)
          }
          if(focus)sub.querySelector('button:enabled')?.focus()
        }
      }
      b.onpointerenter=()=>b.expand?b.expand():box.collapse()
      b.onfocus=()=>{if(owner!==b)box.collapse()}
      b.onclick=ev=>{
        ev.stopPropagation()
        if(b.expand)return b.expand(true)
        close(true)
        try{entry.run()}catch(err){notice(err.message)}
      }
      box.append(b)
    }
    return box
  }
  function register(scope,provide){
    if(!providers.has(scope))providers.set(scope,new Set())
    const set=providers.get(scope)
    set.add(provide)
    return ()=>set.delete(provide)
  }
  function bind(el,scope,getItems){
    const fn=e=>open(e,getItems(e),scope,{el,event:e})
    el.addEventListener('contextmenu',fn)
    return ()=>el.removeEventListener('contextmenu',fn)
  }
  const inputOf=el=>el?.closest?.('textarea,input:not([type]),input[type=text],input[type=search],input[type=url],[contenteditable=true],[contenteditable=plaintext-only]')
  function selection(doc,el){
    if(el&&typeof el.selectionStart==='number')return el.value.slice(el.selectionStart,el.selectionEnd)
    return doc.getSelection()?.toString()||''
  }
  function edit(doc,el,op){
    const input=inputOf(el)
    if(op==='paste'){
      const data=read()
      if(!data)return
      if(data.kind!=='text')return host.drag.paste(el,data)
      if(!input||input.readOnly)return
      input.focus()
      doc.execCommand('insertText',false,data.text)
    }else{
      const value=selection(doc,input)
      if(!value)return
      write({kind:'text',text:value})
      if(op==='cut'&&input&&!input.readOnly)doc.execCommand('delete')
    }
  }
  function attach(doc){
    if(documents.has(doc))return
    documents.add(doc)
    doc.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target))close()},true)
    doc.addEventListener('keydown',e=>{
      if(menu){
        const current=menu.contains(document.activeElement)?document.activeElement.closest('.zf-menu'):menu
        const list=[...current.querySelectorAll(':scope > button:enabled')]
        const idx=list.indexOf(document.activeElement)
        const tools=current.dataset.layout==='tools'
        if(e.key==='ArrowRight'&&list[idx]?.expand)list[idx].expand(true)
        else if((e.key==='Escape'||e.key==='ArrowLeft')&&current.returnTo)current.returnTo()
        else if(e.key==='Escape')close(true)
        else if(e.key==='ArrowDown'||e.key==='ArrowUp'||(tools&&['ArrowLeft','ArrowRight'].includes(e.key))){
          const i=e.key==='ArrowDown'||e.key==='ArrowRight'?idx+1:idx<0?list.length-1:idx-1
          list[(i+list.length)%list.length]?.focus()
        }else return
        e.preventDefault();e.stopImmediatePropagation();return
      }
      if(!e.ctrlKey||e.altKey||e.isComposing)return
      const op={c:'copy',x:'cut',v:'paste'}[e.key.toLowerCase()]
      if(!op)return
      e.preventDefault()
      const el=e.target
      if(!inputOf(el)&&!(op==='paste'&&el.closest?.('[data-drop-zone]:not(.zf-grid)'))&&
        !(op!=='paste'&&selection(doc,null)))return
      if(el.closest?.('.zf-item,.zf-grid')&&!inputOf(el))return
      e.stopImmediatePropagation()
      try{edit(doc,el,op)}catch(error){notice(error.message)}
    },true)
    doc.addEventListener('contextmenu',e=>{
      const input=inputOf(e.target)
      if(!input||e.defaultPrevented)return
      const selected=selection(doc,input)
      open(e,['cut','copy','paste'].map((id,i)=>({id,label:['剪切','复制','粘贴'][i],
        disabled:id==='paste'?input.readOnly:!selected||id==='cut'&&input.readOnly,
        hint:['Ctrl+X','Ctrl+C','Ctrl+V'][i],run:()=>edit(doc,input,id)})),'edit')
    },true)
    for(const event of ['cut','copy','paste'])doc.addEventListener(event,e=>{
      e.preventDefault()
      try{edit(doc,e.target,event)}catch(error){notice(error.message)}
    },true)
  }
  attach(document)
  document.addEventListener('load',e=>{
    const frame=e.target
    if(frame.matches?.('iframe[src*="notepad"]')&&frame.contentDocument)attach(frame.contentDocument)
  },true)
  host.menu=Object.freeze({open,close,register,bind,attach,notice})
  register('desktop',({item})=>item?[]:[{
    id:'pointer',label:'小键盘鼠标',checked:host.pointers.keyboard,hint:'Ctrl+Alt+M',
    run:()=>host.pointers.toggleKeyboard()
  }])
})()
