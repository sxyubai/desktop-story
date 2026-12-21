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
    桌面:'Desktop',文档:'MyDocuments',音乐:'MyMusic',图片:'MyPictures',new:'NewFolder',properties:'explorerproperties',
    copy:'Copy',paste:'Paste',delete:'Delete',back:'Back',forward:'Forward',up:'Up',go:'Go'}:
    {pc:'win/thispc',bin:'bin0',full:'bin1',drive:'win/disk-sm',folder:'win/folder',audio:'win/music',
     txt:'notepad',file:'win/docs',桌面:'win/desk',文档:'win/docs',音乐:'win/music',图片:'win/pics',
     new:'ui/new',cut:'ui/cut',copy:'ui/copy',paste:'ui/paste',rename:'ui/rename',properties:'win/info'}
  const url=id=>(xp?'/images/xp/icons/':'/img/icon/')+icons[id]+'.png'
  const kind=v=>v.drive?'drive':v.dir?special.get(v.path)||'folder':/\.(wav|mp3|flac|ogg)$/i.test(v.name)?'audio':/\.txt$/i.test(v.name)?'txt':'file'
  const type=v=>v.drive?'本地磁盘':v.dir?'文件夹':kind(v)==='audio'?'音频文件':kind(v)==='txt'?'文本文档':
    ({photo:'图片',video:'视频',reader:'文档'})[host.apps.resolve(v)]||'文件'
  function fileIcon(v,thumbnail=false){
    if(v.dir||v.original)return image(kind(v))
    const app=host.apps.resolve(v)
    if(thumbnail&&app==='photo'&&v.actualSize<12*1024*1024){
      const img=node('img','zf-thumb')
      const url=URL.createObjectURL(new Blob([fs.read(v.path)]))
      img.onload=img.onerror=()=>{
        URL.revokeObjectURL(url)
        if(!img.naturalWidth)img.replaceWith(image('file'))
      }
      img.src=url;img.draggable=false
      return img
    }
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
  function dialog(title,content,confirm){
    dismiss()
    popup?.remove()
    const el=popup=node('dialog','zf-dialog '+style)
    const head=node('div','zf-head',title)
    const close=()=>{el.close();el.remove();if(popup===el)popup=null}
    head.append(button('×','dismiss',close))
    const foot=node('div','zf-foot')
    foot.append(button('确定','ok',()=>{close();confirm?.()}))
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
  function commands(view,v){
    const many=v&&view.selection.selected().length>1
    if(many&&view.selection.selected().some(item=>item.launch))return ['refresh']
    if(many)return v.original?['undo','purge']:v.drive?['refresh']:['cut','copy','delete']
    if(v?.launch)return v.id==='desktop.bin'?['open','empty']:['open']
    if(v?.original)return ['undo','purge','properties']
    if(v)return v.drive?['open','properties']:['open',...(!v.dir?['openWith']:[]),'cut','copy','rename','delete','properties']
    if(view.path===BIN)return ['selectAll','restoreAll','empty','refresh']
    if(view.path===PC)return ['refresh']
    const ops=['paste','new','txt','selectAll','refresh']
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
    if(op==='paste')return host.clipboard.pasteAt(view.path)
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
    const hints={copy:'Ctrl+C',cut:'Ctrl+X',paste:'Ctrl+V',rename:'F2',delete:'Del',selectAll:'Ctrl+A',refresh:'F5'}
    host.menu.open(e,ops.map(op=>({
      id:op,control:'files.menu.'+op,label:labels[op],hint:hints[op],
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
    if(entry.id==='browser')entry.launch=()=>host.apps.send('web','launch')
    if(entry.id==='files'||entry.id==='explorer')entry.launch=()=>launch(PC)
    host.icons.register({...entry,order:entry.id==='files'||(!xp&&entry.id==='bin')?0:2})
  }
  function folderTarget(el,key,path,background=false){
    host.drag.target(el,key,{
      directory:()=>[PC,BIN].includes(path())?null:path(),
      hit:node=>!background||!node.closest('.window,.floatTab,.taskbar,.tsbar,[data-control],#studioMusic,#studioRemote'),
      accept(data,event){
        if(background&&data.icons&&event.type!=='paste')return !layout.auto&&'place'
        const dest=path()
        if(dest===PC||dest===BIN)return false
        const files=host.transfer.resolve(data)
        if(!files.length)return false
        const op=data.movable&&event.shiftKey?'move':'copy'
        return fs.canBatch(op,files.map(f=>f.id),dest)&&op
      },
      drop(data,effect,event){
        if(effect==='place')return layout.place(data.icons,event.clientX,event.clientY)
        fs.batch(effect,host.transfer.resolve(data).map(f=>f.id),path())
      }
    })
  }
  function setup(view,grid){
    view.selection=createSelection(view,()=>{active=view})
    view.select=view.selection.choose
    grid.dataset.control=view===desktopView?'desktop.grid':'files.grid'
    const background=view===desktopView
    folderTarget(background?$(xp?'#desktop':'.desktop'):grid,grid.dataset.control,()=>view.path,background)
    if(!background)grid.onpointerdown=e=>view.selection.box(e,grid)
    grid.oncontextmenu=e=>context(e,view,null)
    view.render=()=>{
      if(editor&&grid.contains(editor))editor=null
      const p=view.path
      const list=p===PC?fs.drives().map(v=>({...v,drive:true,name:(xp?'本地磁盘':v.name==='C'?'系统':'数据')+' ('+v.name+':)'})):
        p===BIN?fs.trash():fs.list(p)
      if(p!==PC)list.sort((a,b)=>Number(b.dir)-Number(a.dir)||(view.reverse?-1:1)*a.name.localeCompare(b.name,'zh-CN',{numeric:true}))
      const match=list.filter(v=>!view.query||v.name.toLowerCase().includes(view.query))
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
        const icon=v.id==='desktop.bin'?image(fs.trash().length?'full':'bin'):v.icon||fileIcon(v,!details)
        item.append(icon,node('span','zf-label',v.name))
        if(details)item.append(node('span','',date(v.modified)),node('span','',type(v)),node('span','',v.dir?'':size(v.size)))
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
      view.selection.refresh()
      paintCut(view)
      view.update?.(match.length)
      if(background)layout.arrange()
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
      preview.append(node('strong','',f.name))
      if(!f.original&&!f.dir&&/\.(txt|md|log|srt|csv|json)$/i.test(f.name)){
        preview.append(node('pre','',new TextDecoder().decode(fs.read(f.path).subarray(0,4096))))
      }else preview.append(fileIcon(f,true))
      preview.append(node('span','',type(f)+(f.dir?'':' · '+size(f.size))),node('small','',date(f.modified)))
      if(!f.original)preview.append(button('打开','preview.open',()=>openItem(f,view)))
    }
    view.count=n=>{
      count.textContent=view.items.size+' 个项目'+(n?'     已选择 '+n+' 项':'')
      showPreview()
    }
    main.append(side,grid,preview)
    view.preview=()=>{
      preview.hidden=!preview.hidden
      if(!preview.hidden&&pane.clientWidth<710)side.hidden=true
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
    tools.append(button('预览','preview',view.preview))
    pane.append(tools,nav,main,count)
    address.onfocus=()=>address.select()
    address.onkeydown=e=>{
      if(e.key==='Enter')attempt(()=>view.go(address.value))
      if(e.key==='Escape')address.value=view.path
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
      const caption=xp?label:label+' - 文件资源管理器'
      if(title&&title.textContent!==caption)title.textContent=caption
      for(const b of all('[data-path]',side))b.classList.toggle('zf-here',b.dataset.path===view.path)
    }
    function shortcut(label,id,path,icon){
      const b=button(label,'side.'+id,()=>view.go(path),icon)
      b.dataset.path=path
      side.append(b)
    }
    side.append(node('div','zf-caption',xp?'其它位置':'快速访问'))
    shortcut(PC,'pc',PC,'pc')
    for(const [path,label] of special)shortcut(label,label,path,label)
    side.append(node('div','zf-caption',xp?'硬盘驱动器':PC))
    for(const v of fs.drives())shortcut((xp?'本地磁盘':v.name==='C'?'系统':'数据')+' ('+v.name+':)',v.name,v.path,'drive')
    shortcut(BIN,'bin',BIN,'bin')
    pane.oncontextmenu=e=>e.preventDefault()
    pane.onmousedown=()=>{active=view}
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
    if(popup||editor||e.target.closest('input,textarea,[contenteditable]'))return
    if(e.key==='Escape')dismiss()
    if(active?.win&&(!active.win.isConnected||active.win.matches('[data-hide=true],[data-max=false]')))active=null
    if(!active)return
    const key=e.key.toLowerCase()
    if(e.altKey&&key==='p'&&active.preview){e.preventDefault();active.preview();return}
    const op=e.ctrlKey?{c:'copy',x:'cut',v:'paste',a:'selectAll'}[key]:{delete:'delete',f2:'rename',enter:'open',f5:'refresh'}[key]
    if(!op)return
    if(e.repeat&&['open','delete','paste'].includes(op))return
    e.preventDefault();e.stopImmediatePropagation()
    attempt(()=>execute(active,op))
  },true)
  host.apps.register('files',{label:'资源管理器',actions:{
    launch(){launch(PC)},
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
    reveal(data){
      const item=host.apps.lookup(data)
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
