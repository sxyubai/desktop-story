// A scriptable, offline browser. Page definitions are data, never executable documents.
(()=>{
  const host=desktop,fs=host.files,{node,button,panel,xp}=host.ui
  const icon=host.icons.get('desktop.browser')?.icon.cloneNode(true)
  if(!icon)return
  const ui=panel({id:'web',label:xp?'Internet Explorer':'Microsoft Edge',icon,nativeShortcut:'browser',
    x:125,y:42,width:960,height:590,minWidth:565,minHeight:320})
  const tabs=node('div','web-tabs'),bar=node('div','sys-tools'),input=node('input')
  const favorites=node('div','web-favorites'),page=node('section','web-page'),drawer=node('aside','web-drawer')
  drawer.hidden=true
  ui.body.append(tabs,bar,favorites,page,drawer)
  let sites=[],active=0,history=[],marks=[],downloads=[],serial=1,openPanel=''
  let models=[{id:1,cursor:0,entries:[{url:'about:blank',title:'新建标签页',scroll:0}]}]
  const tab=()=>models[active],current=()=>tab().entries[tab().cursor]
  const site=url=>sites.find(item=>item.url===url)
  const ctrl=(id,label,fn,title)=>button('web.'+id,label,fn,title)
  const back=ctrl('back','←',()=>step(-1),'后退'),forward=ctrl('forward','→',()=>step(1),'前进')
  input.dataset.control='web.address';input.placeholder='搜索或输入网址'
  input.onfocus=()=>input.select()
  input.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();go(input.value)}
    if(e.key==='Escape'){input.value=current().url;input.blur()}
  }
  const star=ctrl('favorite','☆',bookmark,'收藏此页')
  bar.append(back,forward,ctrl('refresh','↻',render,'刷新'),ctrl('home','⌂',()=>go('about:blank'),'主页'),
    input,star,ctrl('bookmarks','收藏夹',()=>side('bookmarks')),ctrl('history','历史记录',()=>side('history')),
    ctrl('downloads','下载',()=>side('downloads')))
  function configure({pages}){
    if(!Array.isArray(pages)||pages.some(p=>!p.title||typeof p.url!=='string'||!/^https?:\/\//i.test(p.url))||
      new Set(pages.map(p=>p.url)).size!==pages.length)throw Error('需要唯一的 http 或 https 页面地址和标题')
    sites=structuredClone(pages);render()
  }
  function go(value){
    const address=value.trim()
    let url=address||'about:blank'
    if(!/^(https?:\/\/|about:blank|search:)/i.test(url)){
      const match=sites.find(p=>p.url.replace(/^https?:\/\//,'')===url)
      url=match?.url||(/^[^\s/]+\.[^\s]+$/.test(url)?'https://'+url:'search:'+url)
    }
    const title=site(url)?.title||(url==='about:blank'?'新建标签页':url.startsWith('search:')?url.slice(7)+' - 搜索':url)
    tab().entries.splice(++tab().cursor,Infinity,{url,title,scroll:0})
    if(url!=='about:blank')history=[{url,title,time:new Date().toTimeString().slice(0,5)},...history].slice(0,200)
    openPanel='';render()
  }
  function step(delta){
    if(!tab().entries[tab().cursor+delta])return
    tab().cursor+=delta;openPanel='';render()
  }
  function create({url='about:blank'}={}){
    models.push({id:++serial,cursor:0,entries:[{url:'about:blank',title:'新建标签页',scroll:0}]})
    active=models.length-1
    if(url!=='about:blank')go(url)
    else{render();input.focus()}
  }
  function select(id){
    const i=models.findIndex(t=>t.id===id)
    if(i<0)throw Error('找不到标签页')
    active=i;openPanel='';render()
  }
  function close(id=tab().id){
    const i=models.findIndex(t=>t.id===id)
    if(i<0)return
    models.splice(i,1)
    if(!models.length){create();ui.close();return}
    if(i<active)active--
    active=Math.min(active,models.length-1)
    render()
  }
  function bookmark(){
    const {url,title}=current()
    if(url==='about:blank')return
    if(marks.some(p=>p.url===url))marks=marks.filter(p=>p.url!==url)
    else marks.push({url,title})
    render()
  }
  function download(index){
    if(host.network?.online===false)throw Error('网络连接已断开')
    const item=site(current().url)?.downloads?.[index]
    if(!item||!item.name||/[\\/:]/.test(item.name))throw Error('无效下载项目')
    const folder=xp?fs.desktop:fs.desktop.replace(/Desktop$/,'Downloads')
    if(!fs.exists(folder))fs.mkdir(folder)
    let path=folder+'\\'+item.name
    const dot=item.name.lastIndexOf('.'),base=dot>0?item.name.slice(0,dot):item.name,suffix=item.name.slice(base.length)
    for(let n=1;fs.exists(path);n++)path=folder+'\\'+base+' ('+n+')'+suffix
    const f=item.path?fs.duplicate(item.path,path):fs.write(path,String(item.text??''))
    const data={ref:host.apps.reference(f)}
    downloads.unshift({name:f.name,path:f.path,...data})
    host.notifications.push({title:'下载完成',message:f.name,app:'files',verb:'reveal',data,progress:100})
    side('downloads',true)
    return f.path
  }
  // Follow the original file id even if another file takes its old path.
  const downloadRows=new Map()
  function refreshDownloads(){
    for(const item of downloads){
      const path=item.ref?.machine===fs.machineId?fs.pathOf(item.ref.id):null
      item.path=path
      if(path)item.name=fs.stat(path).name
      const row=downloadRows.get(item)
      if(!row)continue
      row.open.textContent=path?item.name:item.name+'（已移除）'
      row.open.title=path||'文件已移除'
      row.open.disabled=row.reveal.disabled=!path
    }
  }
  fs.subscribe(({op})=>{
    if(openPanel==='downloads'&&!['stage','mkdir','write','link','properties'].includes(op))refreshDownloads()
  })
  function side(key,force=false){
    openPanel=force||key!==openPanel?key:''
    downloadRows.clear()
    drawer.replaceChildren();drawer.hidden=!openPanel
    if(!openPanel)return
    const head=node('header')
    head.append(node('strong','',({history:'历史记录',bookmarks:'收藏夹',downloads:'下载'})[key]),
      ctrl('dismiss','×',()=>side(key)))
    drawer.append(head)
    const rows={history,bookmarks:marks,downloads}[key]
    if(!rows.length)drawer.append(node('p','','暂无记录'))
    rows.forEach((item,i)=>{
      const row=node('div','web-row')
      const b=ctrl(key+'.'+i,item.name||item.title,()=>item.ref?host.apps.open(item):go(item.url))
      row.append(b)
      if(item.ref){
        host.drag.file(b,()=>item.ref)
        const reveal=ctrl('reveal.'+i,'位置',()=>host.apps.send('files','reveal',item))
        downloadRows.set(item,{open:b,reveal})
        row.append(reveal)
      }else if(key==='bookmarks')row.append(ctrl('remove.'+i,'×',()=>{marks.splice(i,1);render()}))
      else row.append(node('small','',item.time))
      drawer.append(row)
    })
    if(key==='downloads')refreshDownloads()
    if(rows.length)drawer.append(ctrl('clear.'+key,'清空记录',()=>{rows.length=0;render()}))
  }
  function results(query){
    const title=node('h2','',query?'搜索结果':'搜索')
    const field=node('input')
    field.dataset.control='web.search';field.placeholder='搜索';field.value=query
    field.onkeydown=e=>{if(e.key==='Enter'&&field.value.trim())go('search:'+field.value.trim())}
    page.append(title,field)
    const matches=sites.filter(p=>[p.title,p.url,p.text,...(p.keywords||[])].join(' ').toLowerCase().includes(query.toLowerCase()))
    if(!matches.length&&query)page.append(node('p','','没有找到相关结果'))
    matches.forEach((p,i)=>{
      const result=node('article')
      result.append(node('small','',p.url),ctrl('result.'+i,p.title,()=>go(p.url)),node('p','',(p.text||'').slice(0,126)))
      page.append(result)
    })
  }
  function render(){
    tabs.replaceChildren();favorites.replaceChildren()
    for(const t of models){
      const row=node('div',t===tab()?'active':'')
      row.append(ctrl('tab.'+t.id,t.entries[t.cursor].title,()=>select(t.id)),ctrl('closeTab.'+t.id,'×',()=>close(t.id)))
      tabs.append(row)
    }
    tabs.append(ctrl('new','＋',()=>create(),'新建标签页'))
    const {url,title,scroll}=current()
    back.disabled=tab().cursor===0;forward.disabled=tab().cursor===tab().entries.length-1
    input.value=url==='about:blank'?'':url.replace(/^search:/,'')
    star.textContent=marks.some(m=>m.url===url)?'★':'☆'
    marks.forEach((m,i)=>favorites.append(ctrl('mark.'+i,m.title,()=>go(m.url))))
    favorites.hidden=!marks.length
    page.replaceChildren()
    if(url==='about:blank')results('')
    else if(host.network?.online===false)page.append(node('h2','','未连接到网络'),ctrl('retry','重试',render))
    else if(url.startsWith('search:'))results(url.slice(7))
    else{
      const data=site(url)
      if(!data)page.append(node('h2','','无法访问此页面'),node('p','',url))
      else{
        page.append(node('small','',data.source||url),node('h1','',title))
        if(data.image&&fs.exists(data.image)){
          const img=node('img'),src=URL.createObjectURL(new Blob([fs.read(data.image)]))
          img.onload=img.onerror=()=>URL.revokeObjectURL(src);img.src=src;img.alt=data.title;img.draggable=false
          img.dataset.control='web.image';page.append(img)
          host.drag.file(img,()=>host.apps.reference(fs.stat(data.image)))
        }
        const text=node('div');renderReply(text,data.text||'');page.append(text)
        for(const [i,a] of (data.links||[]).entries())page.append(ctrl('link.'+i,a.title||a.url,()=>go(a.url)))
        for(const [i,a] of (data.downloads||[]).entries())page.append(ctrl('download.'+i,'↓  '+a.name,()=>download(i)))
      }
    }
    page.scrollTop=scroll
    if(openPanel)side(openPanel,true)
    else drawer.hidden=true
  }
  page.onscroll=()=>current().scroll=page.scrollTop
  ui.root.addEventListener('keydown',e=>{
    if(e.ctrlKey){
      const fn={t:()=>create(),w:()=>close(),l:()=>input.focus(),d:bookmark,h:()=>side('history'),j:()=>side('downloads')}[e.key.toLowerCase()]
      if(fn){e.preventDefault();fn()}
    }
    if(e.altKey&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
  })
  function state(){
    refreshDownloads()
    return structuredClone({tabs:models,active,marks,history,downloads,serial})
  }
  host.session.register('web',{save:()=>({...state(),sites}),load(data){
    ;({tabs:models,active,marks,history,downloads,serial,sites}=structuredClone(data))
    openPanel='';render()
  }})
  host.apps.register('web',{label:xp?'Internet Explorer':'Microsoft Edge',actions:{
    launch:ui.launch,configure,open:({url})=>{ui.launch();go(url)},newTab:data=>{ui.launch();create(data)},
    select:({id})=>select(id),closeTab:({id})=>close(id),back:()=>step(-1),forward:()=>step(1),
    bookmark,download:({index=0})=>download(index),state
  }})
  addEventListener('networkchange',render)
  render()
})()
