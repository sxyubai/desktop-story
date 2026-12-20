// Mount the existing film stage over the selected shell. Clip the iframe to
// actual app rectangles so Explorer, the desktop and taskbar still get input.
async (os)=>{
  const xp=os==='xp'
  const frame=document.createElement('iframe')
  frame.name='story'
  frame.style.cssText='border:0;position:fixed;inset:0;width:100%;height:100%;clip-path:inset(100%);z-index:90000;background:transparent'
  frame.src='/story/site/桌面预览.html?shell='+os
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
  const story=w.desktop,host=window.desktop
  const buttons=new Map()
  const apps=xp?['qq']:['qq','gpt','scan','shop']
  const bar=xp?document.querySelector('#start-menu-btn').parentNode:document.querySelector('.tsbar')
  const group=document.createElement('div')
  group.style.cssText='display:flex;align-items:center;gap:2px;flex-shrink:0'
  if(xp)bar.firstElementChild.after(group)
  else bar.append(group)
  const labels={qq:'QQ',gpt:'ChatGPT',scan:'扫描预览',shop:'清仓管理'}
  const images={qq:'xp_task_qq.png',gpt:'logos/openai.svg'}
  const style=document.createElement('style')
  style.textContent='.story-task:hover,.story-task.on{background:#ffffff22!important}.story-task.on{box-shadow:inset 0 -2px #6bd1ff}'
  document.head.append(style)
  for(const id of apps){
    const btn=document.createElement('button')
    btn.title=labels[id];btn.dataset.control='task.'+id
    btn.className='story-task'
    btn.style.cssText='display:flex;align-items:center;justify-content:center;border:0;background:transparent;color:white;border-radius:4px;width:42px;height:'+(xp?27:40)+'px;font:13px Microsoft YaHei'
    if(images[id]){
      const img=document.createElement('img')
      img.src='/story/site/assets/'+images[id];img.width=xp?19:24;img.style.width=img.width+'px'
      btn.append(img)
    }else btn.textContent=id==='scan'?'扫描':'清仓'
    btn.onclick=()=>story.action({target:'task.'+id})
    group.append(btn);buttons.set(id,btn)
  }
  // A native window activated outside the story layer must be able to take focus.
  document.addEventListener('pointerdown',e=>{
    if(group.contains(e.target)||!e.target.closest('.taskbar,.floatTab,.window,.program-tile,.fs-item,.dskApp,#start-menu-btn'))return
    for(const id of story.snapshot().stack.reverse())story.action({target:id+'.min'})
  },true)
  const nodes=[...d.querySelectorAll('[data-app]')]
  const clip=()=>{
    const paths=[]
    for(const node of [...nodes,...d.querySelectorAll('.classic-composition,#ime-modern')]){
      if(node.style.display==='none')continue
      const r=node.getBoundingClientRect()
      if(r.width&&r.height)paths.push('M'+r.left+' '+r.top+'H'+r.right+'V'+r.bottom+'H'+r.left+'Z')
    }
    frame.style.clipPath=paths.length?'path("'+paths.join(' ')+'")':'inset(100%)'
    const active=story.snapshot().stack.at(-1)
    for(const [id,btn] of buttons)btn.classList.toggle('on',id===active)
  }
  const changes=new MutationObserver(clip)
  for(const n of nodes)changes.observe(n,{attributes:true,attributeFilter:['style']})
  changes.observe(d.querySelector('#camera'),{childList:true})
  changes.observe(d.querySelector('#ime-modern'),{attributes:true,attributeFilter:['style']})
  w.addEventListener('resize',clip)
  clip()
  const nativeSnapshot=host.snapshot
  host.story=story
  host.compose=({target,text,py,options})=>{
    if(story.snapshot().focus!==target)throw Error('输入焦点不匹配 '+target)
    story.action({target,text,py,options})
    const input=d.querySelector('[data-control="'+target+'"]')
    const range=d.createRange()
    range.selectNodeContents(input);range.collapse(false)
    const selection=w.getSelection()
    selection.removeAllRanges();selection.addRange(range)
  }
  host.snapshot=()=>{
    const native=nativeSnapshot(),s=story.snapshot()
    const overlay=s.stack.slice().reverse().map(app=>{
      const r=d.querySelector('[data-app="'+app+'"]').getBoundingClientRect()
      return {app,box:[r.x,r.y,r.width,r.height].map(Math.round)}
    })
    const controls=[...d.querySelectorAll('[data-app] [data-control]')].filter(el=>{
      const r=el.getBoundingClientRect()
      return el.contains(d.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }).map(el=>el.dataset.control)
    return {...native,windows:overlay.concat(native.windows),controls:native.controls.concat(controls),
            chat:s.chat,drafts:s.drafts,messages:s.messages,thread:s.thread,attached:s.attached,ime:s.ime,audio:s.audio}
  }
  w.addEventListener('pointermove',e=>window.dispatchEvent(new PointerEvent('pointermove',
    {clientX:e.clientX,clientY:e.clientY})),true)
}
