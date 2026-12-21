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
  const type=v=>v.drive?'本地磁盘':v.dir?'文件夹':kind(v)==='audio'?'音频文件':kind(v)==='txt'?'文本文档':'文件'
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
  let popup,menu,pending,active,editor
  function attempt(fn){
    try{return fn()}catch(e){dialog('文件资源管理器',node('div','zf-error',e.message))}
  }
  function dismiss(){menu?.remove();menu=null}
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
    name.prepend(image(kind(v)))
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
  function commands(view,v){
    if(v?.original)return ['undo','purge','properties']
    if(v)return v.drive?['open','properties']:['open','cut','copy','rename','delete','properties']
    return view.path===BIN?['empty','refresh']:view.path===PC?['refresh']:['paste','new','txt','refresh']
  }
  function execute(view,op,v=view.selected){
    dismiss()
    if(op==='desktop'||op==='music')return view.go(op==='desktop'?desk:join(home,'音乐'))
    if(op==='sort'){view.reverse=!view.reverse;return view.render()}
    if(op==='view'){view.details=!view.details;return view.render()}
    if(!commands(view,v).includes(op)){
      if(commands(view,null).includes(op))v=null
      else return
    }
    if(op==='open')return openItem(v,view)
    if(op==='refresh')return view.render()
    if(op==='properties')return properties(v)
    if(op==='rename')return rename(view,v)
    if(op==='paste')return fs.paste(view.path)
    if(op==='undo')return fs.undelete(v.id)
    if(op==='purge'||op==='empty'||op==='delete'){
      const message=op==='empty'?'确定要永久删除回收站中的所有项目吗？':
        op==='purge'?'确定要永久删除“'+v.name+'”吗？':'确定要将“'+v.name+'”移入回收站吗？'
      return dialog(labels[op],node('div','zf-error',message),()=>{
        if(op==='delete')fs.delete(v.path)
        else if(op==='purge')fs.purge(v.id)
        else for(const item of fs.trash())fs.purge(item.id)
      })
    }
    if(op==='new'||op==='txt'){
      const base=op==='new'?'新建文件夹':'新建文本文档',ext=op==='new'?'':'.txt'
      let path=join(view.path,base+ext),i=2
      while(fs.exists(path))path=join(view.path,base+' ('+(i++)+')'+ext)
      const item=op==='new'?fs.mkdir(path):fs.write(path,'')
      view.select(item);rename(view,item)
      return
    }
    fs[op](v.path)
  }
  function context(e,view,v,ops=commands(view,v)){
    e.preventDefault();e.stopPropagation();dismiss()
    active=view
    const m=menu=node('div','zf-menu '+style)
    for(const op of ops)m.append(button(labels[op],'menu.'+op,()=>execute(view,op,v),op))
    document.body.append(m)
    m.style.left=Math.max(0,Math.min(e.clientX,innerWidth-m.offsetWidth-3))+'px'
    m.style.top=Math.max(0,Math.min(e.clientY,innerHeight-m.offsetHeight-3))+'px'
  }
  const views=new Map()
  const desktopView={path:desk,root:node('div','zf-desk '+style)}
  document.body.append(desktopView.root)
  const shortcuts=new Map()
  for(const {id,label,icon} of host.shortcuts){
    const tile=node('div','zf-item zf-shortcut')
    tile.dataset.control='desktop.'+id
    tile.tabIndex=0
    tile.title=label
    tile.setAttribute('role','button')
    tile.append(icon,node('span','zf-label',label))
    tile.onmousedown=()=>{desktopView.select(null);tile.focus()}
    tile.ondblclick=()=>host.apps.send(id,'launch')
    tile.onkeydown=e=>{if(e.key==='Enter'&&!e.repeat)tile.ondblclick()}
    desktopView.root.append(tile)
    shortcuts.set(id,tile)
  }
  function folderTarget(el,key,path,background=false){
    host.drag.target(el,key,{
      hit:node=>!background||!node.closest('.window,.floatTab,[fs-id],.dskApp,.taskbar,.tsbar,[data-control],#studioMusic,#studioRemote'),
      accept(data,event){
        const dest=path()
        if(data.kind!=='file'||dest===PC||dest===BIN||fs.exists(join(dest,data.name)))return false
        return data.movable&&event.shiftKey?'move':'copy'
      },
      drop(data,effect){
        const file=host.apps.lookup(data),to=join(path(),file.name)
        if(fs.exists(to))throw Error('同名文件已存在')
        if(effect==='move')fs.move(file.path,to)
        else fs.duplicate(file.path,to)
      }
    })
  }
  function setup(view,grid){
    view.items=new Map()
    view.select=v=>{
      active=view
      view.selected=v
      for(const [id,item] of view.items)item.classList.toggle('zf-selected',id===v?.id)
    }
    grid.dataset.control=view===desktopView?'desktop.grid':'files.grid'
    const background=view===desktopView
    folderTarget(background?$(xp?'#desktop':'.desktop'):grid,grid.dataset.control,()=>view.path,background)
    grid.onmousedown=e=>{if(!e.target.closest('.zf-item'))view.select(null)}
    grid.oncontextmenu=e=>context(e,view,null)
    view.render=()=>{
      if(editor&&grid.contains(editor))editor=null
      const p=view.path
      const list=p===PC?fs.drives().map(v=>({...v,drive:true,name:(xp?'本地磁盘':v.name==='C'?'系统':'数据')+' ('+v.name+':)'})):
        p===BIN?fs.trash():fs.list(p)
      if(p!==PC)list.sort((a,b)=>Number(b.dir)-Number(a.dir)||(view.reverse?-1:1)*a.name.localeCompare(b.name,'zh-CN',{numeric:true}))
      const match=list.filter(v=>!view.query||v.name.toLowerCase().includes(view.query))
      const selected=view.selected?.id
      view.selected=null
      view.items.clear()
      if(view===desktopView)grid.querySelectorAll(':scope > .zf-item:not(.zf-shortcut)').forEach(item=>item.remove())
      else grid.replaceChildren()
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
      for(const v of match){
        const item=node('div','zf-item')
        item.tabIndex=-1
        item.dataset.control=(view===desktopView?'desktop.item.':'files.item.')+(v.drive?v.path[0]:v.name)
        item.title=v.name+(v.dir?'':'\n'+size(v.size)+'\n修改时间: '+date(v.modified))
        item.append(image(kind(v)),node('span','zf-label',v.name))
        if(details)item.append(node('span','',date(v.modified)),node('span','',type(v)),node('span','',v.dir?'':size(v.size)))
        if(p!==BIN){
          if(v.dir)folderTarget(item,item.dataset.control,()=>v.path)
          else host.drag.file(item,()=>host.apps.reference(v),{movable:true})
        }
        item.onmousedown=e=>{if(e.target!==editor)view.select(v)}
        item.ondblclick=()=>attempt(()=>openItem(v,view))
        item.oncontextmenu=e=>context(e,view,v)
        grid.append(item)
        view.items.set(v.id,item)
        if(selected===v.id){view.selected=v;item.classList.add('zf-selected')}
      }
      view.update?.(match.length)
      if(view===desktopView)arrange()
    }
    view.render()
  }
  function arrange(){
    const native=all(xp?'#desktop [fs-id]':'.dskApp').filter(el=>el.offsetWidth)
    const dx=xp?86:90,dy=xp?84:90
    const rows=Math.max(1,Math.floor((innerHeight-(xp?34:52))/dy))
    const first=xp?1:2
    const tiles=[...native.slice(0,first),...shortcuts.values(),...native.slice(first),...desktopView.items.values()]
    tiles.forEach((item,i)=>{
      const custom=item.classList.contains('zf-item')
      Object.assign(item.style,{position:custom?'absolute':'fixed',margin:'0',
        left:(Math.floor(i/rows)*dx+4)+'px',top:((i%rows)*dy+6)+'px',
        width:(dx-8)+'px',height:(dy-4)+'px'})
    })
  }
  function binIcon(){
    const full=fs.trash().length>0
    const icon=xp?$('[style*="RecycleBin"]', $('#desktop')||document):$('.dskApp img[src*="/bin"]')
    if(!icon)return
    ;(xp?icon.parentElement:icon.closest('.dskApp')).dataset.control='desktop.bin'
    if(xp)icon.style.backgroundImage='url('+url(full?'full':'bin')+')'
    else icon.src=url(full?'full':'bin')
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
    const trigger=$('[data-control="desktop.files"]')
    if(!xp)trigger.click()
    else trigger.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,view:window,detail:2}))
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
    main.append(side,grid)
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
      view.path=path
      view.dirId=path===PC||path===BIN?null:fs.stat(path).id
      search.value=view.query=''
      grid.scrollTop=0
      view.render()
    }
    view.update=n=>{
      if(n!==undefined)count.textContent=n+' 个项目'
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
  addEventListener('resize',arrange)
  binIcon()
  new MutationObserver(scan).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-hide','data-max','data-app']})
  scan()
  fs.subscribe(()=>{
    binIcon()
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
    if(!menu?.contains(e.target))dismiss()
    if(!e.target.closest('.zf-pane,.zf-desk,.zf-menu,.zf-dialog')){
      active=null
      if(e.target.closest(xp?'#desktop':'.desktop')&&!e.target.closest('.window,.floatTab,[fs-id],.dskApp,[data-control]'))
        desktopView.select(null)
    }
  },true)
  // React reuses the hidden Explorer window after closing the bin.
  if(!xp)addEventListener('click',e=>{
    if(e.isTrusted&&e.target.closest('[data-control="desktop.files"],[data-control="desktop.explorer"]')){
      pending={path:PC}
      scan()
    }
  },true)
  addEventListener('dblclick',e=>{
    if(e.target.closest('[data-control="desktop.bin"]')){
      e.stopImmediatePropagation();e.preventDefault();launch(BIN)
    }
  },true)
  addEventListener('contextmenu',e=>{
    if(e.target.closest('.zf-pane,.zf-desk,.zf-menu,.zf-dialog'))return
    if(e.target.closest('[data-control="desktop.bin"]')){
      context(e,{path:BIN,render:binIcon},null,['empty']);return
    }
    if(e.target.closest('.window,.floatTab,[fs-id],.dskApp,.taskbar,[data-control],#studioMusic,#studioRemote'))return
    if(e.target.closest(xp?'#desktop':'.desktop'))context(e,desktopView,null)
  },true)
  addEventListener('keydown',e=>{
    if(popup||editor||e.target.closest('input,textarea,[contenteditable]'))return
    if(e.key==='Escape')dismiss()
    if(active?.win&&(!active.win.isConnected||active.win.matches('[data-hide=true],[data-max=false]')))active=null
    if(!active)return
    const key=e.key.toLowerCase()
    const op=e.ctrlKey?{c:'copy',x:'cut',v:'paste'}[key]:{delete:'delete',f2:'rename',enter:'open',f5:'refresh'}[key]
    if(!op)return
    e.preventDefault();e.stopImmediatePropagation()
    attempt(()=>execute(active,op))
  },true)
  host.apps.register('files',{label:'资源管理器',actions:{
    launch(){launch(PC)},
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
  host.apps.register('text',{label:'文本预览',extensions:['txt'],actions:{
    open(data){
      const v=host.apps.lookup(data)
      dialog(v.name,node('pre','zf-text',new TextDecoder().decode(fs.read(v.path))))
    }
  }})
  host.explorer=()=>[...views.values()].map(v=>({path:v.path,selected:v.selected?.name,items:[...v.items.keys()]}))
}
