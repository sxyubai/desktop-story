// An explicit role identifier opts into a private, reloadable virtual desktop.
config=>{
  const host=desktop,fs=host.files,id=config.role??null,user=config.user||'许满'
  const defaults={light:'w11_wallpaper.jpg',dark:'w11_wallpaper_dark.jpg',bliss:'xp_bliss.png'}
  const isImage=name=>/\.(png|jpe?g|bmp|gif|webp)$/i.test(name)
  let wallpaper='system',fileId,url,loading=true,timer,saving=false,changed=false
  const layer=document.querySelector('.zf-desk')
  function background(value){
    let css='',next,source
    if(Object.hasOwn(defaults,value))css='url("/story/site/assets/'+defaults[value]+'")'
    else if(/^#[a-fA-F0-9]{6}$/.test(value))css=value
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
  const state=()=>({id,user,wallpaper,hidden:host.icons.hidden(),icons:host.iconLayout.snapshot(),
    theme:host.theme?.current(),quiet:host.notifications.state().quiet})
  function configure({theme,wallpaper:value,hidden,icons,quiet}){
    if(theme&&host.theme)host.theme.set(theme)
    if(value!==undefined)background(value)
    if(hidden)host.icons.setHidden(hidden)
    if(icons)host.iconLayout.restore({...host.iconLayout.snapshot(),...icons})
    if(quiet!==undefined)host.apps.send('notifications','quiet',{value:quiet})
    return state()
  }
  if(id&&window.notePreference)host.session.register('notepadBounds',window.notePreference)
  host.session.register('personalization',{
    save:()=>({id,user,wallpaper,hidden:host.icons.hidden()}),
    load:data=>{
      if((data.id??null)!==id||data.user!==user)throw Error('存档与当前角色不匹配')
      if(!['system',...Object.keys(defaults)].includes(data.wallpaper)&&!data.wallpaper.startsWith('#')&&!fs.exists(data.wallpaper))
        data={...data,wallpaper:'system'}
      configure(data)
    }
  })
  function apply(data){
    const before=state()
    try{return configure(data)}catch(error){configure(before);throw error}
  }
  function dirty(){
    if(!id||loading||config.autoSave===false)return
    clearTimeout(timer);changed=true
    timer=setTimeout(()=>save(false).catch(e=>host.menu.notice(e.message)),450)
  }
  async function save(announce=true){
    if(!id)throw Error('当前为临时桌面')
    if(saving){changed=true;await saving;return save(announce)}
    clearTimeout(timer);changed=false
    const snapshot=host.session.save()
    saving=window.saveRoleDesktop(snapshot)
    try{
      await saving
      if(announce)host.notifications.push({id:'role',title:'已保存角色桌面',message:user})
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
      id&&{id:'saveRole',label:'保存桌面 · '+user,hint:'F8',run:()=>save().catch(e=>host.menu.notice(e.message))},
      ...((window.remotePeers||[]).filter(p=>p.role).map(p=>({
        id:'switch.'+p.name,label:'切换到 '+p.label,
        run:()=>parent.postMessage({switchDesktop:p.name},'https://studio.xgram.invalid')
      })))
    ]
  })
  if(!config.saved)configure(config)
  else host.session.load(config.saved)
  loading=false
  if(!id)return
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
