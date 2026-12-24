// Both drivers bind to the controls of this one mounted desktop.
window.startDesktop=async function(tiles,dialogs,wave=[],film=false){
  const shell=location.search.includes('shell=')&&parent!==window?parent.desktop:null
  const profile=shell?.qqProfile,user=shell?.user||'许满'
  if(profile)dialogs=[...(profile.contacts??[]),...(profile.groups??[]).map(g=>({...g,kind:'group'}))]
    .map(c=>({...c,messages:c.messages||[]}))
  let mailbox
  const $=s=>document.querySelector(s)
  const {cam,stage,cur,sub,ime,scan,qq,gpt,browser,shop,folder,todesk,rows,mark,reply,
    scanBtn,status,receipt,crop,line,swept,draft,icons,player,playName,head,range,
    answer,thread,gText,float}=await mountDesktop(tiles,dialogs,wave,profile?.name||user,profile?.avatar)
  const make=(parent,tag,cls,text='')=>{
    const node=document.createElement(tag)
    node.className=cls;node.textContent=text;parent.append(node);return node
  }
  const layout={},targets=new Map(),nodes={},inputs={qq:draft,gpt:gText,shop:reply,todesk:todesk.querySelector('[data-control="todesk.input"]')}
  const display=(node,visible,style='block')=>node.style.display=visible?style:'none'
  function bind(el,key,title,hot=true){
    el.dataset.control=key;targets.set(key,el)
    if(title)el.title=title
    if(hot)el.classList.add('hot')
    return el
  }
  const menu=make(cam,'div','start-menu'),notice=make(cam,'div','')
  notice.id='notice'
  function register(el,id,name,index,scale=1){
    const icon=bind(icons[index]||make($('.w11-taskbar')||cam,'button','tb-btn','▣'),'task.'+id,name)
    el.dataset.app=id
    el.style.transformOrigin='0 0'
    layout[id]={x:el.offsetLeft,y:el.offsetTop,w:el.offsetWidth,h:el.offsetHeight,scale}
    nodes[id]={el,icon}
    if(el.classList.contains('qq-vintage-window')){
      for(const n of el.querySelectorAll('[data-control]'))targets.set(n.dataset.control,n)
      return
    }
    if([folder,scan,shop].includes(el))el.children[1].style.visibility='hidden'
    const bar=bind(make(el,'div','handle'),id+'.title','',false)
    const buttons=id==='qq'?make(el,'div','qq-controls'):bar
    for(const [op,label,title] of [['min','—','最小化'],['max','□','最大化 / 还原'],['close','×','关闭']])
      bind(make(buttons,'button','',id==='qq'?'':label),id+'.'+op,title,false)
    bind(make(menu,'button','',name),'menu.'+id)
  }
  register(folder,'files','旧硬盘备份',2)
  register(browser,'browser','Microsoft Edge',3)
  register(scan,'scan','扫描预览',4)
  register(gpt,'gpt','Codex',5)
  register(shop,'shop','清仓管理',6)
  register(qq,'qq','QQ',7,qq.vintage?1:.777)
  register(todesk,'todesk','ToDesk',8)
  if(qq.vintage)for(const [id,el] of Object.entries(qq.vintage.windows))
    register(el,id,id,null)
  const shortcuts=[...document.querySelectorAll('.w11-icon')]
  ;['pc','bin','browser','files','gpt'].forEach((id,i)=>bind(shortcuts[i],'desktop.'+id))
  bind(icons[0],'menu.toggle','开始')
  bind(icons[1],'menu.toggle','切换窗口')
  bind($('.tb-search'),'menu.toggle','选择应用')
  targets.set('menu.toggle',icons[0])
  bind(make(menu,'button','','显示桌面'),'menu.clear')
  const demo=make(menu,'button','','自动操作自检　 F8')
  demo.id='check-desktop'
  bind(make(menu,'button','','重置预览'),'menu.reset')
  make(menu,'small','','离线预览 · 输入只保留到刷新页面')
  for(const row of qq.querySelectorAll('[data-conversation]'))bind(row,'chat.'+row.dataset.conversation,'打开会话')
  for(const el of qq.querySelectorAll('[data-control]')){
    const key=el.dataset.control
    if(!key||targets.has(key))continue
    targets.set(key,el)
    if(el.tagName!=='INPUT')el.classList.add('hot')
  }
  draft.id='chat-draft'
  for(const [id,node] of Object.entries(inputs)){
    node.contentEditable='plaintext-only';node.spellcheck=false
    node.setAttribute('aria-placeholder',{qq:'输入消息',gpt:shell?'':'输入草稿 · 仅本机',shop:'统一回复内容'}[id])
    bind(node,id+'.input','',false)
  }
  let ntSend
  if(!qq.vintage){
    if(qq.resizeNT){
      // The atlas contains the idle (empty draft) state. A translucent hover
      // on its transparent rectangular hit box leaves a visible grey frame.
      qq.querySelector('.nt-send-atlas')?.remove()
      ntSend=make(qq,'div','nt-send')
      const send=bind(make(ntSend,'button','nt-send-text','发送'),'qq.send','',false)
      send.type='button'
      const arrow=make(ntSend,'button','nt-send-arrow')
      arrow.type='button'
      arrow.setAttribute('aria-label','发送方式')
      ntSend.onmousedown=e=>e.preventDefault()
    }else bind(make(qq,'div','send-hit'),'qq.send','发送到预览会话')
  }
  bind($('#gpt-send'),'gpt.send',shell?'发送':'发到本地预览')
  bind($('.gpt-newchat'),'gpt.new','新建本地会话')
  bind($('.gpt-plus'),'gpt.attach','加载七秒录音')
  bind(mark,'shop.mark','切换预留状态')
  bind(reply.nextElementSibling,'shop.send','模拟回复')
  for(const el of todesk.querySelectorAll('[data-control]')){
    const key=el.dataset.control
    if(!targets.has(key))targets.set(key,el)
  }
  bind(scanBtn,'scan.preview','切换收条与毕业照')
  bind(crop.firstElementChild,'scan.crop','拖动裁切边缘',false)
  rows.forEach((row,i)=>bind(row,'files.'+['photo','receipt','disc','audio'][i],i===3?'打开七秒录音':'打开预览'))
  const props={'gpt.title':'旧硬盘整理','gpt.userName':user,'gpt.project':'照相馆','gpt.recent1':'作文怎么结尾','gpt.recent2':'老照片扫描设置','gpt.recent3':'清仓物品分类','gpt.recent4':'扫描仪维护',
    'browser.pageTitle':'南湾晚报 · 庭审报道','browser.lead':'照相馆伤人案开庭','browser.body':'原合伙人周恪怀疑许某隐匿底片，持刀阻止许某离开，拉扯中刺伤许某，致其死亡。','browser.url':'南湾晚报 / 本地存档 / 2008'}
  for(const node of cam.querySelectorAll('[data-prop]'))if(props[node.dataset.prop])node.textContent=props[node.dataset.prop]
  $('.gpt-me-av').textContent=Array.from(user).at(-1);$('.br-photo').hidden=true;$('.br-foot').textContent='南湾晚报 · 本地存档'
  const bubbles=document.createElement('div')
  thread.prepend(bubbles)
  const chatView=createChatView(gpt,!!shell)
  bubbles.className='gpt-offline-prompts'
  bind(make(player,'button','play','播放'),'gpt.play','从头播放')
  bind(make(player,'button','replay','回放'),'gpt.replay','回放 3–5 秒')
  const audio=new Audio('../out/ping/爸爸唱歌_2008.wav')
  audio.preload='metadata'
  const engine=createDesktopEngine(layout,dialogs)
  const embedded=location.search.includes('shell=')&&window.parent!==window
  const docked=new Map()
  let ratio,live=true,state=engine.initial(),lastChat='',lastThread='',frame,epoch
  function fitXPWindows(){
    if(!qq.vintage||!ratio)return
    for(const [id,metrics] of Object.entries(qq.vintage.geometry(ratio))){
      const before=layout[id],win=state.windows[id]
      if(win.closed||win.x===before.x&&win.y===before.y){
        win.x=metrics.x;win.y=metrics.y
      }
      Object.assign(before,metrics)
    }
    if(epoch!==undefined)update()
  }
  if(qq.vintage)qq.vintage.onLayout=fitXPWindows
  function fit(){
    ratio=Math.min(innerWidth/1920,innerHeight/1080)
    Object.assign(stage.style,{transform:'scale('+ratio+')',left:(innerWidth-1920*ratio)/2+'px',top:(innerHeight-1080*ratio)/2+'px'})
    fitXPWindows()
    if(embedded&&!qq.vintage&&epoch!==undefined)update()
  }
  fit();addEventListener('resize',fit)
  // Seconds on the same clock for live preview, seeking and recording.
  const lengths={launch:.19,restore:.22,minimize:.14}
  const animating=(win,t)=>win.opened>=0&&t-win.opened<lengths[win.motion]
  const movingWindows=(s,t)=>Object.values(s.windows).some(win=>animating(win,t))
  const setText=(el,text)=>{if(el.textContent!==text)el.textContent=text}
  const editor=(el,v)=>{
    if(el.innerText!==v&&(!live||el.textContent!==v))el.textContent=v
  }
  function paint(t,camera=[1,0,0]){
    const [zoom,tx,ty]=camera
    cam.style.transform='translate('+tx+'px,'+ty+'px) scale('+zoom+')'
    const s=state
    menu.hidden=!s.menu
    setText(notice,t<s.noticeUntil?s.notice:'')
    for(const n of shortcuts)n.style.background=n.dataset.control==='desktop.'+s.selected?'#ffffff24':''
    for(const [id,{el,icon}] of Object.entries(nodes)){
      const win=s.windows[id],{scale}=layout[id],index=s.stack.indexOf(id)
      let {w,h}=layout[id]
      const region=docked.get(id)
      // Reflow the chat itself. Fixed-size historic scenes retain their original camera mapping.
      const flexChat=id==='gpt'&&embedded
      if(flexChat){
        if(region){w=region.width/ratio;h=region.height/ratio}
        else if(win.max){w=1920;h=Math.min(1080,1080-48/ratio)}
        else if(gpt.classList.contains('gpt-codex')){w=1223;h=909}
        el.style.width=w+'px';el.style.height=h+'px'
      }
      const flexQQ=id==='qq'&&embedded&&qq.resizeNT
      if(flexQQ){
        if(win.max&&!region){
          w=1920/scale
          h=Math.max(740,(1080-48/ratio)/scale)
        }
        qq.resizeNT(w,h)
      }
      const z=flexChat?1:region?Math.min(region.width/w,region.height/h)/ratio:win.max&&!flexQQ?Math.min(1920/w,1016/h):scale
      const x=region?(region.x+(region.width-w*z*ratio)/2-(innerWidth-1920*ratio)/2)/ratio:
        win.max?(1920-w*z)/2:win.x
      const y=region?(region.y-(innerHeight-1080*ratio)/2)/ratio:win.max?0:win.y
      const moving=animating(win,t),leaving=moving&&win.motion==='minimize'
      let k=1,dx=0,dy=0
      if(moving&&!(el.classList.contains('qq-vintage-window')&&win.motion==='launch')){
        const u=Math.max(0,(t-win.opened)/lengths[win.motion])
        if(win.motion==='launch'){
          k=1-.038*(1-u)**2
          dx=w*z*(1-k)/2;dy=h*z*(1-k)/2
        }else{
          const r=(embedded&&window.desktop?.taskBounds?.(id))||icon.getBoundingClientRect(),base=cam.getBoundingClientRect()
          const ax=(r.left+r.width/2-base.left)/(ratio*zoom)
          // A fully clipped guest cannot advance its first restore animation frame.
          const ay=(r.top+(embedded?0:r.height/2)-base.top)/(ratio*zoom)
          const travel=leaving?u**2.2:(1-u)**3
          k=1-.94*travel
          dx=(ax-x-w*z/2)*travel+w*z*(1-k)/2
          dy=(ay-y-h*z/2)*travel+h*z*(1-k)/2
        }
      }
      el.style.left=x+'px';el.style.top=y+'px'
      el.style.transform='translate('+dx+'px,'+dy+'px) scale('+z*k+')'
      if(id==='qq'&&!qq.vintage&&el.classList.contains('xp-story')){
        // Align each bitmap dot to a whole output pixel at the normal recording sizes.
        const scale=ratio*z
        const pixels=Math.min(2,Math.max(1,Math.round(scale*2)))
        el.style.setProperty('--chat-size',Math.min(40,Math.max(26,16*pixels/scale))+'px')
      }
      el.style.zIndex=110+(leaving?s.stack.length:index)
      el.style.pointerEvents=leaving?'none':''
      el.style.opacity='1'
      display(el,index>=0||leaving,id==='gpt'||id==='browser'?'flex':'block')
      icon.classList.toggle('active',id===s.stack.at(-1))
      icon.classList.toggle('running',!win.closed)
    }
    setText($('.w11-clock').firstElementChild,s.clock)
    const messages=JSON.stringify([s.chat,s.messages])
    if(messages!==lastChat&&s.stack.includes('qq')){
      for(const [id,list] of Object.entries(s.messages))qq.setMessages(id,list)
      qq.renderChat(s.chat,Infinity);lastChat=messages
    }
    editor(draft,s.drafts[s.chat]);editor(reply,s.shop);editor(gText,s.gpt)
    const tdCode=targets.get('todesk.input'),tdStatus=targets.get('todesk.status')
    if(tdCode&&tdCode.value!==s.todesk)tdCode.value=s.todesk||''
    if(tdStatus)setText(tdStatus,s.todeskConnected?'已连接到林遥的电脑':'请输入对方设备代码后连接')
    targets.get('todesk.password')?.classList.toggle('td-hidden',!!s.todeskHidden)
    const tdActions=targets.get('todesk.actions');if(tdActions)tdActions.hidden=!s.todeskDevice
    if(todesk){
      todesk.querySelectorAll('.td-tabs button').forEach((el,i)=>el.classList.toggle('active',i===({remote:0,cast:1,files:2,apps:3,settings:4}[s.todeskTab]??0)))
    }
    if(todesk){todesk.classList.toggle('td-show-legacy',!!s.todeskLegacy); const legacy=todesk.querySelector('.td-legacy'); if(legacy)legacy.style.display=s.todeskLegacy?'block':'none';}
    if(ntSend){
      const empty=!s.drafts[s.chat]?.trim()
      ntSend.dataset.empty=String(empty)
      ntSend.firstElementChild.setAttribute('aria-disabled',String(empty))
    }
    reply.setAttribute('aria-placeholder',s.posted?'已回复　'+s.posted:'统一回复内容')
    setText(mark,s.marked?'✓ 扫描仪已留':'标记扫描仪')
    const f=s.scan===null?1:Math.min(1,(t-s.scan)/2)
    display(receipt,s.paper);display(crop,!s.paper);display(line,!s.paper)
    crop.style.width=s.width+'px'
    display(swept,f<1)
    swept.style.top=123+720*f+'px';swept.style.height=720*(1-f)+'px'
    setText(scanBtn,f<1?'停止':'预览')
    setText(status,f<1?'正在预览　'+Math.floor(f*100)+' %':(s.paper?'收条_0417.tif':'南湾小学_2002_06.tif')+'　　　 600 dpi　　RGB　　24 位')
    const key=JSON.stringify(s.thread)
    if(key!==lastThread&&!(embedded&&window.desktop?.onGPT)){
      bubbles.replaceChildren()
      for(const text of s.thread)make(make(bubbles,'div','g-u'),'div','g-ub',text)
      lastThread=key
    }
    display(player,s.attached)
    const pos=s.audio?s.audio.offset+Math.min(s.audio.length,Math.max(0,t-s.audio.at)):0
    setText(playName,'爸爸唱歌_2008.wav　　 00:0'+Math.floor(pos)+' / 00:07')
    head.style.left=pos*111.25+'px';display(range,s.range)
    setText(answer,embedded&&window.desktop?.onGPT?'':s.answer)
    if(embedded&&window.desktop?.onGPT)window.desktop.onGPT.refresh()
    else chatView.update({empty:false,typing:!!s.gpt.trim(),files:s.attached})
    if(!live)thread.scrollTop=thread.scrollHeight
    const classic=qq.classList.contains('xp-story')&&window.classicComposition
    for(const el of Object.values(inputs)){
      if(el===targets.get(s.focus)&&s.ime&&!classic)el.dataset.imeSpelling=window.sogouSpelling(s.ime.py)
      else if(el.hasAttribute('data-ime-spelling'))delete el.dataset.imeSpelling
    }
    if(classic)cam.querySelector('.classic-composition')?.remove()
    display(ime,!!s.ime&&!classic)
    if(s.ime){
      const input=targets.get(s.focus),r=document.createRange()
      r.selectNodeContents(input);r.collapse(false)
      const b=r.getBoundingClientRect(),v=cam.getBoundingClientRect()
      const anchor=b.height?b:input.getBoundingClientRect()
      if(classic){
        const caret=b.height?r:{getBoundingClientRect:()=>({...anchor.toJSON(),right:anchor.left})}
        classic(cam,caret,{pinyin:s.ime.py,candidates:s.ime.options,highlight:s.ime.highlight,scale:1.45})
        return
      }
      window.paintSogou(ime,s.ime.py,s.ime.options,s.ime.highlight)
      const k=ratio*zoom
      ime.style.left=Math.min((anchor.left-v.left)/k,(1900-tx)/zoom-ime.offsetWidth)+'px'
      const bottom=(anchor.bottom-v.top)/k+4
      const limit=(1080-ty)/zoom-(embedded?78:9)
      ime.style.top=(bottom+ime.offsetHeight<=limit?bottom:Math.max(3,(anchor.top-v.top)/k-ime.offsetHeight-5))+'px'
    }
  }
  const now=()=>(performance.now()-epoch)/1000
  function update(){
    cancelAnimationFrame(frame)
    if(!live)return
    const t=now()
    paint(t)
    if(t<state.noticeUntil||movingWindows(state,t)||
      (state.scan!==null&&t<state.scan+2)||(state.audio&&t<state.audio.at+state.audio.length))frame=requestAnimationFrame(update)
  }
  function act(action){
    if(!live)return
    const previousCount=state.thread.length
    const prev=state.audio
    const target=action.target||''
    if(target==='gpt.send'&&driver.onGPT?.busy()){
      driver.onGPT.stop()
      return
    }
    if(target==='gpt.new')driver.onGPT?.remember()
    const pin=target.match(/^chat\.(.+)\.pin$/)
    if(pin){
      if(mailbox&&qq.togglePin)mailbox.preference(pin[1],'pinned')
      else qq.togglePin?.(pin[1])
      update();return
    }
    if(target==='qq.friends'){qq.toggleFriends?.();update();return}
    if(target==='qq.friends.close'){qq.setFriendsOpen?.(false);update();return}
    if(target.startsWith('friends.group.')){qq.toggleFriendGroup?.(target);update();return}
    if(target==='qq.search'){targets.get('qq.search')?.focus();return}
    if(target==='qq.group'||target.startsWith('qq.group.'))return
    if(ntSend&&target==='qq.send'&&!state.drafts[state.chat]?.trim())return
    if(mailbox&&action.target==='qq.send'){
      if(!mailbox.snapshot().online){
        state.notice='QQ 已离线，草稿已保留';state.noticeUntil=now()+2;update();return
      }
      mailbox.send()
      state.ime=null;state.focus='qq.input'
    }else{
      engine.dispatch(state,{...action,at:now()})
      if(mailbox&&action.target==='qq.input')mailbox.draft(state.drafts[state.chat])
      if(action.target?.startsWith('chat.')){
        const chatId=action.target.slice(5).split('.')[0]
        if(state.chat!==chatId)state.chat=chatId
        mailbox?.select(state.chat)
        if(action.double&&!qq.vintage)qq.setFriendsOpen?.(false)
      }
    }
    if(embedded&&driver.onGPT){
      if(action.target==='gpt.send'&&previousCount===state.thread.length&&driver.onGPT.hasFile())driver.onGPT.prompt('')
      if(action.target==='gpt.new')driver.onGPT.reset()
      if(action.target==='gpt.close')driver.onGPT.close()
      if(state.thread.length>previousCount)driver.onGPT.prompt(state.thread.at(-1))
    }
    update()
    if(state.audio!==prev){
      audio.pause()
      if(state.audio){
        audio.currentTime=state.audio.offset
        audio.play().catch(()=>{})
      }
    }
    if(action.target?.endsWith('.send'))targets.get(state.focus)?.focus()
    if(action.target==='gpt.send'||state.attached)thread.scrollTop=thread.scrollHeight
  }
  audio.ontimeupdate=()=>{if(state.audio&&audio.currentTime>=state.audio.offset+state.audio.length)audio.pause()}
  const keyOf=el=>el?.closest('[data-control]')?.dataset.control
  let pending=null
  const draggable=key=>key?.endsWith('.title')||key==='scan.crop'||key==='files.audio'
  stage.addEventListener('pointerdown',e=>{
    if(!live||e.button!==0||pending)return
    suppress=false
    const id=e.target.closest('[data-app]')?.dataset.app,key=keyOf(e.target)
    if(id)act({target:id+'.front'})
    if(!key&&!id&&!e.target.closest('.start-menu'))act({target:'desktop.background'})
    if(draggable(key)){
      pending={key,pointerId:e.pointerId,x:e.clientX,y:e.clientY,active:false}
      if(window.studioPointers)window.studioPointers.capture(e.target,e.pointerId)
      else e.target.setPointerCapture(e.pointerId)
    }
  })
  function drag(e,end){
    if(!pending||pending.pointerId!==e.pointerId||!live)return
    const {key,x,y}=pending
    const id=key.split('.')[0]
    const dx=(e.clientX-x)/ratio,dy=(e.clientY-y)/ratio
    if(!pending.active&&Math.hypot(dx,dy)>3&&!(key.endsWith('.title')&&state.windows[id].max)){
      act({target:key,begin:true});pending.active=true
    }
    if(pending.active){
      const hit=document.elementFromPoint(e.clientX,e.clientY)
      act({move:[dx,dy],end,drop:keyOf(hit)??(hit?.closest('#gpt-window')?'gpt.body':null)})
      showFloat((e.clientX-stage.getBoundingClientRect().left)/ratio,(e.clientY-stage.getBoundingClientRect().top)/ratio)
    }
    if(end){suppress= pending.active;pending=null}
  }
  let suppress=false
  stage.onpointermove=e=>drag(e,false)
  stage.onpointerup=e=>drag(e,true)
  stage.onpointercancel=e=>{
    if(pending?.pointerId!==e.pointerId)return
    if(state.drag)act({move:[0,0],end:true})
    pending=null;display(float,false)
  }
  stage.onclick=e=>{
    if(suppress){suppress=false;return}
    const key=keyOf(e.target)
    if(qq.classList.contains('xp-story')&&key?.startsWith('chat.'))return
    if(key)act({target:key})
  }
  stage.ondblclick=e=>{
    const key=keyOf(e.target)
    if(key?.endsWith('.title')||key?.startsWith('desktop.'))act({target:key,double:true})
    else if(key?.startsWith('chat.')&&!key.endsWith('.pin'))act({target:key,double:true})
  }
  for(const [id,node] of Object.entries(inputs)){
    node.oninput=e=>{
      // Chromium leaves a lone <br> after the last character is cut or deleted.
      // It is a caret placeholder, not a line break in the actor's next draft.
      if(!e.isComposing&&node.childNodes.length===1&&node.firstChild.nodeName==='BR')
        node.replaceChildren()
      act({target:id+'.input',text:node.tagName==='INPUT'?node.value:node.innerText})
    }
    node.onkeydown=e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
        e.preventDefault()
        if(id!=='gpt'||!driver.onGPT?.busy())act({target:id+'.send'})
      }
    }
  }

  function showFloat(x,y){
    display(float,state.drag?.id==='files.audio')
    float.style.left=x+14+'px';float.style.top=y+14+'px'
  }
  function reset(manual){
    live=manual;state=engine.initial();epoch=performance.now()
    if(embedded&&manual){
      state.stack=[]
      for(const w of Object.values(state.windows))w.closed=true
    }
    pending=null;suppress=false;cancelAnimationFrame(frame);audio.pause()
    document.activeElement?.blur()
    stage.inert=false
    thread.scrollTop=0
    document.body.classList.toggle('automatic',!live)
    display(cur,!live);display(float,false);sub.textContent=''
    paint(0)
  }
  function locate(key){
    const el=targets.get(key)
    if(!el)throw Error('未注册控件 '+key)
    const r=el.getBoundingClientRect(),base=cam.getBoundingClientRect()
    for(const u of [.5,.85,.15,.95,.05]){
      const x=r.left+r.width*u,y=r.top+r.height/2
      if(r.width&&r.height&&el.contains(document.elementFromPoint(x,y)))
        return [(x-base.left)/ratio,(y-base.top)/ratio]
    }
    throw Error('目标不可见或被遮挡 '+key)
  }
  const driver=desktopTimeline({
      reset,locate,paint,cur,sub,showFloat,movingWindows,
      targetSize:key=>{
        const r=targets.get(key).getBoundingClientRect()
        return Math.min(r.width,r.height)/ratio
      },
    dispatch:a=>engine.dispatch(state,a),
    snapshot:()=>structuredClone(state),
    restore:s=>{state=structuredClone(s)}
  })
  // A short engine diagnostic, independent of the story and the rendering clock.
  let saved
  function returnToLive(){
    driver.manual()
    if(saved){
      state=saved;saved=null;epoch=performance.now();update()
      if(state.focus)targets.get(state.focus)?.focus()
    }
  }
  function diagnostic(){
    if(!live){returnToLive();return}
    if(pending)return
    const previous=structuredClone(state)
    previous.menu=false;previous.drag=null;previous.audio=null;previous.scan=null;previous.noticeUntil=0
    for(const win of Object.values(previous.windows))win.opened=-1
    saved=previous
    try{
      driver.load([
        {at:.9,target:'qq.title',dx:-270,dy:34,duration:.85},
        {at:2.6,target:'chat.yao'},{at:3.6,target:'qq.input'},
        {at:4,target:'qq.input',text:'本地测试'},{at:4.6,target:'qq.send',keyboard:true},
        {at:5.7,target:'task.gpt'},{at:6.9,target:'gpt.title',dx:120,dy:44,duration:.8},
        {at:8.8,target:'gpt.min'}
      ])
      driver.play(9.6,returnToLive)
    }catch(err){returnToLive();throw err}
  }
  if(!film){
    demo.onclick=diagnostic
    document.addEventListener('keydown',e=>{
      if(!embedded&&e.key==='F8'){e.preventDefault();diagnostic()}
      if(e.key==='Escape'){
        if(!live)returnToLive()
        else if(state.menu)act({target:'menu.toggle'})
      }
    })
  }
  window.desktop=driver
  if(embedded){
    driver.chatView=chatView
    driver.chatTimeBreak=window.chatTimeBreak
    driver.refreshChat=update
    driver.vintage=qq.vintage
    driver.qqDefaults={id:'local',name:user,contacts:dialogs,seconds:location.search.includes('shell=xp')}
    driver.connectQQ=box=>{mailbox=box;driver.paintQQ(box.snapshot())}
    driver.paintQQ=s=>{
      qq.vintage?.update(s)
      state.chat=s.selected
      for(const chat of s.dialogs){
        let item=dialogs.find(d=>d.id===chat.id)
        if(!item||item.name!==chat.name||item.archived!==chat.archived){
          if(!item){item={id:chat.id};dialogs.push(item)}
          item.name=chat.name;item.archived=chat.archived
          qq.contactChanged?.(item);lastChat=''
        }
        state.messages[chat.id]=chat.messages
        state.drafts[chat.id]=chat.draft
        qq.setUnread?.(chat.id,chat.unread,chat.pinned,chat.muted)
      }
      update()
    }
    driver.restoreGPT=({draft,prompts})=>{
      state.gpt=draft;state.thread=[...prompts];state.ime=null
      state.audio=null;state.attached=false
      update()
    }
    driver.action=act
    driver.dock=(id,bounds)=>{
      if(bounds)docked.set(id,bounds)
      else docked.delete(id)
      update()
    }
    driver.restoreLayout=({stack,windows})=>{
      state.stack=[...stack]
      for(const [id,win] of Object.entries(windows))
        Object.assign(state.windows[id],win,{opened:-1,motion:null})
      state.drag=state.focus=state.ime=null
      update()
    }
    const style=document.createElement('style')
    style.textContent='html,body,#stage{background:transparent!important}#world-w11{visibility:hidden!important}#cursor{display:none!important}'
    document.head.append(style)
  }
  window.__setTime=driver.seek
  if(film)driver.load(openingScore(dialogs),openingCamera)
  else driver.manual()
  document.body.dataset.ready='yes'
  return driver.events()
}
