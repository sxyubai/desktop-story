// Toolkit for desktop apps that need a real task button, window and system services.
(()=>{
  const host=window.desktop, xp=!!document.querySelector('#work-space')
  function node(tag,cls='',text=''){
    const el=document.createElement(tag)
    if(cls)el.className=cls
    if(text!=='')el.textContent=text
    return el
  }
  function button(key,label,fn,title=label){
    const el=node('button','',label)
    el.type='button';el.dataset.control=key;el.title=title
    el.onclick=e=>{
      e.stopPropagation()
      try{fn(e)?.catch?.(err=>host.menu.notice(err.message))}
      catch(err){host.menu.notice(err.message)}
    }
    return el
  }
  function symbol(color,path,background){
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
    icon.setAttribute('viewBox','0 0 40 40')
    icon.setAttribute('aria-hidden','true')
    const shape=(d,fill)=>{
      const p=document.createElementNS(icon.namespaceURI,'path')
      p.setAttribute('d',d);p.setAttribute('fill',fill);icon.append(p)
    }
    shape('M10 2H30Q38 2 38 10V30Q38 38 30 38H10Q2 38 2 30V10Q2 2 10 2',color)
    if(background)shape(background,'#0002')
    shape(path,'white')
    return icon
  }
  function panel({id,label,icon,x=216,y=68,width=760,height=520,minWidth=390,minHeight=280,
      close,shortcut=true,nativeShortcut,order=3}){
    const root=node('section','sys-window '+(xp?'sys-classic':'sys-modern'))
    root.hidden=true;root.dataset.app=id;root.tabIndex=-1
    const bar=node('header'),title=node('span','',label)
    bar.dataset.control=id+'.title'
    bar.append(icon.cloneNode(true),title)
    for(const [op,caption,glyph] of [['min','最小化','─'],['max','最大化或还原','□'],['close','关闭','×']]){
      const b=node('button','',glyph)
      b.title=caption;b.dataset.control=id+'.'+op;bar.append(b)
    }
    const body=node('main'),resize=node('i')
    resize.dataset.control=id+'.resize'
    root.append(bar,body,resize);document.body.append(root)
    let task=nativeShortcut&&host.icons.route(nativeShortcut,id)
    if(!task){
      task=button('task.'+id,'',()=>host.toggleWindow(id),label)
      task.className='story-task sys-task'+(xp?' classic':'')
      task.hidden=true;task.append(icon.cloneNode(true))
      if(xp)task.append(node('span','',label))
      host.taskGroup.append(task)
    }
    host.windows.add(id,root,task,{x,y,width,height,minSize:{width:minWidth,height:minHeight}},close)
    const launch=()=>host.windows.show(id)
    if(shortcut&&!nativeShortcut)host.icons.register({id,name:label,icon,launch:()=>host.apps.send(id,'launch'),order})
    return {root,body,task,title,launch,close:()=>host.windows.close(id)}
  }
  host.ui=Object.freeze({node,button,symbol,panel,xp})
})()
