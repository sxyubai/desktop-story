// One instance per virtual desktop. Only the full-size, same-origin stage participates.
(()=>{
  const host=window.desktop, targets=new WeakMap(), docs=[document]
  let active, result, suppressClick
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
    const event={type:'paste',shiftKey:data.movable}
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
      host.files.importFiles(path,data.entries)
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
  function hit(x,y){
    let node=document.elementFromPoint(x,y)
    if(node===stage)node=stage.contentDocument.elementFromPoint(x,y)
    const el=node?.closest('[data-drop-zone]')
    const zone=targets.get(el)
    if(zone&&(!zone.hit||zone.hit(node)))return el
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
    if(zone.hover)return zone.hover(on)
    if(on){
      active.outline=[el.style.outline,el.style.outlineOffset]
      el.style.outline='2px dashed #399bff';el.style.outlineOffset='-3px'
    }else [el.style.outline,el.style.outlineOffset]=active.outline
  }
  function update(e){
    const a=active
    if(!a||a.id!==e.pointerId)return
    if(!a.badge){
      if(Math.hypot(e.clientX-a.x,e.clientY-a.y)<5)return
      a.badge=document.createElement('span')
      a.badge.style.cssText='position:fixed;pointer-events:none;z-index:2147483647;background:#f8fbffed;color:#182238;border:1px solid #83b0df;border-radius:4px;padding:4px 8px;font:13px Microsoft YaHei UI;max-width:210px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis'
      document.body.append(a.badge)
    }
    const foreign=host.cross?.point(e.clientX,e.clientY,a.data)
    if(foreign){
      if(a.over)highlight(a.over,false)
      a.over=null
      if(a.foreign?.x!==foreign.x||a.foreign?.y!==foreign.y){
        a.foreign=foreign
        host.cross.query(foreign,a.data,key=>{
          if(active===a&&a.foreign===foreign){
            a.foreign.key=key
            a.badge.textContent=(key?'+ ':'⊘ ')+a.data.name
          }
        })
      }
      Object.assign(a.badge.style,{left:e.clientX+12+'px',top:e.clientY+15+'px'})
      return
    }
    a.foreign=null
    const el=hit(e.clientX,e.clientY)
    let effect
    try{effect=el&&targets.get(el).accept(a.data,e)}catch{effect=false}
    const next=effect?el:null
    if(next!==a.over){
      highlight(a.over,false);a.over=next;highlight(next,true)
    }
    a.effect=effect
    a.badge.textContent=(effect==='move'?'移动 ':effect==='place'?'定位 ':effect?'+ ':'⊘ ')+a.data.name
    Object.assign(a.badge.style,{left:e.clientX+12+'px',top:e.clientY+15+'px'})
    a.el.style.cursor=effect==='move'?'move':effect?'copy':'no-drop'
  }
  function preview(){
    if(active?.foreign?.key)return {target:active.foreign.key,effect:'copy'}
    return active?.over?{target:active.over.dataset.dropZone,effect:active.effect}:null
  }
  function finish(e){
    const a=active
    if(!a||e?.pointerId!=null&&e.pointerId!==a.id)return
    const released=e?.type==='pointerup'
    if(released)update(e)
    highlight(a.over,false)
    active=null
    // Pointer capture also routes the synthetic click back to the source.
    if(a.badge)suppressClick=a.el
    a.badge?.remove()
    a.el.style.cursor=a.cursor
    if(a.el.hasPointerCapture(a.id))a.el.releasePointerCapture(a.id)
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
      if(active||e.button!==0||e.target.closest('input,textarea,button:not([data-drag-source])'))return
      const data=provide(e)
      if(!data)return
      result=null
      el.setPointerCapture(e.pointerId)
      active={el,data,x:e.clientX,y:e.clientY,id:e.pointerId,cursor:el.style.cursor}
    }
    el.dataset.dragSource=''
    el.addEventListener('pointerdown',begin)
    return ()=>{el.removeEventListener('pointerdown',begin);delete el.dataset.dragSource}
  }
  function file(el,getRef,{movable=false}={}){
    const provide=()=>{
      const ref=getRef()
      if(!ref)return
      try{
        const item=host.apps.lookup({ref})
        if(!item.dir)return host.transfer.files([item],movable)
      }catch{return null}
    }
    const stop=source(el,provide)
    const unbind=host.menu.bind(el,'attachment',()=>{
      const data=provide()
      return data?[{id:'copy',label:'复制文件',hint:'Ctrl+C',run:()=>host.clipboard.write(data)}]:[]
    })
    el.tabIndex=0
    const key=e=>{
      if(e.ctrlKey&&e.key.toLowerCase()==='c'&&provide()){
        e.preventDefault();e.stopPropagation();host.clipboard.write(provide())
      }
    }
    el.addEventListener('keydown',key)
    return ()=>{stop();unbind();el.removeEventListener('keydown',key)}
  }
  let stage
  function listen(doc){
    doc.addEventListener('pointerdown',()=>{suppressClick=null},true)
    doc.addEventListener('click',e=>{
      if(suppressClick?.contains(e.target)&&e.detail){
        e.preventDefault();e.stopImmediatePropagation()
        suppressClick=null
      }
    },true)
    doc.addEventListener('pointermove',update,true)
    for(const type of ['pointerup','pointercancel','lostpointercapture'])doc.addEventListener(type,finish,true)
    doc.addEventListener('keydown',e=>{if(active&&e.key==='Escape'){finish();e.stopPropagation()}},true)
    doc.defaultView.addEventListener('blur',()=>{if(!document.hasFocus())finish()})
  }
  listen(document)
  host.drag=Object.freeze({source,file,target,point,paste,remoteTarget,preview,cancel:finish,result:()=>result,
    mount(frame){stage=frame;docs.push(frame.contentDocument);listen(frame.contentDocument);host.menu.attach(frame.contentDocument)}
  })
})()
