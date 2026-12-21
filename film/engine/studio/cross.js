// An opt-in connection. Transmit snapshots, never another machine's file IDs.
(()=>{
  const host=desktop,fs=host.files,origin='https://studio.xgram.invalid'
  const callbacks=new Map()
  let view=null,guest=false,sequence=0,batch=0
  function post(packet){parent.postMessage({cross:packet},origin)}
  function snapshot(item,preview){
    const {name,created,modified,size,dir}=item
    const entry={name,created,modified,size,dir}
    if(!preview){
      if(dir)entry.children=fs.list(item.path).map(f=>snapshot(f,false))
      else entry.bytes=fs.read(item.path)
    }
    return entry
  }
  function pack(data,preview=false){
    if(data.kind==='text')return {kind:'text',text:data.text}
    if(!data.refs?.length)throw Error('只支持虚拟文件')
    return {kind:data.kind,name:data.name,entries:host.transfer.resolve(data).map(v=>snapshot(v,preview))}
  }
  function request(op,point,data,callback){
    const packet=pack(data,op==='query'),id=++sequence
    const timer=setTimeout(()=>{callbacks.delete(id);callback(null,'等待远程连接超时')},op==='query'?1200:120000)
    callbacks.set(id,(key,error)=>{clearTimeout(timer);callback(key,error)})
    post({op,id,x:point.x,y:point.y,data:packet})
  }
  host.cross={
    active:()=>!!view,
    share:value=>parent.postMessage({shareRemote:!!value},origin),
    publish(data){
      if(!view||!data||data.entries)return
      try{post({op:'copy',data:pack(data)})}catch(e){host.menu.notice(e.message)}
    },
    point(x,y,data){
      if(!view||!data.refs?.length)return null
      const {left,top,scale,parts}=view
      if(guest){x=left+x*scale;y=top+y*scale}
      const inside=parts.some(([l,t,r,b])=>x>=l&&x<r&&y>=t&&y<b)&&
        x>=left&&x<left+innerWidth*scale&&y>=top&&y<top+innerHeight*scale
      if(guest===inside)return null
      return guest?{x,y}:{x:(x-left)/scale,y:(y-top)/scale}
    },
    query:(p,data,callback)=>request('query',p,data,callback),
    drop:(p,data,callback)=>request('drop',p,data,callback),
    cache(entries){
      const dir='D:/远程接收'
      if(!fs.exists(dir))fs.mkdir(dir)
      let path
      do{path=dir+'/'+ ++batch}while(fs.exists(path))
      fs.mkdir(path)
      return fs.importFiles(path,entries)
    }
  }
  addEventListener('message',e=>{
    if(e.source!==parent||e.origin!==origin)return
    if(Object.hasOwn(e.data||{},'remoteShare')){
      view=e.data.remoteShare;guest=e.data.guest
      if(!view){
        for(const cb of callbacks.values())cb(null,'连接已中断')
        callbacks.clear()
        host.clipboard.disconnect()
      }
      const share=document.querySelector('[data-control="remote.share"]')
      if(share){share.setAttribute('aria-pressed',String(!!view));share.textContent=view?'共享中':'共享'}
    }
    const packet=e.data?.cross
    if(!packet||!view)return
    const {op,id,x,y,data}=packet
    if(op==='copy')return host.clipboard.receive({...data,remote:true})
    if(op==='reply'){
      callbacks.get(id)?.(packet.key,packet.error)
      callbacks.delete(id)
      if(packet.error)host.menu.notice(packet.error)
      return
    }
    if(op!=='query'&&op!=='drop')return
    try{
      const key=host.drag.remoteTarget(x,y,data,op==='drop')
      post({op:'reply',id,key})
    }catch(err){post({op:'reply',id,error:err.message})}
  })
})()
