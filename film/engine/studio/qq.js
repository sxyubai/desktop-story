// Conversation state and delivery are common to all chat shells. Each channel owns its data.
window.createMessenger=(host,{channel,label,profile,seconds,connected,launch,attach,paint,muted=()=>false,canRecall=true})=>{
  const origin='https://studio.xgram.invalid'
  addEventListener('machinephase',()=>{if(visible())mailbox.read()})
  let inView=false,front=false,serial=0,restoring=false,marking=false
  const visible=()=>front&&inView&&(host.machine?.active()??true)
  host[channel+'Foreground']=value=>{
    if(front===value)return
    front=value
    if(visible())mailbox.read()
  }
  const media=attach?.(()=>mailbox)
  const unread=new Map()
  const mailbox=createChatMailbox({
    profile,label,
    timestamp:()=>Date.now(),
    clock:sentAt=>new Date(sentAt??Date.now()).toTimeString().slice(0,seconds?8:5),
    sendPacket:packet=>{
      if(!connected)return
      const body=media?.outgoing(packet)
      parent.postMessage({[channel+'Send']:body?{...packet,body}:packet},origin)
    },
    changed:s=>{
      paint(s)
      for(const item of s.dialogs){
        if(!restoring&&!marking&&!item.muted&&!muted(item.id)&&item.unread>(unread.get(item.id)||0)){
          const last=item.messages.at(-1)
          host.notifications?.push({app:channel,verb:'open',data:{id:item.id},id:channel+'-'+item.id,
            title:label+' · '+item.name,message:last?.text||'收到一条新消息'})
        }
        if(!item.unread)host.notifications?.read(channel,item.id)
        unread.set(item.id,item.unread)
      }
    }
  })
  const session={
    save:()=>({mailbox:mailbox.save(),media:media?.save(),serial}),
    load:data=>{
      restoring=true
      try{media?.load(data.media);serial=data.serial;mailbox.load(data.mailbox)}
      finally{restoring=false}
    }
  }
  addEventListener('message',e=>{
    if(e.source!==parent||e.origin!==origin)return
    const incoming=e.data?.[channel+'Receive']
    if(incoming){
      const {body,...packet}=incoming
      if(packet.attachment)media.receive(packet,body,visible())
      else mailbox.receive(packet,visible())
      if(e.data.receipt)parent.postMessage({chatReceived:e.data.receipt},origin)
    }
    if(typeof e.data?.qqVisible==='boolean'){
      inView=e.data.qqVisible
      if(visible())mailbox.read()
    }
  })
  const actions={
    ...media?.actions,
    state:mailbox.snapshot,
    contact:data=>mailbox.contact(data),
    clear:({id})=>mailbox.clear(id),
    ...(canRecall?{recall:({uid})=>mailbox.recall(uid)}:{}),
    open({id}){mailbox.select(id);launch()},
    draft:({text})=>mailbox.draft(text),
    send:({text})=>mailbox.send(text),
    incoming:({from,text,uid,groupId})=>{
      const packet={from,text,uid:uid??'script-'+ ++serial,to:groupId===undefined?profile.id:groupId}
      if(groupId!==undefined)packet.groupId=groupId
      return mailbox.receive(packet,visible())
    },
    online:({value})=>mailbox.setOnline(value,visible())
  }
  function mark({id,unread}){
    marking=true
    try{return mailbox.mark(id,unread)}finally{marking=false}
  }
  return {actions,mailbox,media,session,mark}
}
window.installQQ=(host,story,launch,d)=>{
  const profile=host.qqProfile||story.qqDefaults
  const chat=createMessenger(host,{
    channel:'qq',label:'QQ',profile,connected:!!host.qqProfile,launch,
    seconds:profile.seconds??story.qqDefaults.seconds,canRecall:!story.qqDefaults.seconds,
    paint:s=>story.paintQQ(s),
    attach:host.clips?get=>installQQMedia(host,story,get,d,launch):null
  })
  story.connectQQ(chat.mailbox)
  if(!story.qqDefaults.seconds){
    const preference=field=>({id,value})=>chat.mailbox.preference(id,field,value)
    Object.assign(chat.actions,{pin:preference('pinned'),mute:preference('muted'),mark:chat.mark})
    const symbol=path=>{
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
      svg.setAttribute('viewBox','0 0 20 20')
      svg.setAttribute('aria-hidden','true')
      const line=document.createElementNS(svg.namespaceURI,'path')
      line.setAttribute('d',path)
      svg.append(line)
      return svg
    }
    d.querySelector('#qq-proof')?.addEventListener('contextmenu',e=>{
      const row=e.target.closest('[data-conversation]')
      if(!row||e.defaultPrevented)return
      const id=row.dataset.conversation
      const item=chat.mailbox.snapshot().dialogs.find(c=>c.id===id)
      if(!item)return
      const group=item.kind==='group'
      const info=(group?profile.groups:profile.contacts)?.find(v=>v.id===id)
      const number=String(info?.number??info?.uin??info?.qq??id)
      const control=key=>'chat.'+id+'.'+key
      const muteIcon=()=>symbol('M3 14h14l-2-3V8a5 5 0 0 0-10 0v3z M8 16q2 3 4 0')
      host.menu.open(e,[
        {control:control('pin'),label:item.pinned?'取消置顶':'置顶',
          icon:symbol(item.pinned?'M3 16h14M10 2v11M5 8l5 5 5-5':'M3 4h14M10 18V7M5 12l5-5 5 5'),
          run:()=>chat.actions.pin({id})},
        {control:control('copy'),label:group?'复制群号':'复制QQ号',disabled:!/^\d+$/.test(number),
          icon:symbol('M4 13H3V3h10v1M7 7h10v10H7z'),run:()=>host.clipboard.write({kind:'text',text:number})},
        {control:control('mark'),label:item.unread?'标记已读':'标记未读',
          icon:symbol('M6 15H3V4h14v11h-7l-4 3z M7 9l2 2 4-4'),
          run:()=>chat.mark({id,unread:!item.unread})},
        group?{control:control('settings'),label:'群消息设置',icon:muteIcon(),children:[
          {control:control('notify'),label:'允许消息提醒',checked:!item.muted,run:()=>chat.actions.mute({id,value:false})},
          {control:control('mute'),label:'接收消息但不提醒',checked:!!item.muted,run:()=>chat.actions.mute({id,value:true})}
        ]}:{control:control('mute'),label:'消息免打扰',checked:!!item.muted,run:()=>chat.actions.mute({id})}
      ],'qq.chat')
    })
  }
  if(story.vintage){
    const skin=host.qqSkin=story.vintage
    Object.assign(chat.actions,{
      panel:skin.panel,login:skin.login,logging:skin.beginLogin,
      version:skin.version
    })
  }
  host.qqSession=chat.session
  return chat.actions
}
