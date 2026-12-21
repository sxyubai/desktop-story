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
  function popup(item,remaining){
    clearTimeout(timer)
    toast.hidden=true
    if(!item||remaining<=0)return
    toastId=item.id
    until=performance.now()+remaining
    toast.replaceChildren();body(toast,item);toast.hidden=false
    timer=setTimeout(()=>toast.hidden=true,remaining)
  }
  function currentToast(){
    return toast.hidden?null:{id:toastId,remaining:Math.max(0,until-performance.now())}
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
    bell.hidden=!records.length&&center.hidden
    const unread=records.filter(n=>!n.read)
    counter.textContent=unread.length?String(unread.length):''
    for(const b of document.querySelectorAll('.story-task')){
      b.classList.toggle('sys-unread',unread.some(n=>n.app&&b.dataset.control==='task.'+n.app))
    }
    if(center.hidden)return
    center.replaceChildren()
    const head=node('header')
    head.append(node('strong','','通知中心'),button('notifications.quiet',quiet?'恢复提醒':'免打扰',()=>{quiet=!quiet;paint()}),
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
      host.director?.fx(['wechat','qq'].includes(app)?'message':'alert')
      popup(item,2800)
      host.tape?.emit({kind:'notice',id:item.id,remaining:2800})
    }
    paint()
    return item.id
  }
  function clear(){records=[];toast.hidden=true;paint()}
  function toggle(){
    center.hidden=!center.hidden
    if(!center.hidden){records.forEach(n=>n.read=true);toast.hidden=true}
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
  host.apps.register('notifications',{label:'通知中心',actions:{
    launch:()=>{if(center.hidden)toggle()},push,state,clear,quiet:({value})=>{quiet=!!value;toast.hidden=true;paint()}
  }})
})()
