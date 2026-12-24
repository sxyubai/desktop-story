// An explicit role identifier opts into a private, reloadable virtual desktop.
config=>{
  const host=desktop,fs=host.files,id=config.role??null,user=config.user||'许满'
  const device=config.device??id,displayName=config.roleName||user,filmCopy=!!config.filmCopy
  const defaults={light:'w11_wallpaper.jpg',dark:'w11_wallpaper_dark.jpg',bliss:'bliss.jpg'}
  for(const name of config.xpWalls||[])defaults[name]=name+'.jpg'
  const isImage=name=>/\.(png|jpe?g|bmp|gif|webp)$/i.test(name)
  let wallpaper='system',fileId,url,loading=true,timer,saving=false,changed=false
  const layer=document.querySelector('.zf-desk')
  function background(value){
    let css='',next,source
    if(Object.hasOwn(defaults,value))css='url("/story/site/assets/'+defaults[value]+'")'
    else if(/^#[a-fA-F0-9]{6}$/.test(value))css=value
    else if(value==='photo'&&config.photo){
      next=URL.createObjectURL(new Blob([Uint8Array.fromBase64(config.photo)]))
      css='url("'+next+'")'
    }
    else if(value!=='system'){
      if(!isImage(value)||!fs.exists(value))throw Error('请指定虚拟磁盘中的壁纸图片')
      source=fs.stat(value)
      next=URL.createObjectURL(new Blob([fs.read(source.path)]))
      css='url("'+next+'")'
    }
    if(url)URL.revokeObjectURL(url)
    url=next;fileId=source?.id;wallpaper=source?.path||value
    layer.style.background=css
    layer.style.backgroundSize='cover'
    layer.style.backgroundPosition='center'
  }
  // Resolve moves by file identity. Never pick up an unrelated replacement at the old path.
  fs.subscribe(({op})=>{
    if(!fileId)return
    const path=fs.pathOf(fileId)
    if(!path||!isImage(path))background('system')
    else if(op==='restore')background(path)
    else wallpaper=path
  })
  const state=()=>({id,device,user,displayName,wallpaper,hidden:host.icons.hidden(),icons:host.iconLayout.snapshot(),
    theme:host.theme?.current(),quiet:host.notifications.state().quiet,
    ...(host.xpSound&&{xpSound:host.xpSound.state()}),
    ...(host.qqSkin&&{qqVersion:host.qqSkin.version().mode,qqShow:host.qqSkin.version().show})})
  function configure({theme,wallpaper:value,hidden,icons,quiet,qqVersion,qqYear,qqShow,xpSound,storyYear}){
    if(storyYear!=null&&(!Number.isInteger(storyYear)||storyYear<1000||storyYear>9999))
      throw Error('请输入四位剧情年份')
    if(host.qqSkin)host.qqSkin.version({mode:qqVersion,year:qqYear,show:qqShow})
    if(xpSound)host.xpSound?.set(xpSound)
    if(theme&&host.theme)host.theme.set(theme)
    if(value!==undefined)background(value)
    if(hidden)host.icons.setHidden(hidden)
    if(icons)host.iconLayout.restore({...host.iconLayout.snapshot(),...icons})
    if(quiet!==undefined)host.apps.send('notifications','quiet',{value:quiet})
    if(host.qqSkin&&storyYear!==undefined){
      if(storyYear===null)host.qqSkin.version({year:null})
      else{
        const date=new Date(),month=date.getMonth()
        date.setFullYear(storyYear)
        if(date.getMonth()!==month)date.setDate(0)
        host.apps.send('machine','clock',{time:date.getTime()})
      }
    }
    return state()
  }
  if(id&&window.notePreference)host.session.register('notepadBounds',window.notePreference)
  // A first virtual account can replace a local demo without inheriting its mailbox.
  // Archive the demo on this device only. Scene snapshots keep their original cast.
  let demoAccounts={}
  if(config.saved?.state.demoAccounts||config.qq?.fromDemo||config.wechat?.fromDemo){
    host.session.register('demoAccounts',{
      save:()=>demoAccounts,load:value=>{demoAccounts=structuredClone(value)}
    })
  }
  if(config.saved&&!filmCopy){
    const saved=config.saved.state
    for(const [channel,local] of [['qq','local'],['wechat','self']]){
      const profile=config[channel]
      if(!profile)continue
      if(profile.fromDemo&&saved[channel]?.mailbox.id===local&&profile.id!==local){
        const accounts=saved.demoAccounts??={}
        accounts[channel]??={session:saved[channel],notices:saved.notices.records.filter(n=>n.app===channel)}
        saved[channel]=host.session.save().state[channel]
        saved.notices.records=saved.notices.records.filter(n=>n.app!==channel)
      }
      const hidden=new Set([...(profile.hiddenPeers||[]),...(profile.hiddenGroups||[])])
      if(hidden.size)saved.notices.records=saved.notices.records.filter(n=>n.app!==channel||!hidden.has(n.data?.id))
    }
  }
  host.session.register('personalization',{
    save:()=>({id,device,user,wallpaper,hidden:host.icons.hidden(),
      ...(host.xpSound&&{xpSound:host.xpSound.state()}),
      ...(host.qqSkin&&{qqVersion:host.qqSkin.version().mode,qqYear:host.qqSkin.version().year??null,qqShow:host.qqSkin.version().show})}),
    load:data=>{
      if((data.id??null)!==id||(data.device??data.id??null)!==device||data.user!==user)throw Error('存档与当前角色不匹配')
      if(data.wallpaper==='photo'&&!config.photo)data={...data,wallpaper:'system'}
      if(!['system','photo',...Object.keys(defaults)].includes(data.wallpaper)&&!data.wallpaper.startsWith('#')&&!fs.exists(data.wallpaper))
        data={...data,wallpaper:'system'}
      configure(data)
    }
  })
  function apply(data){
    const before=state()
    try{return configure(data)}catch(error){configure(before);throw error}
  }
  function dirty(){
    if(!id||filmCopy||loading||config.autoSave===false)return
    clearTimeout(timer);changed=true
    timer=setTimeout(()=>save(false).catch(e=>host.menu.notice(e.message)),450)
  }
  async function save(announce=true){
    if(filmCopy)throw Error('拍摄副本请保存为剧情进度')
    if(!id)throw Error('当前为临时桌面')
    if(saving){changed=true;await saving;return save(announce)}
    clearTimeout(timer);changed=false
    const snapshot=host.session.save()
    saving=window.saveRoleDesktop(snapshot)
    try{
      await saving
      if(announce)host.notifications.push({id:'role',title:'已保存角色桌面',message:config.label||displayName})
    }finally{saving=false;if(changed)dirty()}
  }
  host.role={state,save,apply}
  host.apps.register('role',{label:'角色桌面',actions:{state,configure:apply}})
  host.menu.register('desktop',({item})=>{
    if(item?.launch)return [{id:'hide',label:'隐藏快捷方式',run:()=>apply({hidden:[...host.icons.hidden(),item.id]})}]
    if(item)return []
    return [
      {separator:true},
      {id:'background',label:'更换桌面壁纸…',run:()=>host.picker.show({
        title:'选择桌面壁纸',scope:'role.wallpaper',accept:f=>isImage(f.name),
        submit:([file])=>apply({wallpaper:file.path})})},
      wallpaper!=='system'&&{id:'defaultBackground',label:'还原系统壁纸',run:()=>apply({wallpaper:'system'})},
      host.icons.hidden().length>0&&{id:'showAll',label:'显示隐藏的快捷方式',run:()=>apply({hidden:[]})},
      window.castKeys&&{id:'castManager',label:window.retakeStage?'取消接管':'返回角色管理器',hint:'F7',
        run:()=>top.postMessage({studioKey:'F7'},'https://studio.xgram.invalid')},
      window.castKeys?.includes('F8')&&!window.retakeStage&&filmCopy&&{id:'progress',label:'保存拍摄进度',hint:'F8',
        run:()=>top.postMessage({studioKey:'F8'},'https://studio.xgram.invalid')},
      id&&!filmCopy&&{id:'saveRole',label:'保存桌面 · '+displayName,hint:'F8',run:()=>save().catch(e=>host.menu.notice(e.message))},
      ...((window.remotePeers||[]).filter(p=>p.role).map(p=>({
        id:'switch.'+p.name,label:'切换到 '+p.label,
        run:()=>parent.postMessage({switchDesktop:p.name},'https://studio.xgram.invalid')
      })))
    ]
  })
  if(!config.saved&&!filmCopy){
    configure(config)
    if(config.notepadBounds)window.notePreference?.load(config.notepadBounds)
  }
  else if(config.saved){
    // The packaged workbench always opens on the supplied Codex reference.
    // The top model label can still switch to ChatGPT during the session.
    const saved=structuredClone(config.saved)
    if(saved.state?.gpt)saved.state.gpt.appearance='codex'
    host.session.load(saved)
  }
  loading=false
  if(!id||filmCopy)return
  for(const doc of [document,document.querySelector('iframe[name=story]').contentDocument]){
    for(const event of ['pointerup','input','change','keyup'])doc.addEventListener(event,dirty,true)
    doc.addEventListener('keydown',e=>{
      if(e.key==='F8'){
        e.preventDefault()
        if(!e.repeat)save().catch(e=>host.menu.notice(e.message))
      }
    },true)
  }
  host.apps.subscribe(e=>{if(!['state','list','defaults'].includes(e.action))dirty()})
  fs.subscribe(dirty)
  addEventListener('desktoptheme',dirty)
  addEventListener('message',e=>{if(e.source===parent&&(e.data?.qqReceive||e.data?.wechatReceive))dirty()})
  if(!config.saved)dirty()
}
