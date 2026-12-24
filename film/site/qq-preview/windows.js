// Studio stores millisecond dates. Authored histories may only have a local HH:mm[:ss].
window.chatTimeBreak=(previous,message)=>{
 if(!message?.time)return false
 if(!previous?.time)return true
 if(Number.isFinite(previous.sentAt)&&Number.isFinite(message.sentAt)){
   const elapsed=message.sentAt-previous.sentAt
   return elapsed<0||elapsed>=300000
 }
 const seconds=t=>{
   const m=/^(\d{1,2}):(\d\d)(?::(\d\d))?$/.exec(t)
   return m?Number(m[1])*3600+Number(m[2])*60+Number(m[3]||0):NaN
 }
 const delta=seconds(message.time)-seconds(previous.time)
 if(!Number.isFinite(delta))return message.time!==previous.time
 return (delta+86400)%86400>=300
}
// Opt-in stills on the film camera. Dimensions are in source-window pixels.
window.qqPreview=async function(mode,tiles,props={}){
 const nt=mode.startsWith('nt'),legacy08=mode.startsWith('xp08-')||mode==='xp-tabs'
 const panel=mode.endsWith('-panel'),tab=legacy08&&!panel,group=mode.endsWith('-group')||mode==='xp-tabs'
 const [W,H,scale]=nt?[1685,1208,.786]:panel?[408,896,1.05]:tab?[1325,1186,.796]:group?[1684,1166,.81]:[1389,1166,.81]
 const atlas=new Image();atlas.src='qq-preview/atlas.png';await atlas.decode()
 document.querySelector('#qq-proof')?.remove()
 document.querySelectorAll('#cursor,#subtitle,#qq-panel,#qq-chat,#stage>canvas,#fx-scan,#fx-flash,#blackout').forEach(el=>el.style.setProperty('visibility','hidden','important'))
 function picker(x,y,w,h,voice=false){
   if(!location.search.includes('shell='))return
   const b=box(x,y,w,h,'','cursor:pointer;z-index:9')
   b.dataset.control=voice?'qq.chooseVoice':'qq.chooseFile'
   b.title=voice?'发送语音':'发送文件'
   b.onclick=e=>{e.stopPropagation();window.parent.desktop?.qqMedia?.choose(root,voice)}
 }
 function chatTool(x,y,w,h,type){
   if(!location.search.includes('shell='))return
   const b=box(x,y,w,h,'','cursor:pointer;z-index:9')
   b.dataset.control='qq.'+type
   b.title=type==='emoji'?'表情':'聊天记录'
   b.onclick=e=>{e.stopPropagation();window.parent.desktop?.qqMedia?.tools(type)}
 }
 const root=document.createElement('div');root.id='qq-proof'
 document.querySelector('#camera').append(root)
 root.style.cssText=`position:absolute;left:${panel?1430:Math.round((1920-W*scale)/2)}px;top:${Math.round((1018-H*scale)/2)}px;width:${W}px;height:${H}px;transform-origin:0 0;transform:scale(${scale});z-index:800;overflow:hidden;border-radius:${nt?12:legacy08?10:panel?14:25}px;box-shadow:0 14px 38px #00112866;font-family:"Microsoft YaHei UI",sans-serif`
 function box(x,y,w,h,bg='',extra=''){
  let d=document.createElement('div');root.append(d)
  d.style.cssText=`position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${bg||'transparent'};${extra}`;return d
 }
 function txt(x,y,s,size=22,col='#111',weight=400,w=W-x,extra=''){
  let d=box(x,y,w,size*1.45,'',`display:flex;align-items:center;color:${col};font-size:${size}px;font-weight:${weight};white-space:pre;${extra}`);d.textContent=s;return d
 }
 function pic(key,x,y,width,round=false,extra=''){
  let [l,t,w,h]=tiles[key],k=(width||w)/w
  return box(x,y,w*k,h*k,`url("${atlas.src}") -${l*k}px -${t*k}px / ${1800*k}px ${2200*k}px no-repeat`,(round?'border-radius:50%;':'')+extra)
 }
 function mk(parent,css,text=''){
  const d=document.createElement('div');d.style.cssText=css;if(text!==''&&text!=null)d.textContent=text;parent.append(d);return d
 }
 const grad=(...colors)=>'linear-gradient('+colors.join(',')+')'
 const pale=grad('#fff','#eaf5ff 35%','#bad8f7'),blue='#122f70',edge='border:3px solid #426f9d;border-radius:14px;'
 const my=props.me||'北',peer=props.peer||'陈屿',room=props.room||'高三（7）班'
 const members=[my,peer,'王胖子','阿翔','老李','等风的帆','夏末','木头人','左耳钉','半瓶汽水','阿文','周小雨','小满','江南','一颗糖','小宇','小孟','思雨']
 const groupDialog=()=>{
  const all=Array.isArray(props.conversations)?props.conversations:[]
  return props.group||(Array.isArray(props.groups)?props.groups.find(g=>g&&g.kind==='group')||props.groups[0]:null)||all.find(d=>d&&(d.kind==='group'||Array.isArray(d.members)))||null
 }
 const groupInfo=d=>{
  const all=Array.isArray(props.conversations)?props.conversations:[]
  const explicit=!!(d||props.group||props.groups||props.members||all.some(x=>x&&(x.kind==='group'||Array.isArray(x.members))))
  const g=d||groupDialog()||{}
  const raw=Array.isArray(g.members)?g.members:Array.isArray(props.members)?props.members:null
  const gMembers=(raw||members).map((m,i)=>{
   if(typeof m==='string')return {id:m,name:m,index:i}
   return {...m,index:i,name:(m&&(m.name||m.id))||''}
  })
  return {fromConfig:explicit&&!!(raw||g.name||g.announcement!=null),name:g.name||room,announcement:g.announcement??g.notice??g.noticeText??null,members:gMembers,group:g}
 }
 const roleLabel=(member,i,g)=>{
  const m=member||{},grp=g||{}
  const raw=m.role??m.groupRole??m.title??m.roleLabel
  if(raw!=null&&String(raw).trim()){
   const s=String(raw).trim()
   if(/owner|群主/i.test(s))return '群主'
   if(/admin|管理/i.test(s))return '管理员'
   if(/member|成员/i.test(s))return '成员'
   return s
  }
  const owner=grp.ownerId??grp.owner
  if(owner!=null&&m.id===owner)return '群主'
  if(Array.isArray(grp.admins)&&grp.admins.includes(m.id))return '管理员'
  if(grp.admin&&typeof grp.admin==='string'&&grp.admin===m.id)return '管理员'
  if(Array.isArray(grp.adminIds)&&grp.adminIds.includes(m.id))return '管理员'
  return '成员'
 }
 const listConvs=()=>{
  const all=Array.isArray(props.conversations)?props.conversations:[]
  const byKind=()=>({
   contacts:Array.isArray(props.contacts)?props.contacts:all.filter(d=>d&&d.kind!=='group'&&!Array.isArray(d.members)),
   groups:Array.isArray(props.groups)?props.groups:all.filter(d=>d&&(d.kind==='group'||Array.isArray(d.members)))
  })
  return byKind()
 }
 const friendGroupOf=c=>{
  const v=c?.group??c?.groupName??c?.category??c?.friendGroup??c?.section??c?.['分组']
  if(v&&typeof v==='object')return v.name||v.title||'我的好友'
  return typeof v==='string'&&v.trim()?v.trim():'我的好友'
 }
 const tasks=document.querySelectorAll('.xp-task')
 tasks[0].querySelector('span').textContent=legacy08?'腾讯QQ 2008':'腾讯QQ'
 tasks[1].style.display=panel?'none':''
 tasks[1].querySelector('span').textContent=group?room+' - 群':'与 '+peer+' 交谈中'
 const layout08=()=>window.qq2008Layout({panel,root,W,H,grad,box,txt,pic,my,peer,room,group})
 if(panel&&legacy08)return layout08()
 if(panel){
  const rim='border:2px solid #416e9f;border-radius:7px;'
  root.style.background=grad('#2095ed','#65bcff 12%','#63b8ff 87%','#428fd1')
  box(0,0,W,43,grad('#0576cb','#69b4ff'),'border-bottom:2px solid #337bb7')
  pic('note',11,7,24);txt(40,5,'腾讯QQ - '+my,21,'white',700);pic('buttons',305,6,98)
  box(4,44,400,94,grad('#aedcff','#64b8ff 84%'))
  box(14,54,75,75,'white',rim);pic('old4',18,58,67)
  pic('online',102,64,32);txt(141,59,my+'   [在线]',21,blue,700)
  txt(103,93,props.signature||'离高考，还有 361 天',18,blue)
  box(12,139,384,35,'white',rim);txt(22,142,'查找好友...',18,'#929292')
  box(364,147,15,15,'','border-radius:50%;border:3px solid #2477b8')
  box(375,161,11,3,'#2477b8','transform:rotate(45deg)')
  box(12,182,384,632,'white',rim)
  box(14,184,380,43,pale,'border-bottom:2px solid #87abd0')
  ;['好友','群','最近联系人'].forEach((label,i)=>{
   const x=[15,136,240][i]
   if(!i)box(x,185,118,42,grad('#fff','#f8fbff'),'border-radius:6px 6px 0 0')
   pic(['qq','tabhead','note'][i],x+12,191,28);txt(x+49,190,label,19,blue,700)
  })
  function section(y,label){
   box(14,y,357,37,pale,'border-block:1px solid #9dbfde')
   txt(25,y+5,'▼   '+label,18,blue,700)
  }
  function buddy(y,key,name,offline=false,selected=false){
   if(selected)box(16,y,353,70,grad('#fff7da','#ffe299'),'border:1px solid #edbd55;border-radius:4px')
   pic(key,34,y+7,55,false,offline?'filter:grayscale(1);opacity:.65':'')
   txt(104,y+17,name,21,offline?'#929292':'#101010')
   if(selected)txt(169,y+17,'★',20,'#f28b02')
  }
  section(228,'我的好友   (2/3)')
  buddy(266,'old1',peer,false,true);buddy(337,'old2','王胖子');buddy(408,'old0','老李',true)
  section(479,'同学   (2/3)')
  buddy(517,'old3','阿翔');buddy(588,'rain2','夏末');buddy(659,'rain1','等风的帆',true)
  section(730,'家人   (0/1)');txt(34,773,'妈妈',19,'#939393')
  box(371,228,22,580,'#f9f8f7');box(371,229,22,22,'#d3e7ff');txt(375,230,'▲',13,blue);box(371,252,22,206,grad('#dbebff','#b8ceff'),rim)
  box(371,785,22,22,'#d3e7ff','border:1px solid #a8bcdf');txt(375,786,'▼',13,blue)
  ;['菜单','查找','消息管理'].forEach((q,i)=>{
   let x=[13,133,252][i];box(x,832,i===2?143:108,45,pale,rim)
   pic(['qq','op4','note'][i],x+9,840,28);txt(x+42,839,q,20,blue,600)
  })
  box(0,0,W,H,'','border:3px solid #145b97;border-radius:inherit;box-shadow:inset 1px 1px 3px white')
  return
 }
 if(!nt){
  const right=tab?938:group?1092:1367,left=tab?17:29,logY=tab?322:275,bar=tab?782:762
  root.style.background=tab?grad('#7acaff','#67c4ff 19%','#aed4f3 21%','#bcdaf4'):grad('#2594dd','#63b6ff 7%','#60b5ff 84%','#509fe4')
  box(0,0,W,76,grad('#0576cb','#69b4ff'),'border-bottom:3px solid #337bb7')
  let caption
  if(tab)layout08()
  else{
   pic('note',23,13);pic('buttons',W-176,13);caption=txt(75,10,group?room+' - 群':'与 '+peer+' 交谈中',38,'white',700)
   box(6,78,W-12,117,grad('#abdcff','#66b9ff 65%','#62b5ff'))
   let ops=group?['群空间','共享','群邮件','传文件','群设置']:['短信','视频','语音','传文件','邀请']
   ops.forEach((v,i)=>{let x=(group?[39,280,480,721,962]:[44,249,446,647,885])[i];pic('op'+(group?[4,3,0,3,2][i]:i),x,94);txt(x+86,105,v,38,blue,700)})
  }
  if(!tab)picker(group?721:647,94,201,87)
  let friendsBtn=null,friendsPanel=null,fScroll=null
  const xpBadges=new Map(),xpRows=new Map()
  // Use the same square portrait on the contact row and conversation header.
  const xpPortrait=(el,d,size)=>{
   const face=d?.avatar||d?.face
   const isGroup=d?.kind==='group'||Array.isArray(d?.members)
   const key=Object.hasOwn(tiles,face)?face:isGroup?'qq':'old'+[...String(d?.id||'')].reduce((n,c)=>(n+c.codePointAt(0))%5,0)
   const [l,t,w]=tiles[key],k=size/w
   el.style.background='url("'+atlas.src+'") -'+l*k+'px -'+t*k+'px / '+1800*k+'px '+2200*k+'px no-repeat'
   if(typeof face==='string'&&face.startsWith('url('))el.style.background=face
  }
  if(!tab){
   const fx=W-360
   friendsBtn=box(fx,12,150,56,grad('#f4fbff','#c7e6ff'),'border:3px solid #1a5d9c;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:25px;font-weight:700;color:#0b3b73;cursor:pointer;box-shadow:inset 0 1px 0 #fff;z-index:101;box-sizing:border-box')
   friendsBtn.textContent='好友列表';friendsBtn.title='打开好友列表';friendsBtn.dataset.control='qq.friends'
   friendsPanel=box(0,76,392,H-76,grad('#eef8ff','#fff 35%','#f7fcff'),'display:none;z-index:35;border-right:3px solid #145b97;box-shadow:4px 0 16px #0005;overflow:hidden')
   const fh=mk(friendsPanel,'position:absolute;left:0;top:0;width:392px;height:58px;background:linear-gradient(#0576cb,#69b4ff);color:#fff;font-size:25px;font-weight:700;display:flex;align-items:center;padding:0 12px 0 18px;box-sizing:border-box')
   mk(fh,'flex:1','好友列表')
   const closeBtn=mk(fh,'width:44px;height:40px;border:2px solid #1a5d9c;border-radius:8px;background:linear-gradient(#fff,#cfe7ff);color:#0b3b73;font-size:28px;line-height:36px;text-align:center;cursor:pointer;font-weight:700;flex:none','×')
   closeBtn.title='关闭好友列表';closeBtn.dataset.control='qq.friends.close'
   fScroll=mk(friendsPanel,'position:absolute;left:0;top:58px;right:0;bottom:0;overflow-y:auto;padding:10px 8px 18px;box-sizing:border-box;font-family:"Microsoft YaHei UI",sans-serif')
   fScroll.className='xp-friends'
   const makeSection=(label,count,key)=>{
    const head=mk(fScroll,'height:38px;margin:8px 2px 4px;padding:0 10px;box-sizing:border-box;display:flex;align-items:center;background:linear-gradient(#d9ecff,#b7d6f5);border:1px solid #8fb2d8;border-radius:6px;color:#123d76;font-size:21px;font-weight:700;cursor:pointer')
    head.dataset.control='friends.group.'+key;head.dataset.friendGroup=key;head.title='展开或收起分组';head.setAttribute('aria-expanded','true')
    mk(head,'width:24px;font-size:17px;flex:none','▼')
    mk(head,'flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis',label)
    mk(head,'font-size:17px;color:#315f93;flex:none;margin-left:6px',count)
    const body=mk(fScroll,'display:block')
    return {head,body}
   }
   const addRow=(parent,d,kind,sub)=>{
    const row=mk(parent,'height:68px;display:flex;align-items:center;gap:12px;padding:0 10px;box-sizing:border-box;border-radius:6px;cursor:pointer;position:relative;')
    row.dataset.conversation=d.id;row.dataset.kind=kind;row.dataset.control='chat.'+d.id;row.title='双击打开'
    row.dataset.online=String(d.online!==false)
    xpPortrait(mk(row,'width:52px;height:52px;flex:none;outline:1px solid #86a2ba'),d,52)
    const info=mk(row,'flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:2px;')
    mk(info,'font-size:23px;color:#101010;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;',d.name||d.id)
    mk(info,'font-size:16px;color:#66788c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;',sub||d.signature||'')
    const badge=mk(row,'min-width:28px;height:28px;padding:0 7px;box-sizing:border-box;border-radius:14px;background:#e64340;color:#fff;font-size:16px;font-weight:600;display:none;align-items:center;justify-content:center;flex:none')
    xpBadges.set(d.id,badge);xpRows.set(d.id,row)
    if(d.unread){badge.textContent=d.unread>99?'99+':String(d.unread);badge.style.display='flex'}
    return row
   }
   const rebuild=()=>{
   fScroll.replaceChildren();xpRows.clear();xpBadges.clear()
   const {contacts:listContacts,groups:listGroups}=listConvs()
   for(let i=listContacts.length-1;i>=0;i--)if(listContacts[i].archived)listContacts.splice(i,1)
   const byName=new Map(),order=[]
   for(const c of listContacts){const label=friendGroupOf(c);if(!byName.has(label)){byName.set(label,[]);order.push(label)}byName.get(label).push(c)}
   order.forEach((label,gi)=>{
    const list=byName.get(label),online=list.filter(c=>c.online!==false).length
    const sec=makeSection(label,online+'/'+list.length,'f'+gi)
    list.forEach(c=>addRow(sec.body,c,'private'))
   })
   if(listGroups.length){
    const sec=makeSection('群聊',String(listGroups.length),'groups')
    listGroups.forEach(g=>addRow(sec.body,{...g,kind:'group'},'group',(Array.isArray(g.members)?g.members.length:0)+' 人'))
   }
   if(!listContacts.length&&!listGroups.length)mk(fScroll,'padding:18px;color:#556;font-size:20px','暂无联系人')
   }
   rebuild()
   root.contactChanged=item=>{
     let c=props.conversations.find(d=>d.id===item.id)
     if(!c){c={id:item.id};props.conversations.push(c)}
     c.name=item.name;c.archived=item.archived;rebuild()
   }
   const setFriends=open=>{
    if(!friendsPanel)return
    friendsPanel.style.display=open?'block':'none'
    if(friendsBtn){
     friendsBtn.dataset.open=open?'true':'false'
     friendsBtn.style.background=open?grad('#ffe9a8','#f5c96d'):grad('#f4fbff','#c7e6ff')
    }
   }
   root.setFriendsOpen=setFriends
   root.toggleFriends=()=>setFriends(friendsPanel.style.display==='none')
   root.toggleFriendGroup=key=>{
    const heads=fScroll?[...fScroll.querySelectorAll('[data-friend-group]')]:[]
    const head=heads.find(h=>h.dataset.control===key||('friends.group.'+h.dataset.friendGroup)===key||h.dataset.friendGroup===key)
    if(!head)return
    const body=head.nextElementSibling;if(!body)return
    const show=body.style.display==='none'
    body.style.display=show?'block':'none'
    const arrow=head.firstElementChild;if(arrow)arrow.textContent=show?'▼':'▶'
    head.setAttribute('aria-expanded',String(show))
   }
  }
  box(left,logY-78,right-left,bar-logY+371,'white',tab?'border:3px solid #72abd6':edge)
  box(left+3,logY-75,right-left-6,76,pale,'border-bottom:3px solid #8eaed0;border-radius:10px 10px 0 0')
  const portrait=pic(tab?(group?'tabhead':'rain3'):group?'qq':'old1',left+10,logY-71,tab?55:65)
  if(!tab&&!group)root.setPortrait=d=>xpPortrait(portrait,d,65)
  const signature=txt(left+(tab?80:90),logY-69,tab?(group?room:peer+'：暑假还剩好多天 ^_^'):group?room+'：毕业以后，常联系':peer+'：暑假还剩好多天 ^_^',tab?33:38,blue,550)
  if(tab)pic('scroll',890,326)
  if(!tab&&!group)root.setPeer=({name,signature:status,kind})=>{
    caption.style.cssText+=';width:930px;overflow:hidden;display:block;text-overflow:ellipsis'
    signature.style.cssText+=';width:1210px;overflow:hidden;display:block;text-overflow:ellipsis'
    caption.textContent=kind==='group'?name+' - 群':'与 '+name+' 交谈中'
    signature.textContent=kind==='group'?(status||name):status?name+'：'+status:name
  }
  const lines=props.messages||(tab?[[my,'19:47:02','陈屿？'],[peer,'19:47:08','北哥？？你终于上线了！！'],[peer,'19:47:15','我还以为你掉茅坑里了哈哈哈'],[my,'19:47:18','你在哪？']]:group?[[my,'19:46:05','今晚有人去看流星雨吗？'],[peer,'19:46:06','我去！'],['王胖子','19:46:40','几点集合？']]:[[my,'19:47:02','陈屿？'],[peer,'19:47:08','北哥？？你终于上线了！！'],[peer,'19:47:15','我还以为你掉茅坑里了哈哈哈']])
  lines.forEach(([who,time,msg],i)=>{
   let y=logY+(tab?13:24)+i*(tab?110:148)
   txt(left+17,y,who+'  '+time,tab?31:38,who===my?'#007955':who===peer?'#0718c4':'#783099',500)
   txt(left+(tab?51:65),y+(tab?43:52),msg,tab?34:41,'#080808',500)
  })
  box(left+3,bar,right-left-6,tab?76:64,pale,'border-bottom:2px solid #86acd0')
  pic(tab?'tabedit':'edit',left+11,bar+4)
  if(!tab){chatTool(left+95,bar+2,61,60,'emoji');chatTool(29,1090,238,62,'history')}
  if(tab)txt(785,793,'聊天记录',32,'#002d51')
  txt(left+13,bar+(tab?80:73),props.draft??(group||tab?'':'别去'),tab?34:41,'black',500).style.width='max-content'
  root.lastChild.dataset.role='composition-anchor'
  root.lastChild.style.borderRight='3px solid #111'
  function btn(x,w,q){
   box(x,tab?1113:1077,w,tab?55:64,tab?grad('#ebfbff','#8bc8fa','#b8e5fa'):grad('#fff','#d9efff','#9acdf5'),tab?'border:3px solid #5183a7;border-radius:6px;'+(q.startsWith('发送')?'box-shadow:inset 0 0 0 3px #dfcf31':''):'border:3px solid #134973;border-radius:10px')
   txt(x,tab?1115:1079,q,tab?33:38,tab?'#053450':'#101820',500,w,'justify-content:center')
  }
  if(tab){txt(20,1119,'查看聊天记录请点击工具条右侧按钮',31,'#103657');btn(569,175,'关闭(C)');btn(762,175,'发送(S)')}
  else{btn(29,238,'聊天记录(H)');btn(284,232,'消息模式(T)');btn(right-380,156,'关闭(C)');btn(right-205,154,'发送(S)');btn(right-43,43,'↓')}
  if(group){
   const info=groupInfo()
   const gMembers=info.members
   const total=info.fromConfig?gMembers.length:(tab?'5/5':'9/42')
   const ann=info.announcement!=null&&String(info.announcement).trim()?String(info.announcement):(tab?'今晚八点集合':'今晚八点，水库大坝。')
   const x=right+21,w=W-x-27,y=tab?247:195,h=tab?333:337,m=tab?586:555
   for(let [t,n,title] of [[y,h,'群公告'],[m,H-m-25,'群成员 ('+total+')']]){
    box(x,t,w,n,'white',tab?'border:3px solid #81b8dd':edge)
    box(x+3,t+3,w-6,tab?54:69,pale,'border-radius:10px 10px 0 0;border-bottom:2px solid #94b2ce')
    txt(x+17,t+7,'▼  '+title,tab?30:37,blue,700)
   }
   String(ann).split('\n').slice(0,tab?1:3).forEach((line,i)=>txt(x+20,y+84+i*(tab?0:47),line,tab?32:37,'#111',400,w-40,'overflow:hidden;text-overflow:ellipsis'))
   txt(x+20,y+254,info.group?.date||'2009-06-12',tab?30:38)
   for(let i=0;i<Math.min(gMembers.length,tab?5:7);i++){
    const mm=gMembers[i],role=roleLabel(mm,i,info.group)
    let yy=m+(tab?64:86)+i*(tab?55:71)
    const face=mm.avatar||mm.face||(tab?['my','rain3','p4','rain0','rain1'][i]:['old4','old1','old2','old3','old0','rain1','rain2'][i])
    pic(tiles[face]?face:(tab?'my':'old4'),x+16,yy,tab?44:58,false,(!tab&&mm.online===false)?'filter:grayscale(1);opacity:.6':'')
    const suffix=role==='群主'?' (群主)':role==='管理员'?' (管理员)':''
    txt(x+(tab?70:89),yy+1,(mm.name||'')+suffix,tab?29:37,(!tab&&mm.online===false)?'#888':'#111')
   }
  }
  root.setSelected=id=>{
   for(const [rid,row] of xpRows){
    const sel=rid===id
    row.style.background=sel?grad('#fff7da','#ffe299'):'transparent'
    row.dataset.selected=sel?'true':'false'
   }
  }
  root.setUnread=(id,count)=>{
   const b=xpBadges.get(id);if(!b)return
   b.style.display=count?'flex':'none'
   b.textContent=count>99?'99+':String(count)
  }
  box(0,0,W,H,'','border:4px solid #145b97;border-radius:inherit;box-shadow:inset 2px 2px 4px #ebffff,inset -2px -2px 4px #428cd2');return
 }
 const fg='#e6e6e6',dim='#898989',gold='#dc9d35',line='#303030',base='#222',end=group?1412:1681
 root.style.background='#171717'
 const surface=box(4,58,1677,1146,base,'border-radius:12px')
 const localFace=face=>typeof face==='string'&&face.startsWith('url(assets/avatars/')
 const own=localFace(props.selfAvatar)||tiles[props.selfAvatar]?props.selfAvatar:'self'
 pic('brand',10,12)
 if(tiles[own])pic(own,100,10,36,true)
 else box(100,10,36,36,own,'border-radius:50%')
 box(123,33,15,15,'#00dc8a','border-radius:50%;border:2px solid #181818')
 txt(145,11,props.me||my,22,fg);if(props.signature)txt(309,13,props.signature,20,'#aaa')
 const topControls=pic('topctrl',1298,9),navFoot=pic('navfoot',16,1026)
 pic('nav',11,72);pic('search',99,75)
 const navLine=box(81,58,1,1146,line),sidebarLine=box(457,58,2,1146,line)
 const pinnedFill='#2f2f2f',selectedFill='#484848'
 function unreadBadge(x,y){
   return txt(x,y,'',15,'#fff',600,24,'display:none;height:24px;border-radius:12px;justify-content:center;pointer-events:none')
 }
 function countBadge(badge,count,muted=false){
   const width=count>99?42:count>=10?32:24
   badge.textContent=count>99?'99+':count>0?String(count):''
   badge.style.display=count>0?'flex':'none'
   badge.style.width=width+'px'
   badge.style.background=muted?'#4e4e4e':'#f74c30'
   return width
 }
 function muteBell(x,y){
   const bell=box(x,y,22,22,'','pointer-events:none')
   bell.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#929292" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v2M8.4 5.2A6 6 0 0 1 18 10v5l3 3h-2M5.9 9v6L3 18h12.5M8 21h8M2 3l19 19"/></svg>'
   return bell
 }
 if(!props.conversations||group){
   // Legacy history arrays have one active conversation. Additional rows are opt-in.
   const chats=props.conversations||props.sidebar||[{name:group?room:peer,avatar:'face',selected:true}]
   const total=chats.reduce((sum,c)=>sum+(c.muted?0:Number(c.unread)||0),0)
   if(total)countBadge(unreadBadge(49,69),total)
   chats.slice().sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)).forEach(({name,avatar,selected,time,preview,pinned,muted,unread},i)=>{
     const y=136+i*96
     if(pinned)box(82,y,375,96,pinnedFill)
     if(selected)box(85,y+3,369,90,selectedFill,'border-radius:9px')
     if(tiles[avatar])pic(avatar,100,y+18,60,true)
     else box(100,y+18,60,60,avatar||'#475566','border-radius:50%')
     txt(178,y+15,name,22,fg,400,184,'overflow:hidden')
     let reserved=0
     if(unread){
       const badge=unreadBadge(0,y+54)
       reserved=countBadge(badge,unread,muted)
       badge.style.left=(439-reserved)+'px'
     }else if(muted){muteBell(416,y+54);reserved=22}
     txt(178,y+50,preview||'',18,dim,400,255-reserved,'overflow:hidden')
     txt(325,y+20,time||'',16,dim,400,114,'justify-content:flex-end')
   })
   txt(484,79,group?room+' (28)':peer,25,group?fg:gold,700)
 }
 const ntHeader=pic(group?'gheader':'header',1334,79)
 const headerLine=box(459,134,1222,2,line)
 const composeLine=box(459,979,end-459,2,line)
 chatTool(483,993,43,43,'emoji');chatTool(end-70,993,45,43,'history')
 picker(592,993,42,43);picker(822,993,39,43,true)
 const ntTools=pic(group?'gtools':'tools',485,996)
 const historyIcon=pic('clock',end-66,998),sendIcon=pic('send',end-175,1134)
 sendIcon.className='nt-send-atlas'
 const ntBar=box(end-13,group?721:629,11,group?257:349,'#404040','border-radius:6px')
 // NT 私聊按场景数据生成。按绝对时间重建状态，允许并行渲染和倒放。
 if(!group && Array.isArray(props.conversations)){
   const dialogs=props.conversations
   if(new Set(dialogs.map(d=>d.id)).size!==dialogs.length) throw Error('重复会话 id')
   const crop='overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'
   function avatar(face,x,y,w){
     if(tiles[face])return pic(face,x,y,w,true)
     return box(x,y,w,w,face,'border-radius:50%;background-repeat:no-repeat')
   }
   const heading=txt(484,79,'',25,fg,600,795,crop)
   const list=box(82,136,375,1067,base,'overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:#444 transparent')
   list.className='nt-chat-list'
   const overall=unreadBadge(49,69)
   overall.dataset.qqUnread='total'
   const thread=box(459,136,1205,842,'','overflow:hidden')
   function move(el,parent){parent.append(el);return el}
   ntBar.style.display='none'
   const searchInput=document.createElement('input')
   searchInput.type='text';searchInput.placeholder='搜索';searchInput.autocomplete='off'
   searchInput.dataset.control='qq.search';searchInput.title='搜索会话'
   searchInput.style.cssText='position:absolute;left:137px;top:79px;width:244px;height:36px;box-sizing:border-box;border:0;background:#2f2f2f;color:#eee;font-size:17px;padding:0 2px;outline:none;z-index:120;font-family:"Microsoft YaHei UI",sans-serif'
   root.append(searchInput)
   // In QQNT the member rail shares the chat surface down to the bottom of the window.
   const groupPanel=box(1411,136,270,1068,base,'display:none;box-sizing:border-box;border-left:1.5px solid #2f2f2f;border-bottom-right-radius:12px;overflow:hidden;font-family:"Microsoft YaHei UI",sans-serif;z-index:100')
   groupPanel.dataset.control='qq.group'
   mk(groupPanel,'position:absolute;left:16px;top:28px;right:16px;height:28px;color:#e6e6e6;font-size:21px;font-weight:500','群公告')
   mk(groupPanel,'position:absolute;right:27px;top:37px;width:10px;height:10px;border:1.5px solid #bbb;border-left:0;border-bottom:0;transform:rotate(45deg)').ariaHidden='true'
   const gpAnn=mk(groupPanel,'position:absolute;left:16px;top:79px;right:16px;height:151px;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#404040 transparent;color:#898989;font-size:17px;line-height:25px;white-space:pre-wrap;overflow-wrap:anywhere')
   gpAnn.dataset.control='qq.group.announcement'
   mk(groupPanel,'position:absolute;left:0;top:269px;right:0;height:1.5px;background:#2f2f2f')
   const gpMembersTitle=mk(groupPanel,'position:absolute;left:16px;top:298px;right:48px;height:26px;color:#e6e6e6;font-size:21px;font-weight:500','群聊成员')
   const memberButton=mk(groupPanel,'position:absolute;right:8px;top:289px;width:42px;height:42px;cursor:pointer')
   memberButton.title='搜索群成员'
   memberButton.setAttribute('role','button')
   memberButton.setAttribute('aria-label',memberButton.title)
   memberButton.dataset.control='qq.group.search'
   memberButton.tabIndex=0
   function lens(parent,x,y){
     mk(parent,'position:absolute;left:'+x+'px;top:'+y+'px;width:13px;height:13px;border:1.5px solid #bbb;border-radius:50%;pointer-events:none').ariaHidden='true'
     mk(parent,'position:absolute;left:'+(x+11)+'px;top:'+(y+14)+'px;width:8px;height:1.5px;background:#bbb;transform:rotate(45deg);pointer-events:none').ariaHidden='true'
   }
   lens(memberButton,10,14)
   const searchMembers=mk(groupPanel,'position:absolute;left:16px;top:291px;right:16px;height:42px;box-sizing:border-box;border:1.5px solid #0078d4;border-radius:12px;background:#2f2f2f;display:none')
   lens(searchMembers,11,11)
   const memberInput=document.createElement('input')
   memberInput.type='text';memberInput.placeholder='搜索';memberInput.autocomplete='off'
   memberInput.title='搜索群成员';memberInput.dataset.control='qq.group.query'
   memberInput.style.cssText='height:100%;width:100%;box-sizing:border-box;color:#eee;border:0;outline:none;background:none;font:20px "Microsoft YaHei UI",sans-serif;padding:0 31px 0 37px'
   searchMembers.append(memberInput)
   const gpMembers=mk(groupPanel,'position:absolute;left:0;top:347px;right:0;bottom:0;overflow-y:auto;padding:0 16px 12px;box-sizing:border-box;scrollbar-width:thin;scrollbar-color:#404040 transparent')
   gpMembers.dataset.control='qq.group.members'
   let previousMemberScroll=0
   function filterMembers(){
     const needle=memberInput.value.toLowerCase().trim()
     for(const row of gpMembers.children)row.style.display=row.dataset.lookup.includes(needle)?'flex':'none'
     gpMembers.scrollTop=needle?0:previousMemberScroll
   }
   function memberSearch(active){
     if(active)previousMemberScroll=gpMembers.scrollTop
     gpMembersTitle.hidden=memberButton.hidden=active
     searchMembers.style.display=active?'block':'none'
     if(active)memberInput.focus()
     else{memberInput.value='';filterMembers()}
   }
   memberButton.onclick=e=>{e.stopPropagation();memberSearch(true)}
   memberButton.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();memberSearch(true)}}
   memberInput.oninput=filterMembers
   memberInput.onblur=()=>{if(!memberInput.value)memberSearch(false)}
   memberInput.onkeydown=e=>{
     e.stopPropagation()
     if(e.key==='Escape'){e.preventDefault();memberSearch(false);memberButton.focus()}
   }
   const memberAvatar=(mem,size)=>{
     const face=mem.avatar||mem.face
     if(localFace(face)){
       const d=document.createElement('div')
       d.style.cssText='width:'+size+'px;height:'+size+'px;border-radius:50%;flex:none'
       d.style.background=face
       return d
     }
     if(face&&tiles[face]){
       const [l,t,w,h]=tiles[face],k=size/w
       const d=document.createElement('div')
       d.style.cssText='width:'+size+'px;height:'+size+'px;border-radius:50%;flex:none;background:url("'+atlas.src+'") -'+l*k+'px -'+t*k+'px / '+1800*k+'px '+2200*k+'px no-repeat;'
       return d
     }
     const palette=['#5b8fc9','#7a9e6b','#b98562','#8b6fb3','#c27a8c','#5b9aa3']
     const s=String(mem.name||mem.id||'?')
     const d=document.createElement('div')
     d.style.cssText='width:'+size+'px;height:'+size+'px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;color:#fff;font-size:'+Math.round(size*.42)+'px;font-weight:600;background:'+palette[[...s].reduce((a,ch)=>a+ch.charCodeAt(0),0)%palette.length]
     d.textContent=s.trim().charAt(0)||'?'
     return d
   }
   let dx=0,dy=0
   const fitColumns=isGroup=>{
     const edge=(isGroup?1412:1681)+dx
     thread.style.width=((isGroup?952:1205)+dx)+'px'
     composeLine.style.width=(edge-459)+'px'
     historyIcon.style.left=(edge-66)+'px'
     sendIcon.style.left=(edge-175)+'px'
     const historyHit=root.querySelector('[data-control="qq.history"]')
     if(historyHit)historyHit.style.left=(edge-70)+'px'
   }
   const renderGroupPanel=d=>{
     const isGroup=d?.kind==='group'
     if(groupPanel.dataset.room===(isGroup?d.id:''))return
     memberSearch(false)
     previousMemberScroll=gpMembers.scrollTop=0
     groupPanel.dataset.room=isGroup?d.id:''
     groupPanel.style.display=isGroup?'block':'none'
     root.classList.toggle('nt-group-active',isGroup)
     fitColumns(isGroup)
     for(const [icon,kind] of [[ntHeader,'header'],[ntTools,'tools']]){
       const [x,y]=tiles[(isGroup?'g':'')+kind]
       icon.style.backgroundPosition=(-x)+'px '+(-y)+'px'
     }
     if(!isGroup)return
     const info=groupInfo(d)
     const ann=info.announcement!=null&&String(info.announcement).trim()?String(info.announcement):'暂无群公告'
     gpAnn.textContent=ann
     gpMembersTitle.textContent='群聊成员 '+info.members.length
     gpMembers.replaceChildren()
     info.members.forEach((mem,i)=>{
       const row=document.createElement('div')
       row.dataset.lookup=[mem.name,mem.id,mem.remark,mem.nick,mem.number].filter(Boolean).join(' ').toLowerCase()
       row.style.cssText='height:48px;display:flex;align-items:center;gap:10px;'
       const av=memberAvatar(mem,30);row.append(av)
       const nm=document.createElement('span')
       nm.style.cssText='flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:19px;color:'+(mem.online===false?'#777':dim)
       nm.textContent=mem.name||mem.id||'';row.append(nm)
       const role=roleLabel(mem,i,info.group)
       if(role&&role!=='成员'){
         const badge=document.createElement('span')
         badge.textContent=role
         badge.style.cssText='flex:none;border-radius:6px;padding:2px 8px;font-size:14px;line-height:20px;'+(role==='群主'?'background:#503426;color:#ff9438':'background:#13394d;color:#008ae2')
         row.append(badge)
       }
       gpMembers.append(row)
     })
   }
   const pinArea=mk(list,'position:absolute;top:0;left:0;width:100%;pointer-events:none;background:'+pinnedFill)
   let query=''
   const isPinned=d=>!!(d.pinned??d.top??d.sticky??d.isTop)
   const paintStatus=r=>{
     const {row,d,badge,bell,preview}=r
     const count=Number(d.unread)||0,muted=!!d.muted
     row.dataset.pinned=String(r._pinned)
     row.dataset.muted=String(muted)
     const width=countBadge(badge,count,muted)
     badge.style.left=(354-width)+'px'
     bell.style.display=muted&&!count?'block':'none'
     preview.style.width=(261-(count?width+7:muted?29:0))+'px'
   }
   const makeRow=(d,index)=>{
     const row=move(box(3,3+96*index,369,90,'','border-radius:9px;cursor:pointer'),list)
     row.dataset.conversation=d.id;row.dataset.control='chat.'+d.id
     row.dataset.kind=d.kind||'private'
     row.title='打开会话'
     const badge=move(unreadBadge(330,51),row)
     badge.dataset.qqUnread=d.id
     const bell=move(muteBell(331,52),row)
     bell.dataset.qqMuted=d.id
     move(avatar(d.avatar||'face',15,15,60),row).dataset.contactAvatar=d.id
     const title=move(txt(93,13,d.name,22,fg,400,203,'display:block;line-height:32px;'+crop),row)
     const stamp=move(txt(270,16,'',16,dim,400,84,'left:auto;right:15px;width:max-content;max-width:112px;overflow:hidden;justify-content:flex-end'),row)
     stamp.dataset.qqTime=d.id
     const preview=move(txt(93,48,'',18,dim,400,261,'display:block;line-height:26px;'+crop),row)
     const log=move(box(0,0,1205,842,'','overflow-y:auto;overflow-x:hidden;width:100%;height:100%;scrollbar-width:thin;scrollbar-color:#404040 #171717'),thread)
     const content=move(box(0,0,1,1,'','position:absolute;left:0;top:0;width:100%;height:0'),log)
     const makeBubble=m=>{
       const line=move(box(0,0,1205,0,'','display:flex;align-items:flex-start;gap:12px;padding:0 13px 0 28px;flex-direction:'+(m.mine?'row-reverse':'row')+';width:100%;box-sizing:border-box;'),content)
       const member=d.kind==='group'&&d.members?.find(v=>v.id===m.from)
       const peer=member&&(member.avatar||dialogs.find(v=>v.id===member.id)?.avatar)
       const icon=move(avatar(m.mine?own:peer||d.avatar||'face',0,0,48),line)
       icon.style.cssText+=';position:relative;flex:none'
       const bubble=move(box(0,0,0,0,m.mine?'#363636':'#3b3b3b',
          'position:relative;display:flex;align-items:center;border-radius:18px;padding:12px 15px;color:#f2f2f2;font-size:21px;line-height:33px;width:fit-content;height:auto;max-width:740px'),line)
       if(member&&!m.withdrawn){
         line.style.paddingTop='28px'
         icon.style.marginTop='-28px'
         const header=mk(line,'position:absolute;top:0;'+(m.mine?'right:73px':'left:88px')+';display:flex;align-items:center;gap:6px;height:24px;white-space:nowrap;font-size:17px;color:#888')
         const role=roleLabel(member,0,d)
         if(role!=='成员'||member.level!=null){
           const badge=[member.level!=null?'LV'+member.level:'',role==='成员'?'':role].filter(Boolean).join(' ')
           mk(header,'font-size:15px;line-height:24px;padding:0 6px;border-radius:6px;'+(role==='群主'?'color:#ff9338;background:#543623':role==='管理员'?'color:#008af5;background:#14384e':'color:#aaa;background:#3b3b3b'),badge)
         }
         mk(header,'max-width:540px;'+crop,member.name)
       }
       bubble.dataset.kind=m.voice?'voice':'text'
       let progress
       if(m.attachment&&window.parent.desktop?.qqMedia){
         bubble.style.flexDirection='column'
         if(m.attachment.type==='file'){
           bubble.style.padding='0';bubble.style.borderRadius='12px'
           bubble.dataset.kind='file'
         }
         const media=mk(bubble,'')
         window.parent.desktop.qqMedia.render(media,m)
       }else if(!m.voice){
         const label=document.createElement('span')
         label.style.cssText='display:block;white-space:pre-wrap;overflow-wrap:anywhere;min-width:0'
         label.textContent=m.text||''
         bubble.append(label)
         if(m.withdrawn){
           icon.style.visibility='hidden'
           line.style.justifyContent='center'
           bubble.style.cssText+=';background:#191919;color:#999;font-size:18px;padding:4px 14px'
         }else if(m.mine&&m.uid&&window.parent.desktop?.qqMedia){
           bubble.oncontextmenu=e=>{
             e.preventDefault()
             root.querySelector('.qq-recall')?.remove()
             const menu=mk(root,'position:absolute;z-index:180;padding:12px 32px;background:#333;border:1px solid #555;border-radius:8px;color:white;font-size:21px;cursor:pointer','撤回')
             const r=root.getBoundingClientRect()
             menu.className='qq-recall';menu.dataset.control='qq.recall.'+m.uid
             menu.style.left=Math.min(1510,(e.clientX-r.left)*W/r.width)+'px'
             menu.style.top=Math.min(1110,(e.clientY-r.top)*H/r.height)+'px'
             menu.onclick=event=>{event.stopPropagation();menu.remove();window.parent.desktop.apps.send('qq','recall',{uid:m.uid})}
             document.addEventListener('pointerdown',event=>{if(!menu.contains(event.target))menu.remove()},{once:true,capture:true})
           }
         }
       }else{
         bubble.style.cssText+=';gap:12px;white-space:nowrap;line-height:39px'
         const samples=m.samples||[]
         const count=Math.round(Math.min(32,m.voice<5?4+(m.voice-1)*1.5:m.voice<15?10+1.2*(m.voice-5):22+(m.voice-15)*2/3))
         const button=document.createElement('div')
         button.style.cssText='display:grid;place-items:center;width:39px;height:39px;background:#ffffff30;border-radius:50%'
         const strip=document.createElement('div')
         strip.style.cssText='display:flex;align-items:center;gap:3px;height:39px;position:relative'
         const bars=Array.from({length:count},(_,i)=>{
           const bar=document.createElement('i')
           const peak=Math.max(0,...samples.slice(Math.floor(i*samples.length/count),Math.ceil((i+1)*samples.length/count)))
           bar.style.cssText='display:block;width:3px;border-radius:2px;height:'+Math.round(11+Math.sqrt(peak)*12)+'px'
           strip.append(bar);return bar
         })
         const head=move(box(0,-5,2,49,'linear-gradient(transparent,#fff 30%,#fff 70%,transparent)'),strip)
         bubble.append(button,strip,document.createTextNode(m.voice+'″'))
         progress=t=>{
           const dt=t-m.play,playing=dt>=0&&dt<m.duration,ratio=playing?dt/m.duration:1
           if(button.dataset.state!==String(playing)){
             button.dataset.state=String(playing)
             button.innerHTML='<svg viewBox="0 0 24 24" width="23" height="23" fill="white">'+(playing?
               '<rect x="6" y="4" width="4" height="16" rx="2"/><rect x="14" y="4" width="4" height="16" rx="2"/>':
               '<path d="M6 5Q6 2 9 4L20 10Q23 12 20 14L9 20Q6 22 6 19Z"/>')+'</svg>'
           }
           bars.forEach((bar,i)=>bar.style.background=i<count*ratio?'#eee':'#858585')
           head.hidden=!playing;head.style.left=100*ratio+'%'
         }
       }
       return {m,line,h:bubble.offsetHeight+36,progress,bubble}
     }
     const bubbles=(d.messages||[]).map(makeBubble)
     const r={d,row,title,stamp,preview,badge,bell,log,content,bubbles,makeBubble,_index:index,_at:-Infinity,_searchText:(d.name||'').toLowerCase(),_match:true,_pinned:isPinned(d),_stick:true,_top:0}
     paintStatus(r)
     return r
   }
   const rows=dialogs.map(makeRow)
   const findRow=id=>rows.find(r=>r.d.id===id)
   const updateTotal=()=>{
     const total=rows.reduce((sum,r)=>sum+(!r.d.archived&&!r.d.muted?Number(r.d.unread)||0:0),0)
     countBadge(overall,total)
   }
   root.setUnread=(id,count,pinned,muted)=>{
     const r=findRow(id)
     if(!r)return
     const resort=pinned!==undefined&&r._pinned!==!!pinned
     if(!resort&&r.d.unread===count&&(muted===undefined||!!r.d.muted===!!muted))return
     r.d.unread=count
     if(muted!==undefined)r.d.muted=!!muted
     if(resort)r._pinned=r.d.pinned=!!pinned
     paintStatus(r);updateTotal()
     if(resort)layoutRows()
   }
   root.contactChanged=item=>{
     let r=findRow(item.id)
     if(!r){r=makeRow({id:item.id,name:item.name,messages:[]},rows.length);rows.push(r)}
     r.d.name=item.name;r.title.textContent=item.name;r.d.archived=item.archived
   }
   const layoutRows=()=>{
     const visible=rows.filter(r=>r._match&&!r.d.archived)
     visible.sort((a,b)=>{
       if(a._pinned!==b._pinned)return a._pinned?-1:1
       if(a._at!==b._at)return (b._at??-Infinity)-(a._at??-Infinity)
       return a._index-b._index
     })
     const show=new Set(visible)
     pinArea.style.height=visible.filter(r=>r._pinned).length*96+'px'
     updateTotal()
     for(const r of rows)if(!show.has(r))r.row.style.display='none'
     let top=3
     for(const r of visible){r.row.style.display='block';r.row.style.top=top+'px';top+=96}
   }
   const applySearch=()=>{
     const q=query.trim().toLowerCase()
     for(const r of rows)r._match=!q||r._searchText.includes(q)
     layoutRows()
   }
   searchInput.addEventListener('input',()=>{query=searchInput.value;applySearch()})
   searchInput.addEventListener('keydown',e=>{
     if(e.key==='Escape'){searchInput.value='';query='';applySearch();searchInput.blur()}
   })
   root.setSearch=text=>{searchInput.value=String(text??'');query=searchInput.value;applySearch()}
   root.togglePin=id=>{
     const r=findRow(id);if(!r)return
     const next=!isPinned(r.d)
     r.d.pinned=next
     if('top' in r.d)r.d.top=next
     if('sticky' in r.d)r.d.sticky=next
     if('isTop' in r.d)r.d.isTop=next
     r._pinned=next
     paintStatus(r)
     layoutRows()
   }
   // Reconcile the same message list on live input, forward playback and reverse seeks.
   root.setMessages=(id,messages)=>{
     const chat=rows.find(r=>r.d.id===id)
     if(!chat)return
     let i=0
     while(i<messages.length&&chat.bubbles[i]&&JSON.stringify(chat.bubbles[i].m)===JSON.stringify(messages[i]))i++
     for(const old of chat.bubbles.splice(i)){old.line.remove();old.clock?.remove()}
     if(i<messages.length){
       chat.log.hidden=false
       for(;i<messages.length;i++)chat.bubbles.push(chat.makeBubble(messages[i]))
     }
   }
   let activeChat=null
   // QQNT expands the conversation pane. The two rails, text and input height stay fixed.
   root.resizeNT=(width,height)=>{
     if(dx===width-W&&dy===height-H)return
     dx=width-W;dy=height-H
     Object.assign(root.style,{width:width+'px',height:height+'px'})
     root.style.setProperty('--nt-dx',dx+'px')
     root.style.setProperty('--nt-dy',dy+'px')
     for(const el of [surface,navLine,sidebarLine])el.style.height=(1146+dy)+'px'
     surface.style.width=(1677+dx)+'px'
     topControls.style.left=(1298+dx)+'px'
     navFoot.style.top=(1026+dy)+'px'
     list.style.height=(1067+dy)+'px'
     ntHeader.style.left=(1334+dx)+'px'
     heading.style.width=(795+dx)+'px'
     headerLine.style.width=(1222+dx)+'px'
     groupPanel.style.left=(1411+dx)+'px'
     groupPanel.style.height=(1068+dy)+'px'
     thread.style.height=(842+dy)+'px'
     composeLine.style.top=(979+dy)+'px'
     historyIcon.style.top=(998+dy)+'px'
     ntTools.style.top=(996+dy)+'px'
     sendIcon.style.top=(1134+dy)+'px'
     for(const key of ['emoji','history','chooseFile','chooseVoice']){
       const hit=root.querySelector('[data-control="qq.'+key+'"]')
       if(hit)hit.style.top=(993+dy)+'px'
     }
     fitColumns(root.classList.contains('nt-group-active'))
     const r=findRow(activeChat)
     if(r&&r._stick!==false)r._top=r.log.scrollTop=r.log.scrollHeight
   }
   root.renderChat=(id,t)=>{
     const prev=activeChat?findRow(activeChat):null
     if(prev&&!prev.log.hidden){
       prev._stick=prev.log.scrollHeight-prev.log.scrollTop-prev.log.clientHeight<=40
       prev._top=prev.log.scrollTop
     }
     renderGroupPanel(findRow(id)?.d)
     for(const r of rows){
       const {d,row,stamp,preview,log,content,bubbles}=r
       const active=d.id===id
       row.dataset.selected=String(active)
       row.style.background=active?selectedFill:'transparent'
       log.hidden=!active
       if(active)heading.textContent=d.kind==='group'?d.name+' ('+d.members.length+')':d.name
       const visible=bubbles.filter(({m})=>m.at<=t)
       const last=visible.at(-1)?.m
       let lastText=d.preview??''
       if(last?.voice)lastText='[语音]'
       else if(last){
         if(d.kind==='group'&&!last.mine){
           const sender=(d.members||[]).find(member=>member.id===last.from)
           lastText=(sender?sender.name+'：':'')+(last.text||'')
         }else lastText=last.text||''
       }
       preview.textContent=lastText
       stamp.textContent=last?.time??d.time??''
       r.title.style.width=(stamp.textContent?Math.max(140,253-(stamp.scrollWidth||50)):261)+'px'
       r._at=last?.at??-Infinity
       r._searchText=((d.name||'')+' '+lastText+' '+(stamp.textContent||'')).toLowerCase()
       if(active){
         let top=16,previous=null
         for(const entry of bubbles){
           const {line,h,m,progress,bubble}=entry
           line.style.display=m.at>t?'none':'flex'
           if(entry.clock)entry.clock.style.display='none'
           if(m.at>t)continue
           const timed=!m.time&&!previous&&d.time?{...m,time:d.time}:m
           if(window.chatTimeBreak(previous,timed)){
             if(!entry.clock){
               const clock=entry.clock=move(txt(0,0,'',18,dim,400,70,'border-radius:17px;justify-content:center;background:#181818;height:33px;min-width:70px;width:max-content;padding:0 12px;box-sizing:border-box'),content)
               clock.style.left='50%';clock.style.transform='translateX(-50%)'
               clock.dataset.qqSeparator=d.id
             }
             entry.clock.textContent=timed.time
             entry.clock.style.display='flex'
             entry.clock.style.top=(top-4)+'px'
             top+=46
           }
           if(timed.time)previous=timed
           line.style.top=top+'px'
           top+=(bubble?bubble.offsetHeight+36+(line.style.paddingTop?28:0):h)
           if(progress)progress(t)
         }
         content.style.height=(top+18)+'px'
         if(r._stick!==false){
           log.scrollTop=log.scrollHeight
           r._top=log.scrollTop
           r._stick=true
         }else{
           const max=Math.max(0,content.offsetHeight-log.clientHeight)
           log.scrollTop=Math.min(r._top||0,max)
         }
       }
     }
     activeChat=id
     applySearch()
   }
   root.renderChat(dialogs[0]?.id,0)
   return
 }
 if(group){
  const info=groupInfo()
  const gMembers=info.members
  const total=info.fromConfig?gMembers.length:28
  const ann=info.announcement!=null&&String(info.announcement).trim()?String(info.announcement):''
  box(end,136,2,1068,line);txt(1429,161,'群公告',22,fg);txt(1640,158,'+',26,dim)
  box(end,218,269,2,line);txt(1429,245,'群聊成员 '+total,22,fg)
  box(1642,253,15,15,'','border:2px solid #aaa;border-radius:50%');box(1654,267,9,2,'#aaa','transform:rotate(45deg)')
  if(ann)txt(1429,288,ann,17,'#cfcfcf',400,238,'white-space:pre-wrap;overflow:hidden')
  gMembers.slice(0,Math.min(gMembers.length,14)).forEach((mm,i)=>{
   let y=306+i*48
   const face=mm.avatar||mm.face||(i===0?'self':i===1?'face':i===4?'cat':'m'+i)
   pic(tiles[face]?face:(i===0?'self':'face'),1429,y,30,true);txt(1470,y+1,mm.name||'',19,dim,400,120,'overflow:hidden')
   const role=roleLabel(mm,i,info.group)
   if(role==='群主'||role==='管理员'){let x=role==='群主'?1621:1606;box(x,y+3,role==='群主'?42:57,24,role==='群主'?'#503426':'#13394d','border-radius:6px');txt(x+5,y+3,role,15,role==='群主'?'#ff9438':'#008ae2')}
  })
 }
 const center=(459+end)/2
 function clock(y,v){
  let w=v.length*10+30;box(center-w/2,y,w,32,'#181818','border-radius:18px');txt(center-w/2,y+2,v,18,dim,400,w,'justify-content:center')
 }
 function bubble(x,y,w,h,mine=false){
  return box(x,y,w,h,mine?'#363636':'#3b3b3b','border-radius:18px')
 }
 function message(y,v,mine=false,author=peer){
  pic(mine?'self':author===peer?'face':'cat',mine?end-78:487,y,48,true)
  if(group){
   let x=mine?end-224:547
   box(x,y,96,24,mine?'#503426':'#13394d','border-radius:6px')
   txt(x+5,y+1,mine?'LV83 群主':'LV17 管理员',15,mine?'#ff9438':'#008ae2')
   txt(x+102,y-1,mine?my:author,18,dim);y+=27
  }
  const d=bubble(547,y,0,0,mine)
  if(mine){d.style.left='auto';d.style.right=(W-end+90)+'px'}
  d.style.cssText+='width:max-content;height:auto;max-width:70%;padding:12px 15px;font-size:22px;line-height:33px;white-space:pre-wrap;overflow-wrap:anywhere;color:'+(mine?'#fff':'#f2f2f2')
  d.textContent=v
 }
 if(group&&!props.history){
  clock(201,'2026/10/17 18:05')
  pic('self',1334,253,48,true);box(1199,252,80,24,'#503426','border-radius:6px')
  txt(1205,253,'LV83 群主',15,'#ff9438');txt(1286,248,my,19,dim)
  bubble(985,280,337,150,true)
  box(1004,300,4,58,'#666');txt(1021,298,'老李：大家周末有空吗？',19,'#bdbdbd')
  txt(1021,328,'要不要回来聚一下？',19,'#bdbdbd');txt(1003,382,'@老李 我已经回来了。',22,'#fff')
  clock(483,'2026/10/17 18:38');message(535,'好啊',false,'老李')
  clock(663,'2026/10/17 21:56')
  pic('cat',487,715);box(547,714,95,24,'#13394d','border-radius:6px')
  txt(553,715,'LV17 管理员',15,'#008ae2');txt(648,712,'老李',19,dim)
  bubble(547,742,690,203)
  txt(562,755,'https://album.example.com/class07/2009/0612',22,'#89baff',400,664,'text-decoration:underline')
  txt(562,793,'这张照片，还有人记得吗？',22,fg)
  txt(576,845,'高三（7）班  |  那年夏天',21,fg,600)
  txt(576,882,'2009 年 6 月 12 日 · 水库大坝 · 班级相册',19,'#bbb')
  pic('n2',1162,853,60,true)
  return
 }
 const history=props.history||[[141,'星期三 07:38',[[193,'早上好呀'],[286,'早啊',true]]],[387,'星期四 08:38',[[439,'早上好呀']]],[540,'星期四 12:54',[[596,'早啊',true]]],[693,'昨天 08:22',[[745,'早上好呀']]],[846,'今天 23:41',[[896,'北哥，在吗。']]]]
 history.forEach(([y,time,msgs])=>{clock(y,time);msgs.forEach(args=>message(...args))})
 if(props.draft)txt(493,1050,props.draft,22,fg)
}
