// The sender snapshots bytes once. Only descriptors enter chat history or action logs.
window.createChatFiles=(host,mailbox,xp,channel)=>{
  const disk=host.files,clips=host.clips
  const entries=new Map()
  const record=id=>{
    const entry=entries.get(id)
    if(!entry)throw Error('附件不可用')
    return entry
  }
  function send(data,voice){
    const file=host.apps.lookup(data)
    if(file.dir)throw Error('请选择单个文件')
    const bytes=disk.read(file.path)
    const id=crypto.randomUUID()
    const a={id,name:file.name,size:bytes.length,modified:file.modified,type:voice?'voice':/\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)?'image':'file'}
    if(voice)Object.assign(a,inspectPCM(bytes,40))
    entries.set(id,{a,bytes,status:'sent',ref:host.apps.reference(file)})
    try{
      // QQ voice clips are messages. The backing take's filename belongs only to the media store.
      const preview=voice&&channel==='qq'?'[语音]':(voice?'[语音] ':a.type==='image'?'[图片] ':'[文件] ')+a.name
      const uid=mailbox().send(preview,a)
      return {uid,id}
    }catch(e){entries.delete(id);throw e}
  }
  function receive(packet,body,visible){
    const a=packet.attachment
    if(!a.id||entries.has(a.id)||!(body instanceof Uint8Array)||body.length!==a.size||
      typeof a.name!=='string'||/[\\/:]/.test(a.name)||!['file','voice','image'].includes(a.type))return
    const entry={a,bytes:body,status:'pending'}
    entries.set(a.id,entry)
    try{
      if(!mailbox().receive(packet,visible))entries.delete(a.id)
    }catch(e){entries.delete(a.id);throw e}
  }
  function accept({id,path}){
    const entry=record(id)
    if(entry.status!=='pending')throw Error('此文件已处理')
    if(!path&&!xp){
      const dir=disk.desktop.replace(/Desktop$/,'Downloads')
      if(!disk.exists(dir))disk.mkdir(dir)
      path=dir+'/'+entry.a.name
    }
    const dest=path||disk.desktop+'\\'+entry.a.name
    if(disk.exists(dest))throw Error('同名文件已存在，请更换保存位置')
    const file=disk.write(dest,entry.bytes,{modified:entry.a.modified})
    entry.ref=host.apps.reference(file)
    entry.status='saved'
    host.notifications?.push({id,app:'files',verb:'reveal',data:{ref:entry.ref},title:'已接收文件',message:file.name,progress:100,silent:true})
    entry.refresh?.()
    return file.path
  }
  function reject({id}){
    const entry=record(id)
    if(entry.status!=='pending')throw Error('此文件已处理')
    entry.status='rejected';entry.bytes=null;entry.refresh?.()
  }
  function local(id){
    const entry=record(id)
    if(!entry.ref)throw Error('尚未接收文件')
    return {ref:entry.ref}
  }
  function choose(root,voice=false,initial=[]){
    const recipient=mailbox().snapshot().selected
    host.picker.show({root,scope:channel+'.pick',title:voice?'发送语音':'发送文件',confirm:'发送',
      multiple:!voice,initial,accept:f=>!voice||/\.wav$/i.test(f.name),
      submit(files){
        if(mailbox().snapshot().selected!==recipient)throw Error('会话已切换，请重新选择文件')
        for(const file of files)send({ref:host.apps.reference(file)},voice)
      }
    })
  }
  return {
    record,send,accept,reject,local,choose,
    save:()=>[...entries].map(([id,{a,status,ref,bytes,deviceRefs}])=>({
      id,a,status,ref,...(deviceRefs?{deviceRefs}:{}),content:bytes?.toBase64()
    })),
    load(records){
      for(const e of entries.values())clearTimeout(e.timer)
      entries.clear()
      for(const {id,a,status,ref,content,deviceRefs} of records){
        const bytes=content===undefined?null:Uint8Array.fromBase64(content)
        if(id!==a.id||status!=='rejected'&&bytes?.length!==a.size)throw Error('附件记录无效')
        const entry={a,status,ref,bytes,deviceRefs}
        if(!ref&&status==='pending'&&deviceRefs){
          const prior=deviceRefs.find(r=>r.machine===disk.machineId&&disk.pathOf(r.id))
          if(prior){
            entry.ref={machine:disk.machineId,id:prior.id}
            entry.status=prior.status
          }
        }
        entries.set(id,entry)
      }
    },
    receive,outgoing:p=>p.attachment?record(p.attachment.id).bytes:null,
    actions:{
      sendFile:data=>send(data,false),sendVoice:data=>send(data,true),accept,reject,
      openFile:({id})=>host.apps.open(local(id)),
      reveal:({id})=>host.apps.send('files','reveal',local(id)),
      media:({id})=>{const e=record(id);return {status:e.status,path:e.ref?disk.pathOf(e.ref.id):null}},
      clip:clips.state
    }
  }
}
