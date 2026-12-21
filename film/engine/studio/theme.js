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
    const story=document.querySelector('iframe[name=story]').contentDocument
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
  host.apps.register('theme',{label:'个性化',actions:{state:current,set:({mode})=>set(mode)}})
})()
