({saved,shoot}) => {
  window.shellPreferences=new WeakMap()
  const bind=(win,initial,preference)=>{
    const task=document.querySelector('.taskbar')
    const visible=()=>win.dataset.hide==='false'&&win.dataset.max!=='false'
    const work=()=>({w:innerWidth,h:Math.round(task.getBoundingClientRect().top)||innerHeight-48})
    let normal=preference?.normal||initial
    let full=!!preference?.full
    const preferenceApi={
      save:()=>({normal:{...normal},full}),
      load:data=>{
        if(!['x','y','width','height'].every(k=>Number.isInteger(data.normal?.[k]))||
           data.normal.width<1||data.normal.height<1)throw Error('记事本窗口尺寸无效')
        normal={...data.normal};full=!!data.full
        if(visible()&&!full)restore()
      }
    }
    window.shellPreferences.set(win,preferenceApi)
    if(win.id==='notepadApp')window.notePreference=preferenceApi
    const restore=()=>{
      const {w,h}=work()
      const width=Math.min(w,normal.width),height=Math.min(h,normal.height)
      Object.assign(win.style,{
        left:Math.max(0,Math.min(normal.x,w-width))+'px',
        top:Math.max(0,Math.min(normal.y,h-height))+'px',
        width:width+'px',height:height+'px'
      })
    }
    function remember(){
      if(!visible()||win.dataset.size==='full')return
      normal={x:win.offsetLeft,y:win.offsetTop,width:win.offsetWidth,height:win.offsetHeight}
    }
    let hidden=true,manualToggle=false
    win.addEventListener('click',e=>{
      if(e.target.closest('[data-payload="mxmz"]')){
        // A restored shooting layout can override the launch-time size without a mouseup.
        if(win.dataset.size!=='full'&&!hidden)remember()
        manualToggle=true
      }
    },true)
    new MutationObserver(()=>{
      if(win.dataset.hide==='true'){
        if(!hidden&&!shoot&&win.id==='notepadApp')window.saveNoteBounds?.({normal,full})
        hidden=true
        return
      }
      if(!visible())return
      const opening=hidden
      hidden=false
      const size=win.dataset.size
      const toggle=manualToggle
      manualToggle=false
      if(!toggle && (opening||size==='full') && (size==='full')!==full){
        // Keep the shell's maximize button and resize handles in sync.
        win.querySelector('.toolbar [data-payload="mxmz"]').click()
        return
      }
      full=size==='full'
      if(full)for(const key of ['width','height','left','top'])win.style.removeProperty(key)
      else if(opening||size==='mini')restore()
      else if(size==='cstm')remember()
    }).observe(win,{attributes:true,attributeFilter:['data-hide','data-size','data-max']})
    document.addEventListener('mouseup',e=>{
      if(win.classList.contains('notrans'))remember()
    },true)
    addEventListener('resize',()=>{if(!full&&visible())restore()})
  }
  const w=innerWidth,h=innerHeight-48
  // Match the reference at 150% display scaling.
  bind(document.querySelector('#notepadApp'),{
    x:Math.round(w*.16), y:Math.round(h*.33),width:491,height:320
  },shoot?null:saved)
  if(!shoot)return
  // Only resizable shell apps with a native maximize button. Keep fixed dialogs intact.
  for(const win of document.querySelectorAll('.floatTab[data-size]')){
    if(win.id==='notepadApp'||!win.querySelector('.toolbar [data-payload="mxmz"]'))continue
    const wide=win.id==='edgeApp'||win.id==='settingsApp'
    bind(win,{
      x:Math.round(w*(wide ? .09 : .13)),y:Math.round(h*(wide ? .06 : .10)),
      width:Math.round(w*(wide ? .84 : .75)),height:Math.round(h*(wide ? .88 : .80))
    })
  }
}
