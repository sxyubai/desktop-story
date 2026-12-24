// A session is opt-in. A normal launch always starts with a blank machine.
(()=>{
  const host=desktop,fs=host.files,sections=new Map()
  function register(key,adapter){
    if(sections.has(key))throw Error('重复存档区 '+key)
    sections.set(key,adapter)
  }
  register('associations',{save:host.apps.defaults,load:host.apps.restoreDefaults})
  register('icons',{save:host.iconLayout.snapshot,load:host.iconLayout.restore})
  register('qq',host.qqSession)
  register('notices',{save:host.notifications.state,load:host.notifications.restore})
  if(host.gptSession)register('gpt',host.gptSession)
  if(host.music.save)register('music',host.music)
  function save(){
    const state={}
    for(const [key,section] of sections)state[key]=section.save()
    return structuredClone({version:1,machine:fs.machineId,os:host.snapshot().os,disk:fs.snapshot(),state})
  }
  function apply(snapshot){
    host.pointers.clear();host.drag.cancel();host.menu.close();host.clips.stop();host.music.stop()
    fs.restore(snapshot.disk)
    for(const [key,section] of sections){
      if(Object.hasOwn(snapshot.state,key))section.load(snapshot.state[key])
    }
  }
  function load(snapshot){
    if(snapshot?.version!==1||snapshot.machine!==fs.machineId||snapshot.os!==host.snapshot().os)
      throw Error('存档版本或电脑不匹配')
    if(snapshot.state.qq.mailbox.id!==host.qqSession.save().mailbox.id)throw Error('QQ 账号不匹配')
    const previous=save()
    try{apply(snapshot)}catch(err){apply(previous);throw err}
  }
  host.session=Object.freeze({register,save,load})
})()
