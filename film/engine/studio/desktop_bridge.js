// Bind real app controls to the same names in both desktop backends.
(() => {
  const xp = !!document.querySelector('#work-space')
  const $ = (s,root=document) => root.querySelector(s)
  const all = s => [...document.querySelectorAll(s)]
  const bind = (el,key) => {
    if(el && el.dataset.control!==key) el.dataset.control=key
  }
  const zh = new Map(Object.entries({
    'My Computer':'我的电脑','Recycle Bin':'回收站','Notepad':'记事本',
    'File':'文件','Edit':'编辑','View':'查看','Format':'格式','Help':'帮助',
    'Favorites':'收藏','Tools':'工具','Back':'后退','Search':'搜索','Folders':'文件夹',
    'Address':'地址','System Tasks':'系统任务','Other Places':'其它位置','Details':'详细信息',
    'View System Information':'查看系统信息','Add or remove programs':'添加或删除程序',
    'Change a setting':'更改一个设置','My Pictures':'图片收藏','My Music':'我的音乐',
    'My Network Places':'网上邻居','My Documents':'我的文档','Control Panel':'控制面板',
    'Hard Disk Drives':'硬盘驱动器','Devices with Removable Storage':'有可移动存储的设备',
    'Files Stored on This Computer':'在这台计算机上存储的文件','Shared Documents':'共享文档'
  }))
  function translate(root){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
    for(let n=walker.nextNode();n;n=walker.nextNode()){
      const key=n.data.trim()
      if(zh.has(key)&&!n.parentElement.closest('textarea,script,style,[contenteditable],.zf-desk'))
        n.data=n.data.replace(key,zh.get(key))
    }
  }
  function refresh(){
    if(xp){
      bind($('#start-menu-btn'),'task.start')
      for(const win of all('.window[program-id]')){
        const bar=$('.titlebar',win)
        if(!bar)continue
        const icon=$('img',bar)?.src.split('/').pop()
        const id=({'Notepad.png':'note','MyComputer.png':'files','Paint.png':'paint'})[icon]
          ||( $('iframe[src*="notepad"]',win)?'note':win.dataset.app||'program')
        win.dataset.app=id
        bind(bar,id+'.title')
        for(const [name,op] of Object.entries({Exit:'close',Minimize:'min',Maximize:'max',Restore:'max'}))
          bind($('img[src$="/'+name+'.png"]',bar)?.closest('button'),id+'.'+op)
        bind($('.program-tile[program-id="'+win.getAttribute('program-id')+'"]'),'task.'+id)
        bind($('iframe[src*="notepad"]',win),'note.input')
      }
    }else{
      for(const [name,id] of Object.entries({explorer:'files',notepad:'note',edge:'browser',
                                             settings:'settings',calculator:'calc'})){
        const win=$('#'+name+'App')
        if(!win)continue
        win.dataset.app=id
        bind($('.toolbar .topInfo',win),id+'.title')
        for(const [payload,op] of Object.entries({mnmz:'min',mxmz:'max',close:'close'}))
          bind($('.toolbar [data-payload="'+payload+'"]',win),id+'.'+op)
      }
      bind($('#textpad'),'note.input')
    }
  }
  refresh()
  if(xp)translate($('#desktop'))
  new MutationObserver(records=>{
    if(xp)for(const r of records)for(const n of r.addedNodes)
      if(n.nodeType===1&&n.isConnected)translate(n)
    refresh()
  }).observe(document.body,{childList:true,subtree:true})
  const visible=e=>e.checkVisibility({checkVisibilityCSS:true,checkOpacity:true})&&
    !e.closest('[data-hide=true],[data-max=false],.opacity-0')
  function snapshot(){
    refresh()
    const windows=all('[data-app].window,[data-app].floatTab').filter(visible).map(e=>{
      const {left,top,width,height}=e.getBoundingClientRect()
      return {app:e.dataset.app,box:[left,top,width,height].map(Math.round),
              z:Number(getComputedStyle(e).zIndex)||0}
    }).sort((a,b)=>b.z-a.z)
    const controls=all('[data-control]').filter(visible).filter(e=>{
      const b=e.getBoundingClientRect()
      return e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
    }).map(e=>e.dataset.control)
    const note=xp?$('iframe[src*="notepad"]')?.contentWindow?.get_content?.():$('#textpad')?.value
    return {os:xp?'xp':'w11',windows,controls,note:note??null}
  }
  const launchers=new Map(),nativeActions=new Map(),routes=new Map()
  let hidden=new Set()
  let repaint
  function register({id,name,icon,launch,order=1}){
    if(!id||!name||typeof launch!=='function'||!icon||id.startsWith('item.')||id==='grid')
      throw Error('无效的桌面入口 '+id)
    const key='desktop.'+id
    if(launchers.has(key))throw Error('桌面入口重复 '+key)
    const entry={id:key,name,icon,launch,order}
    launchers.set(key,entry)
    repaint?.()
    return ()=>{
      if(launchers.get(key)!==entry)return
      launchers.delete(key)
      repaint?.()
    }
  }
  // A replacement app owns every entry to its native shortcut. Keep the native
  // task button (and its original command name) when it is already pinned.
  function route(id,app){
    const entry=launchers.get('desktop.'+id)
    if(!entry||routes.has(id))throw Error('无法绑定桌面入口 '+id)
    const task=$('.taskbar [data-control="task.'+CSS.escape(id)+'"]')
    entry.launch=()=>desktop.apps.send(app,'launch')
    if(task)task.dataset.taskAlias='task.'+app
    routes.set(id,{app,entry,task})
    return task
  }
  document.addEventListener('click',e=>{
    const menu=e.target.closest('.startMenu,#start-menu')
    const button=e.target.closest('[data-task-alias]')
    if(!menu&&!button)return
    for(const [id,{entry,task,app}] of routes){
      if(!menu&&button!==task)continue
      if(menu){
        if(xp){
          const image=nativeActions.get(id)
          if(!image||!e.target.closest('#start-menu .group')?.querySelector('[style*="'+CSS.escape(image)+'"]'))continue
        }else if(e.target.closest('[data-action]')?.dataset.action!==nativeActions.get(id))continue
      }
      e.preventDefault();e.stopImmediatePropagation()
      if(xp)menu.classList.add('hidden')
      else document.body.click() // Let the shell dismiss Start, search and flyouts.
      if(button&&desktop.windows.front()===app)desktop.toggleWindow(app)
      else entry.launch()
      return
    }
  },true)
  const icons=Object.freeze({
    register,
    route,
    get:id=>launchers.get(id),
    hidden:()=>[...hidden],
    setHidden(ids){
      if(!Array.isArray(ids)||ids.some(v=>typeof v!=='string'))throw Error('桌面图标列表无效')
      hidden=new Set(ids);repaint?.()
    },
    entries:()=>[...launchers.values()].filter(v=>!hidden.has(v.id)).sort((a,b)=>a.order-b.order),
    onChange(fn){repaint=fn}
  })
  // Keep framework-owned launchers connected for their native event handlers.
  // Only the common grid exposes interactive controls after mounting.
  function mountIcons(grid){
    const originals=all(xp?'#work-space [fs-id]':'.dskApp').filter(el=>el.offsetWidth)
    const container=originals[0].parentElement
    const surface=container.parentElement
    const entries=[]
    const xpIds=new Map([['sWTYkZhdpSYCmXP7z6459v','files'],['jAaXPCn3ct7ufPDM1apy5x','note'],
      ['8zbKRcb6rGUW9QUoMdtUHY','paint'],['2jpDfV5KSoYMArQnHgux5S','browser']])
    for(const original of originals){
      const trigger=xp?original:$('.dskIcon',original)
      const name=original.textContent.trim()
      const fsId=original.getAttribute('fs-id')
      const id=xp?xpIds.get(fsId)||'native.'+fsId:
        name==='此电脑'?'files':name==='文件资源管理器'?'explorer':name==='回收站'?'bin':
        trigger.dataset.control?.slice(8)||'native.'+trigger.dataset.action
      delete trigger.dataset.control
      const icon=document.createElement('img')
      icon.draggable=false
      if(xp){
        const bg=getComputedStyle(original.firstElementChild).backgroundImage
        icon.src=bg.slice(5,-2)
      }else icon.src=$('img',original).src
      nativeActions.set(id,xp?icon.src.split('/').pop():trigger.dataset.action)
      entries.push({id,name,icon,launch(){
        if(xp)trigger.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,view:window,detail:2}))
        else trigger.click()
      }})
    }
    if(xp){
      const bin=$('[style*="RecycleBin"]',surface).parentElement
      bin.style.display='none'
      entries.push({id:'bin',name:'回收站'})
    }
    container.style.setProperty('display','none','important')
    surface.prepend(grid)
    return entries
  }
  window.desktop={snapshot,icons,mountIcons}
})()
