// One instance per virtual machine. ZenFS owns the file tree. Only the shell
// adapter knows how a virtual path is spelled on a specific desktop.
window.createStoryDisk = ({machineId, paths, assets={}, clock=()=>new Date().toISOString()}) => {
  const {fs}=StudioZenFS
  const listeners=new Set()
  const newId=()=>crypto.randomUUID()
  const parent=p=>p.slice(0,p.lastIndexOf('/'))
  const name=p=>p.slice(p.lastIndexOf('/')+1)
  const inside=(p,base)=>p===base||p.startsWith(base+'/')
  const check=(ok,msg)=>{if(!ok)throw Error(msg)}
  const failPath=p=>check(false,'找不到文件或目录 '+p)
  const fresh=()=>{
    const base='/'+newId()
    fs.mkdirSync(base)
    return {base,index:new Map(),clipboard:null}
  }
  let disk=fresh()
  const key=p=>paths.key(p)
  const lookup=p=>disk.index.get(key(p))
  const get=p=>lookup(p)||failPath(p)
  const physical=p=>disk.base+p
  const external=p=>paths.display(p)
  const folder=p=>{
    const item=get(p)
    check(item.dir,'目标不是目录')
    return item.path
  }
  const protectedPath=p=>paths.roots.some(root=>inside(key(root),key(p)))
  function resolve(input){
    const p=paths.parse(input)
    check(!inside(key(p),key(paths.bin)),'请使用回收站接口')
    return p
  }
  function destination(p,allow=null){
    const target=folder(parent(p))+'/'+name(p)
    check(!lookup(target)||lookup(target)===allow,'已存在同名项目 '+external(target))
    return target
  }
  function metadata(data){
    const result={}
    for(const attr of ['created','modified']){
      if(data[attr]===undefined)continue
      check(typeof data[attr]==='string'&&Number.isFinite(Date.parse(data[attr])),'无效时间')
      result[attr]=data[attr]
    }
    if(data.size!==undefined){
      check(Number.isSafeInteger(data.size)&&data.size>=0,'无效大小')
      result.size=data.size
    }
    return result
  }
  function put(path,record,bytes){
    check(!lookup(path),'重复路径')
    if(record.dir)fs.mkdirSync(physical(path))
    else fs.writeFileSync(physical(path),bytes)
    const item={...record,path}
    disk.index.set(key(path),item)
    return item
  }
  function create(p,dir,bytes='',data={}){
    const stamp=clock()
    return put(p,{id:newId(),dir,created:stamp,modified:stamp,...metadata(data)},bytes)
  }
  function info(item){
    const {path,...rest}=item
    const actual=item.dir?0:fs.statSync(physical(path)).size
    return {...rest,path:external(path),name:name(item.original||path),
      original:item.original&&external(item.original),size:item.size??actual,actualSize:actual}
  }
  function children(p){
    return fs.readdirSync(physical(p)).map(n=>get(p+'/'+n))
  }
  const tree=p=>[...disk.index.values()].filter(v=>inside(v.path,p))
  function relocate(src,dst,copy=false){
    const original=get(src)
    check(!protectedPath(original.path),'系统目录不可移动或复制')
    const target=destination(dst,copy?null:original)
    check(!inside(key(parent(target)),key(original.path)),'不能放入自身目录')
    const members=tree(original.path).sort((a,b)=>a.path.length-b.path.length)
    if(copy){
      const stamp=clock()
      try{
        for(const item of members){
          const path=target+item.path.slice(original.path.length)
          put(path,{...item,id:newId(),created:stamp},
              item.dir?null:fs.readFileSync(physical(item.path)))
        }
      }catch(err){
        remove(target)
        throw err
      }
    }else if(target!==original.path){
      const from=original.path
      fs.renameSync(physical(from),physical(target))
      for(const item of members){
        disk.index.delete(key(item.path))
        item.path=target+item.path.slice(from.length)
        disk.index.set(key(item.path),item)
      }
    }
    return get(target)
  }
  function remove(path){
    for(const item of tree(path).sort((a,b)=>b.path.length-a.path.length)){
      if(item.dir)fs.rmdirSync(physical(item.path))
      else fs.unlinkSync(physical(item.path))
      disk.index.delete(key(item.path))
    }
  }
  function dispose(state){
    const active=disk
    disk=state
    try{remove('');fs.rmdirSync(state.base)}finally{disk=active}
  }
  const byId=id=>[...disk.index.values()].find(v=>v.id===id)
  function recycled(id){
    const item=byId(id)
    check(item?.original,'回收站项目不存在')
    return item
  }
  const api={
    machineId,desktop:external(paths.desktop),
    pathOf(id){
      const item=byId(id)
      return item&&!inside(item.path,paths.bin)?external(item.path):null
    },
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
    drives:()=>paths.drives.map(p=>info(get(p))),
    list:path=>children(folder(resolve(path))).map(info),
    stat:path=>info(get(resolve(path))),
    exists:path=>!!lookup(resolve(path)),
    read(path){
      const item=get(resolve(path))
      check(!item.dir,'不能读取目录')
      return new Uint8Array(fs.readFileSync(physical(item.path)))
    },
    trash:()=>children(paths.bin).map(info),
    snapshot(){
      const entries=[...disk.index.values()].map(item=>{
        const entry={...item}
        if(!item.dir&&!item.asset)entry.content=new Uint8Array(fs.readFileSync(physical(item.path))).toBase64()
        return entry
      })
      return {version:1,machineId,entries,clipboard:structuredClone(disk.clipboard)}
    }
  }
  const mutations={
    mkdir(path,data){return info(create(destination(resolve(path)),true,'',data))},
    write(path,content,data={}){
      const p=resolve(path),item=lookup(p)
      check(typeof content==='string'||content instanceof Uint8Array,'文件内容必须是文本或字节')
      if(!item)return info(create(destination(p),false,content,data))
      check(!item.dir,'不能覆盖目录')
      const attrs=metadata(data)
      fs.writeFileSync(physical(item.path),content)
      delete item.asset
      delete item.size
      Object.assign(item,{modified:clock()},attrs)
      return info(item)
    },
    link(path,asset,data){
      check(Object.hasOwn(assets,asset),'未知素材')
      const item=create(destination(resolve(path)),false,assets[asset],data)
      item.asset=asset
      return info(item)
    },
    properties(path,data){
      const item=get(resolve(path))
      Object.assign(item,metadata(data))
      return info(item)
    },
    rename(path,label){
      const p=resolve(path)
      paths.validate(label)
      return info(relocate(p,parent(p)+'/'+label))
    },
    move:(path,to)=>info(relocate(resolve(path),resolve(to))),
    duplicate:(path,to)=>info(relocate(resolve(path),resolve(to),true)),
    copy(path){disk.clipboard={id:get(resolve(path)).id,cut:false}},
    cut(path){disk.clipboard={id:get(resolve(path)).id,cut:true}},
    paste(path){
      const clip=disk.clipboard,item=clip&&byId(clip.id)
      check(item&&!inside(item.path,paths.bin),'剪贴板来源不可用')
      const moved=relocate(item.path,folder(resolve(path))+'/'+name(item.path),!clip.cut)
      if(clip.cut)disk.clipboard=null
      return info(moved)
    },
    delete(path){
      const item=get(resolve(path)),original=item.path
      relocate(original,paths.bin+'/'+item.id)
      Object.assign(item,{original,deleted:clock()})
      return info(item)
    },
    undelete(id){
      const item=recycled(id)
      relocate(item.path,item.original)
      delete item.original
      delete item.deleted
      return info(item)
    },
    purge(id){remove(recycled(id).path)},
    restore(snapshot){
      check(snapshot.version===1&&snapshot.machineId===machineId,'快照版本或电脑不匹配')
      const previous=disk
      disk=fresh()
      try{
        const ids=new Set()
        for(const entry of [...snapshot.entries].sort((a,b)=>a.path.length-b.path.length)){
          const {path,id,dir,asset,content,original,deleted}=entry
          paths.validateInternal(path)
          check(typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id)&&!ids.has(id)&&typeof dir==='boolean','无效文件记录')
          check(Boolean(original)===(parent(path)===paths.bin),'无效回收站记录')
          if(parent(path))check(folder(parent(path))===parent(path),'快照目录不一致')
          ids.add(id)
          const record={id,dir,...metadata(entry)}
          if(original){
            check(parent(path)===paths.bin&&name(path)===id,'回收站路径不正确')
            paths.validateInternal(original)
            check(!inside(key(original),key(paths.bin)),'无效还原路径')
            Object.assign(record,{original,deleted})
          }
          if(asset!==undefined){
            check(!dir&&Object.hasOwn(assets,asset),'素材缺失')
            record.asset=asset
          }
          put(path,record,dir?null:asset?assets[asset]:Uint8Array.fromBase64(content))
        }
        for(const root of paths.roots)folder(root)
        disk.clipboard=structuredClone(snapshot.clipboard??null)
      }catch(err){
        const failed=disk
        disk=previous
        dispose(failed)
        throw err
      }
      dispose(previous)
    }
  }
  for(const [op,fn] of Object.entries(mutations))api[op]=(...args)=>{
    const result=fn(...args)
    for(const listener of listeners)listener({op,machineId})
    return result
  }
  for(const root of paths.roots){
    let path=''
    for(const part of root.slice(1).split('/')){
      path+='/'+part
      if(!lookup(path))create(path,true)
    }
  }
  return Object.freeze(api)
}
