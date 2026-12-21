async ({os,machineId,hasRecording,user='许满'})=>{
  const drives=['/C','/D'],bin='/@trash'
  validate(user)
  const desktop=os==='xp'?'/C/Documents and Settings/'+user+'/桌面':'/C/Users/'+user+'/Desktop'
  function validate(label){
    if(typeof label!=='string'||!label||/[<>:"/\\|?*\x00-\x1f]|[ .]$/.test(label)||
      /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(label))throw Error('无效文件名 '+label)
  }
  function validateInternal(path){
    const [prefix,drive,...parts]=path.split('/')
    if(prefix!==''||![...drives,bin].includes('/'+drive))throw Error('未知虚拟磁盘')
    parts.forEach(validate)
  }
  const paths={
    drives,bin,desktop,roots:[...drives,desktop,bin],
    key:path=>path.toLowerCase(),
    validate,validateInternal,
    parse(input){
      const path=input.replaceAll('\\','/').replace(/\/$/,'')
      if(!/^[cd]:(\/|$)/i.test(path))throw Error('需要虚拟盘绝对路径')
      const internal='/'+path[0].toUpperCase()+path.slice(2)
      validateInternal(internal)
      return internal
    },
    display(path){
      if(path.startsWith(bin+'/'))return '回收站/'+path.slice(bin.length+1)
      return path[1]+':'+(path.slice(2)||'/').replaceAll('/','\\')
    }
  }
  // Only explicit project fixtures can cross the boundary to the real disk.
  const assets={}
  if(hasRecording){
    const res=await fetch('/story/out/ping/爸爸唱歌_2008.wav')
    if(res.ok)assets.dad2008=new Uint8Array(await res.arrayBuffer())
  }
  window.desktop.files=createStoryDisk({machineId,paths,assets})
}

