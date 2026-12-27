(()=>{
  const host=desktop,{node,button,xp}=host.ui
  const skin=xp?' sys-classic':''
  const toast=node('aside','sys-activity'+skin),center=node('aside','sys-center'+skin)
  const bell=button('task.notifications','',toggle,'通知中心')
  bell.className='sys-bell'
  const svg='<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="1.8" d="M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM9 20q3 3 6 0"/></svg>'
  bell.innerHTML=svg
  const counter=node('span')
  bell.append(counter);host.taskGroup.append(bell)
  toast.hidden=center.hidden=bell.hidden=true
  document.body.append(toast,center)
  let records=[],quiet=false,timer,serial=0,until=0,toastId
  // The chat list can stay hidden until after the first message. Decode the
  // same images in the desktop document before its first toast is painted.
  const storyDoc=document.querySelector('iframe[name=story]').contentDocument
  const pictures=new Map()
  function picture(style){
    const url=/^url\("(.+)"\)$/.exec(style.backgroundImage)?.[1]
    if(!url)return
    if(!pictures.has(url)){
      const img=new Image()
      img.alt=''
      img.src=url
      img.decode().catch(()=>{})
      pictures.set(url,img)
    }
    return pictures.get(url)
  }
  if(!xp)for(const face of storyDoc.querySelectorAll('[data-contact-avatar]'))
    picture(storyDoc.defaultView.getComputedStyle(face))
  let generation=0
  function dismiss(){
    clearTimeout(timer)
    if(toast.hidden||toast.inert)return
    if(!host.remote?.state().connected){
      toast.hidden=true
      return
    }
    // The remote image is composited by the parent. Let it fill the hole
    // before removing the foreground card, even over a moving guest.
    const id=++generation
    toast.inert=true
    host.windows.syncOverlays()
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(id!==generation)return
      toast.hidden=true
      toast.inert=false
    }))
  }
  function qqCard(item){
    const source=document.getElementById('studio-qq-toast')?.content.querySelector('.qq-toast')
    if(xp||item.app!=='qq'||item.verb!=='open'||!item.data?.id||!source)return false
    const card=source.cloneNode(true)
    const name=item.title.replace(/^QQ\s*·\s*/,'')
    card.querySelector('.toast-title').textContent=name
    card.querySelector('.toast-body').textContent=item.message
    const av=card.querySelector('.toast-av')
    // Use the contact's actual sidebar icon, including atlas crops. The two
    // documents have different base URLs, so resolve it in the chat frame.
    const face=storyDoc.querySelector('[data-contact-avatar="'+CSS.escape(item.data.id)+'"]')
    if(face){
      const tile=node('div')
      const style=storyDoc.defaultView.getComputedStyle(face)
      const img=picture(style)
      // The studio's local routes bypass the HTTP cache. Reuse the decoded
      // element itself, including the precise offset of a QQ atlas tile.
      const size=style.backgroundSize.split(' ')
      const offset=style.backgroundPosition.split(' ')
      if(img&&['cover','contain'].includes(style.backgroundSize)){
        img.style.cssText='display:block;width:100%;height:100%'
        img.style.objectFit=style.backgroundSize
        img.style.objectPosition=style.backgroundPosition
        tile.append(img)
      }else if(img&&size.length===2&&offset.length===2&&[...size,...offset].every(v=>v.endsWith('px'))){
        tile.style.overflow='hidden'
        img.style.cssText='position:relative;display:block;max-width:none;max-height:none'
        Object.assign(img.style,{width:size[0],height:size[1],left:offset[0],top:offset[1]})
        tile.append(img)
      }else tile.style.background=style.background
      av.append(tile)
    }else av.textContent=Array.from(name)[0]||'QQ'
    for(const [css,key,title,action] of [
      ['.toast-dots','more','通知中心',toggle],
      ['.toast-x','close','关闭',dismiss]
    ]){
      const icon=card.querySelector(css)
      const b=button('notifications.qq.'+key,icon.textContent,action,title)
      b.className=icon.className
      b.setAttribute('aria-label',title)
      icon.replaceWith(b)
    }
    toast.onclick=()=>{
      dismiss()
      host.apps.send(item.app,item.verb,item.data)
    }
    toast.replaceChildren(...card.childNodes)
    return true
  }
  function popup(item,remaining){
    clearTimeout(timer)
    if(!item||remaining<=0)return dismiss()
    generation++
    toast.inert=false
    toast.hidden=true
    toastId=item.id
    until=performance.now()+remaining
    toast.replaceChildren()
    toast.onclick=null
    const branded=qqCard(item)
    toast.classList.toggle('qq-toast',branded)
    if(!branded)body(toast,item)
    toast.hidden=false
    timer=setTimeout(dismiss,remaining)
  }
  function currentToast(){
    return toast.hidden||toast.inert?null:{id:toastId,remaining:Math.max(0,until-performance.now())}
  }
  function restoreToast(info){
    popup(records.find(n=>n.id===info?.id),info?.remaining||0)
  }
  function body(root,item){
    if(root===center)return
    root.append(node('time','',item.time),node('strong','',item.title),node('p','',item.message))
    if(item.progress!==undefined){
      const progress=node('progress')
      progress.max=100;progress.value=item.progress;root.append(progress)
    }
  }
  function paint(){
    bell.hidden=!records.length&&!quiet&&center.hidden
    const unread=records.filter(n=>!n.read)
    bell.dataset.quiet=String(quiet)
    bell.title='通知中心'+(quiet?' · 免打扰':'')+(unread.length?' · '+unread.length+' 条未读':'')
    bell.setAttribute('aria-label',bell.title)
    bell.setAttribute('aria-expanded',String(!center.hidden))
    counter.textContent=unread.length?String(unread.length):''
    for(const b of document.querySelectorAll('.story-task,[data-task-alias]')){
      b.classList.toggle('sys-unread',!quiet&&unread.some(n=>n.app&&(b.dataset.taskAlias||b.dataset.control)==='task.'+n.app))
    }
    if(center.hidden)return
    center.replaceChildren()
    const head=node('header')
    const quietButton=button('notifications.quiet',quiet?'恢复提醒':'免打扰',()=>setQuiet(!quiet))
    quietButton.setAttribute('aria-pressed',String(quiet))
    head.append(node('strong','','通知中心'),quietButton,
      button('notifications.clear','全部清除',clear),button('notifications.close','×',toggle))
    center.append(head)
    if(!records.length)center.append(node('p','','没有新通知'))
    for(const n of records){
      const row=node('article')
      row.dataset.control='notifications.item.'+n.id
      body(row,n)
      row.onclick=()=>{
        center.hidden=true;paint()
        if(n.app)try{host.apps.send(n.app,n.verb||'launch',n.data)}catch(err){push({message:err.message})}
      }
      center.append(row)
    }
  }
  function push({id,app,title='系统',message='',progress,verb,data,silent=false}){
    if(progress!==undefined&&(!Number.isFinite(progress)||progress<0||progress>100))throw Error('无效进度')
    const item={id:id??'n'+ ++serial,app,title:String(title),message:String(message),verb,data,progress,
      time:new Date().toTimeString().slice(0,5),read:!center.hidden||silent}
    records=[item,...records.filter(r=>r.id!==item.id)].slice(0,60)
    if(center.hidden&&!quiet&&!silent){
      host.director?.fx(['wechat','qq'].includes(app)?'message':'alert',app)
      popup(item,2800)
      host.tape?.emit({kind:'notice',id:item.id,remaining:2800})
    }
    paint()
    return item.id
  }
  function clear(){records=[];dismiss();paint()}
  function setQuiet(value){quiet=!!value;dismiss();paint()}
  function toggle(){
    center.hidden=!center.hidden
    if(!center.hidden){records.forEach(n=>n.read=true);dismiss()}
    paint()
  }
  function read(app,id){
    let changed=false
    for(const item of records)if(!item.read&&item.app===app&&(!id||item.data?.id===id)){
      item.read=true;changed=true
    }
    if(changed)paint()
  }
  function listen(doc){
    doc.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!center.hidden){toggle();e.stopImmediatePropagation()}
    },true)
    doc.addEventListener('pointerdown',e=>{
      if(!center.hidden&&!center.contains(e.target)&&!bell.contains(e.target))toggle()
    },true)
  }
  listen(document);listen(document.querySelector('iframe[name="story"]').contentDocument)
  const state=()=>structuredClone({records,quiet,serial})
  const restore=s=>{
    clear();center.hidden=true
    records=structuredClone(s.records);quiet=s.quiet;serial=s.serial;paint()
  }
  host.notifications=Object.freeze({push,read,state,restore,currentToast,restoreToast})
  host.menu.register('desktop',({item})=>item?[]:[
    {separator:true},
    {id:'notifications',label:'通知中心',run:()=>{if(center.hidden)toggle()}},
    {id:'quiet',label:'免打扰',checked:quiet,run:()=>setQuiet(!quiet)}
  ])
  host.apps.register('notifications',{label:'通知中心',actions:{
    launch:()=>{if(center.hidden)toggle()},push,state,clear,quiet:({value})=>setQuiet(value)
  }})
})()
