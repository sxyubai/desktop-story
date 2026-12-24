// Mount the existing film stage over the selected shell. Clip the iframe to
// actual app rectangles so Explorer, the desktop and taskbar still get input.
async (os)=>{
  const xp=os==='xp'
  const frame=document.createElement('iframe')
  frame.name='story'
  frame.style.cssText='border:0;position:fixed;inset:0;width:100%;height:100%;clip-path:inset(100%);z-index:90000;background:transparent'
  frame.src='/story/site/桌面预览.html?shell='+os+(xp&&window.desktop.vintageQQ?'&vintage=1':'')
  const loaded=new Promise(resolve=>frame.onload=resolve)
  document.body.append(frame)
  await loaded
  const w=frame.contentWindow,d=w.document
  await w.ready
  if(xp)await new Promise((resolve,reject)=>{
    const script=d.createElement('script')
    script.src='ime-preview/classic.js';script.onload=resolve;script.onerror=reject
    d.head.append(script)
  })
  if(xp){
    const load=async doc=>{
      const link=doc.createElement('link')
      link.rel='stylesheet';link.href='/story/site/assets/xp/desktop.css'
      const ready=new Promise((resolve,reject)=>{link.onload=resolve;link.onerror=reject})
      doc.head.append(link)
      await ready
      doc.documentElement.classList.add('xp-pixels')
      await doc.fonts.load('12px "XP UI"','我的电脑')
      if(doc===d)await doc.fonts.load('16px "XP Chat"','聊天记录')
    }
    await Promise.all([load(document),load(d)])
  }
  const story=w.desktop,host=window.desktop
  w.studioPointers=host.pointers
  host.drag.mount(frame)
  const buttons=new Map()
  const apps=xp?['qq']:['qq','gpt','scan','shop']
  apps.push('music')
  if(window.remoteEnabled)apps.push('remote')
  const bar=xp?document.querySelector('#start-menu-btn').parentNode:document.querySelector('.tsbar')
  const group=document.createElement('div')
  group.style.cssText='display:flex;align-items:center;gap:2px;flex-shrink:0'
  if(xp)bar.firstElementChild.after(group)
  else bar.append(group)
  const labels={remote:'远程桌面连接',music:'音乐播放器',qq:'QQ',gpt:'ChatGPT',scan:'扫描预览',shop:'清仓管理'}
  const images={qq:'/story/site/assets/logos/'+(xp?'qq-classic':'qqnt')+'.png',
    gpt:'/story/site/assets/logos/openai.svg',shop:'/img/icon/store.png',
    music:xp?'/images/xp/icons/WindowsMediaPlayer10.png':'/img/icon/groove.png'}
  const style=document.createElement('style')
  style.textContent=`
    .story-task[hidden]{display:none!important}
    .story-task:hover,.story-task.on{background:#ffffff22!important}
    .story-task.on{box-shadow:inset 0 -2px #6bd1ff}
    .story-task.classic{background:#3885ed;border:1px solid #2360ce;box-shadow:inset 1px 1px #ffffff54}
    .story-task.classic.on{background:#1854bf;box-shadow:inset 1px 1px 3px #123d91}
    .story-task img,.story-task svg{object-fit:contain;width:24px;height:24px}
    .story-task.classic img{width:17px;height:17px}`
  document.head.append(style)
  const extra=story.vintage?['qqPanel','qqLogin','qqLogging']:[]
  Object.assign(labels,{qqPanel:'QQ 好友',qqLogin:'QQ用户登录',qqLogging:'正在登录'})
  for(const id of [...apps,...extra]){
    if(extra.includes(id))images[id]=images.qq
    const btn=document.createElement('button')
    btn.title=labels[id];btn.dataset.control='task.'+id
    btn.hidden=true
    btn.className='story-task'+(xp?' classic':'')
    btn.style.cssText='display:flex;align-items:center;color:white;border-radius:4px;font:12px SimSun;'+
      (xp?'width:132px;height:25px;gap:5px;padding-left:6px':'width:42px;height:40px;justify-content:center;border:0;background-color:transparent')
    if(images[id]){
      const img=document.createElement('img')
      img.src=images[id];img.alt='';img.draggable=false
      btn.append(img)
    }else if(id==='scan')btn.innerHTML='<svg viewBox="0 0 40 40"><path fill="#95cff9" d="M3 19 9 3h23l5 16z"/><path fill="#fff" d="M8 17 12 6h17l3 11z"/><rect x="2" y="18" width="36" height="16" rx="4" fill="#276fcb"/><rect x="2" y="17" width="36" height="10" rx="3" fill="#61bbfa"/><path stroke="#163669" stroke-width="3" d="M9 24h22"/><path fill="#f2faff" d="M11 24h18l3 13H8z"/><path stroke="#77a7d5" stroke-width="2" d="M13 29h14m-15 4h16"/></svg>'
    if(xp)btn.append(labels[id])
    btn.onclick=()=>host.toggleWindow(id)
    group.append(btn);buttons.set(id,btn)
  }
  host.taskGroup=group
  host.story=story
  story.taskBounds=id=>buttons.get(id)?.getBoundingClientRect()
  host.clips=createClipTransport()
  installWindows({host,story,frame,buttons,xp,bar})
  for(const id of apps){
    const actions={launch(){
      if(!host.snapshot().windows.some(win=>win.id===id&&win.focused))host.toggleWindow(id)
    }}
    if(id==='music')continue // The player registers its file and transport actions during installation.
    if(id==='remote')Object.assign(actions,host.remote)
    if(id==='qq')Object.assign(actions,installQQ(host,story,actions.launch,d))
    if(id==='gpt')Object.assign(actions,installGPTTools(host,story,actions.launch,d))
    host.apps.register(id,{label:labels[id],actions})
  }
  for(const id of apps)host.icons.register({
    id,name:labels[id],icon:buttons.get(id).firstElementChild.cloneNode(true),
    launch:()=>host.apps.send(id,id==='qq'&&story.vintage?'panel':'launch')
  })
  host.compose=({target,text,py,options,highlight,exact})=>{
    if(story.snapshot().focus!==target)throw Error('输入焦点不匹配 '+target)
    story.action({target,text,py,options,highlight,exact})
    const input=d.querySelector('[data-control="'+target+'"]')
    const range=d.createRange()
    range.selectNodeContents(input);range.collapse(false)
    const selection=w.getSelection()
    selection.removeAllRanges();selection.addRange(range)
  }
}
