config=>{
  const {names,away=[]}=Array.isArray(config)?{names:config}:config
  const phases=studio.phases=new Map()
  const power=new Map(),links=new Map()
  // A shutdown suspends the link; it must not change the user's network setting.
  studio.linkEnabled=name=>links.get(name)??true
  const post=(name,data)=>{
    const frame=systems.get(name)
    if(frame)frame.contentWindow.postMessage(data,new URL(frame.src).origin)
  }
  const network=studio.network=createNetworkQueue({names:[...names,...away],deliver(from,to,data){
    if(data.crossTransfer)studio.deliverCross(to,data.crossTransfer)
    else post(to,data)
    queueMicrotask(()=>refreshPending(from,to))
  }})
  for(const key of away)network.configure(key,{online:false})
  function refreshPending(...keys){
    for(const key of new Set(keys))post(key,{pending:network.state(key).pending})
  }
  studio.cancelRemoteTransfers=()=>{
    if(network.cancel(msg=>msg.crossTransfer))refreshPending(...names)
  }
  studio.send=(from,to,msg,bytes,remaining)=>{
    network.send(from,to,msg,bytes,remaining)
    if(network.state(from).pending)refreshPending(from,to)
  }
  function publish(){
    const onlinePeers=names.filter(key=>network.state(key).online)
    for(const key of names)post(key,{networkState:network.state(key),
      onlinePeers})
    studio.project()
  }
  studio.configureNetwork=(name,patch)=>{
    if(!names.includes(name))throw Error('电脑未入场')
    const up=Object.hasOwn(patch,'online')?patch.online:links.get(name)??true
    if(typeof up!=='boolean')throw Error('网络状态需要布尔值')
    const result=network.configure(name,{...patch,online:up&&power.get(name)!==false})
    if(result.online)studio.transit?.online(name)
    links.set(name,up);publish();return result
  }
  studio.sender=e=>{
    for(const [name,frame] of systems){
      if(frame.contentWindow===e.source&&e.origin===new URL(frame.src).origin)return name
    }
  }
  addEventListener('message',e=>{
    const name=studio.sender(e)
    if(!name)return
    if(e.data?.chatReceived)studio.transit?.delivered(name,e.data.chatReceived)
    if(typeof e.data?.machineOnline==='boolean'){
      phases.set(name,e.data.machinePhase)
      if(name===studio.active)studio.updatePower()
      power.set(name,e.data.machineOnline)
      studio.configureNetwork(name,{})
    }
    if(e.data?.switchDesktop&&name===studio.active&&systems.has(e.data.switchDesktop))
      studio.select(e.data.switchDesktop)
    if(e.data?.networkPatch)studio.configureNetwork(name,e.data.networkPatch)
  })
}
