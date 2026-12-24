'use strict'
;(()=>{
  const $=id=>document.getElementById(id)
  const paths={
    expand:'M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5',
    collapse:'M9 4v5H3m18 0h-6V4M9 20v-5H3m12 5v-5h6',
    folder:'M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M3 10h18',
    wifi:'M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0m-4 4h.1',
    lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
    pointer:'M5 3l15 10-7 1 4 6-3 2-4-7-5 5z',
    browser:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c6 6 6 14 0 20-6-6-6-14 0-20Z',
    note:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
    music:'M10 17V5l10-2v12M10 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    exit:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
    people:'M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M16 3a4 4 0 0 1 0 7 M18 14a5 5 0 0 1 4 5v1',
    person:'M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
    computer:'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2M12 18v3m-4 0h8',
    network:'M6 3h12v7H6zM12 10v4m-7 0h14M5 14v3m14-3v3M2 17h6v4H2zm14 0h6v4h-6z',
    film:'M3 9v10q0 2 2 2h14q2 0 2-2V9H3Zm0 0L2 5l18-3 1 4-18 3M7 4l3 4m3-5 3 4',
    moon:'M20 15A9 9 0 0 1 9 3a9.3 9.3 0 1 0 11 12Z',
    quiet:'M5 16h14l-1-2V9a6 6 0 1 0-12 0v5l-1 2m5 4q2 2 4 0',
    chat:'M4 17q-2-3-2-6c0-5 4-8 10-8s10 3 10 8-4 8-10 8q-2 0-4-.6L3 21Z M8 11h.2m3.8 0h.2m3.8 0h.2',
    copy:'M8 8h13v13H8zM4 16H3V3h13v2',
    search:'M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16m6-2 5 5',
    plus:'M12 5v14M5 12h14', next:'m9 6 6 6-6 6',arrow:'M4 12h16m-6-6 6 6-6 6',
    edit:'M15 5l4 4M4 16 17 3q1-1 2 0l2 2q1 1 0 2L8 20l-5 1Z',
    close:'M6 6l12 12M18 6 6 18',save:'M4 3h13l4 4v14H3V3h1M8 3v6h8V3M8 21v-8h8v8',
    reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',
    key:'M2 5h20v14H2zM6 10h.2m3.8 0h.2m3.8 0h.2m3.8 0h.2M7 15h10',
    branch:'M6 8v8m0-8a3 3 0 1 0 0-6 3 3 0 0 0 0 6m0 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6m2 1q10-1 10-9m0 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
    clock:'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20M12 6v6l4 2',
    disk:'M5 4h14l3 10v6H2v-6L5 4M2 14h20M6 17h1m3 0h1',
    start:'M6 3v18l15-9Z'
  }
  function icon(name,size=17){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
    for(const [k,v] of Object.entries({width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',
      'stroke-linejoin':'round','stroke-linecap':'round','stroke-width':1.7,'aria-hidden':'true'}))svg.setAttribute(k,v)
    path.setAttribute('d',paths[name]);svg.append(path);return svg
  }
  function el(tag,cls='',value){
    const n=document.createElement(tag);n.className=cls
    if(value!=null)n.textContent=value
    return n
  }
  function btn(id,label,fn,cls='',glyph){
    const b=el('button',cls)
    b.type='button';b.dataset.action=id
    if(glyph)b.append(icon(glyph))
    if(label)b.append(el('span','',label))
    b.onclick=fn
    return b
  }
  function chosen(b,value){
    b.setAttribute('aria-current',String(!!value));return b
  }
  function avatar(id){
    const a=el('span','avatar')
    a.style.backgroundPosition=(id%3)*50+'% '+Math.floor(id/3)*50+'%'
    return a
  }
  function stamp(name){
    const s=el('div','stamp');s.append(icon(name,22));return s
  }
  function caption(title,note,tag='strong'){
    const wrap=el('div','grow')
    wrap.append(el(tag,'cut',title))
    if(note)wrap.append(el('small','cut',note))
    return wrap
  }
  function info(dl,glyph,title,value){
    const line=el('div'),name=el('dt')
    name.append(icon(glyph,16),title)
    line.append(name,el('dd','',value));dl.append(line)
  }
  const osName=os=>os==='xp'?'Windows XP':'Windows 11'
  const date=p=>p.time.replace('T',' ')
  const dialog=$('dialog'),form=$('form'),search=$('search'),main=$('main')
  let model,role,device,point,submitted=false,tab='cast',toastTimer,busy=false
  const retakes=window.retakeEditor({el,icon,btn,run,caption,chosen,stamp,message,modal,submit,form,dialog})
  const relations=window.castRelations({el,btn,icon,avatar,caption,input,select,modal,submit,run,form,lock})
  const bench=window.xingmangNative&&window.createWorkbench({
    el,btn,icon,avatar,caption,chosen,run,form,modal,submit,pointForm,showTab,lineup,pcForm,dialog,
    current:()=>({model,tab,device,busy}),choose:id=>{device=id;role=model.computers[id].role;render()}
  })
  if(bench)tab='workbench'
  const labels={retake:'正在恢复入点的各台电脑和窗口…',stopRetake:'正在保存接管片段…',launch:'正在载入各台电脑…',base:'正在保存起点并准备拍摄副本…',reset:'正在保存当前进度并复位…',
    forkPoint:'正在准备独立分支…',openPoint:'正在恢复拍摄存档…',finish:'正在保存并结束…',
    confirmExchange:'正在备份并交换虚拟账号…'}
  function run(op,data={},confirmed=false){
    if(busy)return
    if(!confirmed&&model?.live&&!model.retaking&&
       (op==='finish'||op==='exit'||op==='control'&&data.key==='save')&&
       (model.live.transfers?.length||model.live.remotePending)){
      transfers(op,disconnectRemote=>run(op,{...data,disconnectRemote},true))
      return
    }
    busy=true
    $('toast').hidden=true
    $('operation').textContent=labels[op]||'正在处理…'
    submitted=dialog.open
    if(submitted)dialog.close()
    $('working').hidden=!!bench&&['control','focus','F10','F8','openFolder'].includes(op)
    window.castCommand({op,...data})
  }
  function message(text,error){
    const box=$('toast')
    clearTimeout(toastTimer)
    box.className=error?'error':''
    box.textContent=text;box.hidden=false
    toastTimer=setTimeout(()=>box.hidden=true,error?6500:2800)
  }
  function showTab(target){
    if(tab!==target)search.value=''
    if(target==='retake'&&tab!==target){
      main.scrollTop=0;run('recordings',{recording:model.clip?.id});return
    }
    tab=target;main.scrollTop=0;render()
  }
  function lock(b){
    if(model.live){b.disabled=true;b.title='请先保存并结束当前桌面'}
    return b
  }
  function liveBar(){
    const live=model.live,row=$('live')
    row.replaceChildren()
    row.hidden=!live||model.retaking
    if(row.hidden)return
    const state=live.point?'拍摄副本':'桌面布置'
    row.append(el('strong','state '+(live.recording?'rec':live.point?'copy':''),live.recording?'录制中':state),
      el('span','grow cut',live.label))
    const group=el('div','live-actions')
    group.append(btn('return','返回桌面',()=>run('focus'),'outline','computer'))
    if(live.recording)group.append(btn('stopRecording','停止录制',()=>run('F10'),'outline'))
    else if(live.point)group.append(
      btn('progress','保存进度',()=>pointForm('progress'),'primary','save'),
      btn('forkLive','另存分支',()=>pointForm('forkLive'),'outline','branch'),
      btn('reset','一键复位',()=>run('reset'),'outline','reset'))
    else group.append(btn('base','保存拍摄起点',()=>pointForm('base'),'primary','film'))
    if(live.transfers?.length||live.remotePending)group.append(btn('transfers','待传输'+(live.transfers.length?' · '+live.transfers.length:''),()=>run('transfers'),'outline','clock'))
    group.append(btn('finish','保存并结束',()=>run('finish'),'ghost'))
    row.append(group)
    if(live.trackError)row.append(el('span','track-note','本次只录画面和声音，无法接管。'+live.trackError))
  }
  const roots=()=>model.points.filter(p=>p.kind==='base')
  const entry=id=>model.points.find(p=>p.id===id)
  function sidebar(){
    if(tab==='retake')return retakes.sidebar(model,search)
    const isCast=tab==='cast',top=$('asideTop'),items=$('items'),summary=$('summary')
    const actors=Object.entries(model.roles),pcs=Object.values(model.computers)
    const list=isCast?actors:roots().reverse()
    top.replaceChildren(el('h2','',isCast?'角色':'拍摄起点'),el('span','count',list.length))
    if(isCast)top.append(lock(btn('createRole','新建',()=>actorForm('createRole'),'','plus')))
    search.placeholder=isCast?'搜索角色或电脑':'搜索拍摄起点'
    search.setAttribute('aria-label',search.placeholder)
    const query=search.value.trim().toLowerCase()
    items.replaceChildren()
    if(isCast){
      for(const [key,a] of actors){
        const machines=pcs.filter(c=>c.role===key)
        if(![a.name,...machines.map(c=>c.name)].some(s=>s.toLowerCase().includes(query)))continue
        const b=chosen(btn('role-'+key,null,()=>{
          role=key
          device=(machines.find(c=>c.name.toLowerCase().includes(query))||machines[0])?.id
          main.scrollTop=0;render()
        },'person'),key===role)
        const count=machines.filter(c=>!model.excluded.includes(c.id)).length
        b.append(avatar(a.avatar),caption(a.name,machines.length+' 台电脑'+
          (count<machines.length?' · '+(count?count+' 台入场':'本场未载入'):'')))
        if(key===role)b.append(icon('next',15))
        items.append(b)
      }
    }else{
      for(const p of list){
        if(!p.label.toLowerCase().includes(query))continue
        const b=chosen(btn('root-'+p.id,null,()=>{point=p.id;render()},'person'),p.id===entry(point)?.base)
        b.append(stamp('film'),caption(p.label,date(p).slice(0,16)))
        items.append(b)
      }
    }
    if(!items.childElementCount)items.append(el('p','empty muted',query?'没有匹配项':'尚未保存拍摄起点'))
    summary.replaceChildren(icon('disk',16),isCast?actors.length+' 个角色 · '+pcs.length+' 台电脑':model.points.length+' 个存档 · 仅保存在本机')
  }
  function home(body){
    const a=model.roles[role],pcs=Object.values(model.computers).filter(pc=>pc.role===role)
    const header=el('div','roster'),tools=el('div','row')
    tools.append(lock(btn('editRole','编辑资料',()=>actorForm('editRole'),'ghost','edit')),
      lock(btn('duplicateRole','复制角色',()=>actorForm('duplicateRole'),'ghost','copy')),
      lock(btn('addDevice','添加电脑',()=>pcForm(),'outline','plus')))
    header.append(avatar(a.avatar),caption(a.name,'名下有 '+pcs.length+' 台电脑','h1'),tools)
    body.append(header)
    if(!pcs.length){
      body.append(el('p','muted','请先添加一台电脑'));return
    }
    const tabs=el('div','device-tabs')
    const pc=pcs.find(c=>c.id===device)||pcs[0];device=pc.id
    for(const c of pcs)tabs.append(chosen(btn('device-'+c.id,c.name,()=>{device=c.id;render()},'','computer'),c===pc))
    const wrap=el('div','device'),left=el('section'),right=el('section'),wall=el('div','wall')
    const defaults={light:'light.jpg',dark:'dark.jpg',bliss:'bliss.jpg'}
    const preset=pc.wallpaper==='system'?(pc.os==='xp'?'bliss':pc.theme):pc.wallpaper
    const captionBox=el('div','wall-caption')
    if(Object.hasOwn(defaults,preset))wall.style.backgroundImage='url('+defaults[preset]+')'
    else if(/^#[\da-f]{6}$/i.test(preset))wall.style.backgroundColor=preset
    else wall.style.backgroundImage='url("/wallpaper/'+encodeURIComponent(pc.id)+'"),linear-gradient(125deg,#222f4f,#3f5159)'
    captionBox.append(el('strong','cut',pc.name),el('span','',osName(pc.os)))
    wall.append(captionBox,el('span','wall-state',pc.saved?'已保存布置':'初始配置'))
    const note=el('div','row preview-note')
    note.append(el('span','cut',Object.hasOwn(defaults,preset)||preset.startsWith('#')?'桌面壁纸预览':preset==='photo'?'自定义壁纸 · 本机副本':'自定义壁纸 · '+preset),
      el('span','',pc.hidden?'隐藏了 '+pc.hidden+' 个快捷方式':'显示全部快捷方式'))
    left.append(wall,note)
    const h=el('div','box-head')
    h.append(el('h2','','电脑设置'),lock(btn('editDevice','编辑',()=>pcForm(pc),'','edit')))
    const dl=el('dl'),target=model.computers[pc.remoteTarget]
    info(dl,'person','登录用户',pc.user)
    info(dl,'moon','主题',pc.os==='xp'?'XP 经典':pc.theme==='dark'?'深色':'浅色')
    info(dl,'quiet','通知',pc.quiet?'免打扰':'开启')
    info(dl,'network','首选远程',target?model.roles[target.role].name+' · '+target.name:'自动选择')
    for(const channel of ['wechat','qq'])relations.row(dl,model,pc,channel)
    const live=model.live
    const excluded=model.excluded.includes(device)
    const enter=btn('launch',live?.point?'拍摄副本使用独立配置':excluded?'选择本场电脑':
      live?.device===pc.id?'返回桌面':live?'切换到这台电脑':'进入桌面',
      ()=>excluded?lineup():run(live?'focus':'launch',{device}),'primary large')
    enter.append(icon('arrow',18))
    enter.disabled=!!live?.point||!!live&&excluded
    right.append(h,dl,enter)
    wrap.append(left,right);body.append(tabs,wrap)
    const hint=el('div','hint')
    hint.append(stamp('film'),caption('拍摄起点',live?.point?'当前拍摄使用独立副本，复位不会改变角色布置。':
      '进入桌面布置场景，按 F7 返回后保存起点。每次拍摄都会使用独立副本。'),
      btn('viewShots','查看存档',()=>showTab('shots'),'ghost','next'))
    body.append(hint)
  }
function shots(body){
    const current=entry(point)||model.points.at(-1)
    if(!current){
      const empty=el('div','empty')
      empty.append(stamp('film'),el('h2','','还没有拍摄起点'),
        el('p','muted','进入角色桌面，布置好场景后按 F7 返回。保存起点时，所有电脑的文件、聊天和窗口会一起保留。'),
        model.live?btn('firstBase','保存拍摄起点',()=>pointForm('base'),'primary','save'):
          btn('backCast','选择角色',()=>showTab('cast'),'primary','people'))
      body.append(empty)
      return
    }
    point=current.id
    const base=entry(current.base),all=model.points.filter(p=>p.base===base.id)
    const header=el('div','roster')
    header.append(stamp('film'),caption(base.label,base.count+' 台电脑 · '+new Set(all.map(p=>p.branch)).size+' 条分支 · '+all.length+' 个存档','h1'))
    const layout=el('div','shot-grid'),list=el('section'),detail=el('section','shot-detail')
    const kind={base:'拍摄起点',fork:'分支起始',progress:'剧情进度'}
    for(const p of [...all].reverse()){
      const row=chosen(btn('shot-'+p.id,null,()=>{point=p.id;render()},'shot-row'),point===p.id)
      row.append(el('i','mark'),caption(p.label,date(p)+' · '+p.group),
        el('span','chip',p.id===model.live?.point?'拍摄中':kind[p.kind]))
      list.append(row)
    }
    const dl=el('dl')
    info(dl,'branch','分支',current.group)
    if(current.parent)info(dl,'film','来自',entry(current.parent)?.label)
    info(dl,'computer','当前电脑',current.computer)
    info(dl,'clock','保存时间',date(current))
    const opened=current.id===model.live?.point
    const start=btn('openPoint',opened?'恢复此存档':current.kind==='base'?'从起点拍摄':'从这里继续',
      ()=>run('openPoint',{point}),'primary large','start')
    detail.append(el('h2','',current.label),dl,start,
      btn('forkPoint','由此新建分支',()=>pointForm('forkPoint'),'outline large','branch'),
      el('p','muted','原存档始终保留。切换和复位前会自动保存当前拍摄进度。'))
    const file=el('details','point-path')
    file.append(el('summary','','用于脚本录制'))
    const path=el('input')
    path.readOnly=true;path.value=model.takesPath+'\\'+current.id+'.json'
    path.setAttribute('aria-label','拍摄存档路径');path.onclick=()=>path.select()
    file.append(path,el('p','muted','点击选中路径，配合 studio.py 的 --from-point 参数使用。'))
    detail.append(file)
    layout.append(list,detail);body.append(header,layout)
  }
  function lineup(){
    modal('选择本场电脑')
    form.append(el('p','','只载入勾选的电脑。未入场的联系人仍可收信，保存布置后，等对方入场联网再送达。'))
    const list=el('div','lineup'),all=Object.values(model.computers)
    const controls=el('div','row')
    const count=el('span','grow muted')
    const inputs=()=>[...list.querySelectorAll('input')]
    function update(){count.textContent='已选 '+inputs().filter(n=>n.checked).length+' / '+all.length+' 台'}
    function mark(value){for(const n of inputs())n.checked=value;update()}
    controls.append(count,btn('allDevices','全选',()=>mark(true),'ghost'),
      btn('clearDevices','清空',()=>mark(false),'ghost'))
    form.append(controls,list)
    for(const c of all){
      const who=model.roles[c.role],label=el('label','row')
      const n=el('input');n.type='checkbox';n.value=c.id;n.checked=!model.excluded.includes(c.id)
      n.onchange=update
      label.append(avatar(who.avatar),caption(who.name+' · '+c.name,osName(c.os)),n)
      list.append(label)
    }
    update()
    submit('保存选择',()=>run('lineup',{computers:inputs().filter(n=>n.checked).map(n=>n.value)}))
  }
  function render(){
    const toggle=btn('lineup','本场电脑 · '+(Object.keys(model.computers).length-model.excluded.length),
      lineup,'ghost','computer')
    $('topTools').replaceChildren(lock(toggle),btn('help','快捷键',help,'ghost','key'))
    $('nav').replaceChildren(
      chosen(btn('tabCast','角色与电脑',()=>showTab('cast'),'','people'),tab==='cast'),
      chosen(btn('tabShots','拍摄存档',()=>showTab('shots'),'','film'),tab==='shots'),
      chosen(btn('tabRetake',bench?'导演台':'局部重录',()=>showTab('retake'),'','reset'),tab==='retake'))
    if(bench){
      $('nav').prepend(chosen(btn('tabDesk','工作台',()=>showTab('workbench'),'','computer'),tab==='workbench'))
      bench.render()
    }
    if(model.retaking){
      for(const b of document.querySelectorAll('#nav button,#topTools button'))b.disabled=true
    }
    if(tab==='workbench'){
      $('live').hidden=true;main.replaceChildren();return
    }
    liveBar();sidebar()
    if(model.retaking)for(const b of document.querySelectorAll('aside button'))b.disabled=true
    const body=el('div','content')
    main.replaceChildren(body)
    if(tab==='cast')home(body)
    else if(tab==='retake')retakes.render(model,body)
    else shots(body)
  }
  function input(parent,key,label,value='',required=true,placeholder=''){
    const field=el('label','',label),n=el('input')
    n.name=key;n.maxLength=60;n.required=required;n.value=value;n.placeholder=placeholder
    field.append(n);parent.append(field);return n
  }
  function select(parent,key,label,value,options){
    const field=el('label','',label),n=el('select')
    n.name=key
    for(const [code,text] of options)n.add(new Option(text,code))
    n.value=value
    field.append(n);parent.append(field);return n
  }
  function modal(heading){
    const head=el('div','box-head')
    const close=btn('dismiss',null,()=>dialog.close(),'iconBtn','close')
    close.setAttribute('aria-label','关闭')
    head.append(el('h2','',heading),close)
    form.replaceChildren(head);form.onsubmit=null;form.oninput=null;delete form.dataset.add
    dialog.setAttribute('aria-label',heading)
  }
  function submit(label,fn){
    const foot=el('div','foot')
    const save=el('button','primary',label)
    save.type='submit';save.dataset.action='confirm'
    foot.append(btn('cancel','取消',()=>dialog.close(),'outline'),save)
    form.append(foot)
    form.onsubmit=async e=>{
      e.preventDefault()
      const data=Object.fromEntries(new FormData(form))
      const file=form.querySelector('input[type=file]')?.files[0]
      if(file&&data.wallpaper==='photo'){
        save.disabled=true
        try{
          const reader=new FileReader()
          const value=await new Promise((resolve,reject)=>{
            reader.onload=()=>resolve(reader.result)
            reader.onerror=reject;reader.readAsDataURL(file)
          })
          const image=new Image();image.src=value
          await image.decode()
          data.photo=value.split(',')[1]
        }catch{
          form.querySelector('.formError')?.remove()
          foot.before(el('p','formError','图片无法读取，请选择有效的 PNG、JPEG 或 WebP 文件。'))
          return
        }finally{save.disabled=false}
      }
      fn(data)
    }
    dialog.showModal()
    const n=form.querySelector('input,select')
    if(n){n.focus();n.select?.()}
  }
  function deviceFields(parent,pc){
    const os=pc?.os||'w11',current=pc?.wallpaper||'system'
    const count=Object.values(model.computers).filter(c=>c.role===role).length
    input(parent,'pcName','电脑名称',pc?.name||(parent.dataset.add?'电脑 '+(count+1):'主电脑'))
    const row=el('div','row')
    const system=select(row,'os','系统',os,[['w11','Windows 11'],['xp','Windows XP']])
    const theme=select(row,'theme','主题',pc?.theme||'dark',[['dark','深色'],['light','浅色']])
    system.disabled=!!pc
    parent.append(row)
    const walls=[['system','跟随系统'],['dark','Win11 深色'],['light','Win11 浅色'],['bliss','XP 草地'],
      ...Object.entries(model.xpWalls||{}),['color','纯色'],['photo','本机图片…']]
    const custom=current.startsWith('#')
    if(!custom&&!walls.some(([key])=>key===current))walls.push([current,'保留当前图片'])
    const wp=select(parent,'wallpaper','桌面壁纸',custom?'color':current,walls)
    const color=input(parent,'color','选择颜色',custom?current:'#334c73')
    color.type='color'
    const photo=el('label','photo',current==='photo'?'更换图片（留空保留原图）':'选择图片')
    const file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp'
    photo.append(file,el('small','','会将图片复制到本机角色库。'))
    parent.append(photo)
    wp.onchange=()=>{
      color.parentNode.hidden=wp.value!=='color'
      photo.hidden=wp.value!=='photo'
      file.required=!photo.hidden&&current!=='photo'
    }
    wp.onchange()
    const edition=select(parent,'qqVersion','QQ 界面',pc?.qqVersion||'auto',
      [['auto','按剧情年份（未设年份用经典版）'],['2006','经典版 · QQ 2006'],['2008','QQ 2008']])
    system.onchange=()=>{
      theme.parentNode.hidden=system.value==='xp'
      edition.parentNode.hidden=system.value!=='xp'
    }
    system.onchange()
    const quiet=el('input');quiet.type='checkbox';quiet.name='quiet';quiet.checked=!!pc?.quiet
    const q=el('label','check');q.append(quiet,'开启免打扰');parent.append(q)
    if(pc){
      const other=Object.values(model.computers).filter(c=>c.id!==pc.id)
      select(parent,'remoteTarget','首选远程电脑',pc.remoteTarget,[['','自动选择'],
        ...other.map(c=>[c.id,model.roles[c.role].name+' · '+c.name])])
      parent.append(el('p','','已创建的电脑保留原系统和登录目录。需要其他系统时可添加电脑。'))
    }else{
      const advanced=el('details')
      advanced.append(el('summary','','登录用户与虚拟账号（可选）'))
      input(advanced,'user','电脑登录用户','',false,'默认使用角色名')
      for(const [id,label] of [['wechatId','微信编号'],['qqId','QQ 编号']]){
        const account=input(advanced,id,label,'',false,'留空自动分配')
        account.pattern='[A-Za-z0-9_\\-]+'
        account.title='请使用字母、数字、下划线或短横线'
      }
      advanced.append(el('p','','每台电脑使用独立的模拟账号，不会登录真实服务。'))
      parent.append(advanced)
    }
  }
  function pcValues(data){
    return {name:data.pcName,os:data.os,user:data.user,theme:data.theme,quiet:data.quiet==='on',
      wallpaper:data.wallpaper==='color'?data.color:data.wallpaper,remoteTarget:data.remoteTarget,
      qqId:data.qqId,wechatId:data.wechatId,photo:data.photo,qqVersion:data.qqVersion}
  }
  function actorForm(op){
    const current=model.roles[role],edit=op==='editRole',copy=op==='duplicateRole'
    let selected=edit?current.avatar:(Object.keys(model.roles).length)%9
    modal(edit?'编辑角色资料':copy?'复制角色':'新建角色')
    input(form,'name','角色名称',edit?current.name:copy?current.name+' 副本':'',true,'输入角色名称')
    const group=el('div','avatars')
    for(let i=0;i<9;i++){
      const b=btn('avatar-'+i,null,()=>{
        selected=i
        for(const n of group.children)n.setAttribute('aria-pressed',String(n===b))
      })
      b.append(avatar(i));b.setAttribute('aria-label','头像 '+(i+1));b.setAttribute('aria-pressed',String(i===selected))
      group.append(b)
    }
    form.append(group)
    if(edit||copy){
      const help=el('p','',edit?'角色名用于显示。现有电脑的用户文件夹保持原名。':
        '复制名下所有电脑、内置壁纸和快捷方式布局。副本使用新账号，文件、聊天和自定义图片仍留在原角色。')
      help.style.marginTop='14px';form.append(help)
    }else deviceFields(form)
    submit(edit?'保存资料':copy?'创建副本':'创建角色',data=>run(op,{role,name:data.name,avatar:selected,
      computer:op==='createRole'?pcValues(data):undefined}))
  }
  function pcForm(pc){
    modal(pc?'编辑电脑':'为 '+model.roles[role].name+' 添加电脑')
    if(!pc)form.dataset.add='true'
    deviceFields(form,pc)
    submit(pc?'保存设置':'添加电脑',data=>run(pc?'editDevice':'addDevice',{role,device:pc?.id,...pcValues(data)}))
  }
  function transfers(op,proceed){
    const rows=model.live.transfers||[]
    modal(rows.length?'本场待传输 · '+rows.length:'本场待传输')
    const list=el('div','transfer-list')
    for(const row of rows){
      const item=el('div','transfer-row')
      const file=row.bytes!=null
      const type=row.channel==='qq'?'QQ':'微信'
      item.append(icon(file?'folder':'chat',18),caption(type+' · '+row.from+' → '+row.to,
        row.text+(file?' · '+(row.bytes<1024?row.bytes+' B':Math.ceil(row.bytes/1024)+' KB'):'')),
        el('small','',row.reason))
      list.append(item)
    }
    if(rows.length){
      form.append(list,el('p','',model.live.point?
        '未送达的消息和附件会随拍摄进度保存，仅在这个副本中继续传输。':
        '保存后会保留未送达的消息和附件，相关电脑入场并联网后继续传输。'))
    }
    const disconnect=!!model.live.remotePending&&(op==='finish'||op==='exit')
    if(model.live.remotePending)form.append(el('p','formError',disconnect?
      '断开共享会取消尚未完成的远程拖放和剪贴板传输。':
      '远程共享传输仅在当前连接中有效，无法随存档恢复。'))
    else if(!rows.length)form.append(el('p','','消息和附件均已送达。'))
    if(proceed){
      const label=({finish:'保存并结束',exit:'保存并退出'})[op]||'保存布置'
      submit(disconnect?'断开共享，'+label:label,()=>proceed(disconnect))
      form.querySelector('[data-action=cancel]').textContent='返回等待'
    }else{
      submit('返回',()=>dialog.close())
      form.querySelector('[data-action=cancel]').replaceWith(btn('refreshTransfers','刷新',()=>run('transfers'),'outline','reset'))
    }
  }
  function pointForm(op){
    const fork=op.startsWith('fork'),base=op==='base'
    modal(base?'保存拍摄起点':fork?'新建分支':'保存拍摄进度')
    input(form,'label',fork?'分支名称':'存档名称','',true,base?'例如 第一幕 · 开场':fork?'例如 提前回信':'例如 收到文件后')
    if(model.live?.transfers?.length&&op!=='forkPoint')
      form.append(el('p','',model.live.transfers.length+' 条待传输消息或附件将随存档一起保存。'))
    form.append(el('p','',base?'一起保存所有电脑当前的窗口、文件和会话。保存后自动进入独立拍摄副本。':
      fork?'新分支从'+(op==='forkLive'?'拍摄现场':'选中的存档')+'开始，原来的存档会保留。':'每次保存都会新增一个可独立恢复的进度。'))
    submit(base?'保存并开始拍摄':fork?'创建分支':'保存进度',data=>run(op,{label:data.label,point}))
  }
  function help(){
    modal('桌面快捷键')
    const dl=el('dl')
    const keys=[['F7','回到角色管理器'],['F8','布置时保存电脑，拍摄时保存进度'],
      ['F9','轮换切换电脑'],['F10','开始或停止录制']]
    if(!bench)keys.push(['F11','切换全屏'])
    for(const [key,note] of keys){
      const line=el('div')
      line.append(el('kbd','',key),el('dd','',note));dl.append(line)
    }
    form.append(dl,el('p','','局部重录期间，F7 取消接管，F10 结束并保存。只录虚拟桌面，控制面板和倒计时不会出现在视频里。'))
    if(bench)form.append(el('p','account-help','点击中间画面后可用这些快捷键。点击画面下方的「放大画面」隐藏两侧面板。'))
    dialog.showModal()
  }
  window.castProcessing=text=>{
    $('operation').textContent=text;$('working').hidden=false
  }
  window.castRender=next=>{
    model=next;busy=false;$('working').hidden=true
    if(next.error){
      if(submitted){
        form.querySelector('.formError')?.remove()
        form.querySelector('.foot').before(el('p','formError',next.error))
        dialog.showModal();form.querySelector('.formError').scrollIntoView({block:'nearest'})
      }else{
        if(next.tab==='retake'){tab='retake';render()}
        message(next.error,true)
      }
      submitted=false
      return
    }
    submitted=false
    if(next.tab&&tab!==next.tab){tab=next.tab;search.value=''}
    if(next.role)search.value=''
    const chosen=next.device&&model.computers[next.device]
    role=next.role||chosen?.role||(model.roles[role]?role:Object.keys(model.roles)[0])
    device=chosen?.id||device
    point=next.point||point||model.points.at(-1)?.id
    render()
    if(next.showTransfers)transfers()
    if(model.exchangePreview)relations.preview(model,model.exchangePreview)
    if(next.message)message(next.message)
  }
  $('searchBar').prepend(icon('search',15))
  search.oninput=sidebar
  form.addEventListener('invalid',event=>{const d=event.target.closest('details');if(d)d.open=true},true)
})()
