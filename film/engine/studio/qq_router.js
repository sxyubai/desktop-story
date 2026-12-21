// Only explicitly paired accounts can communicate. No requests to QQ or the host OS.
config=>{
  const multi=Array.isArray(config.machines)&&config.profiles
  const {profiles,channel,machines}=multi?config:{profiles:config,channel:'qq',machines:['xp','w11']}
  const label=channel==='wechat'?'微信':'QQ'
  function deliver(from,to,dest,origin,packet){
    const msg={[channel+'Receive']:packet}
    if(typeof studio!=='undefined'&&studio.network)studio.send(from.os,to.os,msg,packet.body?.length||0)
    else dest.contentWindow.postMessage(msg,origin)
  }
  const accounts=new Map()
  const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]+$/.test(id)&&id!=='__proto__'
  for(const [os,p] of Object.entries(profiles)){
    if(!machines.includes(os)||!p||!p.name||accounts.has(p.id))
      throw Error('无效或重复的 '+label+' 账号')
    const contacts=p.contacts??[],groups=p.groups??[]
    if(!Array.isArray(contacts)||!Array.isArray(groups))throw Error('无效的 '+label+' 联系人')
    const ids=[p.id,...contacts.map(c=>c.id),...groups.map(g=>g.id)]
    if(ids.some(id=>!validId(id))||new Set(ids).size!==ids.length||
       contacts.some(c=>!c||!c.name))throw Error('无效的 '+label+' 联系人')
    if(!contacts.length&&!groups.length)throw Error('无效或重复的 '+label+' 账号')
    for(const group of groups){
      if(!group||typeof group.name!=='string'||!group.name.trim()||!Array.isArray(group.members)||
         !group.members.length||
         group.members.some(m=>!m||!validId(m.id)||typeof m.name!=='string'||!m.name.trim())||
         new Set(group.members.map(m=>m.id)).size!==group.members.length||
         !group.members.some(m=>m.id===p.id))throw Error('无效的 '+label+' 群成员')
    }
    accounts.set(p.id,{...p,contacts,groups,os})
  }
  for(const p of accounts.values())for(const c of p.contacts){
    const other=accounts.get(c.id)
    if(other&&!other.contacts.some(x=>x.id===p.id))throw Error('跨机 '+label+' 联系人必须双向配置')
  }
  addEventListener('message',e=>{
    const packet=e.data?.[channel+'Send']
    if(!packet||typeof packet!=='object')return
    let from=null
    for(const account of accounts.values()){
      const system=systems.get(account.os)
      if(!system||!system.contentWindow||system.contentWindow!==e.source)continue
      let origin
      try{origin=new URL(system.src).origin}catch{return}
      if(e.origin!==origin)return
      from=account
      break
    }
    if(!from||packet.from!==from.id)return
    if(packet.groupId!==undefined){
      if(typeof packet.groupId!=='string'||packet.to!==packet.groupId||
         typeof packet.text!=='string'||!packet.text.trim()||!packet.uid)return
      const group=from.groups.find(g=>g.id===packet.groupId)
      if(!group||!group.members.some(m=>m.id===from.id))return
      for(const member of group.members){
        if(member.id===from.id)continue
        const to=accounts.get(member.id)
        if(!to)continue
        const toGroup=to.groups.find(g=>g.id===packet.groupId)
        if(!toGroup||!toGroup.members.some(m=>m.id===to.id)||
           !toGroup.members.some(m=>m.id===from.id))continue
        const dest=systems.get(to.os)
        if(!dest||!dest.contentWindow)continue
        let destOrigin
        try{destOrigin=new URL(dest.src).origin}catch{continue}
        deliver(from,to,dest,destOrigin,packet)
      }
      return
    }
    const to=accounts.get(packet.to)
    if(!to||!from.contacts.some(c=>c.id===to.id))return
    const dest=systems.get(to.os)
    if(!dest||!dest.contentWindow)return
    let destOrigin
    try{destOrigin=new URL(dest.src).origin}catch{return}
    deliver(from,to,dest,destOrigin,packet)
  })
}
