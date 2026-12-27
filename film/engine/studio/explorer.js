// Both shells keep their native window, taskbar, resize handles and toolbar artwork.
({xp, demo})=>{
  const host=window.desktop, fs=host.files
  const PC=xp?'我的电脑':'此电脑', BIN='回收站', desk=fs.desktop
  const $=(sel,root=document)=>root.querySelector(sel)
  const all=(sel,root=document)=>[...root.querySelectorAll(sel)]
  const join=(a,b)=>a.replace(/\\$/,'')+'\\'+b
  const parent=p=>p.slice(0,p.lastIndexOf('\\')).replace(/^([CD]):$/,'$1:\\')
  const home=parent(desk)
  const special=new Map([[desk,'桌面'],[join(home,'文档'),'文档'],[join(home,'音乐'),'音乐'],[join(home,'图片'),'图片']])
  for(const p of special.keys())if(!fs.exists(p))fs.mkdir(p)
  if(demo){
    fs.mkdir('D:/家庭档案')
    fs.mkdir('D:/家庭档案/旧录音')
    const stamp='2008-10-23T20:17:00+08:00'
    fs.link('D:/家庭档案/旧录音/爸爸唱歌.wav','dad2008',{created:stamp,modified:stamp})
  }
  const icons=xp?{pc:'MyComputer',bin:'RecycleBinempty',full:'RecycleBinfull',drive:'LocalDisk',
    folder:'FolderClosed',audio:'GenericAudio',file:'GenericDocument',txt:'GenericTextDocument',
    cut:'Cut',rename:'Rename',photo:'Bitmap',jpg:'JPG',gif:'GIF',video:'GenericVideo',pdf:'PDF',
    zip:'Zipfolder',rar:'RAR',html:'HTML',doc:'MSWord',
    桌面:'Desktop',文档:'MyDocuments',音乐:'MyMusic',图片:'MyPictures',new:'NewFolder',properties:'explorerproperties',
    copy:'Copy',paste:'Paste',delete:'Delete',back:'Back',forward:'Forward',up:'Up',go:'Go'}:
    {pc:'win/thispc',bin:'bin0',full:'bin1',drive:'win/disk-sm',folder:'win/folder',audio:'win/music',
     txt:'notepad',file:'win/docs',桌面:'win/desk',文档:'win/docs',音乐:'win/music',图片:'win/pics',
     new:'ui/new',cut:'ui/cut',copy:'ui/copy',paste:'ui/paste',rename:'ui/rename',share:'ui/share',下载:'win/down-sm',properties:'win/info'}
  const url=id=>(xp?'/images/xp/icons/':'/img/icon/')+icons[id]+'.png'
  const kind=v=>v.drive?'drive':v.dir?special.get(v.path)||'folder':/\.(wav|mp3|flac|ogg)$/i.test(v.name)?'audio':/\.txt$/i.test(v.name)?'txt':'file'
  const type=v=>v.drive?'本地磁盘':v.dir?'文件夹':kind(v)==='audio'?'音频文件':kind(v)==='txt'?'文本文档':
    ({photo:'图片',video:'视频',reader:'文档'})[host.apps.resolve(v)]||'文件'
  const ext=name=>name.match(/\.([a-z\d]{1,12})$/i)?.[1]?.toLowerCase()
  function fileType(v){
    const id=ext(v.name)
    if(v.dir||!id)return type(v)
    return ({docx:'Microsoft Word 文档',doc:'Microsoft Word 文档',xlsx:'XLSX 工作表',pptx:'PPTX 演示文稿',
      zip:'ZIP File',mp3:'MP3 音频',m4a:'M4A 音频',txt:'文本文档'})[id]||id.toUpperCase()+' 文件'
  }
  const fileDate=t=>new Date(t).toLocaleString('zh-CN',{year:'numeric',month:'numeric',day:'numeric',
    hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  const fileSize=n=>Math.ceil(n/1024).toLocaleString('en-US')+' KB'
  // Reuse the same file-type artwork on the source row, drag ghost and attachment tray.
  function fileArt(name){
    const id=ext(name)
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox','0 0 32 32')
    svg.setAttribute('aria-hidden','true')
    svg.dataset.extension=id||''
    if(id==='blend'){
      svg.innerHTML='<path fill="#f58015" d="M15 4a1.6 1.6 0 0 1 2.3-1L27 10a10 10 0 0 1 4.5 8.4C31.5 24.6 26.3 29 20 29c-5.9 0-10.8-4-11.4-9.5l-5.4 4a2 2 0 0 1-2.4-3.2L12 12H7a1.7 1.7 0 1 1 0-3.4h13L15.8 6A1.7 1.7 0 0 1 15 4Z"/><ellipse cx="20.4" cy="18.1" rx="7.5" ry="6.5" fill="#fafafa"/><ellipse cx="20.4" cy="18.1" rx="5" ry="4.5" fill="#2367a4"/>'
      return svg
    }
    const mark=({docx:['#3375c1','W'],doc:['#3375c1','W'],pptx:['#dc542c','P'],xlsx:['#1e9660','X'],
      pdf:['#d72e4a','P'],zip:['#2175bc','Z'],jpg:['#5575a1','▧'],jpeg:['#5575a1','▧'],
      png:['#7da057','▧'],mp4:['#6d84ae','▶'],m4a:['#614755','♪'],mp3:['#614755','♪']})[id]
    if(!mark)return null
    svg.innerHTML='<path d="M9 2h14l6 6v20a2 2 0 0 1-2 2H9q-2 0-2-2V4q0-2 2-2" fill="#f5f6fa"/><path d="M23 2v7h6" fill="#abb2bf"/>'+
      '<rect x="1" y="9" width="17" height="17" rx="2" fill="'+mark[0]+'"/><text x="9.5" y="22" fill="white" font-size="13" font-family="Segoe UI" text-anchor="middle" font-weight="600">'+mark[1]+'</text>'
    return svg
  }
  host.fileArt=fileArt
  function fileIcon(v,thumbnail=false){
    if(v.dir)return image(kind(v))
    const app=v.original?null:host.apps.resolve(v)
    const format=xp&&v.name.includes('.')?({
      jpg:'jpg',jpeg:'jpg',gif:'gif',bmp:'photo',png:'photo',webp:'photo',
      mp4:'video',m4v:'video',webm:'video',avi:'video',wmv:'video',wma:'audio',
      pdf:'pdf',zip:'zip',rar:'rar',htm:'html',html:'html',doc:'doc',docx:'doc'
    })[v.name.split('.').pop().toLowerCase()]:null
    if(thumbnail&&app==='photo'&&v.actualSize<12*1024*1024){
      const img=node('img','zf-thumb')
      const url=URL.createObjectURL(new Blob([fs.read(v.path)]))
      img.onload=img.onerror=()=>{
        URL.revokeObjectURL(url)
        if(!img.naturalWidth)img.replaceWith(image(format||'file'))
      }
      img.src=url;img.draggable=false
      return img
    }
    if(format||v.original)return image(format||kind(v))
    const icon=host.icons.get('desktop.'+app)?.icon
    return icon&&kind(v)==='file'?icon.cloneNode(true):image(kind(v))
  }
  const size=n=>n<1024?n+' 字节':(n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(2)+' MB')
  const date=t=>new Date(t).toLocaleString('zh-CN',{hour12:false})
  const node=(tag,cls='',text='')=>{
    const n=document.createElement(tag)
    n.className=cls;n.textContent=text
    return n
  }
  const image=id=>{const img=node('img');img.src=url(id);img.draggable=false;return img}
  const style=xp?'zf-xp':'zf-win'
  function button(label,key,fn,icon){
    const b=node('button','zf-button',label)
    b.dataset.control='files.'+key
    if(icons[icon])b.prepend(image(icon))
    b.onclick=e=>attempt(()=>fn(e))
    return b
  }
  let popup,pending,active,editor
  function attempt(fn){
    try{return fn()}catch(e){dialog('文件资源管理器',node('div','zf-error',e.message))}
  }
  function dismiss(){host.menu.close()}
  function dialog(title,content,confirm,label='确定'){
    dismiss()
    popup?.remove()
    const el=popup=node('dialog','zf-dialog '+style)
    const head=node('div','zf-head',title)
    const close=()=>{el.close();el.remove();if(popup===el)popup=null}
    head.append(button('×','dismiss',close))
    const foot=node('div','zf-foot')
    foot.append(button(label,'ok',()=>{close();confirm?.()}))
    if(confirm)foot.append(button('取消','cancel',close))
    el.append(head,content,foot)
    el.oncancel=close
    document.body.append(el)
    el.showModal()
  }
  function properties(v){
    const body=node('div','zf-props')
    const name=node('div','zf-propname',v.name)
    name.prepend(fileIcon(v))
    body.append(name)
    const row=(k,val)=>body.append(node('span','',k),node('span','',val))
    row('类型',type(v))
    row('位置',v.original||parent(v.path)||v.path)
    if(!v.dir)row('大小',size(v.size)+' ('+v.size.toLocaleString('en-US')+' 字节)')
    else if(!v.original)row('包含',fs.list(v.path).length+' 个项目')
    row('创建时间',date(v.created))
    row('修改时间',date(v.modified))
    if(v.deleted)row('删除时间',date(v.deleted))
    dialog(v.name+' 属性',body)
  }
  function paste(view){
    const path=view.path,revision=host.clipboard.revision
    function apply(keepBoth){
      if(view.path!==path)throw Error('目标文件夹已改变，请重新粘贴')
      const result=host.clipboard.pasteAt(path,{keepBoth,revision})
      view.selection.selectResults(Array.isArray(result)?result:[result])
    }
    try{apply(false)}catch(error){
      if(error.code!=='EEXIST')throw error
      dialog('文件名冲突',node('div','zf-error',error.message+'。保留两者会自动重命名传入的同名项目。'),
        ()=>apply(true),'保留两者')
    }
  }
  function openItem(v,view){
    if(v.launch)return v.launch()
    if(v.original)return properties(v)
    if(v.dir)return view===desktopView?launch(v.path):view.go(v.path)
    return host.apps.open({path:v.path})
  }
  function rename(view,v){
    const el=view.items.get(v.id)
    if(!el||editor)return
    const input=editor=node('input','zf-rename')
    input.value=v.name;input.dataset.control='files.name'
    const label=$('.zf-label',el)
    label.replaceWith(input)
    input.focus()
    input.setSelectionRange(0,v.dir||v.name.lastIndexOf('.')<1?v.name.length:v.name.lastIndexOf('.'))
    function finish(commit){
      if(input!==editor)return
      editor=null
      input.replaceWith(label)
      if(commit&&input.value!==v.name)attempt(()=>fs.rename(v.path,input.value))
    }
    input.onblur=()=>finish(true)
    input.onkeydown=e=>{
      e.stopPropagation()
      if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();finish(e.key==='Enter')}
    }
    input.ondblclick=e=>e.stopPropagation()
  }
  const labels={desktop:'桌面',music:'音乐',open:'打开',new:'新建文件夹',txt:'新建文本文档',copy:'复制',cut:'剪切',paste:'粘贴',
    rename:'重命名',delete:'删除',undo:'还原',purge:'永久删除',empty:'清空回收站',properties:'属性',refresh:'刷新',sort:'排序',view:'查看'}
  const layoutLabels={auto:'自动排列图标',snap:'将图标与网格对齐',byName:'按名称排序',byType:'按类型排序',byDate:'按修改时间排序',reset:'恢复默认排列'}
  Object.assign(labels,layoutLabels,{openWith:'打开方式…',selectAll:'全选',restoreAll:'全部还原'})
  const historyLabel={copy:'复制',move:'移动',rename:'重命名',delete:'删除',undelete:'还原'}
  function historyCommands(){
    const {undo,redo}=fs.history(),ops=[]
    if(undo)ops.push('undoChange')
    if(redo)ops.push('redoChange')
    return ops
  }
  function commandLabel(op){
    if(op==='undoChange')return '撤销'+historyLabel[fs.history().undo]
    if(op==='redoChange')return '重做'+historyLabel[fs.history().redo]
    return labels[op]
  }
  function commands(view,v){
    const many=v&&view.selection.selected().length>1
    if(many&&view.selection.selected().some(item=>item.launch))return ['refresh']
    if(many)return v.original?['undo','purge']:v.drive?['refresh']:['cut','copy','delete']
    if(v?.launch)return v.id==='desktop.bin'?['open','empty']:['open']
    if(v?.original)return ['undo','purge','properties']
    if(v)return v.drive?['open','properties']:['open',...(host.apps.choices(v).length?['openWith']:[]),'cut','copy','rename','delete','properties']
    if(view.path===BIN)return ['selectAll','restoreAll','empty',...historyCommands(),'refresh']
    if(view.path===PC)return [...historyCommands(),'refresh']
    const ops=['paste',...historyCommands(),'new','txt','selectAll','refresh']
    if(view===desktopView)ops.push('auto','snap','byName','byType','byDate','reset')
    return ops
  }
  function execute(view,op,v=view.selected){
    dismiss()
    if(op==='desktop'||op==='music')return view.go(op==='desktop'?desk:join(home,'音乐'))
    if(op==='selectAll')return view.selection.all()
    if(op==='sort'){view.reverse=!view.reverse;return view.render()}
    if(op==='view'){view.details=!view.details;return view.render()}
    if(!commands(view,v).includes(op)){
      if(commands(view,null).includes(op))v=null
      else return
    }
    const group=v&&view.selection.has(v.id)?view.selection.selected():v?[v]:[]
    const ids=group.map(item=>item.id)
    if(op==='auto'||op==='snap')return layout.configure({[op]:!layout[op]})
    if(Object.hasOwn(layoutLabels,op))return layout.configure({sort:({byName:'name',byType:'type',byDate:'modified',reset:'default'})[op]})
    if(op==='openWith'){
      const content=node('div','zf-open-with')
      content.append(node('strong','',v.name))
      const always=node('input')
      always.type='checkbox';always.dataset.control='files.always'
      const check=node('label','','始终使用此应用打开同类文件')
      check.prepend(always)
      for(const app of host.apps.choices(v)){
        const row=button(app.label+(app.default?'  （默认）':''),'with.'+app.id,()=>{
          popup.close();popup.remove();popup=null
          host.apps.openWith({ref:host.apps.reference(v),app:app.id,always:always.checked})
        })
        content.append(row)
      }
      content.append(check)
      dialog('选择打开方式',content)
      return
    }
    if(op==='open')return openItem(v,view)
    if(op==='refresh')return view.render()
    if(op==='properties')return properties(v)
    if(op==='rename')return rename(view,v)
    if(op==='paste')return paste(view)
    if(op==='undoChange'||op==='redoChange'){
      const result=op==='undoChange'?fs.undo():fs.redo()
      view.selection.selectResults(result)
      return
    }
    if(op==='undo'||op==='restoreAll')return fs.batch('undelete',op==='undo'?ids:fs.trash().map(f=>f.id))
    if(op==='copy'||op==='cut')return host.clipboard.write(host.transfer.files(group),op==='cut')
    if(op==='purge'||op==='empty'||op==='delete'){
      const target=group.length>1?group.length+' 个项目':'“'+(v?.name||'')+'”'
      const message=op==='empty'?'确定要永久删除回收站中的所有项目吗？':
        op==='purge'?'确定要永久删除'+target+'吗？':'确定要将'+target+'移入回收站吗？'
      const affected=op==='empty'?fs.trash().map(f=>f.id):ids
      if(!affected.length)return
      return dialog(labels[op],node('div','zf-error',message),()=>fs.batch(op==='delete'?'delete':'purge',affected))
    }
    if(op==='new'||op==='txt'){
      const base=op==='new'?'新建文件夹':'新建文本文档',ext=op==='new'?'':'.txt'
      let path=join(view.path,base+ext),i=2
      while(fs.exists(path))path=join(view.path,base+' ('+(i++)+')'+ext)
      const item=op==='new'?fs.mkdir(path):fs.write(path,'')
      view.select(item);rename(view,item)
      return
    }
    throw Error('未知文件操作 '+op)
  }
  function context(e,view,v,ops=commands(view,v)){
    e.preventDefault();e.stopPropagation();dismiss()
    active=view
    const hints={copy:'Ctrl+C',cut:'Ctrl+X',paste:'Ctrl+V',undoChange:'Ctrl+Z',redoChange:'Ctrl+Y',
      rename:'F2',delete:'Del',selectAll:'Ctrl+A',refresh:'F5'}
    host.menu.open(e,ops.map(op=>({
      id:op,control:'files.menu.'+op,label:commandLabel(op),hint:hints[op],
      checked:op==='auto'||op==='snap'?layout[op]:undefined,
      disabled:op==='paste'?!host.clipboard.hasFiles():['restoreAll','empty'].includes(op)&&!fs.trash().length,
      icon:icons[op]?image(op):null,run:()=>attempt(()=>execute(view,op,v))
    })),view===desktopView?'desktop':'files',{view,item:v,selection:view.selection.selected()})
  }
  const views=new Map()
  const desktopView={path:desk,root:node('div','zf-desk '+style)}
  const layout=createIconLayout(desktopView,xp)
  host.iconLayout=layout
  const native=host.mountIcons(desktopView.root)
  const openExplorer=native.find(v=>v.id==='files').launch
  for(const entry of native){
    if(entry.id==='bin'){
      entry.icon=image('bin')
      entry.launch=()=>launch(BIN)
    }
    if(entry.id==='files'||entry.id==='explorer')entry.launch=()=>launch(PC)
    host.icons.register({...entry,order:entry.id==='files'||(!xp&&entry.id==='bin')?0:2})
  }
  function folderTarget(el,key,path,background=false){
    host.drag.target(el,key,{
      directory:()=>[PC,BIN].includes(path())?null:path(),
      hit:(node,data)=>!background||node===desktopView.root||(data?.icons&&desktopView.root.contains(node))||
        !node.closest('.window,.floatTab,.taskbar,.tsbar,[data-control],#studioMusic,#studioRemote'),
      accept(data,event){
        if(background&&data.icons&&event.type!=='paste'&&(!event.ctrlKey||!data.movable))return !layout.auto&&'place'
        const dest=path()
        if(dest===PC||dest===BIN)return false
        const files=host.transfer.resolve(data)
        if(!files.length)return false
        const op=host.transfer.directoryEffect(data,files,dest,event)
        return fs.canBatch(op,files.map(f=>f.id),dest,op==='copy'?{}:null)&&op
      },
      drop(data,effect,event){
        if(effect==='place')return layout.place(data.icons,event.clientX,event.clientY)
        fs.batch(effect,host.transfer.resolve(data).map(f=>f.id),path(),effect==='copy'?{}:null)
      }
    })
  }
  function setup(view,grid){
    view.selection=createSelection(view,()=>{active=view})
    view.select=view.selection.choose
    grid.dataset.control=view===desktopView?'desktop.grid':'files.grid'
    const background=view===desktopView
    folderTarget(background?$(xp?'#desktop':'.desktop'):grid,grid.dataset.control,()=>view.path,background)
    grid.tabIndex=-1
    grid.onpointerdown=e=>{
      if(e.clientY<grid.getBoundingClientRect().top+grid.clientHeight)view.selection.box(e,grid)
    }
    if(background)grid.addEventListener('wheel',e=>{
      if(!grid.classList.contains('zf-overflow')||e.ctrlKey||e.shiftKey||!e.deltaY||e.deltaX)return
      e.preventDefault()
      grid.scrollLeft+=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?grid.clientWidth:1)
    },{passive:false})
    grid.oncontextmenu=e=>context(e,view,null)
    view.render=()=>{
      // Keep capture targets alive while another pointer commits a file operation.
      if(host.drag.afterDrag(grid,view.render))return
      if(editor&&grid.contains(editor))editor=null
      const p=view.path
      const list=p===PC?fs.drives().map(v=>({...v,drive:true,name:(xp?'本地磁盘':v.name==='C'?'系统':'数据')+' ('+v.name+':)'})):
        p===BIN?fs.trash():fs.list(p)
      if(p!==PC)list.sort((a,b)=>Number(b.dir)-Number(a.dir)||(view.reverse?-1:1)*a.name.localeCompare(b.name,'zh-CN',{numeric:true}))
      const match=list.filter(v=>!view.query||v.name.toLowerCase().includes(view.query))
      const scrollLeft=grid.scrollLeft
      view.items.clear();view.records.clear()
      grid.replaceChildren()
      const details=view.details&&p!==PC
      grid.classList.toggle('zf-details',details)
      grid.classList.toggle('zf-drives',p===PC)
      if(details){
        const head=node('div','zf-columns')
        for(const text of ['名称','修改日期','类型','大小'])head.append(node('span','',text))
        grid.append(head)
      }
      if(p===PC)grid.append(node('div','zf-group',xp?'硬盘驱动器':'设备和驱动器 ('+list.length+')'))
      if(!match.length&&view!==desktopView)grid.append(node('div','zf-empty',view.query?'没有匹配的项目。':'此文件夹为空。'))
      for(const v of background?[...host.icons.entries(),...match]:match){
        const item=node('div','zf-item')
        item.tabIndex=background?0:-1
        item.dataset.control=v.launch?v.id:(background?'desktop.item.':'files.item.')+(v.drive?v.path[0]:v.name)
        item.title=v.name+(v.dir||v.launch?'':'\n'+size(v.size)+'\n修改时间: '+date(v.modified))
        if(background)item.setAttribute('role','button')
        const icon=v.id==='desktop.bin'?image(fs.trash().length?'full':'bin'):v.icon||
          (view.compact&&details&&!v.dir&&fileArt(v.name))||fileIcon(v,!details)
        item.append(icon,node('span','zf-label',v.name))
        if(details){
          const [dateOf,typeOf,sizeOf]=view.compact?[fileDate,fileType,fileSize]:[date,type,size]
          item.append(node('span','',dateOf(v.modified)),node('span','',typeOf(v)),node('span','',v.dir?'':sizeOf(v.size)))
        }
        view.selection.bind(item,v)
        if(p!==BIN&&!v.launch&&v.dir)folderTarget(item,item.dataset.control,()=>v.path)
        if(p!==BIN&&!v.drive)host.drag.source(item,()=>{
          if(!view.selection.has(v.id))return
          const selection=view.selection.selected()
          const data=selection.some(entry=>entry.launch)?
            {kind:'icons',name:selection.length===1?v.name:selection.length+' 个项目'}:host.transfer.files(selection,true)
          if(background)data.icons=[v.id,...selection.filter(f=>f.id!==v.id).map(f=>f.id)]
          return data
        })
        item.ondblclick=()=>attempt(()=>openItem(v,view))
        item.oncontextmenu=e=>{if(!view.selection.has(v.id))view.select(v);context(e,view,v)}
        grid.append(item)
      }
      if(background){layout.arrange();grid.scrollLeft=scrollLeft}
      view.selection.refresh()
      paintCut(view)
      view.update?.(match.length)
    }
    view.render()
  }
  function paintCut(view){
    const clip=fs.clipboard(),cut=new Set(clip?.cut?clip.ids:[])
    for(const [id,tile] of view.items)tile.classList.toggle('zf-cut',cut.has(id))
  }
  function navigate(view,path,item){
    view.go(path)
    if(item){
      view.select(item)
      view.items.get(item.id)?.scrollIntoView({block:'nearest'})
    }
  }
  function launch(path,item){
    const v=[...views.values()].find(v=>v.win.isConnected&&!v.win.matches('[data-hide=true],[data-max=false]')&&v.win.checkVisibility({checkVisibilityCSS:true}))
    if(v){
      navigate(v,path,item)
      if(host.snapshot().windows[0]?.app!=='files')$('[data-control="task.files"]')?.click()
      return
    }
    pending={path,item}
    openExplorer()
    scan()
  }
  function attach(win){
    const body=xp?$('.grow.shrink-0.relative > .absolute',win):$('.windowScreen',win)
    if(!body||body.children.length<2)return
    const view={path:pending?.path||PC,win,history:[],cursor:-1,details:xp}
    views.set(win,view)
    const pane=node('div','zf-pane '+style)
    for(const child of body.children)child.style.setProperty('display','none','important')
    body.append(pane)
    const tools=node('div','zf-tools')
    const nav=node('div','zf-nav')
    const address=node('input','zf-address')
    address.dataset.control='files.address'
    const search=node('input','zf-search')
    search.placeholder='搜索';search.dataset.control='files.search'
    const main=node('div','zf-main'),side=node('div','zf-side'),grid=node('div','zf-grid')
    const count=node('div','zf-count')
    const preview=node('aside','zf-preview')
    preview.hidden=true
    function showPreview(){
      preview.replaceChildren()
      if(preview.hidden)return
      const entries=view.selection.selected()
      if(entries.length!==1)return preview.append(node('span','',entries.length?'已选择 '+entries.length+' 项':'请选择要预览的文件'))
      const f=entries[0]
      if(view.compact&&!f.dir&&!['photo','text','reader','video','music'].includes(host.apps.resolve(f)))
        return preview.append(node('span','zf-no-preview','没有预览。'))
      preview.append(node('strong','',f.name))
      if(!f.original&&!f.dir&&/\.(txt|md|log|srt|csv|json)$/i.test(f.name)){
        preview.append(node('pre','',new TextDecoder().decode(fs.read(f.path).subarray(0,4096))))
      }else preview.append(fileIcon(f,true))
      preview.append(node('span','',type(f)+(f.dir?'':' · '+size(f.size))),node('small','',date(f.modified)))
      if(!f.original)preview.append(button('打开','preview.open',()=>openItem(f,view)))
    }
    view.count=n=>{
      const items=view.selection.selected()
      const bytes=items.reduce((total,v)=>total+v.size,0)
      const info=bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':size(bytes)
      count.textContent=view.items.size+' 个项目'+(n?view.compact?'   |   选中 '+n+' 个项目    '+(items.some(v=>v.dir)?'':info)+'   |':'     已选择 '+n+' 项':'')
      showPreview()
    }
    main.append(side,grid,preview)
    view.preview=value=>{
      preview.hidden=typeof value==='boolean'?!value:!preview.hidden
      if(!preview.hidden&&pane.clientWidth<710){view.hiddenByPreview=!side.hidden;side.hidden=true}
      else if(view.hiddenByPreview){view.hiddenByPreview=false;side.hidden=false}
      showPreview()
    }
    const back=button(xp?'后退':'←','back',()=>step(-1),xp?'back':'')
    const forward=button(xp?'':'→','forward',()=>step(1),xp?'forward':'')
    const up=button(xp?'':'↑','up',()=>view.go(parent(view.path)||PC),xp?'up':'')
    function step(n){
      const idx=view.cursor+n
      let next=idx
      while(view.history[next]){
        const path=view.history[next]
        if(path===PC||path===BIN||fs.exists(path)){
          view.go(path,false);view.cursor=next;view.update();return
        }
        next+=n
      }
    }
    view.address=address
    view.navigate=key=>{
      if(key==='ArrowUp'){if(!up.disabled)up.click()}
      else step(key==='ArrowLeft'?-1:1)
      grid.focus({preventScroll:true})
    }
    const doOp=op=>()=>execute(view,op)
    if(xp){
      const strip=node('div','zf-strip')
      for(const [label,ops] of [['文件',['open','new','txt','rename','delete','properties']],['编辑',['cut','copy','paste']],['查看',['view','sort','refresh']],['收藏',['desktop','music']],['工具',['refresh','properties']]]){
        strip.append(button(label,'tab.'+label,e=>context(e,view,view.selected,ops.filter(op=>['sort','view','desktop','music'].includes(op)||commands(view,view.selected).includes(op)||commands(view,null).includes(op)))))
      }
      const flag=node('img');flag.src='/images/ms.png';strip.append(flag)
      pane.append(strip)
      tools.append(back,forward,up,button('搜索','find',()=>{search.hidden=!search.hidden;if(!search.hidden)search.focus()}),
        button('文件夹','folders',()=>{side.hidden=!side.hidden}),button('查看','view',doOp('view')))
      for(const [i,file] of [[3,'Search'],[4,'FolderView'],[5,'FolderView-Classic']]){
        const img=node('img');img.src='/images/xp/icons/'+file+'.png';tools.children[i].prepend(img)
      }
      search.hidden=true
      nav.append(node('span','','地址'),address,button('','go',()=>view.go(address.value),'go'),search)
    }else{
      for(const op of ['new','cut','copy','paste','rename','delete','sort','view']){
        const b=button(['new','sort','view'].includes(op)?op==='new'?'新建':labels[op]:op==='delete'?'删除':'',op,doOp(op),op)
        if(op==='sort'||op==='view'){
          const img=node('img');img.src='/img/icon/ui/'+op+'.png';b.prepend(img)
        }
        b.title=labels[op];tools.append(b)
      }
      nav.append(back,forward,up,address,search)
    }
    const crumbs=node('div','zf-crumbs')
    if(!xp){
      nav.insertBefore(button('⟳','refresh',doOp('refresh')),address)
      nav.insertBefore(crumbs,address)
      crumbs.onclick=()=>address.focus()
      address.onblur=()=>{if(view.compact)address.value=view.path}
      tools.append(button('···','more',e=>context(e,view,view.selected)))
    }
    tools.append(button('预览','preview',view.preview))
    pane.append(tools,nav,main,count)
    address.onfocus=()=>address.select()
    address.onkeydown=e=>{
      if(e.isComposing)return
      if(e.key==='Enter')attempt(()=>{view.go(address.value);grid.focus({preventScroll:true})})
      if(e.key==='Escape'){address.value=view.path;grid.focus({preventScroll:true})}
    }
    search.oninput=()=>{view.query=search.value.toLowerCase();view.render()}
    view.go=(path,record=true)=>{
      if(path!==PC&&path!==BIN){
        const item=fs.stat(path)
        if(!item.dir)return openItem(item,view)
        path=item.path
      }
      if(record&&view.history[view.cursor]!==path){
        view.history.splice(++view.cursor,Infinity,path)
      }
      active=view
      view.select(null)
      view.path=path
      view.dirId=path===PC||path===BIN?null:fs.stat(path).id
      search.value=view.query=''
      grid.scrollTop=0
      view.render()
    }
    view.update=n=>{
      if(n!==undefined)view.count(view.selection.selected().length)
      address.value=view.path
      back.disabled=view.cursor<=0;forward.disabled=view.cursor>=view.history.length-1
      up.disabled=view.path===PC
      const label=view.path===BIN||view.path===PC?view.path:special.get(view.path)||view.path.split('\\').at(-1)||view.path
      const title=xp?$('.titlebar p',win):$('.appFullName',win)
      const caption=xp||view.compact?label:label+' - 文件资源管理器'
      if(title&&title.textContent!==caption)title.textContent=caption
      for(const b of all('[data-path]',side))b.classList.toggle('zf-here',b.dataset.path===view.path||
        view.compact&&b.dataset.path.length===3&&view.path.startsWith(b.dataset.path))
      if(view.compact){
        search.placeholder='在 '+label+' 中搜索'
        const parts=view.path.split('\\').filter(Boolean)
        const pc=button('','crumb.pc',e=>{e.stopPropagation();view.go(PC)},'pc')
        pc.title=PC;crumbs.replaceChildren(pc)
        parts.forEach((part,i)=>{
          const path=parts.slice(0,i+1).join('\\')+(i===0&&/^[A-Z]:$/.test(part)?'\\':'')
          const key=button(parts.length>=5&&!i?'…':part,'crumb.'+i,e=>{e.stopPropagation();view.go(path)})
          key.title=path;crumbs.append(key)
        })
      }else search.placeholder='搜索'
    }
    function shortcut(label,id,path,icon){
      const b=button(label,'side.'+id,()=>view.go(path),icon)
      b.dataset.path=path
      side.append(b)
    }
    function shortcuts(){
      side.replaceChildren()
      if(view.compact){
        shortcut('主文件夹','home',home,'folder')
        shortcut('图库','gallery',join(home,'图片'),'图片')
        side.append(node('hr'))
        for(const label of ['桌面','文档','下载','图片']){
          const path=label==='桌面'?desk:join(home,label)
          if(fs.exists(path))shortcut(label,label,path,label)
        }
        for(const [i,item] of view.pins.entries())shortcut(item.name,'pin.'+i,item.path,'folder')
        side.append(node('hr'))
        shortcut(PC,'pc',PC,'pc')
      }else{
        side.append(node('div','zf-caption',xp?'其它位置':'快速访问'))
        shortcut(PC,'pc',PC,'pc')
        for(const [path,label] of special)shortcut(label,label,path,label)
        side.append(node('div','zf-caption',xp?'硬盘驱动器':PC))
      }
      for(const v of fs.drives())shortcut((xp?'本地磁盘':v.name==='C'?'系统':'数据')+' ('+v.name+':)',v.name,v.path,'drive')
      if(view.compact)side.append(node('hr'))
      shortcut(BIN,'bin',BIN,'bin')
    }
    shortcuts()
    view.appearance=({mode,details,preview:show,bounds,pins}={})=>{
      if(xp)throw Error('紧凑视图适用于 Win11')
      if(mode&&!['compact','default'].includes(mode))throw Error('未知资源管理器视图')
      if(bounds){
        const {x,y,width,height}=bounds
        if(![x,y,width,height].every(Number.isFinite)||width<450||height<260)throw Error('请提供有效窗口位置和尺寸')
        const w=Math.min(width,innerWidth),h=Math.min(height,innerHeight-48)
        const normal={x:Math.round(Math.max(0,Math.min(x,innerWidth-w))),y:Math.round(Math.max(0,Math.min(y,innerHeight-48-h))),
          width:Math.round(w),height:Math.round(h)}
        const pref=window.shellPreferences?.get(win)
        if(pref)pref.load({normal,full:false})
        else Object.assign(win.style,{width:normal.width+'px',height:normal.height+'px',left:normal.x+'px',top:normal.y+'px'})
      }
      if(pins)view.pins=pins.map(path=>{
        const item=fs.stat(path)
        if(!item.dir)throw Error('快捷访问仅支持文件夹')
        return item
      })
      view.pins??=[]
      if(mode)view.compact=mode==='compact'
      if(details!==undefined)view.details=!!details
      win.classList.toggle('zf-compact',!!view.compact)
      shortcuts()
      if(show!==undefined)view.preview(!!show)
      view.render()
      view.items.get(view.selected?.id)?.scrollIntoView({block:'nearest'})
      return view.compact?'compact':'default'
    }
    pane.oncontextmenu=e=>e.preventDefault()
    pane.onmousedown=()=>{active=view}
    pane.addEventListener('focusin',()=>{active=view})
    setup(view,grid)
    view.go(view.path)
  }
  function scan(){
    for(const [win] of views)if(!win.isConnected)views.delete(win)
    for(const win of all(xp?'.window[program-id][data-app=files]':'#explorerApp')){
      if(!views.has(win))attach(win)
      if(pending&&views.has(win)&&!win.matches('[data-hide=true],[data-max=false]')){
        const request=pending;pending=null; navigate(views.get(win),request.path,request.item)
      }
    }
  }
  setup(desktopView,desktopView.root)
  host.icons.onChange(desktopView.render)
  addEventListener('resize',layout.arrange)
  host.clipboard.subscribe(()=>{for(const view of [desktopView,...views.values()])paintCut(view)})
  new MutationObserver(scan).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-hide','data-max','data-app']})
  scan()
  fs.subscribe(({op})=>{
    if(['copy','cut','stage','clearClipboard'].includes(op))return
    desktopView.render()
    for(const view of views.values()){
      if(view.dirId){
        const path=fs.pathOf(view.dirId)
        if(!path){view.go(PC);continue}
        view.path=view.history[view.cursor]=path
      }
      view.render()
    }
  })
  addEventListener('pointerdown',e=>{
    if(!e.target.closest('.zf-pane,.zf-desk,.zf-menu,.zf-dialog')){
      active=null
      if(e.target.closest(xp?'#desktop':'.desktop')&&!e.target.closest('.window,.floatTab,[data-control]'))
        desktopView.selection.box(e,desktopView.root)
    }
  },true)
  addEventListener('contextmenu',e=>{
    if(e.target.closest('.zf-pane,.zf-desk,.zf-menu,.zf-dialog'))return
    if(e.target.closest('.window,.floatTab,.taskbar,[data-control],#studioMusic,#studioRemote'))return
    if(e.target.closest(xp?'#desktop':'.desktop'))context(e,desktopView,null)
  },true)
  addEventListener('keydown',e=>{
    if(host.machine&&!host.machine.active())return
    if(popup||editor||e.isComposing||e.defaultPrevented||document.querySelector('dialog[open],.zf-menu'))return
    if(active?.win&&(!active.win.isConnected||active.win.matches('[data-hide=true],[data-max=false]')))active=null
    if(!active)return
    if(active.win&&!host.windows.inFront(active.win))return
    const key=e.key.toLowerCase()
    const consume=()=>{e.preventDefault();e.stopImmediatePropagation()}
    if(e.target!==active.address&&e.target.closest('input,textarea,[contenteditable]'))return
    if(active.address&&e.ctrlKey&&!e.altKey&&key==='l'){
      consume();active.address.focus();active.address.select();return
    }
    if(active.navigate&&e.altKey&&!e.ctrlKey&&['ArrowUp','ArrowLeft','ArrowRight'].includes(e.key)){
      consume();active.navigate(e.key);return
    }
    if(e.target===active.address)return
    if(!e.ctrlKey&&!e.altKey&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key)){
      consume();active.selection.navigate(e.key,e);return
    }
    if(e.altKey&&key==='p'&&active.preview){e.preventDefault();active.preview();return}
    if(e.altKey)return
    const op=e.ctrlKey?(e.shiftKey?{n:'new',z:'redoChange'}:
      {c:'copy',x:'cut',v:'paste',a:'selectAll',z:'undoChange',y:'redoChange'})[key]:
      {delete:'delete',f2:'rename',enter:'open',f5:'refresh'}[key]
    if(!op)return
    if(e.repeat&&['open','delete','paste','undoChange','redoChange'].includes(op))return
    consume()
    attempt(()=>execute(active,op))
  },true)
  host.apps.register('files',{label:'资源管理器',actions:{
    launch(){launch(PC)},
    appearance(data){
      const v=[...views.values()].find(v=>v.win.checkVisibility()&&!v.win.matches('[data-hide=true],[data-max=false]'))
      if(!v)throw Error('请先打开资源管理器')
      return v.appearance(data)
    },
    preview:()=>{const v=[...views.values()].find(v=>v.win.checkVisibility()&&!v.win.matches('[data-hide=true],[data-max=false]'))
      if(!v)throw Error('请先打开资源管理器')
      v.preview()
    },
    selection:({desktop=false})=>(desktop?desktopView:active)?.selection.selected().map(v=>v.name)||[],
    layout:()=>layout.snapshot(),
    arrange:data=>layout.configure(data),
    position:({targets,x,y})=>{
      if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('无效桌面坐标')
      const ids=targets.map(key=>[...desktopView.items].find(([,item])=>item.dataset.control===key)?.[0])
      layout.place(ids,x,y)
    },
    open(data){
      const item=host.apps.lookup(data)
      if(!item.dir)throw Error('请选择目录')
      launch(item.path)
    },
    openPath({path}={}){
      const item=host.files.stat(path)
      if(item.dir)launch(item.path)
      else host.apps.open({ref:host.apps.reference(item)})
      return item.path
    },
    reveal(data){
      const item=host.apps.lookup(data)
      launch(parent(item.path),item)
      return item.path
    },
    revealPath({path}={}){
      const item=host.files.stat(path)
      launch(parent(item.path),item)
      return item.path
    }
  }})
  host.apps.register('properties',{label:'属性',actions:{
    open(data){properties(host.apps.lookup(data))}
  }})
  host.apps.register('text',{label:'文本预览',extensions:['txt','md','log','json','csv','srt'],actions:{
    open(data){
      const v=host.apps.lookup(data)
      dialog(v.name,node('pre','zf-text',new TextDecoder().decode(fs.read(v.path))))
    }
  }})
  host.reopenExplorer=path=>launch([PC,BIN].includes(path)?path:fs.stat(path).path)
  host.explorer=()=>[...views.values()].map(v=>({path:v.path,selected:v.selected?.name,items:[...v.items.keys()]}))
}
