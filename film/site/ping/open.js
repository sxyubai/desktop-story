window.mountDesktop=async function(tiles,conversations,wave,me='许满',selfAvatar){
const $=s=>document.querySelector(s),stage=$('#stage'),cam=$('#camera'),desk=$('#world-w11'),cur=$('#cursor'),ime=$('#ime-modern'),sub=$('#subtitle')
document.documentElement.dataset.theme='dark'

const add=(p,x,y,w,h,html='',css='')=>{
 let d=document.createElement('div');p.append(d)
 d.style.cssText='position:absolute;left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;'+css
 d.innerHTML=html;return d
}
const win='border:1px solid #565656;border-radius:12px;background:#202020;color:#eee;box-shadow:0 20px 54px #0008;overflow:hidden;font-size:19px;'
const fmt='display:flex;align-items:center;'
function title(p,name,w){
 add(p,0,0,w,48,name,fmt+'background:#2c2c2c;padding-left:20px;font-size:17px')
 add(p,w-171,0,170,48,'─　　 □　　 ×',fmt+'font:20px Segoe UI')
}
const classic=location.search.includes('shell=xp')
const vintage=classic&&new URLSearchParams(location.search).get('vintage')==='1'
if(vintage){
  const {mountXPQQ}=await import('../qq-preview/xp.js')
  await mountXPQQ(cam,tiles,conversations,me)
}else await qqPreview(classic?'xp-private':'nt-private',tiles,{me,selfAvatar,peer:conversations[0]?.name||'',
  draft:'',messages:[],conversations:conversations.map(d=>({...d,messages:[]}))})
const qq=$('#qq-proof')
const draft=vintage?qq.querySelector('.qq-im-chat-send'):classic?add(qq,46,840,1290,183,'','font:40px/1.4 SimSun;color:black;overflow:auto'):
  add(qq,493,1044,1080,50,'','font-size:23px;color:white')
if(classic&&!vintage){
  const log=add(qq,42,280,1300,475,'','overflow:auto;font:40px/1.38 SimSun;color:#111;white-space:pre-wrap;overflow-wrap:anywhere')
  log.className='xp-log'
  const histories=new Map()
  for(const c of conversations)histories.set(c.id,Array.isArray(c.messages)?c.messages:[])
  const views=new Map()
  let lastChat=null
  const aside=add(qq,1048,195,310,632,'','display:none;background:#fff;border:3px solid #426f9d;border-radius:14px;overflow:hidden;font-family:"Microsoft YaHei UI",sans-serif;color:#111;z-index:6;box-sizing:border-box')
  aside.dataset.control='qq.group'
  const asideTitle=add(aside,10,8,290,34,'','font-size:26px;font-weight:700;color:#122f70;display:flex;align-items:center;box-sizing:border-box')
  const asideAnn=add(aside,14,48,282,122,'','font-size:22px;line-height:31px;color:#222;white-space:pre-wrap;overflow:auto;overflow-wrap:anywhere;box-sizing:border-box')
  asideAnn.dataset.control='qq.group.announcement'
  add(aside,12,178,286,2,'','background:#87abd0')
  const asideMembersTitle=add(aside,12,188,286,30,'','font-size:24px;font-weight:700;color:#122f70;display:flex;align-items:center;box-sizing:border-box')
  const asideMembers=add(aside,10,224,290,398,'','overflow:auto;box-sizing:border-box')
  asideMembers.dataset.control='qq.group.members'
  const roleOf=(member,i,group)=>{
   const m=member||{},grp=group||{}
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
  function renderGroupAside(current){
   const isGroup=!!current&&(current.kind==='group'||Array.isArray(current.members))
   aside.style.display=isGroup?'block':'none'
   log.style.width=isGroup?'992px':'1300px'
   draft.style.width=isGroup?'992px':'1290px'
   if(!isGroup)return
   const members=Array.isArray(current.members)?current.members:[]
   const ann=current.announcement??current.notice??current.noticeText
   asideTitle.textContent='群公告'
   asideAnn.textContent=ann!=null&&String(ann).trim()?String(ann):'暂无群公告'
   asideMembersTitle.textContent='群成员 ('+members.length+')'
   asideMembers.replaceChildren()
   members.forEach((raw,i)=>{
    const m=typeof raw==='string'?{id:raw,name:raw}:(raw||{})
    const row=document.createElement('div')
    row.style.cssText='position:relative;height:54px;display:flex;align-items:center;gap:10px;font-size:25px;'
    const av=document.createElement('div')
    av.style.cssText='width:42px;height:42px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;color:#fff;font-size:19px;font-weight:700;background:#5b8fc9'
    const face=m.avatar||m.face
    if(face&&tiles[face]&&Array.isArray(tiles[face])){
     const [l,t,w,h]=tiles[face],k=42/w
     av.style.background='url("qq-preview/atlas.png") -'+l*k+'px -'+t*k+'px / '+1800*k+'px '+2200*k+'px no-repeat'
    }else{
     const s=String(m.name||m.id||'?')
     const palette=['#5b8fc9','#7a9e6b','#b98562','#8b6fb3','#c27a8c','#5b9aa3']
     av.style.background=palette[[...s].reduce((a,ch)=>a+ch.charCodeAt(0),0)%palette.length]
     av.textContent=s.trim().charAt(0)||'?'
    }
    row.append(av)
    const nm=document.createElement('span')
    nm.style.cssText='flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#111'
    nm.textContent=m.name||m.id||''
    row.append(nm)
    const role=roleOf(m,i,current)
    if(role&&role!=='成员'){
     const badge=document.createElement('span')
     badge.textContent=role
     badge.style.cssText='flex:none;font-size:17px;line-height:24px;padding:2px 8px;border-radius:6px;'+(role==='群主'?'background:#ffe2b8;color:#a85900':'background:#d7ecff;color:#0b5f9e')
     row.append(badge)
    }
    asideMembers.append(row)
   })
  }
  qq.setMessages=(id,items)=>histories.set(id,items)
  qq.renderChat=id=>{
    const current=conversations.find(c=>c.id===id)
    const isGroup=!!current&&(current.kind==='group'||Array.isArray(current.members))
    qq.setPeer?.(current?{name:current.name,signature:isGroup?undefined:current.signature,kind:isGroup?'group':'private'}:{name:'',kind:'private'})
    qq.setPortrait?.(current)
    qq.setSelected?.(id)
    if(lastChat!==null){
      const near=log.scrollHeight-log.scrollTop-log.clientHeight<=30
      views.set(lastChat,{top:log.scrollTop,atBottom:near})
    }
    const previous=lastChat
    lastChat=id
    renderGroupAside(current)
    log.replaceChildren()
    for(const m of histories.get(id)||[]){
      const name=document.createElement('div'),text=document.createElement('div')
      const sender=current?.members?.find(member=>member.id===m.from)?.name||current?.name||''
      name.textContent=(m.mine?me:sender)+'  '+(m.time||'')
      name.className='xp-sender'
      name.style.cssText='font-size:37px;color:'+(m.mine?'#007955':'#0718c4')
      text.textContent=m.text||'';text.style.cssText='padding:0 0 24px 46px'
      if(m.attachment)window.parent.desktop.qqMedia.render(text,m)
      log.append(name,text)
    }
    const saved=views.get(id)
    if(saved&&saved.atBottom===false)log.scrollTop=Math.min(saved.top,Math.max(0,log.scrollHeight-log.clientHeight))
    else log.scrollTop=log.scrollHeight
    views.set(id,{top:log.scrollTop,atBottom:log.scrollHeight-log.scrollTop-log.clientHeight<=30})
  }
  qq.classList.add('xp-story')
}
const scan=add(cam,130,55,1360,894,'',win)
title(scan,'▣　 扫描预览　 —　 老许照相馆',1360)
add(scan,0,48,1360,52,'文件 (F)　　 编辑 (E)　　 查看 (V)　　　 │　　　 ↶　　 ↷　　　 −　 66%　 ＋　　　 │　　 自由裁切',fmt+'padding-left:24px;background:#353535;border-bottom:1px solid #484848;font-size:17px')
const paper=add(scan,54,123,966,720,'<img width="924" height="616" src="ping/class.png" style="display:block"><div style="font: bold 26px SimSun;letter-spacing:4px;text-align:center;margin-top:18px">南湾小学二〇〇二届毕业留念</div><div style="font:15px SimSun;text-align:center;margin-top:6px">老许照相馆　　电话  562 0136</div>','background:#f8f3e6;color:#40372e;padding:17px 21px;box-shadow:2px 2px 10px #0006')
const line=add(paper,951,0,2,720,'','background:#292727b8')
const receipt=add(paper,0,0,966,720,'','background:#e8deca;color:#59494b;padding:94px 80px;font:26px/2.6 KaiTi;transform:rotate(-.35deg)')
receipt.innerHTML='<div style="font-size:48px;text-align:center;letter-spacing:20px">收　条</div><hr>今收到　 老许照相馆　 移交底片及相纸<br>第二卷　　　附相纸三十张<br><br>二〇〇八年八月十六日　　　　<span style="color:#973e39">No. 000417</span>'
const crop=add(scan,59,128,955,710,'','border:2px dashed #e3f6ff;box-shadow:0 0 0 1px #0005')
add(crop,0,350,13,13,'','left:auto;right:-7px;background:#fff;border:1px solid #222')
const swept=add(scan,54,123,966,720,'','background:linear-gradient(#a9dbed99, #252525 12px);transform-origin:0 100%')
add(scan,1068,100,292,795,'','background:#2b2b2b;border-left:1px solid #454545')
add(scan,1096,133,230,49,'扫描设置','font-size:24px;font-weight:600')
;['来源|平板玻璃','颜色模式|彩色　24 位','分辨率|600 dpi','输出格式|TIFF　(*.tif)','保存位置|旧硬盘备份  ›  底片'].forEach((a,i)=>{
 let [k,v]=a.split('|'); add(scan,1096,213+i*100,220,28,k,'font-size:17px;color:#bbb')
 add(scan,1096,244+i*100,232,40,v+'<span style="margin-left:auto">⌄</span>',fmt+'background:#393939;border:1px solid #505050;border-radius:5px;padding:0 12px;font-size:16px')
})
const scanBtn=add(scan,1096,763,232,50,'预览',fmt+'justify-content:center;background:#92d4f7;color:#102232;border-radius:6px')
const status=add(scan,26,855,930,25,'','font-size:16px;color:#ccc')
const shop=add(cam,444,86,1030,840,'',win)
title(shop,'清仓管理　 /　 我的发布',1030)
add(shop,42,86,930,64,'老许照相馆　<span style="font-size:18px;color:#aaa">南湾 · 同城自提</span>','font-size:28px;font-weight:600')
add(shop,42,160,944,205,'<svg width="230" height="160" viewBox="0 0 230 160" style="float:left;margin-right:26px;border-radius:6px;background:#96765f"><path fill="#26221c" d="M0 0H230V77H0Z"/><path fill="#e1cdb4" stroke="#584033" stroke-width="8" d="M13 14H95V91H13Z M130 3H208V83H130Z"/><path d="M14 99L75 61H203L218 121L172 145H14" fill="#171718"/><path d="M14 99L72 53H216L172 115Z" fill="#5c5c5c"/><path d="M23 97L74 57H204L166 110Z" fill="#343434"/><circle fill="#3eb690" cx="34" cy="117" r="3"/></svg>照相馆歇业，旧设备一批<br><small style="color:#bbb">底片扫描仪、大幅面相框、柔光箱、放大机</small>','font-size:25px;line-height:1.8;padding:20px;background:#303030;border-radius:11px')
const mark=add(shop,774,273,184,55,'扫描仪已留',fmt+'justify-content:center;background:#ffe463;border-radius:28px;color:#222')
add(shop,48,409,910,209,'<b>留言　3</b><br>南湾老王　　　　能不能今晚自取？<br>林师傅　　　　　我九点多过去可以吗<br>胶片冲洗铺　　　扫描仪还在吗？','font-size:20px;line-height:2.45')
const reply=add(shop,50,654,910,76,'','background:#353535;border-radius:9px;padding:20px;font-size:22px')
add(shop,798,750,160,52,'统一回复',fmt+'justify-content:center;background:#ffe463;color:#222;border-radius:28px')
const gpt=$('#gpt-window'),browser=$('#app-browser'),thread=$('#gpt-thread')
const gText=$('.gpt-input')
gText.replaceChildren()
const player=add(thread,0,0,841,214,'','border-radius:18px;background:#222;border:1px solid #383838')
const playName=add(player,24,14,780,35,'','color:#ccc;font-size:18px')
const wavebox=add(player,29,64,780,87,'','background:#191b1e;border-radius:4px')
wavebox.innerHTML='<svg viewBox="0 0 780 86" width="780" height="86"><path stroke="#86bdf6" stroke-width="1.45" d="'+wave.flatMap((a,i)=>i%2?[]:['M'+(i*1.11)+' '+(43-40*a)+'v'+(80*a)]).join(' ')+'"/></svg>'
const range=add(wavebox,334,0,223,87,'','background:#e5bb6a25;border-inline:1px solid #efc281')
const head=add(wavebox,0,0,2,87,'','background:white')
for(let i=0;i<=7;i++)add(player,21+110*i,163,51,24,'0:0'+i,'font:16px Consolas;color:#aaa')
player.style.position='relative'
player.style.margin='12px auto'
player.style.color='white'
const answer=add(thread,0,0,841,0,'','position:relative;height:auto;white-space:pre-wrap;line-height:1.65;font-size:21px;color:white;margin:14px auto')
const folder=add(cam,258,172,970,592,'',win+'background:#242424')
title(folder,'旧硬盘备份　　×　　　 ＋',970)
add(folder,0,48,970,70,'←　　 →　　 ↑　　 ↻　　　 此电脑　 ›　 旧硬盘备份 (E:)　 ›　 妈妈　 ›　 2008',fmt+'background:#313131;padding-left:24px')
add(folder,24,158,180,410,'主页<br>图库<br>桌面<br>下载<br>文档<br>图片<br>音乐<br>此电脑','line-height:2.4;border-right:1px solid #444')
add(folder,240,148,697,51,'名称　　　　　　　　　　　　　　　　 修改日期　　　　类型','color:#aaa;font-size:17px')
const files=['底片扫描','退回物品','儿歌光盘封面.jpg','爸爸唱歌_2008.wav']
const rows=files.map((v,i)=>add(folder,212,202+i*53,744,49,(i<2?'📁　':i==2?'▧　':'♫　')+v+'<span style="position:absolute;left:370px">2008/8/'+(i==3?'16':'29')+'</span><span style="position:absolute;left:540px">'+['文件夹','文件夹','JPG 图像','WAV 文件'][i]+'</span>',fmt+'font-size:18px;padding-left:16px;border-radius:4px'))
const float=add(cam,0,0,268,49,'♫　爸爸唱歌_2008.wav',fmt+'background:#333e;color:#fff;border:1px solid #999;border-radius:6px;padding-left:13px;z-index:880')
const world=[scan,qq,shop,gpt,folder,browser]
if(vintage)world.push(...Object.values(qq.vintage.windows))
desk.replaceChildren(...desk.querySelectorAll('.w11-wall,.w11-icons,.w11-taskbar'))
cam.replaceChildren(desk,...world,float,ime,cur);stage.replaceChildren(cam,sub)
desk.style.cssText='display:block;opacity:1;visibility:visible'
$('.w11-wall').style.backgroundImage='url(assets/w11_wallpaper_dark.jpg)'
$('.w11-clock').lastElementChild.textContent='2026/8/16'
$('.w11-weather-txt').innerHTML='27°C<br>多云'
cur.style.cssText='display:block;opacity:1;z-index:999'
ime.style.zIndex=950
sub.style.cssText='font-size:39px;bottom:21px;height:60px;-webkit-text-stroke:5px #000'
await Promise.all([...document.images].map(n=>n.decode().catch(()=>{})))
if(!vintage){
  qq.style.left=classic?'420px':'577px'
  qq.style.top='38px';qq.style.transform='scale(.777)'
}
const icons=[...document.querySelectorAll('.tb-btn')]
return {cam,stage,cur,sub,ime,scan,qq,gpt,browser,shop,folder,rows,mark,reply,scanBtn,status,receipt,crop,line,swept,draft,icons,player,playName,head,range,answer,thread,gText,float}
}
