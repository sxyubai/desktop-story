// Win11 owns theme selection. Let its existing action update settings, wallpaper and taskbar.
(()=>{
  const host=desktop
  if(host.ui.xp)return
  const current=()=>document.body.dataset.theme
  const toggle=document.querySelector('.sidePane [data-action="changeTheme"]')
  if(toggle){
    toggle.dataset.control='theme.toggle'
    // The bundled wallpaper reducer reads numeric presets back from localStorage.
    // Only switch the two built-in wallpapers. Keep manually selected backgrounds.
    toggle.addEventListener('click',()=>{
      const key=localStorage.getItem('wps')
      if(key==='0'||key==='1')localStorage.setItem('wps',current()==='dark'?'0':'1')
    },true)
  }
  function set(mode){
    if(!['light','dark'].includes(mode))throw Error('请选择 light 或 dark')
    if(current()!==mode){
      toggle?.click()
      if(current()!==mode)throw Error('无法切换系统主题')
    }
    return current()
  }
  function apply(){
    const theme=current()
    document.body.style.colorScheme=theme
    const frame=document.querySelector('iframe[name=story]')
    const story=frame.contentDocument
    frame.style.colorScheme=theme
    story.documentElement.style.colorScheme=theme
    story.body.dataset.desktopTheme=theme
    for(const doc of [story,document]){
      for(const n of doc.querySelectorAll('[data-picker]'))n.dataset.scheme=theme
    }
    dispatchEvent(new CustomEvent('desktoptheme',{detail:theme}))
  }
  new MutationObserver(apply).observe(document.body,{attributes:true,attributeFilter:['data-theme']})
  apply()
  host.theme=Object.freeze({current,set})
  host.session.register('theme',{save:current,load:set})
  host.menu.register('desktop',({item})=>item?[]:[
    {separator:true},
    {id:'theme',label:current()==='dark'?'切换到浅色主题':'切换到深色主题',
     run:()=>set(current()==='dark'?'light':'dark')}
  ])
  // Arrange the live buttons, including app windows registered after boot.
  let bar={align:'left',order:[]}
  const strip=document.querySelector('.tsbar')
  function arrange(){
    if(!strip)return
    for(const child of [...strip.children,...host.taskGroup.children]){
      const btn=child.matches('[data-control]')?child:child.querySelector('[data-control]')
      const name=bar.order.includes(btn?.dataset.taskAlias)?btn.dataset.taskAlias:btn?.dataset.control
      const index=child===host.taskGroup?-1:bar.order.indexOf(name)
      child.style.order=bar.order.length?String(index<0?bar.order.length:index):''
    }
  }
  function taskbar({align='left',order=[]}={}){
    if(!['left','center'].includes(align)||!Array.isArray(order)||order.some(k=>typeof k!=='string'))
      throw Error('请提供任务栏位置和按钮名称')
    bar={align,order:[...order]}
    document.body.dataset.taskAlign=align
    host.taskGroup.style.display=order.length?'contents':'flex'
    arrange()
    return bar
  }
  if(strip)new MutationObserver(arrange).observe(strip,{childList:true,subtree:true})
  host.session.register('taskbar',{save:()=>bar,load:taskbar})
  host.apps.register('theme',{label:'个性化',actions:{state:current,set:({mode})=>set(mode),taskbar}})
})()
