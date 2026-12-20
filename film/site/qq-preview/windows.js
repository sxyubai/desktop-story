// Opt-in stills on the film camera. Dimensions are in source-window pixels.
window.qqPreview=async function(mode,tiles,props={}){
 const nt=mode.startsWith('nt'),legacy08=mode.startsWith('xp08-')||mode==='xp-tabs'
 const panel=mode.endsWith('-panel'),tab=legacy08&&!panel,group=mode.endsWith('-group')||mode==='xp-tabs'
 const [W,H,scale]=nt?[1685,1208,.786]:panel?[408,896,1.05]:tab?[1325,1186,.796]:group?[1684,1166,.81]:[1389,1166,.81]
 const atlas=new Image();atlas.src='qq-preview/atlas.png';await atlas.decode()
 document.querySelector('#qq-proof')?.remove()
 document.querySelectorAll('#cursor,#subtitle,#qq-panel,#qq-chat,#stage>canvas,#fx-scan,#fx-flash,#blackout').forEach(el=>el.style.setProperty('visibility','hidden','important'))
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
 const grad=(...colors)=>'linear-gradient('+colors.join(',')+')'
 const pale=grad('#fff','#eaf5ff 35%','#bad8f7'),blue='#122f70',edge='border:3px solid #426f9d;border-radius:14px;'
 const my=props.me||'北',peer=props.peer||'陈屿',room=props.room||'高三（7）班'
 const members=[my,peer,'王胖子','阿翔','老李','等风的帆','夏末','木头人','左耳钉','半瓶汽水','阿文','周小雨','小满','江南','一颗糖','小宇','小孟','思雨']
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
  if(tab)layout08()
  else{
   pic('note',23,13);pic('buttons',W-176,13);txt(75,10,group?room+' - 群':'与 '+peer+' 交谈中',38,'white',700)
   box(6,78,W-12,117,grad('#abdcff','#66b9ff 65%','#62b5ff'))
   let ops=group?['群空间','共享','群邮件','传文件','群设置']:['短信','视频','语音','传文件','邀请']
   ops.forEach((v,i)=>{let x=(group?[39,280,480,721,962]:[44,249,446,647,885])[i];pic('op'+(group?[4,3,0,3,2][i]:i),x,94);txt(x+86,105,v,38,blue,700)})
  }
  box(left,logY-78,right-left,bar-logY+371,'white',tab?'border:3px solid #72abd6':edge)
  box(left+3,logY-75,right-left-6,76,pale,'border-bottom:3px solid #8eaed0;border-radius:10px 10px 0 0')
  pic(tab?(group?'tabhead':'rain3'):group?'qq':'old1',left+10,logY-71,tab?55:65)
  txt(left+(tab?80:90),logY-69,tab?(group?room:peer+'：暑假还剩好多天 ^_^'):group?room+'：毕业以后，常联系':peer+'：暑假还剩好多天 ^_^',tab?33:38,blue,550)
  if(tab)pic('scroll',890,326)
  const lines=props.messages||(tab?[[my,'19:47:02','陈屿？'],[peer,'19:47:08','北哥？？你终于上线了！！'],[peer,'19:47:15','我还以为你掉茅坑里了哈哈哈'],[my,'19:47:18','你在哪？']]:group?[[my,'19:46:05','今晚有人去看流星雨吗？'],[peer,'19:46:06','我去！'],['王胖子','19:46:40','几点集合？']]:[[my,'19:47:02','陈屿？'],[peer,'19:47:08','北哥？？你终于上线了！！'],[peer,'19:47:15','我还以为你掉茅坑里了哈哈哈']])
  lines.forEach(([who,time,msg],i)=>{
   let y=logY+(tab?13:24)+i*(tab?110:148)
   txt(left+17,y,who+'  '+time,tab?31:38,who===my?'#007955':who===peer?'#0718c4':'#783099',500)
   txt(left+(tab?51:65),y+(tab?43:52),msg,tab?34:41,'#080808',500)
  })
  box(left+3,bar,right-left-6,tab?76:64,pale,'border-bottom:2px solid #86acd0')
  pic(tab?'tabedit':'edit',left+11,bar+4)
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
   const x=right+21,w=W-x-27,y=tab?247:195,h=tab?333:337,m=tab?586:555
   for(let [t,n,title] of [[y,h,'群公告'],[m,H-m-25,'群成员 ('+(tab?'5/5':'9/42')+')']]){
    box(x,t,w,n,'white',tab?'border:3px solid #81b8dd':edge)
    box(x+3,t+3,w-6,tab?54:69,pale,'border-radius:10px 10px 0 0;border-bottom:2px solid #94b2ce')
    txt(x+17,t+7,'▼  '+title,tab?30:37,blue,700)
   }
   txt(x+20,y+84,tab?'今晚八点集合':'今晚八点，水库大坝。',tab?32:40)
   txt(x+20,y+254,'2009-06-12',tab?30:38)
   for(let i=0;i<(tab?5:7);i++){
    let yy=m+(tab?64:86)+i*(tab?55:71)
    pic(tab?['my','rain3','p4','rain0','rain1'][i]:['old4','old1','old2','old3','old0','rain1','rain2'][i],x+16,yy,tab?44:58,false,(!tab&&i>=4)?'filter:grayscale(1);opacity:.6':'')
    txt(x+(tab?70:89),yy+1,members[i]+(i===0?' (群主)':i===1?' (管理员)':''),tab?29:37,(!tab&&i>=4)?'#888':'#111')
   }
  }
  box(0,0,W,H,'','border:4px solid #145b97;border-radius:inherit;box-shadow:inset 2px 2px 4px #ebffff,inset -2px -2px 4px #428cd2');return
 }
 const fg='#e6e6e6',dim='#898989',gold='#dc9d35',line='#303030',base='#222',end=group?1412:1681
 root.style.background='#171717'
 box(4,58,1677,1146,base,'border-radius:12px')
 pic('brand',10,12);pic('self',100,10,36,true);box(123,33,15,15,'#00dc8a','border-radius:50%;border:2px solid #181818')
 txt(145,11,props.me||my,22,fg);if(props.signature)txt(309,13,props.signature,20,'#aaa');pic('topctrl',1298,9)
 pic('nav',11,72);pic('navfoot',16,1026);pic('search',99,75)
 box(81,58,1,1146,line);box(457,58,2,1146,line);box(82,136,375,864,'#2e2e2e')
 if(!props.conversations||group){
   // Legacy history arrays have one active conversation. Additional rows are opt-in.
   const chats=props.conversations||props.sidebar||[{name:group?room:peer,avatar:'face',selected:true}]
   chats.forEach(({name,avatar,selected,time,preview},i)=>{
     const y=136+i*96
     if(selected)box(85,y+3,369,90,'#474747','border-radius:9px')
     if(tiles[avatar])pic(avatar,100,y+18,60,true)
     else box(100,y+18,60,60,avatar||'#475566','border-radius:50%')
     txt(178,y+15,name,22,fg,400,184,'overflow:hidden')
     txt(178,y+50,preview||'',18,dim,400,250,'overflow:hidden')
     txt(325,y+20,time||'',16,dim,400,114,'justify-content:flex-end')
   })
   txt(484,79,group?room+' (28)':peer,25,group?fg:gold,700)
 }
 pic(group?'gheader':'header',1334,79)
 box(459,134,1222,2,line);box(459,979,end-459,2,line)
 pic(group?'gtools':'tools',485,996);pic('clock',end-66,998);pic('send',end-175,1134)
 box(end-13,group?721:629,11,group?257:349,'#404040','border-radius:6px')
 // NT 私聊按场景数据生成。按绝对时间重建状态，允许并行渲染和倒放。
 if(!group && Array.isArray(props.conversations)){
   const dialogs=props.conversations
   if(new Set(dialogs.map(d=>d.id)).size!==dialogs.length) throw Error('重复会话 id')
   const crop='overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'
   function avatar(face,x,y,w){
     if(tiles[face])return pic(face,x,y,w,true)
     return box(x,y,w,w,face,'border-radius:50%')
   }
   const heading=txt(484,79,'',25,fg,600,795,crop)
   const list=box(82,136,375,1067,'#222','overflow:hidden')
   const thread=box(459,136,1205,842,'','overflow:hidden')
   function move(el,parent){parent.append(el);return el}
   const rows=dialogs.map((d,index)=>{
     const row=move(box(3,3+96*index,369,90,'','border-radius:9px'),list)
     row.dataset.conversation=d.id
     move(avatar(d.avatar||'face',15,15,60),row)
     move(txt(93,11,d.name,22,fg,400,180,crop),row)
     const stamp=move(txt(271,16,'',16,dim,400,83,'justify-content:flex-end'),row)
     const preview=move(txt(93,46,'',18,dim,400,253,'display:block;line-height:26px;'+crop),row)
     const log=move(box(0,0,1205,842),thread)
     const clock=move(txt(542,37,d.time||'',18,dim,400,119,'border-radius:17px;justify-content:center;background:#181818;height:33px'),log)
     const makeBubble=m=>{
       const line=move(box(0,0,1205,0,'','display:flex;align-items:flex-start;gap:12px;padding:0 13px 0 28px;flex-direction:'+(m.mine?'row-reverse':'row')),log)
       const icon=move(avatar(m.mine?'self':d.avatar||'face',0,0,48),line)
       icon.style.cssText+=';position:relative;flex:none'
       const bubble=move(box(0,0,0,0,m.mine?'#363636':'#3b3b3b',
          'position:relative;display:flex;align-items:center;border-radius:18px;padding:12px 15px;color:#f2f2f2;font-size:21px;line-height:33px;width:fit-content;height:auto;max-width:740px'),line)
       bubble.dataset.kind=m.voice?'voice':'text'
       let progress
       if(!m.voice){
         const label=document.createElement('span')
         label.style.cssText='display:block;white-space:pre-wrap;overflow-wrap:anywhere;min-width:0'
         label.textContent=m.text||''
         bubble.append(label)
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
       return {m,line,h:bubble.offsetHeight+36,progress}
     }
     const bubbles=(d.messages||[]).map(makeBubble)
     return {d,row,stamp,preview,log,clock,bubbles,makeBubble}
   })
   // Reconcile the same message list on live input, forward playback and reverse seeks.
   root.setMessages=(id,messages)=>{
     const chat=rows.find(r=>r.d.id===id)
     let i=0
     while(i<messages.length&&chat.bubbles[i]&&JSON.stringify(chat.bubbles[i].m)===JSON.stringify(messages[i]))i++
     for(const old of chat.bubbles.splice(i))old.line.remove()
     if(i<messages.length){
       chat.log.hidden=false
       for(;i<messages.length;i++)chat.bubbles.push(chat.makeBubble(messages[i]))
     }
   }
   root.renderChat=(id,t)=>{
     const order=[]
     for(const {d,row,stamp,preview,log,clock,bubbles} of rows){
       const active=d.id===id
       row.style.background=active?'#474747':'transparent'
       log.hidden=!active
       if(active)heading.textContent=d.name
       const visible=bubbles.filter(({m})=>m.at<=t)
       const last=visible.at(-1)?.m
       preview.textContent=(last?.voice?'[语音]':last?.text)??d.preview??''
       stamp.textContent=last?.time??d.time??''
       order.push({row,at:last?.at??-Infinity})
       let top=110-Math.max(0,visible.reduce((sum,b)=>sum+b.h,0)-730)
       clock.hidden=!last||top<110
       for(const {line,h,m,progress} of bubbles){
         line.style.display=m.at>t?'none':'flex'
         if(m.at>t)continue
         line.style.top=top+'px';top+=h
         if(progress)progress(t)
       }
     }
     order.sort((a,b)=>b.at-a.at).forEach(({row},i)=>row.style.top=(3+96*i)+'px')
   }
   root.renderChat(dialogs[0]?.id,0)
   return
 }
 if(group){
  box(end,136,2,1068,line);txt(1429,161,'群公告',22,fg);txt(1640,158,'+',26,dim)
  box(end,218,269,2,line);txt(1429,245,'群聊成员 28',22,fg)
  box(1642,253,15,15,'','border:2px solid #aaa;border-radius:50%');box(1654,267,9,2,'#aaa','transform:rotate(45deg)')
  members.forEach((v,i)=>{
   let y=306+i*48;pic(i===0?'self':i===1?'face':i===4?'cat':'m'+i,1429,y,30,true);txt(1470,y+1,v,19,dim)
   if(i<3||i===4){let x=i?1606:1621;box(x,y+3,i?57:42,24,i?'#13394d':'#503426','border-radius:6px');txt(x+5,y+3,i?'管理员':'群主',15,i?'#008ae2':'#ff9438')}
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
