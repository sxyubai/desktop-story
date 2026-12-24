// The stage owns in-flight chat, not a window or a filename on the source disk.
// Only the router can create an envelope. A saved envelope is routed again by
// app and account id, since either account may have moved to a different PC.
(()=>{
  const routes=new Map(),waiting=new Map()
  const keyOf=({channel,to,packet})=>JSON.stringify([channel,packet.from,to,packet.uid])
  const online=name=>studio.network.state(name).online
  function resolve(row){
    const route=routes.get(row.channel)
    if(!route)throw Error('未知消息应用')
    const from=route.accounts.get(row.packet.from),to=route.accounts.get(row.to)
    return {from,to,allowed:!!(from&&to&&route.permits(from,to,row.packet))}
  }
  function enqueue(row){
    const {from,to,allowed}=resolve(row),key=keyOf(row)
    if(waiting.has(key))return
    waiting.set(key,row)
    if(!allowed)return
    // A packet sent online can be collected with only the recipient on set.
    // A packet composed offline waits for the originating account to reconnect.
    const source=!systems.has(from.os)&&row.sent?to.os:from.os
    if(online(from.os))row.sent=true
    const msg={[row.channel+'Receive']:row.packet,receipt:key}
    studio.send(source,to.os,msg,row.packet.body?.length||0,row.remaining)
  }
  function delivered(name,key){
    const row=waiting.get(key)
    if(row&&resolve(row).to?.os===name)waiting.delete(key)
  }
  function restore(rows){
    if(!Array.isArray(rows))throw Error('待传输记录格式错误')
    for(const item of rows){
      const {channel,to,packet,content,sent,remaining}=item
      if(!routes.has(channel)||typeof to!=='string'||!packet?.uid||
          typeof packet.text!=='string'||!packet.text.trim()||typeof sent!=='boolean'||
          remaining!=null&&(!Number.isFinite(remaining)||remaining<0))throw Error('待传输消息不完整')
      const restored={...packet}
      if(packet.attachment){
        restored.body=Uint8Array.fromBase64(content)
        if(restored.body.length!==packet.attachment.size)throw Error('待传输附件长度不符')
      }
      enqueue({channel,to,packet:restored,sent,remaining})
    }
  }
  function snapshot(all=false){
    const delays=new Map(studio.network.waiting().map(p=>[p.msg.receipt,p.remaining]))
    const rows=[]
    for(const [key,row] of waiting){
      const {from,to}=resolve(row)
      if(!all&&!systems.has(from?.os)&&!systems.has(to?.os))continue
      const {body,...packet}=row.packet
      rows.push({channel:row.channel,to:row.to,packet,content:body?.toBase64(),
        sent:row.sent,remaining:delays.has(key)?delays.get(key):row.remaining})
    }
    return rows
  }
  function list(){
    const rows=[]
    for(const row of waiting.values()){
      const {from,to,allowed}=resolve(row)
      if(!systems.has(from?.os)&&!systems.has(to?.os))continue
      const reason=!allowed?'等待恢复联系人或群关系':
        !row.sent&&!systems.has(from.os)?'发送方未入场':
        !systems.has(to.os)?'接收方未入场':
        systems.has(from.os)&&!online(from.os)?'发送方离线':
        !online(to.os)?'接收方离线':'传输中'
      const a=row.packet.attachment
      rows.push({channel:row.channel,from:from?.name||row.packet.from,to:to?.name||row.to,
        reason,text:a?a.name:row.packet.text.slice(0,80),bytes:a?.size})
    }
    return rows
  }
  async function pause(){
    studio.network.suspend(true)
    try{
      // A marker follows earlier packets to each receiver. Its reply follows
      // their acknowledgements, closing the gap between postMessage and save.
      await Promise.all([...systems.values()].map(frame=>new Promise((ok,fail)=>{
        const {port1,port2}=new MessageChannel()
        const timer=setTimeout(()=>{port1.close();fail(Error('电脑未响应，请稍后重试保存'))},5000)
        port1.onmessage=()=>{clearTimeout(timer);port1.close();ok()}
        frame.contentWindow.postMessage({flushChat:true},new URL(frame.src).origin,[port2])
      })))
    }catch(error){studio.network.suspend(false);throw error}
  }
  studio.transit={
    register(channel,accounts,permits){routes.set(channel,{accounts,permits})},
    send(channel,to,packet){enqueue({channel,to,packet,sent:false})},
    online(name){
      for(const row of waiting.values())if(!row.sent&&resolve(row).from?.os===name)row.sent=true
    },
    delivered,list,snapshot,restore,pause,resume:()=>studio.network.suspend(false),
    reset(){waiting.clear();studio.network.reset()},
    status(){return {transfers:list(),remotePending:this.remotePending()}},
    remotePending:()=>studio.network.waiting().some(p=>p.msg.crossTransfer)
  }
})()
