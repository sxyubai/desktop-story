// Win11 owns the chrome. The stage projects the live guest into the visible area.
window.remoteEnabled=true
window.installRemote=(host,button,focus)=>{
  const origin='https://studio.xgram.invalid'
  const icon='<svg width="26" height="26" viewBox="0 0 26 26"><rect x="2" y="3" width="22" height="16" fill="#287fbc" stroke="#b8e5ff" rx="2"/><path d="M13 19v4M7 23h12" stroke="#ddd" stroke-width="2"/><path d="M5 9h14l-3-3M21 13H7l3 3" fill="none" stroke="white" stroke-width="1.6"/></svg>'
  button.innerHTML=icon
  const el=document.createElement('section')
  el.id='studioRemote'
  el.hidden=true
  el.innerHTML='<header data-control="remote.title">'+icon+'XP - 远程桌面连接<button data-control="remote.share" title="允许共享剪贴板和跨机拖放">共享</button><button title="最小化" data-control="remote.min">─</button><button title="最大化 / 还原" data-control="remote.max">□</button><button title="断开连接" data-control="remote.close">×</button></header><main></main><i data-control="remote.resize"></i>'
  const style=document.createElement('style')
  style.textContent=`
    #studioRemote{position:fixed;z-index:90002;background:#212121;border:1px solid #565656;box-sizing:border-box;color:white;border-radius:8px;overflow:hidden;user-select:none}
    #studioRemote[hidden]{display:none}
    #studioRemote header{display:flex;height:34px;align-items:center;font:12px "Microsoft YaHei";touch-action:none}
    #studioRemote svg{width:18px;margin:0 8px;pointer-events:none}
    #studioRemote button{background:transparent;width:46px;height:100%;border:0;color:white;font:16px "Segoe UI"}
    #studioRemote button:first-of-type{margin-left:auto;font:12px Microsoft YaHei UI;width:58px}
    #studioRemote button[aria-pressed=true]{background:#086943}
    #studioRemote button:hover{background:#ffffff20}
    #studioRemote button:last-child:hover{background:#c42b1c}
    #studioRemote main{height:calc(100% - 42px);margin:0 4px;background:#070707}
    #studioRemote i{position:absolute;bottom:0;right:0;width:14px;height:8px;background:repeating-linear-gradient(135deg,transparent 0 2px,#999 2px 3px);cursor:nwse-resize;touch-action:none}
  `
  document.head.append(style)
  document.body.append(el)
  let last='',online=true,available=true
  const screen=el.querySelector('main')
  el.querySelector('[data-control="remote.share"]').onclick=()=>host.cross.share(!host.cross.active())
  screen.style.display='grid'
  screen.style.placeItems='center'
  const paint=()=>{screen.textContent=online&&available?'':'连接已中断。正在尝试重新连接…'}
  addEventListener('networkchange',e=>{available=e.detail.remoteAvailable;paint();host.snapshot()})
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
    publish(parts){
      const r=el.querySelector('main').getBoundingClientRect()
      const view=el.hidden||!online||!available?null:{x:r.x,y:r.y,w:r.width,h:r.height,
        parts:parts.map(p=>[p.left,p.top,p.right,p.bottom])}
      const key=JSON.stringify(view)
      if(key!==last){last=key;top.postMessage({guestView:view},origin)}
    }
  }
}
