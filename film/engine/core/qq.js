// One synchronous mailbox per virtual chat account. Network transport is injected by Studio.
window.createQQMailbox=window.createChatMailbox=({profile,clock,sendPacket,changed,label='QQ'})=>{
  const {id,name}=profile
  const contacts=profile.contacts??[],groups=profile.groups??[]
  if(!Array.isArray(contacts)||!Array.isArray(groups))throw Error('无效的 '+label+' 配置')
  const keys=[id,...contacts.map(c=>c.id),...groups.map(g=>g.id)]
  if(keys.some(key=>typeof key!=='string'||!/^[a-zA-Z0-9_-]+$/.test(key)||key==='__proto__')||
     new Set(keys).size!==keys.length)throw Error('无效的 '+label+' 会话 ID')
  if(!contacts.length&&!groups.length)throw Error(label+' 账号至少需要一个会话')
  for(const group of groups){
    if(!group||typeof group.name!=='string'||!group.name.trim()||!Array.isArray(group.members)||
       !group.members.length||
       group.members.some(member=>!member||typeof member.id!=='string'||
         !/^[a-zA-Z0-9_-]+$/.test(member.id)||member.id==='__proto__'||
         typeof member.name!=='string'||!member.name.trim())||
       new Set(group.members.map(member=>member.id)).size!==group.members.length||
       !group.members.some(member=>member.id===id))throw Error('无效的 '+label+' 群成员')
  }
  const chats=new Map(), seen=new Set(), queue=[]
  let sequence=0,order=0,online=true
  for(const contact of contacts){
    const messages=structuredClone(contact.messages||[]).filter(m=>(m.at??0)<=0).map(m=>({at:0,...m}))
    chats.set(contact.id,{id:contact.id,name:contact.name,messages,draft:'',unread:contact.unread||0})
  }
  for(const group of groups){
    const messages=structuredClone(group.messages||[]).filter(m=>(m.at??0)<=0).map(m=>({at:0,...m}))
    chats.set(group.id,{id:group.id,name:group.name,kind:'group',members:structuredClone(group.members),messages,draft:'',unread:group.unread||0})
  }
  let selected=contacts.length?contacts[0].id:groups[0].id
  if(profile.selected!==undefined)selected=chat(profile.selected).id
  function chat(key=selected){
    const value=chats.get(key)
    if(!value)throw Error('未知 '+label+' 会话 '+key)
    return value
  }
  function packetChat(packet){
    return chat(packet.groupId!==undefined?packet.groupId:packet.from)
  }
  function dedupKey(session,packet){
    return JSON.stringify([session,packet.from,packet.uid])
  }
  function snapshot(){
    return structuredClone({id,name,online,selected,pending:queue.length,dialogs:[...chats.values()]})
  }
  function publish(){changed(snapshot())}
  function withdraw(item,from,uid){
    const m=item.messages.find(v=>v.uid===uid&&v.from===from)
    if(!m||m.withdrawn||m.attachment)return false
    m.withdrawn=true
    m.text=m.mine?'你撤回了一条消息':'对方撤回了一条消息'
    return true
  }
  function append(item,packet,mine,visible){
    if(packet.recall)return withdraw(item,packet.from,packet.recall)
    item.messages.push({...packet,at:++order,time:clock(),mine})
    if(!mine&&!(visible&&selected===item.id))item.unread++
  }
  function receive(packet,visible){
    if(!packet||typeof packet!=='object')throw Error('无效 '+label+' 消息')
    const isGroup=packet.groupId!==undefined
    let item
    if(isGroup){
      if(typeof packet.groupId!=='string'||packet.to!==packet.groupId||!chats.has(packet.groupId))
        throw Error('未知 '+label+' 群 '+packet.groupId)
      item=chats.get(packet.groupId)
      if(item.kind!=='group'||typeof packet.from!=='string'||
         !item.members.some(member=>member.id===packet.from))throw Error('无效 '+label+' 群成员')
    }else{
      if(typeof packet.from!=='string'||!chats.has(packet.from)||chats.get(packet.from).kind==='group')
        throw Error('未知 '+label+' 会话 '+packet.from)
      item=chats.get(packet.from)
    }
    if(packet.to!==(isGroup?packet.groupId:id)||typeof packet.text!=='string'||
       !packet.text.trim()||!packet.uid)throw Error('无效 '+label+' 消息')
    const key=dedupKey(isGroup?packet.groupId:packet.from,packet)
    if(seen.has(key))return false
    seen.add(key)
    if(online)append(item,packet,false,visible)
    else queue.push(structuredClone(packet))
    publish()
    return true
  }
  return {
    snapshot,receive,
    save:()=>structuredClone({...snapshot(),queue,seen:[...seen],order,sequence}),
    load(data){
      if(data.id!==id||!data.dialogs.some(d=>d.id===data.selected)||!Array.isArray(data.queue)||
        !data.dialogs.every(d=>Array.isArray(d.messages)&&typeof d.draft==='string'))throw Error(label+' 存档与账号不匹配')
      const copy=structuredClone(data)
      // A new cast computer may have joined since this desktop was last saved.
      for(const peer of contacts)if(peer.castPeer){
        const prior=copy.dialogs.find(d=>d.id===peer.id)
        if(prior)prior.name=peer.name
        else copy.dialogs.push({id:peer.id,name:peer.name,draft:'',messages:[],unread:0})
      }
      chats.clear();seen.clear()
      for(const item of copy.dialogs)chats.set(item.id,item)
      for(const key of copy.seen)seen.add(key)
      queue.splice(0,queue.length,...copy.queue)
      ;({selected,online,sequence,order}=copy)
      publish()
    },
    select(key){
      const item=chat(key)
      if(item.archived)throw Error('联系人已删除')
      selected=item.id;item.unread=0;publish()
    },
    read(){if(chat().unread){chat().unread=0;publish()}},
    draft(text){
      if(typeof text!=='string')throw Error('草稿必须是文本')
      if(chat().draft!==text){chat().draft=text;publish()}
    },
    clear(key){const item=chat(key);item.messages=[];item.unread=0;publish()},
    contact({id:key,name:label,remove=false}){
      if(!key||typeof key!=='string'||key===id||!/^[a-zA-Z0-9_-]+$/.test(key)||key==='__proto__')
        throw Error('无效联系人')
      const old=chats.get(key)
      if(old?.kind==='group')throw Error('联系人与群冲突')
      if(remove){
        if(!old)throw Error('未知联系人')
        old.archived=true
        if(selected===key)selected=[...chats.values()].find(d=>!d.archived)?.id??key
      }else{
        if(typeof label!=='string'||!label.trim())throw Error('请填写联系人名称')
        if(old){old.name=label;old.archived=false}
        else chats.set(key,{id:key,name:label,draft:'',messages:[],unread:0})
        if(chat().archived)selected=key
      }
      publish()
    },
    recall(uid){
      if(!online)throw Error(label+' 已离线')
      const item=chat()
      if(!withdraw(item,id,uid))throw Error('只能撤回自己发送的文字消息')
      const packet={from:id,to:item.id,text:'撤回',uid:id+'-'+ ++sequence,recall:uid}
      if(item.kind==='group')packet.groupId=item.id
      sendPacket(packet);publish()
    },
    send(text=chat().draft,attachment){
      if(typeof text!=='string'||!text.trim())return false
      if(!online)throw Error(label+' 已离线')
      const item=chat()
      if(item.archived)throw Error('联系人已删除')
      const packet={from:id,to:item.id,text:text.trim(),uid:id+'-'+ ++sequence}
      if(attachment)packet.attachment=attachment
      if(item.kind==='group')packet.groupId=item.id
      seen.add(dedupKey(item.id,packet))
      sendPacket(packet)
      append(item,packet,true,true)
      if(!attachment)item.draft=''
      publish()
      return packet.uid
    },
    setOnline(value,visible){
      if(typeof value!=='boolean')throw Error('上线状态须为布尔值')
      online=value
      if(online)for(const p of queue.splice(0))append(packetChat(p),p,false,visible)
      publish()
    }
  }
}
