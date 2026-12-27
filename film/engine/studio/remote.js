// Each computer owns its viewer window. The stage projects the live guest into the visible area.
window.remoteEnabled=true
window.installRemote=(host,button,focus)=>{
  const origin='https://studio.xgram.invalid'
  const icon='<svg width="26" height="26" viewBox="0 0 26 26"><rect x="2" y="3" width="22" height="16" fill="#287fbc" stroke="#b8e5ff" rx="2"/><path d="M13 19v4M7 23h12" stroke="#ddd" stroke-width="2"/><path d="M5 9h14l-3-3M21 13H7l3 3" fill="none" stroke="white" stroke-width="1.6"/></svg>'
  button.innerHTML=icon
  const el=document.createElement('section')
  el.id='studioRemote'
  el.hidden=true
  el.innerHTML='<header data-control="remote.title">'+icon+'<select data-control="remote.target" title="目标电脑"></select><span>远程桌面连接</span><button data-control="remote.share" title="允许共享剪贴板和跨机拖放">共享</button><button title="最小化" data-control="remote.min">─</button><button title="最大化 / 还原" data-control="remote.max">□</button><button title="断开连接" data-control="remote.close">×</button></header><main></main><i data-control="remote.resize"></i>'
  const style=document.createElement('style')
  style.textContent=`
    #studioRemote{position:fixed;z-index:90002;background:#212121;border:1px solid #565656;box-sizing:border-box;color:white;border-radius:8px;overflow:hidden;user-select:none}
    #studioRemote[hidden]{display:none}
    #studioRemote header{display:flex;height:34px;align-items:center;font:12px "Microsoft YaHei";touch-action:none}
    #studioRemote svg{width:18px;margin:0 8px;pointer-events:none}
    #studioRemote button{background:transparent;width:46px;height:100%;border:0;color:white;font:16px "Segoe UI"}
    #studioRemote select{background:#383838;border:1px solid #ffffff26;padding:2px 5px;border-radius:4px;font:12px Microsoft YaHei UI;max-width:36%;margin-right:8px;color:white}
    #studioRemote header span{pointer-events:none;white-space:nowrap}
    body[data-theme=light] #studioRemote{background:#f5f5f5;color:#171717}
    body[data-theme=light] #studioRemote button{color:#171717}
    body[data-theme=light] #studioRemote main{color:white}
    #studioRemote button:first-of-type{margin-left:auto;font:12px Microsoft YaHei UI;width:58px}
    #studioRemote button[aria-pressed=true]{background:#086943}
    #studioRemote button:hover{background:#ffffff20}
    #studioRemote button:last-child:hover{background:#c42b1c}
    #studioRemote main{height:calc(100% - 42px);margin:0 4px;background:#070707}
    #studioRemote i{position:absolute;bottom:0;right:0;width:14px;height:8px;background:repeating-linear-gradient(135deg,transparent 0 2px,#999 2px 3px);cursor:nwse-resize;touch-action:none}
  `
  document.head.append(style)
  document.body.append(el)
  let last='',online=true,available=true,onlinePeers=null
  const selector=el.querySelector('select')
  for(const {name,label} of window.remotePeers)selector.append(new Option(label,name))
  const target=()=>selector.value
  const refresh=()=>{
    available=!onlinePeers||host.network.online&&onlinePeers.includes(target())
    paint();host.snapshot()
  }
  selector.onchange=()=>{online=true;refresh()}
  host.remote={
    state:()=>({target:target(),visible:!el.hidden,connected:!el.hidden&&online&&available}),
    select(name){
      if(!window.remotePeers.some(p=>p.name===name))throw Error('未知的远程电脑 '+name)
      selector.value=name;refresh()
    },
    connect({target:name}){
      if(!window.remotePeers.some(p=>p.name===name))throw Error('未知的远程电脑 '+name)
      selector.value=name;online=true
      host.windows.show('remote');refresh()
    },
    disconnect:()=>host.windows.close('remote')
  }
  const screen=el.querySelector('main')
  el.querySelector('[data-control="remote.share"]').onclick=()=>host.cross.share(!host.cross.active())
  screen.style.display='grid'
  screen.style.placeItems='center'
  const paint=()=>{screen.textContent=online&&available?'':'连接已中断。正在尝试重新连接…'}
  addEventListener('networkchange',e=>{onlinePeers=e.detail.onlinePeers;refresh()})
  host.setLink=up=>{
    if(el.hidden)throw Error('请先打开远程窗口')
    online=up
    paint()
    host.snapshot()
  }
  addEventListener('message',e=>{
    if(e.source===top&&e.origin===origin&&e.data?.focusGuest&&!el.hidden)focus()
  })
  return {el,
    initial(area){
      const scale=Math.min(.78,(area.height-72)/innerHeight)
      const width=Math.round(innerWidth*scale)+10,height=Math.round(innerHeight*scale)+44
      return {id:'remote',x:Math.round((area.width-width)/2),y:Math.round((area.height-height)/2),
        width,height,minSize:{width:320,height:210}}
    },
    publish(parts,blocked,strips){
      const r=el.querySelector('main').getBoundingClientRect()
      const view=el.hidden||!online||!available?null:{target:target(),blocked,x:r.x,y:r.y,w:r.width,h:r.height,
        parts:parts.map(p=>[p.left,p.top,p.right,p.bottom]),strips}
      const key=JSON.stringify(view)
      if(key!==last){last=key;top.postMessage({guestView:view},origin)}
    }
  }
}
