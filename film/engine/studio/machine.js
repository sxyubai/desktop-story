// These controls affect the virtual machine only. Login uses cast names, never passwords.
config=>{
  const host=desktop,{node,button,xp}=host.ui,origin='https://studio.xgram.invalid'
  const user=config.user||'许满',clock=window.storyClock
  if(config.rate!==undefined)clock.set({rate:config.rate})
  const screen=node('section','machine-screen'+(xp?' classic':'')),center=node('div'),footer=node('div')
  screen.hidden=true;screen.tabIndex=-1
  screen.append(center,footer);document.body.append(screen)
  const action=(id,label,fn)=>button('machine.'+id,label,fn)
  let phase='desktop',timer,clockText,dialog=null,fault=null
  host.network={online:true,latency:0,kbps:0}
  const state=()=>({phase,user,machine:host.files.machineId,clock:clock.state(),network:{...host.network},fault})
  const active=()=>['desktop','locked','login'].includes(phase)
  function updateTime(){
    if(clockText)clockText.textContent=new Date().toTimeString().slice(0,5)
  }
  setInterval(updateTime,500)
  function change(next){
    clearTimeout(timer)
    phase=next;screen.dataset.phase=phase
    screen.hidden=phase==='desktop'
    center.replaceChildren();footer.replaceChildren();clockText=null
    host.drag.cancel();host.menu.close()
    if(!screen.hidden){
      document.activeElement?.blur()
      screen.focus()
    }
    if(!active()){
      host.clips.stop();host.music.stop()
      for(const v of document.querySelectorAll('video'))v.pause()
    }
    parent.postMessage({machineOnline:active(),machinePhase:phase},origin)
    dispatchEvent(new CustomEvent('machinephase',{detail:phase}))
    const login=()=>change('desktop')
    if(phase==='locked'){
      clockText=node('strong');updateTime()
      center.append(clockText,node('p','',new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'long'})))
      footer.append(action('unlock','按 Enter 键解锁',()=>change('login')))
    }else if(phase==='login'){
      const avatar=node('div','machine-avatar',Array.from(user)[0])
      center.append(avatar,node('h2','',user),action('login','登录',login))
      footer.append(action('shutdown','关机',()=>transition('shutdown')))
    }else if(phase==='off'){
      footer.append(action('boot','开机',()=>transition('boot')))
    }else if(!screen.hidden){
      if(phase==='boot')center.append(node('div','machine-logo',xp?'Windows XP':''))
      center.append(node('i'),node('p','',({restart:'正在重新启动',shutdown:'正在关机',boot:'正在启动'})[phase]))
    }
    if(screen.hidden)host.snapshot()
  }
  function transition(type,{duration=1250,autoLogin=false}={}){
    if(!Number.isFinite(duration)||duration<0||duration>60000)throw Error('系统过渡时长无效')
    if(type==='boot'&&phase!=='off'||type!=='boot'&&!active())throw Error('当前电源状态不允许该操作')
    if(dialog)recover()
    change(type)
    timer=setTimeout(()=>{
      if(type==='shutdown')change('off')
      else if(type==='restart'){
        change('boot');timer=setTimeout(()=>change(autoLogin?'desktop':'login'),duration)
      }else change(autoLogin?'desktop':'login')
    },duration)
  }
  screen.onkeydown=e=>{
    if(e.key==='Enter'&&e.target===screen){
      if(phase==='locked')change('login')
      else if(phase==='login')change('desktop')
    }
    e.stopPropagation()
  }
  screen.onclick=e=>{if(phase==='locked'&&!e.target.closest('button'))change('login')}
  function recover(){
    dialog?.close();dialog?.remove();dialog=null;fault=null
  }
  function fail({app,kind='error',message,title}){
    if(phase!=='desktop'||!['error','hang','crash'].includes(kind))throw Error('系统错误配置无效')
    const target=host.snapshot().windows.find(w=>w.app===app)
    if(kind!=='error'&&!target)throw Error('请先打开需要模拟故障的应用')
    recover()
    const close=()=>{
      const panel=document.querySelector('[data-control="'+CSS.escape(app)+'.close"]')||
        document.querySelector('iframe[name=story]').contentDocument.querySelector('[data-control="'+CSS.escape(app)+'.close"]')
      recover()
      if(panel)panel.click()
      else if(target?.id&&!target.id.startsWith('shell:'))host.windows.close(target.id)
    }
    const name=title||({wechat:'微信',web:'浏览器',qq:'QQ',gpt:'ChatGPT',files:'文件资源管理器',note:'记事本'})[app]||app||'Windows'
    fault={kind,app,message}
    dialog=node('dialog','machine-error'+(xp?' classic':''))
    dialog.append(node('strong','',name+({hang:' 没有响应',crash:' 已停止工作',error:''})[kind]),
      node('p','',message||({hang:'如果关闭程序，可能会丢失尚未保存的信息。',crash:'出现了一个问题，导致程序停止正常工作。',error:'无法完成此操作。'})[kind]))
    const row=node('div')
    if(kind!=='error')row.append(action('end','关闭程序',close))
    if(kind==='crash')row.append(action('relaunch','重新启动程序',()=>{close();host.apps.send(app,'launch')}))
    else row.append(action('recover',kind==='hang'?'等待程序响应':'确定',recover))
    dialog.append(row);document.body.append(dialog)
    dialog.oncancel=e=>{e.preventDefault();recover()}
    dialog.showModal()
  }
  const lock=()=>{if(phase!=='desktop')throw Error('当前未在桌面');recover();change('locked')}
  host.menu.register('desktop',({item})=>item?[]:[
    {id:'lock',label:'锁定',run:lock},
    {id:'power',label:'关机',run:()=>transition('shutdown')},
    {id:'restart',label:'重新启动',run:()=>transition('restart')}
  ])
  host.machine={state,active:()=>phase==='desktop'}
  host.apps.register('machine',{label:'系统',actions:{
    state,lock,clock:data=>clock.set(data),fail,recover,
    login(){if(!['locked','login'].includes(phase))throw Error('未到登录界面');change('desktop')},
    shutdown:data=>transition('shutdown',data),restart:data=>transition('restart',data),boot:data=>transition('boot',data)
  }})
  host.session.register('clock',{save:clock.state,load:data=>clock.set(data)})
  addEventListener('message',e=>{
    if(e.source!==parent||e.origin!==origin)return
    if(Number.isInteger(e.data?.pending))host.network.pending=e.data.pending
    if(!e.data?.networkState)return
    const was=host.network.online
    host.network=e.data.networkState
    if(was!==host.network.online&&phase==='desktop')
      host.notifications.push({id:'network',title:'网络',message:was?'网络已断开':'网络已连接'})
    dispatchEvent(new CustomEvent('networkchange',{detail:e.data}))
  })
  if(config.start){
    if(!['off','login','locked','desktop','boot'].includes(config.start))throw Error('无效开机状态')
    if(config.start==='boot'){change('off');transition('boot')}
    else change(config.start)
  }
}
