// One instance per virtual desktop. Only the full-size, same-origin stage participates.
(()=>{
  const host=window.desktop, targets=new WeakMap(), docs=[document]
  const active=new Map(),suppressed=new Map(),highlights=new WeakMap(),redraw=new Set()
  function afterDrag(el,fn){
    if(![...active.values()].some(a=>el.contains(a.el)))return false
    redraw.add(fn)
    return true
  }
  const observers=new Set()
  function notify(){
    const data=[...active.values()].find(a=>a.badge)?.data
    for(const fn of observers)fn(data)
  }
  function observe(fn){observers.add(fn);return ()=>observers.delete(fn)}
  let result
  function target(el,key,options){
    el.dataset.dropZone=key
    targets.set(el,options)
    return ()=>{targets.delete(el);delete el.dataset.dropZone}
  }
  function paste(node,data=host.clipboard.read()){
    const el=node.closest('[data-drop-zone]')
    const zone=targets.get(el)
    if(!zone||!data)return false
    if(data.entries)return importAt(el,data)
    const event={type:'paste'}
    const effect=zone.accept(data,event)
    if(!effect)throw Error('此处无法粘贴')
    zone.drop(data,effect,event)
    if(effect==='move'&&data.movable)host.clipboard.clear()
    return true
  }
  function importAt(el,data){
    const zone=targets.get(el)
    if(!zone)throw Error('无法放置到此处')
    if(zone.directory){
      const path=zone.directory()
      if(!path)throw Error('请选择可写的目录')
      host.files.importFiles(path,data.entries,{undoable:true})
    }else{
      const event={type:'paste',shiftKey:false}
      if(!zone.accept(data,event))throw Error('此处不支持所选文件')
      const items=host.cross.cache(data.entries)
      zone.drop(host.transfer.files(items),'copy',event)
    }
    return true
  }
  function remoteTarget(x,y,data,drop=false){
    const el=hit(x,y),zone=targets.get(el)
    if(!zone||(zone.directory?!zone.directory():!zone.accept(data,{type:'paste'})))return
    if(drop)importAt(el,data)
    return el.dataset.dropZone
  }
  function hit(x,y,data){
    let node=document.elementFromPoint(x,y)
    if(node===stage)node=stage.contentDocument.elementFromPoint(x,y)
    const el=node?.closest('[data-drop-zone]')
    const zone=targets.get(el)
    if(zone&&(!zone.hit||zone.hit(node,data)))return el
  }
  function point(key){
    for(const doc of docs)for(const el of doc.querySelectorAll('[data-drop-zone]')){
      if(el.dataset.dropZone!==key)continue
      const r=el.getBoundingClientRect()
      for(const v of [.55,.35,.75,.1,.92,.22,.66,.97])
        for(const u of [.28,.18,.09,.5,.78,.92,.03,.97,.65]){
          const x=r.left+r.width*u,y=r.top+r.height*v
          if(hit(x,y)===el)return [x,y]
        }
    }
    throw Error('拖放区域未显示或被遮挡 '+key)
  }
  function highlight(el,on){
    if(!el)return
    const zone=targets.get(el)
    if(!zone)return
    const current=highlights.get(el)
    if(on){
      if(current){current.count++;return}
      highlights.set(el,{count:1,outline:[el.style.outline,el.style.outlineOffset]})
      if(zone.hover)return zone.hover(true)
      el.style.outline='2px dashed #399bff';el.style.outlineOffset='-3px'
    }else if(current&&!--current.count){
      highlights.delete(el)
      if(zone.hover)return zone.hover(false)
      ;[el.style.outline,el.style.outlineOffset]=current.outline
    }
  }
  function update(e){
    const a=active.get(e.pointerId)
    if(!a)return
    if(!a.badge){
      if(Math.hypot(e.clientX-a.x,e.clientY-a.y)<5)return
      a.badge=document.createElement('span')
      a.badge.style.cssText='position:fixed;pointer-events:none;z-index:2147483647;background:#f8fbffed;color:#182238;border:1px solid #83b0df;border-radius:4px;padding:4px 8px;font:13px Microsoft YaHei UI;max-width:210px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis'
      document.body.append(a.badge)
      const thumbnail=a.el.querySelector('img')
      if(a.el.closest('.wx-layout')&&thumbnail?.naturalWidth){
        // The original Blob URL has already been revoked after decode.
        const canvas=document.createElement('canvas')
        const k=Math.min(112/thumbnail.naturalWidth,112/thumbnail.naturalHeight)
        canvas.width=Math.round(thumbnail.naturalWidth*k)
        canvas.height=Math.round(thumbnail.naturalHeight*k)
        canvas.getContext('2d').drawImage(thumbnail,0,0,canvas.width,canvas.height)
        a.ghost=canvas
        canvas.style.cssText='position:fixed;z-index:2147483646;pointer-events:none;outline:1px solid #ddd;opacity:.93;box-shadow:0 3px 8px #0006'
        document.body.append(canvas)
      }else if(a.el.closest('.zf-compact .zf-details')&&a.el.firstElementChild?.matches('img,svg')){
        const icon=a.el.firstElementChild.cloneNode(true)
        icon.style.cssText='position:fixed;z-index:2147483646;pointer-events:none;width:66px;height:66px;opacity:.93;filter:drop-shadow(0 3px 2px #0006)'
        a.ghost=icon
        document.body.append(icon)
      }
      notify()
    }
    if(a.ghost)Object.assign(a.ghost.style,{left:e.clientX-(a.ghost.tagName==='CANVAS'?a.ghost.width*.64:93)+'px',
      top:e.clientY-(a.ghost.tagName==='CANVAS'?a.ghost.height*.8:75)+'px'})
    // A competing pointer may have already moved this exact file, including a parent directory.
    if(a.origins?.some(([id,path])=>host.files.pathOf(id)!==path)){
      highlight(a.over,false);a.over=a.foreign=null
      a.badge.textContent='来源已变更'
      return
    }
    const foreign=host.cross?.point(e.clientX,e.clientY,a.data)
    if(foreign){
      if(a.over)highlight(a.over,false)
      a.over=null
      if(a.foreign?.x!==foreign.x||a.foreign?.y!==foreign.y){
        a.foreign=foreign
        host.cross.query(foreign,a.data,key=>{
          if(active.get(a.id)===a&&a.foreign===foreign){
            a.foreign.key=key
            a.badge.textContent=(key?'复制 ':'⊘ ')+a.data.name
          }
        })
      }
      Object.assign(a.badge.style,{left:e.clientX+12+'px',top:e.clientY+15+'px'})
      return
    }
    a.foreign=null
    const el=hit(e.clientX,e.clientY,a.data)
    let effect
    try{effect=el&&targets.get(el).accept(a.data,e)}catch{effect=false}
    const next=effect?el:null
    if(next!==a.over){
      highlight(a.over,false);a.over=next;highlight(next,true)
    }
    a.effect=effect
    const zone=targets.get(next)
    const label=effect==='move'?'移动':effect==='place'?'定位':!effect?'⊘':
      zone.directory?(a.data.movable?'复制':'另存为'):(zone.label||'复制')
    a.badge.textContent=label+' '+a.data.name
    if(a.ghost||next?.dataset.dropZone==='gpt.composer'){
      a.badge.textContent=effect==='move'?'移动':!effect&&!a.ghost?'⊘':'＋ 复制'
      Object.assign(a.badge.style,{borderRadius:'0',border:'1px solid #999',padding:'1px 6px',background:'white',color:'#151515',fontSize:'12px'})
    }
    Object.assign(a.badge.style,{left:e.clientX+12+'px',top:e.clientY+15+'px'})
    a.el.style.cursor=effect==='move'?'move':effect?'copy':'no-drop'
  }
  function preview(pointerId){
    const a=pointerId==null?active.values().next().value:active.get(pointerId)
    if(a?.foreign?.key)return {target:a.foreign.key,effect:'copy'}
    return a?.over?{target:a.over.dataset.dropZone,effect:a.effect}:null
  }
  function finish(e){
    if(e?.pointerId==null){
      for(const pointerId of [...active.keys()])finish({pointerId,type:'pointercancel'})
      return
    }
    const a=active.get(e.pointerId)
    if(!a)return
    const released=e?.type==='pointerup'
    if(released)update(e)
    highlight(a.over,false)
    active.delete(a.id)
    a.ghost?.remove()
    if(a.badge)notify()
    if(redraw.size){
      const deferred=[...redraw];redraw.clear()
      queueMicrotask(()=>{for(const fn of deferred)fn()})
    }
    // Pointer capture also routes the synthetic click back to the source.
    if(a.badge&&!host.pointers.isVirtual(a.id))suppressed.set(a.id,a.el)
    a.badge?.remove()
    a.el.style.cursor=a.cursor
    host.pointers.release(a.el,a.id)
    result=null
    if(released&&a.foreign&&a.el.isConnected){
      try{
        host.cross.drop(a.foreign,a.data,(target,error)=>{result=target?{target,effect:'copy'}:{error:error||'远程目标不可用'}})
      }catch(e){host.menu.notice(e.message);result={error:e.message}}
      return
    }
    if(!released||!a.over?.isConnected||!a.el.isConnected)return
    try{
      host.transfer.resolve(a.data)
      targets.get(a.over).drop(a.data,a.effect,e)
      result={target:a.over.dataset.dropZone,effect:a.effect}
    }catch(error){
      result={error:error.message}
      const note=document.createElement('div')
      note.style.cssText='position:fixed;bottom:60px;left:40%;z-index:2147483647;background:#222;color:white;padding:10px;pointer-events:none'
      note.textContent=error.message;document.body.append(note)
      setTimeout(()=>note.remove(),2200)
    }
  }
  function source(el,provide){
    function begin(e){
      if(active.has(e.pointerId)||e.button!==0||e.target.closest('input,textarea,button:not([data-drag-source])'))return
      const data=provide(e)
      if(!data)return
      result=null
      host.pointers.capture(el,e.pointerId)
      const origins=data.movable?data.refs.map(({id})=>[id,host.files.pathOf(id)]):null
      active.set(e.pointerId,{el,data,origins,x:e.clientX,y:e.clientY,id:e.pointerId,cursor:el.style.cursor})
    }
    el.dataset.dragSource=''
    el.addEventListener('pointerdown',begin)
    return ()=>{el.removeEventListener('pointerdown',begin);delete el.dataset.dragSource}
  }
  function file(el,getRef,{movable=false}={}){
    const local=()=>{
      try{
        const ref=getRef()
        if(!ref)return
        const item=host.apps.lookup({ref})
        if(!item.dir)return item
      }catch{return null}
    }
    const provide=()=>{
      const item=local()
      if(item)return host.transfer.files([item],movable)
    }
    const stop=source(el,provide)
    const unbind=host.menu.bind(el,'attachment',()=>{
      const item=local()
      if(!item)return []
      const data={ref:host.apps.reference(item)}
      return [
        {id:'open',label:'打开',run:()=>host.apps.open(data)},
        {id:'reveal',label:'打开文件所在的文件夹',run:()=>host.apps.send('files','reveal',data)},
        {id:'copy',label:'复制文件',hint:'Ctrl+C',run:()=>host.clipboard.write(host.transfer.files([host.apps.lookup(data)]))}
      ]
    })
    el.tabIndex=0
    const key=e=>{
      if(e.ctrlKey&&e.key.toLowerCase()==='c'){
        const data=provide()
        if(data){e.preventDefault();e.stopPropagation();host.clipboard.write(data)}
      }
    }
    el.addEventListener('keydown',key)
    return ()=>{stop();unbind();el.removeEventListener('keydown',key)}
  }
  let stage
  function listen(doc){
    doc.addEventListener('pointerdown',e=>{suppressed.delete(e.pointerId)},true)
    doc.addEventListener('click',e=>{
      if(suppressed.get(e.pointerId)?.contains(e.target)&&e.detail){
        e.preventDefault();e.stopImmediatePropagation()
        suppressed.delete(e.pointerId)
      }
    },true)
    doc.addEventListener('pointermove',update,true)
    for(const type of ['pointerup','pointercancel','lostpointercapture'])doc.addEventListener(type,finish,true)
    doc.addEventListener('keydown',e=>{if(active.size&&e.key==='Escape'){finish();e.stopPropagation()}},true)
    doc.defaultView.addEventListener('blur',()=>{if(!document.hasFocus())finish()})
  }
  listen(document)
  host.drag=Object.freeze({source,file,target,point,paste,remoteTarget,preview,afterDrag,observe,cancel:finish,result:()=>result,
    mount(frame){stage=frame;docs.push(frame.contentDocument);listen(frame.contentDocument);host.menu.attach(frame.contentDocument)}
  })
})()
