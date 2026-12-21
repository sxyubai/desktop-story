window.installQQ=(host,story,launch,d)=>{
  const profile=host.qqProfile||story.qqDefaults
  const origin='https://studio.xgram.invalid'
  let inView=false,front=false
  const visible=()=>front&&inView
  host.qqForeground=value=>{
    if(front===value)return
    front=value
    if(visible())mailbox.read()
  }
  const media=host.clips?installQQMedia(host,story,()=>mailbox,d,launch):null
  const mailbox=createQQMailbox({
    profile,
    clock:()=>new Date().toTimeString().slice(0,(profile.seconds??story.qqDefaults.seconds)?8:5),
    sendPacket:packet=>{
      if(!host.qqProfile)return
      const body=media?.outgoing(packet)
      parent.postMessage(body?{qqSend:{...packet,body}}:{qqSend:packet},origin)
    },
    changed:s=>story.paintQQ(s)
  })
  story.connectQQ(mailbox)
  addEventListener('message',e=>{
    if(e.source!==parent||e.origin!==origin)return
    if(e.data?.qqReceive){
      const {body,...packet}=e.data.qqReceive
      if(packet.attachment)media.receive(packet,body,visible())
      else mailbox.receive(packet,visible())
    }
    if(typeof e.data?.qqVisible==='boolean'){
      inView=e.data.qqVisible
      if(visible())mailbox.read()
    }
  })
  let serial=0
  return {
    ...media?.actions,
    state:mailbox.snapshot,
    contact:data=>mailbox.contact(data),
    clear:({id})=>mailbox.clear(id),
    ...(!story.qqDefaults.seconds?{recall:({uid})=>mailbox.recall(uid)}:{}),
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
}
