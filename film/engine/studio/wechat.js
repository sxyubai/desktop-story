// A second, independent chat shell using the same file sources, inbox and network.
(()=>{
  const atlas=new Image()
  atlas.src='/story/site/assets/avatars/chat-atlas.png'
  desktop.wechatReady=atlas.decode()
  const host=desktop,{node,button,symbol,panel,xp}=host.ui
  const icon=symbol('#08bb60','M25 14C24 8 14 5 8 11Q2 18 10 23L9 27L14 25L16 25Q14 14 25 14ZM25 16C13 16 14 31 27 30L31 32L30 29C38 24 33 16 25 16ZM12 13a1.5 1.5 0 1 0 .01 0M19 13a1.5 1.5 0 1 0 .01 0M22 21a1 1 0 1 0 .01 0M28 21a1 1 0 1 0 .01 0')
  icon.lastChild.setAttribute('fill-rule','evenodd')
  const {glyph,portrait,sticker}=createWechatArt(host)
  const width=Math.min(822,innerWidth),height=Math.min(648,innerHeight-(xp?44:64))
  const ui=panel({id:'wechat',label:'微信',icon,x:Math.round((innerWidth-width)/2),
    y:Math.max(0,Math.round((innerHeight-height-(xp?30:48))/2)),width,height,minWidth:576,minHeight:395})
  const header=ui.root.querySelector('header')
  const profile=host.wechatProfile||{id:'self',name:host.user||'我',avatar:host.roleAvatar,contacts:[{id:'helper',name:'文件传输助手',avatar:'helper'}]}
  function skin(mode='default'){
    if(!['default','spacious'].includes(mode))throw Error('未知微信界面')
    ui.root.classList.toggle('wx-spacious',!xp&&mode==='spacious')
  }
  skin(profile.skin)
  const wrap=node('div','wx-layout'),rail=node('div','wx-rail'),side=node('div','wx-side'),room=node('div','wx-room')
  const search=node('input'),list=node('div','wx-list'),heading=node('div','wx-heading'),thread=node('div','wx-thread')
  const compose=node('div','wx-compose'),bar=node('div','wx-bar'),draft=node('textarea'),emoji=node('div','wx-emoji')
  const ctrl=(key,label,fn,title)=>button('wechat.'+key,label,fn,title)
  const people=new Map([profile,...(profile.contacts||[]),...(profile.groups||[])].map(p=>[p.id,p]))
  const styleOf=p=>({...people.get(p.id),...p})
  let pins=new Set(),muted=new Set()
  for(const item of people.values()){
    if(item.pinned)pins.add(item.id)
    if(item.muted)muted.add(item.id)
  }
  function tool(key,title,fn,shape=key){
    const b=ctrl(key,'',fn,title)
    b.setAttribute('aria-label',title)
    b.append(glyph(shape));return b
  }
  function setPin(value){
    host.windows.pin('wechat',value)
    pin?.setAttribute('aria-pressed',String(value))
  }
  const pin=xp?null:tool('pin','置顶',()=>setPin(!host.windows.pinned('wechat')))
  if(!xp){
    const controls=header.querySelectorAll('button')
    controls.forEach((b,i)=>b.replaceChildren(glyph(['min','max','close'][i])))
    header.insertBefore(pin,controls[0])
  }
  function popup(event,items){
    const button=event.currentTarget.getBoundingClientRect()
    host.menu.open({clientX:button.left,clientY:button.bottom,target:event.currentTarget},items,'wechat')
  }
  function flip(set,id){
    if(set.has(id))set.delete(id)
    else set.add(id)
    paintList()
  }
  let state,mode='chat',filter='',last='',history=false
  const contacts=()=>state.dialogs.filter(c=>!c.archived)
  const selected=()=>state.dialogs.find(c=>c.id===state.selected)
  const enter=id=>{
    mode='chat';history=false;search.value=filter='';last=''
    chat.mailbox.select(id);draft.focus()
  }
  const switchTo=value=>{
    mode=value;history=false;search.value=filter='';refresh()
  }
  search.type='search';search.placeholder='搜索';search.dataset.control='wechat.search'
  search.oninput=()=>{filter=search.value.trim().toLowerCase();paintList()}
  draft.dataset.control='wechat.input';draft.setAttribute('aria-label','消息');draft.spellcheck=false;draft.placeholder=' '
  draft.oninput=()=>chat.mailbox.draft(draft.value)
  draft.onkeydown=e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();submit.click()}
  }
  const submit=ctrl('send','发送',()=>{chat.mailbox.send();draft.focus()})
  const chatBtn=tool('chat','聊天',()=>switchTo('chat')),peopleBtn=tool('contacts','通讯录',()=>switchTo('people'))
  const members=node('div','wx-members'),panelSearch=node('input')
  panelSearch.type='search';panelSearch.placeholder='搜索此会话的聊天记录';panelSearch.dataset.control='wechat.historySearch'
  panelSearch.oninput=()=>paintThread()
  function toggleHistory(){
    history=!history;panelSearch.value='';last='';refresh()
    if(history)panelSearch.focus()
  }
  function choose(voice=false,items=[]){chat.media.choose(ui.root,voice,items)}
  const searchBar=node('div','wx-search')
  const filesBtn=tool('box','聊天文件',()=>switchTo('files'))
  const unreadBtn=tool('compass','未读消息',()=>switchTo('unread'))
  const phoneBtn=tool('phone','登录设备',()=>info(profile.name,host.files.machineId+'  ·  '+(xp?'Windows XP':'Windows 11')))
  const moreBtn=tool('menu','设置',e=>popup(e,[
    {id:'online',checked:state.online,label:'在线',run:()=>chat.actions.online({value:!state.online})},
    !xp&&{id:'dark',checked:host.theme.current()==='dark',label:'系统深色模式',run:()=>host.theme.set(host.theme.current()==='dark'?'light':'dark')},
    {id:'close',label:'关闭窗口',run:ui.close}
  ]))
  rail.append(portrait(profile),chatBtn,peopleBtn,filesBtn,unreadBtn,node('span','wx-spacer'),phoneBtn,moreBtn)
  searchBar.append(glyph('search'),search,tool('add','发起聊天',()=>{switchTo('people');search.focus()}))
  side.append(searchBar,list)
  const quick=tool('quick','常用回复',e=>popup(e,['好的','收到','稍等一下'].map((text,i)=>({
    id:'quick.'+i,label:text,run:()=>insert(text)
  }))),'box')
  const snip=tool('scissors','截取虚拟桌面',()=>host.snip.start(draft))
  const paste=()=>host.drag.paste(draft)
  bar.append(tool('emoji','表情',()=>emoji.hidden=!emoji.hidden),quick,
    tool('chooseFile','发送文件',()=>choose()),snip,
    tool('snipMenu','截图选项',e=>popup(e,[
      {id:'capture',label:'截图',run:()=>host.snip.start(draft)},
      {id:'paste',label:'粘贴文件',disabled:!host.transfer.accepts(host.clipboard.read()),run:paste}
    ]),'down'),tool('chooseVoice','发送语音',()=>choose(true)),node('span','wx-spacer'),
    tool('audio','播放最近一条语音',()=>{
      const m=selected().messages.findLast(m=>m.attachment?.type==='voice')
      if(!m)return host.menu.notice('当前会话没有语音')
      const a=m.attachment
      host.clips.play(a.id,chat.media.record(a.id).bytes,()=>{})
    }),submit)
  function insert(text){
    draft.setRangeText(text,draft.selectionStart,draft.selectionEnd,'end')
    emoji.hidden=true;draft.oninput();draft.focus()
  }
  Array.from('😊😂😅😆🥰😃😴😭🤔😳😮😢😡😎👍👏🙏👋🤝💪🌹🎉🍵💚').forEach((face,i)=>{
    emoji.append(ctrl('emoji.'+i,face,()=>insert(face)))
  })
  const cat=ctrl('sticker','',()=>{chat.mailbox.send('[表情] 小鱼干');emoji.hidden=true;draft.focus()},'发送小鱼干')
  cat.append(sticker());emoji.append(cat)
  emoji.hidden=members.hidden=true
  wrap.addEventListener('pointerdown',e=>{
    if(!emoji.contains(e.target)&&!e.target.closest('[data-control="wechat.emoji"]'))emoji.hidden=true
    if(!members.contains(e.target)&&!e.target.closest('[data-control="wechat.members"]'))members.hidden=true
  })
  compose.append(draft,bar,emoji)
  room.append(heading,panelSearch,thread,compose,members)
  wrap.append(rail,side,room);ui.body.append(wrap)
  host.drag.target(compose,'wechat.composer',{
    label:'添加附件',
    accept:data=>host.transfer.accepts(data)&&!ui.root.querySelector('[data-picker]')&&'copy',
    drop(data){ui.launch();choose(false,host.transfer.resolve(data))}
  })
  function info(title,body){
    members.replaceChildren(node('strong','',title),node('p','',body),ctrl('dismiss','确定',()=>members.hidden=true))
    members.classList.add('wx-info');members.hidden=false
  }
  function showMembers(){
    if(!members.hidden){members.hidden=true;return}
    const c=selected()
    members.classList.remove('wx-info');members.replaceChildren()
    for(const member of c.members||[c])members.append(portrait(styleOf(member)),node('span','',member.name))
    members.hidden=false
  }
  function paintList(){
    const offset=list.scrollTop
    list.replaceChildren()
    let rows=contacts()
    if(mode==='files')rows=rows.filter(c=>c.messages.some(m=>m.attachment))
    if(mode==='unread')rows=rows.filter(c=>c.unread)
    unreadBtn.classList.toggle('wx-dot',contacts().some(c=>c.unread))
    const total=contacts().reduce((n,c)=>n+(muted.has(c.id)?0:c.unread||0),0)
    chatBtn.dataset.unread=total?String(Math.min(99,total)):''
    if(mode==='people')rows.sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'))
    else rows.sort((a,b)=>Number(pins.has(b.id))-Number(pins.has(a.id))||
        (b.messages.at(-1)?.at||0)-(a.messages.at(-1)?.at||0)||
        (people.get(a.id)?.rank??999)-(people.get(b.id)?.rank??999))
    for(const item of rows){
      const match=filter&&item.messages.findLast(m=>m.text?.toLowerCase().includes(filter))
      if(filter&&!item.name.toLowerCase().includes(filter)&&!match)continue
      const p=styleOf(item),row=ctrl('chat.'+item.id,'',()=>{
        const files=mode==='files'
        enter(item.id)
        if(files){toggleHistory();panelSearch.value='';paintThread(true)}
      },item.name)
      const msg=match||(mode==='files'?item.messages.findLast(m=>m.attachment):item.messages.at(-1))
      const name=node('span','wx-name',item.name),primary=node('div','wx-primary'),secondary=node('div','wx-secondary')
      primary.append(name)
      if(p.badge)primary.append(node('em','',p.badge))
      if(mode!=='people')primary.append(node('time','',msg?.time||''))
      const snippet=item.draft&&item.id!==state.selected?'[草稿] '+item.draft:msg?.text||''
      secondary.append(node('small','',mode==='people'?(item.members?'群聊 · '+item.members.length+' 人':'联系人'):snippet))
      if(muted.has(item.id))secondary.append(glyph('mute'))
      row.classList.toggle('chosen',item.id===state.selected)
      row.classList.toggle('pinned',pins.has(item.id))
      row.append(portrait(p),primary,secondary)
      if(item.unread)row.append(node('b',muted.has(item.id)||p.dot?'dot':'',item.unread>99?'99+':String(item.unread)))
      host.menu.bind(row,'wechat.chat',()=>[
        {id:'pin',label:pins.has(item.id)?'取消置顶':'置顶聊天',run:()=>flip(pins,item.id)},
        {id:'mute',label:'消息免打扰',checked:muted.has(item.id),run:()=>flip(muted,item.id)}
      ])
      list.append(row)
    }
    if(!list.childElementCount)list.append(node('p','','无搜索结果'))
    list.scrollTop=offset
  }
  function attachment(bubble,m){
    const a=m.attachment,entry=chat.media.record(a.id)
    if(a.type==='voice'){
      const play=ctrl('voice.'+m.uid,'',()=>host.clips.play(a.id,entry.bytes,draw),'播放语音')
      function draw(s){play.textContent=(s?.playing?'Ⅱ   ':'▶   ')+Math.max(1,Math.round(a.seconds-(s?.position||0)))+'″'}
      host.clips.bind(a.id,draw)
      const current=host.clips.state()
      draw(current?.key===a.id?current:null);bubble.append(play);return
    }
    const file=ctrl('file.'+m.uid,'',()=>{
      if(entry.ref)return host.apps.open(chat.media.local(a.id))
      if(entry.status==='pending')chat.media.accept({id:a.id})
    },a.name)
    file.className='wx-file'
    host.drag.file(file,()=>entry.ref)
    if(a.type==='image'&&entry.bytes){
      const img=node('img'),url=URL.createObjectURL(new Blob([entry.bytes]))
      img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;img.alt=a.name;img.draggable=false;file.append(img)
    }else{
      const filename=node('span','wx-filename',a.name)
      file.append(filename)
      const foot=node('span','wx-origin','微信电脑版')
      foot.prepend(icon.cloneNode(true))
      file.append(foot,node('span','wx-type','?'))
    }
    const status=node('small')
    entry.refresh=()=>{
      const pending=entry.status==='pending'
      file.dataset.control='wechat.'+(pending?'accept':'file')+'.'+m.uid
      const bytes=a.displaySize??a.size
      const size=bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':(bytes/1024).toFixed(1)+' KB'
      status.textContent=size+'  '+(pending?'点击保存':entry.ref?entry.status==='saved'?'已接收':'打开':'已拒绝')
      file.dataset.status=entry.status
    }
    entry.refresh();file.append(status);bubble.append(file)
  }
  function paintThread(filesOnly=false){
    const c=selected(),key=history?panelSearch.value.trim().toLowerCase():''
    if(ui.root.hidden)revealLatest=true
    const atBottom=ui.root.hidden||thread.scrollHeight-thread.scrollTop-thread.clientHeight<44
    const same=thread.dataset.chat===c.id
    thread.dataset.chat=c.id;thread.replaceChildren()
    let previous=null
    for(const m of c.messages){
      if(filesOnly&&!m.attachment)continue
      if(key&&!m.text?.toLowerCase().includes(key))continue
      if((m.stamp&&m.time)||host.story.chatTimeBreak(previous,m))thread.append(node('time','',m.time))
      if(m.time)previous=m
      if(m.withdrawn){thread.append(node('time','',m.text));continue}
      const person=m.mine?profile:styleOf(c.members?.find(v=>v.id===m.from)||c)
      const name=person.name
      const row=node('article',m.mine?'mine':''),col=node('div','wx-col'),bubble=node('div','wx-bubble')
      if(c.members&&!m.mine)col.append(node('small','',name))
      if(m.attachment)attachment(bubble,m)
      else if(m.sticker==='cat'||m.text==='[表情] 小鱼干'){
        bubble.classList.add('sticker');bubble.append(sticker())
      }else{
        bubble.textContent=m.text
        host.menu.bind(bubble,'wechat.message',()=>[
          {id:'copy',label:'复制',run:()=>host.clipboard.write({kind:'text',text:m.text})},
          m.mine&&m.uid&&{id:'recall',label:'撤回',run:()=>chat.mailbox.recall(m.uid)}
        ])
      }
      col.append(bubble);row.append(portrait(person),col);thread.append(row)
    }
    if(!same||atBottom||history||c.messages.at(-1)?.mine){
      thread.scrollTop=thread.scrollHeight
      for(const img of thread.querySelectorAll('.wx-file img'))if(!img.complete)
        img.addEventListener('load',()=>{if(img.isConnected)thread.scrollTop=thread.scrollHeight},{once:true})
    }
  }
  function refresh(){
    const c=selected()
    chatBtn.classList.toggle('active',mode==='chat');peopleBtn.classList.toggle('active',mode==='people')
    filesBtn.classList.toggle('active',mode==='files');unreadBtn.classList.toggle('active',mode==='unread')
    paintList()
    panelSearch.hidden=!history;compose.hidden=!!c.archived
    const signature=JSON.stringify([c.id,c.name,c.messages.length,c.messages.at(-1)?.uid,c.messages.filter(m=>m.withdrawn).length,state.online,history])
    if(last!==signature){
      heading.replaceChildren(node('strong','',c.name+(c.members?' ('+c.members.length+')':'')+(state.online?'':' · 离线')))
      if(history)heading.append(ctrl('historyClose','返回聊天',toggleHistory))
      heading.append(tool('history','聊天记录',toggleHistory),
        tool('historyMenu','查找内容',e=>popup(e,[
          {id:'messages',label:'查找聊天记录',run:()=>{if(!history)toggleHistory();panelSearch.focus()}},
          {id:'files',label:'文件与图片',run:()=>{if(!history)toggleHistory();paintThread(true)}}
        ]),'down'),
        tool('call','通话',()=>info(c.name,'当前为模拟桌面，没有连接通话设备。')),
        tool('members','聊天信息',showMembers))
      members.hidden=true
      last=signature;paintThread()
    }
    if(draft.value!==c.draft)draft.value=c.draft
    submit.disabled=!c.draft.trim()||!state.online
  }
  const chat=createMessenger(host,{channel:'wechat',label:'微信',profile,launch:ui.launch,
    connected:!!host.wechatProfile,muted:id=>muted.has(id),attach:get=>createChatFiles(host,get,xp,'wechat'),paint:s=>{state=s;refresh()}})
  // Hidden panels have zero scroll height. Defer alignment until the WM actually reveals them.
  let revealLatest=true
  new MutationObserver(()=>{
    if(ui.root.hidden||!revealLatest)return
    thread.scrollTop=thread.scrollHeight
    revealLatest=false
  }).observe(ui.root,{attributes:true,attributeFilter:['hidden']})
  function launch(){
    ui.launch()
    list.querySelector('.chosen')?.scrollIntoView({block:'nearest'})
    thread.scrollTop=thread.scrollHeight
    draft.focus({preventScroll:true})
  }
  // Seed an earlier exchange using saved virtual files, without generating a new
  // network packet, unread badge or download. Validate the batch before loading.
  function appendHistory({id,messages}){
    const saved=chat.session.save()
    const dialog=saved.mailbox.dialogs.find(c=>c.id===id&&!c.castHidden)
    if(!dialog||!Array.isArray(messages))throw Error('请选择会话并提供消息数组')
    const used=new Set(saved.mailbox.dialogs.flatMap(c=>c.messages.map(m=>m.uid)))
    for(const {text,path,time,from,mine=false,at=0,stamp=false,uid=crypto.randomUUID()} of messages){
      if(typeof uid!=='string'||!uid||used.has(uid))throw Error('历史消息编号重复或无效')
      used.add(uid)
      if(!Number.isFinite(at))throw Error('历史消息顺序必须为数字')
      const row={uid,at,mine:!!mine,time,from:mine?profile.id:from||id,text}
      if(stamp)row.stamp=true
      saved.mailbox.order=Math.max(saved.mailbox.order,at)
      if(path){
        const file=host.apps.lookup({path})
        if(file.dir)throw Error('附件必须是文件')
        const bytes=host.files.read(file.path)
        const image=/\.(png|jpe?g|gif|bmp|webp)$/i.test(file.name)
        const a={id:crypto.randomUUID(),type:image?'image':'file',name:file.name,modified:file.modified,
          size:bytes.length,displaySize:file.size}
        saved.media.push({id:a.id,a,ref:host.apps.reference(file),status:mine?'sent':'saved',content:bytes.toBase64()})
        row.attachment=a;row.text=text||(image?'[图片]':'[文件] '+file.name)
      }
      if(typeof row.text!=='string'||!row.text.trim())throw Error('请提供消息正文或附件')
      dialog.messages.push(row)
    }
    last=''
    chat.session.load(saved)
    return dialog.messages.length
  }
  host.apps.register('wechat',{label:'微信',actions:{...chat.actions,launch,
    history:appendHistory,
    appearance:({mode,bounds}={})=>{
      if(mode)skin(mode)
      if(bounds)host.windows.place('wechat',bounds)
      thread.scrollTop=thread.scrollHeight
      return ui.root.classList.contains('wx-spacious')?'spacious':'default'
    },
    open:({id})=>{enter(id);launch()},pin:({value})=>setPin(!!value)}})
  host.session.register('wechat',{save:()=>({...chat.session.save(),pins:[...pins],muted:[...muted],
      skin:ui.root.classList.contains('wx-spacious')?'spacious':'default'}),
    load(data){
      skin(data.skin||profile.skin)
      last='';pins=new Set(data.pins);muted=new Set(data.muted)
      chat.session.load(data)
    }})
  state=chat.mailbox.snapshot();refresh()
})()
