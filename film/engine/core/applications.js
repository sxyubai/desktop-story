// One registry per virtual machine. Only explicit actions are addressable by scripts.
(()=>{
  const host=window.desktop, disk=host.files
  const apps=new Map(), associations=new Map(), listeners=new Set()
  function register(id,{label,actions,extensions=[]}){
    if(!id||apps.has(id))throw Error('应用已注册 '+id)
    const handlers=new Map(Object.entries(actions))
    const types=extensions.map(x=>x.toLowerCase())
    if(types.length&&!handlers.has('open'))throw Error('文件关联需要 open')
    for(const ext of types)if(!/^[a-z0-9]+$/.test(ext)||associations.has(ext))throw Error('文件关联冲突 '+ext)
    for(const ext of types)associations.set(ext,id)
    apps.set(id,{label,handlers,types})
  }
  function send(id,action,data={}){
    const handler=apps.get(id)?.handlers.get(action)
    if(!handler)throw Error('未知应用动作 '+id+'.'+action)
    const result=structuredClone(handler(structuredClone(data)))
    for(const fn of listeners){
      try{fn(structuredClone({machine:disk.machineId,id,action,data,result}))}
      catch(error){console.error(error)}
    }
    return result
  }
  function lookup({path,ref}){
    if(ref){
      if(ref.machine!==disk.machineId)throw Error('文件属于另一台电脑')
      path=disk.pathOf(ref.id)
      if(!path)throw Error('文件已移除')
    }
    return disk.stat(path)
  }
  function resolve(item){
    if(item.dir)return 'files'
    return associations.get(/\.([^.]+)$/.exec(item.name)?.[1].toLowerCase())||'properties'
  }
  function open(data){
    const file=lookup(data),app=resolve(file)
    send(app,'open',{ref:reference(file)})
    return app
  }
  const reference=file=>({machine:disk.machineId,id:file.id})
  host.apps=Object.freeze({register,send,lookup,resolve,reference,open,
    list:()=>Array.from(apps,([id,a])=>({id,label:a.label,actions:[...a.handlers.keys()],extensions:[...a.types]})),
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)}
  })
  register('system',{label:'系统',actions:{open,list:host.apps.list}})
})()
