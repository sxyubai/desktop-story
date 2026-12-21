// One registry per virtual machine. Only explicit actions are addressable by scripts.
(()=>{
  const host=window.desktop, disk=host.files
  const apps=new Map(), associations=new Map(), listeners=new Set()
  const extension=item=>/\.([^.]+)$/.exec(item.name)?.[1].toLowerCase()
  function register(id,{label,actions,extensions=[],fallback=false}){
    if(!id||apps.has(id))throw Error('应用已注册 '+id)
    const handlers=new Map(Object.entries(actions))
    const types=extensions.map(x=>x.toLowerCase())
    if(types.length&&!handlers.has('open'))throw Error('文件关联需要 open')
    for(const ext of types)if(!/^[a-z0-9]+$/.test(ext))throw Error('无效扩展名 '+ext)
    for(const ext of types)if(!associations.has(ext))associations.set(ext,id)
    apps.set(id,{label,handlers,types,fallback})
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
    return associations.get(extension(item))||'properties'
  }
  function choices(file){
    if(file.dir)return []
    return [...apps].filter(([,a])=>a.handlers.has('open')&&(a.fallback||a.types.includes(extension(file))))
      .map(([id,a])=>({id,label:a.label,default:id===resolve(file)}))
  }
  function associate(ext,id){
    const app=apps.get(id)
    if(!/^[a-z0-9]+$/.test(ext)||!app?.handlers.has('open')||!app.fallback&&!app.types.includes(ext))
      throw Error('此应用不支持该文件类型')
    associations.set(ext,id)
  }
  function openWith(data){
    const file=lookup(data)
    if(!choices(file).some(a=>a.id===data.app))throw Error('不能用该应用打开文件')
    if(data.always&&!extension(file))throw Error('无法为无扩展名文件设置默认应用')
    send(data.app,'open',{ref:reference(file)})
    if(data.always)associate(extension(file),data.app)
    return data.app
  }
  function open(data){
    const file=lookup(data),app=resolve(file)
    send(app,'open',{ref:reference(file)})
    return app
  }
  const reference=file=>({machine:disk.machineId,id:file.id})
  host.apps=Object.freeze({register,send,lookup,resolve,reference,open,openWith,choices,
    supports:(id,file)=>apps.get(id)?.types.includes(extension(file))||false,
    defaults:()=>Object.fromEntries(associations),
    restoreDefaults(data){for(const [ext,id] of Object.entries(data))associate(ext,id)},
    list:()=>Array.from(apps,([id,a])=>({id,label:a.label,actions:[...a.handlers.keys()],extensions:[...a.types]})),
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)}
  })
  register('system',{label:'系统',actions:{open,openWith,choices:data=>choices(lookup(data)),defaults:host.apps.defaults,list:host.apps.list}})
})()
