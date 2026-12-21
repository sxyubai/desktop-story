// Conversation state and delivery are common to all chat shells. Each channel owns its data.
window.createMessenger=(host,{channel,label,profile,seconds,connected,launch,attach,paint,muted=()=>false,canRecall=true})=>{
  const origin='https://studio.xgram.invalid'
  addEventListener('machinephase',()=>{if(visible())mailbox.read()})
  let inView=false,front=false,serial=0,restoring=false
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
    clock:()=>new Date().toTimeString().slice(0,seconds?8:5),
    sendPacket:packet=>{
      if(!connected)return
      const body=media?.outgoing(packet)
      parent.postMessage({[channel+'Send']:body?{...packet,body}:packet},origin)
    },
    changed:s=>{
      paint(s)
      for(const item of s.dialogs){
        if(!restoring&&!muted(item.id)&&item.unread>(unread.get(item.id)||0)){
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
  return {actions,mailbox,media,session}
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
  host.qqSession=chat.session
  return chat.actions
}
