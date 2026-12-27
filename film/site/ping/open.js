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
// Offline ToDesk 4.8.9.0 main window. Values are fictional and local-only.
const todesk=add(cam,48,67,1350,850,'','background:#fff;color:#172235;border:1px solid #4b4b4b;border-radius:12px;box-shadow:0 18px 48px #0008;overflow:hidden;font:16px "Microsoft YaHei UI",sans-serif')
todesk.classList.add('todesk-window')
add(todesk,0,0,1350,72,'<b style="font-size:18px;color:#61738f;font-weight:400">V4.8.9.0</b><span style="margin-left:205px;font-size:21px;font-weight:700;color:#172235">通用场景⌄</span><button data-control="todesk.legacy" class="td-back">返回旧版　</button><button data-control="todesk.quick" class="td-top-pill">▣　快速上手</button><span class="td-top-icons">？　♙　▯　♧　☰　│　—　×</span>','display:flex;align-items:center;padding:0 22px;background:#fff;border-bottom:1px solid #dce1e8')
const tdBody=add(todesk,0,72,1350,778,'','display:flex')
const tdNav=add(tdBody,0,0,268,778,'','background:#f0f4fa;padding:24px 18px;position:relative')
tdNav.innerHTML='<div class="td-login">◯<br><a data-control="todesk.login">立即登录</a></div><button data-control="todesk.nav.home" class="td-nav active">▣　主页</button><button data-control="todesk.nav.devices" class="td-nav"><span class="tdl-ico devices"></span>设备列表 <i>●</i></button><button data-control="todesk.nav.wall" class="td-nav"><span class="tdl-ico grid"></span>屏幕墙</button><button data-control="todesk.nav.settings" class="td-nav"><span class="tdl-ico gear"></span>高级设置</button><div class="td-ad">全新节点礼包<br>限时7.4折</div><div class="td-brand">▰ ToDesk</div>'
const tdMain=add(tdBody,268,0,1082,778,'','padding:32px 73px;overflow:hidden')
tdMain.innerHTML='<div class="td-tabs"><button data-control="todesk.tab.remote" class="active"><span class="tdl-ico monitor"></span>远程控制</button><button data-control="todesk.tab.cast">▱　投屏演示</button><button data-control="todesk.tab.files">▤　互传文件</button><button data-control="todesk.tab.apps">▦　应用中心</button><button data-control="todesk.tab.settings">⚙　快速设置</button></div><div class="td-permit"><b>允许控制本设备</b><span class="td-switch">●</span><em>▣ 待开启二次验证保护</em></div><div class="td-device-card"><div><label>设备代码</label><strong>136 361 706</strong><small>▣　▦</small></div><div><label>连接模式-所有密码⌄</label><strong data-control="todesk.password">jpj1hy0f</strong><small data-control="todesk.eye">◉　↻</small></div></div><label class="td-check"><input type="checkbox"> 控制本设备需校验本机锁屏密码</label><div class="td-remote-head"><b>远程控制设备</b><span>🟩 已准备好连接 (端到端加密已启用)</span></div><div class="td-connect-row"><input data-control="todesk.input" placeholder="请输入远程设备代码"><span class="td-fav">☆　⌄</span><button data-control="todesk.connect" class="td-primary">连接</button></div><div class="td-modes"><label><input type="radio" checked> 远程控制</label><label><input type="radio"> 文件传输</label><label><input type="radio"> 观看模式</label><label><input type="radio"> 协作模式</label></div><div class="td-banner">团队版最高直降 <b>1754元</b><button>立即购买</button></div><small data-control="todesk.status" class="td-status">请输入对方设备代码后连接</small></div>'
const tdLegacy=add(todesk,0,0,1350,850,'','position:absolute;inset:0;z-index:4;background:#fff;color:#172235;display:none;font:16px \"Microsoft YaHei UI\",sans-serif')
tdLegacy.className='td-legacy'
tdLegacy.innerHTML='<div class=\"tdl-head\"><span class=\"tdl-version\">V5.3.4.0</span><button data-control=\"todesk.modern\">开启新界面</button><button class=\"td-top-pill\">▣　快速上手</button><span class=\"td-top-icons\">？　♙　▯　♧　☰　│　—　×</span></div><aside class=\"tdl-nav\"><div class=\"tdl-login\">◯<br><a>立即登录</a></div><button class=\"tdl-item active\"><span class="tdl-ico monitor"></span>远程控制</button><button class=\"tdl-item\"><span class="tdl-ico devices"></span>设备列表 <i>●</i></button><button class=\"tdl-item\"><span class="tdl-ico folder"></span>文件中心</button><button class=\"tdl-item\"><span class="tdl-ico game"></span>游戏与应用中心 <small>BETA</small></button><button class=\"tdl-item\"><span class="tdl-ico cast"></span>镜像屏/扩展屏</button><button class=\"tdl-item\"><span class="tdl-ico grid"></span>屏幕墙</button><button class=\"tdl-item\"><span class="tdl-ico gear"></span>高级设置</button><button class=\"tdl-item purple\"><span class="tdl-ico tutorial"></span>AI做教程 <small>New ✦</small></button><div class=\"tdl-ad\">全球节点礼包<br>限时7.4折</div><div class=\"tdl-brand\">▰ ToDesk</div></aside><main class=\"tdl-main\"><div class=\"tdl-permit\"><b>允许控制本设备</b><span class=\"td-switch\">●</span><em>▣ 待开启二次验证保护</em></div><div class=\"tdl-device-card\"><div><b>设备代码</b><label>设备别名</label><strong>136 361 706</strong><small>▣　▦　◉</small></div><div><label>连接模式-所有密码⌄</label><strong class=\"td-legacy-password\">*********</strong><small>◉　↻</small></div></div><label class=\"td-check\"><input type=checkbox> 控制本设备需校验本机锁屏密码</label><div class=\"td-remote-head\"><b>远程控制设备</b><span>🟩 已准备好连接 (端到端加密已启用)</span></div><div class=\"td-connect-row\"><input data-control=\"todesk.legacy.input\" placeholder=\"请输入远程设备代码 / 设备别名\"><span class=\"td-fav\">☆　⌄</span><button data-control=\"todesk.legacy.connect\" class=\"td-primary\">连接</button></div><div class=\"td-modes\"><label><input type=radio checked> 远程控制</label><label><input type=radio> 文件传输</label><label><input type=radio> 协作模式</label></div><div class=\"tdl-cards\"><button>🗂<br><span>文件中心</span></button><button>🎮<br><span>游戏与应用中心</span></button><button>◉<br><span>观看模式</span></button><button>▱<br><span>镜像屏/扩展屏</span></button></div><div class=\"tdl-banner\">会员低至 <b>8.97/月起</b><small>年卡限时6.8折起，今年最后一波年卡特惠</small><button>立即购买</button></div></main></div>'
const tdCss=document.createElement('style');tdCss.textContent=`.todesk-window *{box-sizing:border-box}.todesk-window button{font:inherit;border:0;background:none;color:inherit;cursor:pointer}.td-top-pill{background:#eef6ff!important;color:#2878ee!important;border-radius:24px!important;padding:10px 18px}.td-top-icons{font-size:26px;color:#4b5563;margin-left:22px;word-spacing:14px}.td-login{text-align:center;color:#3d74ee;font-size:58px;line-height:1.05;margin:8px 0 35px}.td-login a{font-size:20px;cursor:pointer}.td-nav{display:block;width:100%;height:50px;text-align:left;padding:0 16px;border-radius:8px!important;color:#536177!important;font-size:19px}.td-nav.active,.td-nav:hover{background:#e1e8f2!important;color:#1677ee!important}.td-nav i{float:right;color:#eb5a55;font-size:15px}.td-ad{position:absolute;left:18px;bottom:82px;width:234px;height:96px;background:#123a74;color:#fff;border-radius:12px;padding:14px 18px;font-size:23px;font-weight:700}.td-brand{position:absolute;left:48px;bottom:24px;font-size:30px;font-weight:700;color:#087af1}.td-tabs{display:flex;gap:18px}.td-tabs button{padding:13px 21px;border-radius:26px;color:#1478ee;background:#eef6ff!important;font-size:19px}.td-tabs button.active{color:#fff;background:#0878ee!important}.td-permit{margin-top:42px;font-size:22px;display:flex;align-items:center;gap:12px}.td-switch{background:#1677ee;color:#fff;border-radius:18px;padding:2px 16px}.td-permit em{font-size:15px;font-style:normal;background:#fff2a6;color:#a67500;border-radius:18px;padding:7px 15px}.td-device-card{height:141px;background:#f6f8fc;border-radius:18px;margin-top:20px;display:flex;padding:28px 24px}.td-device-card>div{width:50%;border-right:1px solid #e0e5ec}.td-device-card>div+div{border:0;padding-left:58px}.td-device-card label{display:block;color:#8895a8;font-size:19px}.td-device-card strong{display:inline-block;font-size:35px;letter-spacing:2px;margin-top:12px;font-weight:400}.td-device-card small{font-size:24px;color:#657187;margin-left:22px}.td-check{display:block;color:#8793a4;margin-top:20px}.td-remote-head{margin-top:65px;font-size:21px}.td-remote-head span{font-size:15px;color:#7e8a9a;margin-left:12px}.td-connect-row{display:flex;gap:22px;margin-top:20px;align-items:center}.td-connect-row input{height:66px;flex:1;border:2px solid #d0d5dd;border-radius:17px;padding:0 16px;font:20px inherit;outline:none}.td-fav{font-size:30px;color:#788394;margin-left:-98px}.td-primary{height:66px;background:#8dbcf5!important;color:#fff!important;border-radius:17px!important;padding:0 80px!important;font-size:22px!important}.td-modes{display:flex;gap:31px;margin-top:17px;color:#687589}.td-modes input{accent-color:#0878ff;width:21px;height:21px}.td-banner{height:108px;margin-top:21px;background:#eaf8ff;border-radius:13px;color:#102b5a;font-size:25px;padding:30px 50px}.td-banner b{font-size:38px;color:#ff493d;margin-left:12px}.td-banner button{float:right;background:#167ff4!important;color:#fff!important;border-radius:28px!important;padding:11px 35px!important;font-size:20px}.td-status{display:block;color:#8d98a7;margin-top:8px}.td-back{margin-left:auto;color:#2878ee!important;font-size:16px}.td-legacy{box-sizing:border-box}.tdl-head{position:relative;z-index:5;height:72px;margin-left:268px;border-bottom:1px solid #dce1e8;display:flex;align-items:center;padding:0 22px}.tdl-version{position:absolute;left:-248px;top:27px;color:#61738f;font-size:18px}.tdl-head>[data-control="todesk.modern"]{margin-left:330px;color:#1677ee;font-size:18px}.tdl-head .td-top-pill{margin-left:30px}.tdl-nav{position:absolute;top:0;left:0;bottom:0;width:268px;background:#f0f4fa;padding:47px 18px 24px}.tdl-login{text-align:center;color:#3d74ee;font-size:0;line-height:1.05;margin:8px 0 27px}.tdl-login:before{content:"";display:block;width:60px;height:60px;margin:0 auto 17px;border-radius:50%;background:radial-gradient(circle at 50% 35%,#fff 0 11px,transparent 12px),radial-gradient(ellipse at 50% 83%,#fff 0 21px,transparent 22px),#3d74ee}.tdl-login a{font-size:20px}.tdl-item{display:flex;align-items:center;gap:12px;width:100%;height:46px;text-align:left;padding:0 14px;border-radius:8px!important;color:#536177!important;font-size:19px}.tdl-item{display:flex;align-items:center;gap:12px}.tdl-ico{display:inline-block;width:23px;height:23px;position:relative;flex:none;color:#56657b}.tdl-ico.monitor{border-radius:3px;background:#1478ee}.tdl-ico.monitor:after{content:"";position:absolute;left:6px;right:6px;bottom:-5px;height:3px;background:#1478ee}.tdl-ico.devices{border:2px solid #657187;border-radius:3px}.tdl-ico.devices:after{content:"";position:absolute;width:10px;height:14px;border:2px solid #657187;left:8px;top:6px;background:#f0f4fa}.tdl-ico.folder{border:2px solid #657187;border-radius:4px}.tdl-ico.folder:before{content:"";position:absolute;width:9px;height:3px;left:2px;top:-5px;background:#657187}.tdl-ico.game:before{content:"♧";font-size:24px;position:absolute;top:-5px}.tdl-ico.cast{border:2px solid #657187;border-top:0;border-left:0;border-radius:0 0 12px 0}.tdl-ico.grid{background:linear-gradient(90deg,#657187 35%,transparent 35% 65%,#657187 65%),linear-gradient(#657187 35%,transparent 35% 65%,#657187 65%);background-size:100% 45%,45% 100%;background-repeat:no-repeat}.tdl-ico.gear:before{content:"⚙";font-size:23px;position:absolute;top:-4px}.tdl-ico.tutorial{border:2px solid #8f5cff;border-radius:4px}.tdl-item.active{background:#e1e8f2!important;color:#1677ee!important}.tdl-item i{float:right;color:#eb5a55;font-size:15px}.tdl-item small{float:right;background:#4c9cf4;color:#fff;border-radius:5px;font-size:12px;padding:2px 4px}.tdl-item.purple{color:#8f5cff!important}.tdl-ad{position:absolute;left:18px;bottom:82px;width:234px;height:94px;background:#123a74;color:#fff;border-radius:12px;padding:13px 18px;font-size:23px;font-weight:700}.tdl-brand{position:absolute;left:48px;bottom:37px;font-size:30px;font-weight:700;color:#087af1}.tdl-main{position:absolute;left:268px;top:72px;right:0;bottom:0;padding:32px 73px 48px}.tdl-permit{font-size:22px;display:flex;align-items:center;gap:12px}.tdl-permit em{font-size:15px;font-style:normal;background:#fff2a6;color:#a67500;border-radius:18px;padding:7px 15px}.tdl-device-card{height:132px;background:#f6f8fc;border-radius:16px;margin-top:20px;display:flex;padding:22px 24px}.tdl-device-card>div{width:50%;border-right:1px solid #e0e5ec}.tdl-device-card>div+div{border:0;padding-left:30px}.tdl-device-card b{font-size:20px}.tdl-device-card label{color:#8895a8;font-size:19px;margin-left:24px}.tdl-device-card strong{display:inline-block;font-size:35px;letter-spacing:2px;margin-top:12px;font-weight:400}.tdl-device-card>div:first-child strong{display:block}.tdl-device-card small{font-size:24px;color:#657187;margin-left:22px}.tdl-main .td-remote-head{margin-top:52px}.tdl-main .td-connect-row{margin-top:24px}.tdl-cards{display:flex;gap:18px;margin-top:21px}.tdl-cards button{width:calc(25% - 14px);height:112px;border:2px solid #dce4ee!important;border-radius:12px!important;background:#f7fbff!important;color:#1478ee!important;font-size:28px}.tdl-cards span{font-size:19px;color:#687589}.tdl-banner{height:108px;margin-top:17px;border-radius:9px;background:#ff683b;color:#fff;padding:20px 90px 20px 300px;font-size:28px;position:relative}.tdl-banner:before{content:"SALE 12.12";white-space:pre;position:absolute;left:100px;top:16px;width:92px;height:72px;transform:rotate(-8deg);border-radius:8px;background:#fff3dc;color:#ff4d37;font-size:22px;font-weight:700;text-align:center;padding-top:8px;box-shadow:0 3px 0 #e9442c}.tdl-banner b{font-size:42px;color:#fff4bd}.tdl-banner small{display:block;font-size:16px}.tdl-banner button{position:absolute;right:90px;top:24px;background:#fff2b2!important;color:#915000!important;border-radius:28px!important;padding:12px 30px!important;font-size:20px}.td-legacy .td-status{display:none}`;document.head.append(tdCss)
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
const world=[scan,qq,shop,gpt,folder,browser,todesk]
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
return {cam,stage,cur,sub,ime,scan,qq,gpt,browser,shop,folder,todesk,rows,mark,reply,scanBtn,status,receipt,crop,line,swept,draft,icons,player,playName,head,range,answer,thread,gText,float}
}








