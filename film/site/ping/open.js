window.pilot=async function(tiles,conversations,wave){
const $=s=>document.querySelector(s),stage=$('#stage'),cam=$('#camera'),desk=$('#world-w11'),cur=$('#cursor'),ime=$('#ime-modern'),sub=$('#subtitle')
document.documentElement.dataset.theme='dark'
const scale=window.innerWidth/1920
stage.style.cssText='transform:scale('+scale+');left:0;top:0'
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
await qqPreview('nt-private',tiles,{me:'许满',conversations})
const qq=$('#qq-proof')
const draft=add(qq,493,1044,1080,50,'','font-size:23px;color:white')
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
const gpt=add(cam,190,45,1550,928,'',win+'background:#191919')
title(gpt,'　文件　　 编辑　　 视图　　 帮助',1550)
add(gpt,0,48,288,880,'<b style="font-size:25px">ChatGPT</b><br><br>✎　新聊天<br>⌕　搜索聊天<br>▱　资料库<br><br><span style="color:#999">最近</span><br><b>旧硬盘整理</b><br>作文怎么结尾<br>老照片扫描设置<br>清仓物品分类','background:#201e1e;border-right:1px solid #303030;color:#ddd;padding:25px;font-size:19px;line-height:2.4')
add(gpt,318,70,740,45,'旧硬盘整理　⌄','font-weight:600')
const brush=add(gpt,1212,124,102,54,'🖌️','font-size:26px;border-radius:29px;background:#193e73;text-align:center;padding-top:8px')
const attach=add(gpt,950,198,364,75,'♫　爸爸唱歌_2008.wav<br><small style="color:#aaa">　　 WAV　·　00:07</small>','border:1px solid #494949;border-radius:17px;padding:10px 17px;background:#242424')
const question='我爸停的地方，是不是剪掉了一截？'
const ask=add(gpt,861,285,453,62,question,'border-radius:35px;background:#193e73;padding:14px 22px;font-size:23px')
const input=add(gpt,475,747,886,149,'','background:#353535;border:1px solid #424242;border-radius:30px')
const gText=add(input,24,19,827,46,'','font-size:23px')
add(input,22,89,820,44,'＋　　　　　　　　　　　　　　　　　　　　　　　　　　<span style="color:#bbb;font-size:17px">GPT　⌄</span>','font-size:24px')
add(input,821,88,43,43,'↑','background:#286bc8;color:white;border-radius:50%;text-align:center;font:28px/41px Segoe UI')
const player=add(gpt,484,376,841,214,'','border-radius:18px;background:#222;border:1px solid #383838')
const playName=add(player,24,14,780,35,'','color:#ccc;font-size:18px')
const wavebox=add(player,29,64,780,87,'','background:#191b1e;border-radius:4px')
wavebox.innerHTML='<svg viewBox="0 0 780 86" width="780" height="86"><path stroke="#86bdf6" stroke-width="1.45" d="'+wave.flatMap((a,i)=>i%2?[]:['M'+(i*1.11)+' '+(43-40*a)+'v'+(80*a)]).join(' ')+'"/></svg>'
const range=add(wavebox,334,0,223,87,'','background:#e5bb6a25;border-inline:1px solid #efc281')
const head=add(wavebox,0,0,2,87,'','background:white')
for(let i=0;i<=7;i++)add(player,21+110*i,163,51,24,'0:0'+i,'font:16px Consolas;color:#aaa')
const answer=add(gpt,489,620,836,112,'','font-size:24px;line-height:1.62')
const folder=add(cam,258,172,970,592,'',win+'background:#242424')
title(folder,'旧硬盘备份　　×　　　 ＋',970)
add(folder,0,48,970,70,'←　　 →　　 ↑　　 ↻　　　 此电脑　 ›　 旧硬盘备份 (E:)　 ›　 妈妈　 ›　 2008',fmt+'background:#313131;padding-left:24px')
add(folder,24,158,180,410,'主页<br>图库<br>桌面<br>下载<br>文档<br>图片<br>音乐<br>此电脑','line-height:2.4;border-right:1px solid #444')
add(folder,240,148,697,51,'名称　　　　　　　　　　　　　　　　 修改日期　　　　类型','color:#aaa;font-size:17px')
const files=['底片扫描','退回物品','儿歌光盘封面.jpg','爸爸唱歌_2008.wav']
const rows=files.map((v,i)=>add(folder,212,202+i*53,744,49,(i<2?'📁　':i==2?'▧　':'♫　')+v+'<span style="position:absolute;left:370px">2008/8/'+(i==3?'16':'29')+'</span><span style="position:absolute;left:540px">'+['文件夹','文件夹','JPG 图像','WAV 文件'][i]+'</span>',fmt+'font-size:18px;padding-left:16px;border-radius:4px'))
const float=add(cam,0,0,268,49,'♫　爸爸唱歌_2008.wav',fmt+'background:#333e;color:#fff;border:1px solid #999;border-radius:6px;padding-left:13px;z-index:880')
const world=[scan,qq,shop,gpt,folder]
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
qq.style.left='577px';qq.style.top='38px';qq.style.transform='scale(.777)'
const events=[],keys=[]
const icons=[...document.querySelectorAll('.tb-btn')]
const iconX=i=>{const r=icons[i].getBoundingClientRect();return (r.x+r.width/2)/scale}
const [lx,ly,lw]=tiles.qq
icons[7].replaceChildren()
icons[7].style.position='relative'
add(icons[7],8,7,31,31,'','background:url(qq-preview/atlas.png) -'+lx*31/lw+'px -'+ly*31/lw+'px / '+1800*31/lw+'px '+2200*31/lw+'px no-repeat;')
const qx=iconX(7),gx=iconX(5),fx=iconX(2)


// Each phrase commits on space. Punctuation is direct input.
const sessions=[
 [14.92,16.63,16.88,'liu 留 流 刘 六 柳|zhe 着 这 者 折 车|ne 呢 哪 那 内 讷',draft],
 [22.08,24.85,25.32,'zhidao 只到 知道 直到 指导 制导|sdb 十点半 山东省 上大班 水电表|，|lq 来前 领取 离去 力气 两千|xianzai 先在 现在 先再 显在 现宰|zl 这里 资料 质量 重量 种类|qr 确认 亲人 前日 全日 情人',reply],
 [32.19,38.5,38.82,'boli 玻璃 剥离 薄利 柏丽 玻利|bs 边上 表示 不是 本身 比赛|nd 那道 难道 能到 那点 年代|hz 还在 或者 孩子 汉字 后者|。|n 你 那 能 呢 年|mt 明天 每天 媒体 面谈 木头|dzh 带张 大众 导致 打折 地址|dade 大的 打的 大德 达德 打得|l 来 了 里 啦 老|ss 试试 实施 事实 说说 时间|。',draft],
 [43.57,48.82,49.12,'gw 给我 国外 各位 岗位 购物|yg 一个 应该 阳光 英国 员工|jx 就行 继续 进行 教学 精选|，|lyg 另一个 连云港 老员工|g 给 个 更 刚 过|bt 帮她 不同 白天 半天 标题|gzw 改作文 工作网 工资外|d 的 得 地 到 都|。',draft],
 [62.1,67.29,68.35,'wb 我爸 微博 外部 文本 网吧|td 停的 听到 他的 特点 态度|df 地方 对方 东方 大夫 豆腐|，|sbs 是不是 上班时 算不算 说不说|jd 剪掉 见到 简单 记得 觉得|le 了 乐 勒 雷 类|yj 一截 已经 意见 以及 研究|？',gText]
]
for(const [start,end,send,str,target] of sessions){
 let states=[],txt='',t=0
 for(const part of str.split('|')){
  let [py,...opts]=part.split(' ')
  if(opts.length){
   for(let j=1;j<=py.length;j++){
     let prefix=py.slice(0,j)
     const initial={l:'了 来 里 啦 老',z:'在 这 做 字 最',n:'你 那 能 呢 年',s:'是 说 上 时 所',b:'不 把 吧 比 被',d:'的 到 都 大 点',w:'我 为 问 完 无',g:'个 给 过 更 高',j:'就 将 家 叫 进',h:'和 好 还 会 很',m:'吗 没 买 每 明',y:'有 一 要 也 用',x:'想 先 小 行 新',q:'去 请 钱 前 起',zh:'这 中 只 知 找',zhi:'只 知 之 至 指',bo:'波 播 博 玻 伯',da:'大 打 答 达 搭',xi:'西 系 喜 洗 吸',xian:'先 线 现 县 显',liu:'留 六 刘 流 柳',lu:'路 录 陆 鲁 露',li:'里 力 李 理 离',sb:'上班 是吧 失败 设备 随便',ly:'留言 旅游 理由 利用 来源',gz:'工作 关注 工资 广州 改装',dz:'地址 打字 大众 电子 动作',sd:'收到 速度 说的 山东 十点',bol:'玻璃 波浪 波兰 柏林 剥离',xianz:'现在 先走 限制 选择 先在',xianza:'现在 先在 显在'}
     states.push([t,txt,prefix,j==py.length?opts:(initial[prefix]?.split(' ')||opts),'key']);t+=.085+.019*((states.length*7)%5)
   }
   t+=.072;txt+=opts[0];states.push([t,txt,'',[],'enter']);t+=.128
  }else{txt+=py;states.push([t,txt,'',[],'key']);t+=.34}
 }
 for(const state of states){state[0]=start+state[0]*(end-start)/states.at(-1)[0];events.push([state[0],state[4]])}
 if(target!=reply)events.push([send,'enter'])
 keys.push({start,end,send,target,states,txt})
}
const clicks=[13.68,14.82,19.97,21.08,21.98,25.32,26.04,27.43,31.27,32.11,50.7,51.44,52.24,53.04,55.57,56.97,61.94]
clicks.forEach(t=>events.push([t,'click']))
// Movement starts and arrivals are separate from button events.
const points=[[0,1234,360],[2,1234,360],[2.82,1524,585]]
function move(start,end,x,y){
 points.push([start,...points.at(-1).slice(1)],[end,x,y])
}
move(12.43,13.46,765,256)
move(13.77,14.64,1121,868)
move(17.1,17.7,1400,640)
move(18.91,19.77,iconX(3),1048)
move(20.01,20.88,1297,382)
move(21.12,21.81,920,770)
move(24.46,25.09,1312,857)
move(25.37,25.88,iconX(4),1048)
move(26.12,26.54,1334,842)
move(26.65,27.21,1144,538)
move(27.43,28.06,1120,538)
move(29,29.6,920,731)
move(30.42,31.06,qx,1048)
move(31.38,31.91,1136,866)
move(32.38,33.1,1510,704)
move(49.62,50.49,gx,1051)
move(50.75,51.28,1503,879)
move(51.48,52.06,iconX(4),1048)
move(52.32,52.84,1334,840)
move(53.15,53.62,1162,779)
move(54.6,55.36,fx,1050)
move(55.77,56.76,692,557)
move(57.21,58.4,1320,845)
move(60.56,61.68,736,831)
move(62.03,63.06,1444,740)
move(68.61,69.14,1290,724)
move(73.25,73.76,1164,584)
move(79.91,80.52,1412,769)

// Fit the reading area, keeping the taskbar reachable until the last shot.
const focus=(t,x,y,w,h)=>{
 const z=Math.min(1920/w,1080/h)
 return [t,z,960-z*x,540-z*y]
}
const wide=t=>focus(t,960,540,1920,1080)
const chat=t=>focus(t,1080,610,1680,945)
const composeShot=t=>focus(t,1098,620,1616,909)
const audio=t=>focus(t,1098,515,1344,756)
const cams=[wide(0),wide(3.6),chat(5.05),chat(17.98),wide(19.51),
 wide(58.83),composeShot(61.15),composeShot(68.45),audio(70.68),audio(90)]
function between(a,t){
 const i=a.findIndex(q=>q[0]>t)
 if(i<0)return a.at(-1).slice(1)
 if(!i)return a[0].slice(1)
 let u=a[i-1],v=a[i],f=(t-u[0])/(v[0]-u[0]);f=a===points ? f*f*(6-8*f+3*f*f) : f*f*(3-2*f)
 return u.slice(1).map((x,j)=>x+(v[j+1]-x)*f)
}
function show(n,b){n.style.display=b?'':'none'}
function limit(a){return Math.max(0,Math.min(1,a))}
const ranges=[[0,55.57],[0,19.97,31.27,50.7],[19.97,26.04],[50.7,52.24,55.57,91],[55.57,58.4]]
window.__setTime=t=>{
 let [z,tx,ty]=between(cams,t)
 cam.style.transform='translate('+tx+'px,'+ty+'px) scale('+z+')'
 let [x,y]=between(points,t)
 let pressed=clicks.some(v=>t>=v&&t<v+.11)||(t>=27.43&&t<28.06)||(t>=56.97&&t<58.4)
 cur.style.transform='translate('+(x-4)+'px,'+(y-2)+'px) scale('+(pressed?.85:1)+')'
 $('.w11-clock').firstElementChild.textContent=t<42?'20:31':'20:32'
 icons.forEach((ic,i)=>ic.classList.toggle('active',i===(t<19.97||t>=31.27&&t<50.7?7:t<26.04?3:t<50.7?4:t>=55.57&&t<58.4?2:t<52.24||t>=55.57?5:4)))
 const qActive=t<19.97||(t>=31.27&&t<50.7)
 const fades=world.map((n,i)=>{
   const r=ranges[i]
   let opacity=0
   for(let k=0;k<r.length;k+=2){
     const fadeIn=r[k]===0?1:limit((t-r[k])/.14)
     opacity=Math.max(opacity,Math.min(fadeIn,limit((r[k+1]+.14-t)/.14)))
   }
   show(n,opacity>0)
   n.style.opacity=opacity
   return opacity
 })
 world.forEach((n,i)=>n.style.zIndex=101+i)
 qq.renderChat(t<13.68?'mom':'yao',t)
 crop.style.width=955-24*limit((t-27.43)/.63)+'px'
 show(receipt,t>=53.04);show(crop,t<53.04);show(line,t<53.04)
 const s=t<53.04?23.76:53.04
 const f=limit((t-s)/2)
 show(swept,t>=s&&f<1);swept.style.top=123+720*f+'px';swept.style.height=720*(1-f)+'px'
 scanBtn.textContent=f>0&&f<1?'停止':'预览'
 status.textContent=f>0&&f<1?'正在预览　'+Math.floor(f*100)+' %':(t>=53.04?'收条_0417.tif':'南湾小学_2002_06.tif')+'　　　 600 dpi　　RGB　　24 位'
 mark.textContent=t<21.08?'标记扫描仪':'✓ 扫描仪已留'
 reply.textContent=t>=25.32?'已回复　只到十点半，来前先在这里确认':''
 draft.textContent='';gText.textContent=''
 ime.style.display='none'
 let active=keys.find(k=>t>=k.start&&t<k.send)
 let keytime=-1
 if(active){
   const [at,txt,py,opts]=active.states.filter(v=>v[0]<=t).at(-1)
   keytime=at
   const n=active.target;n.innerHTML=txt+'<span style="border-left:2px solid #fff"></span>'
   if(py){
    const r=n.firstElementChild.getBoundingClientRect()
    ime.style.display='block'
    $('#sogou-pinyin').textContent=py+'|'
    $('#sogou-cands').innerHTML=opts.map((a,i)=>'<span class="sg-item '+(i?'':'sel')+'"><i>'+(i+1)+'</i>'+a+'</span>').join('')
    ime.style.left=Math.min((r.left/scale-tx)/z,(1900-tx)/z-ime.offsetWidth)+'px'
    ime.style.top=((r.top/scale-ty)/z+(r.bottom/scale+85*z>1078?-74:32))+'px'
   }
 }
 show(brush,t>=51.44);gText.innerHTML=t<51.44?'🖌️':gText.innerHTML
 show(float,t>=56.97&&t<58.4);float.style.left=x+14+'px';float.style.top=y+14+'px'
 rows[3].style.background=t>=56.97?'#415671':''
 show(attach,t>=58.4);attach.style.top=t<68.35?'644px':'198px';attach.style.left=t<68.35?'478px':'950px'
 show(ask,t>=68.35);show(player,t>=68.5)
 const time=t<76.4?7*limit((t-68.5)/7):t<78.4?t-76.4+3:4
 head.style.left=time*111.25+'px';show(range,t>=75.86)
 playName.textContent=t<75.86?'正在分析音频　　 爸爸唱歌_2008.wav　　　　00:0'+Math.min(7,Math.floor(time))+' / 00:07':t<78.4?'回放停唱前后　　 00:03 — 00:05':'已分析音频　　 爸爸唱歌_2008.wav　 ·　7 秒'
 const answerText='话没唱完，背景还接着。文件到这儿就没了。\n光凭这七秒，分不出是当时挂断，还是后来截短。'
 answer.style.whiteSpace='pre-wrap'
 // Token-sized bursts followed by a reading hold.
 const stream=[[78.50,5],[78.59,10],[78.69,15],[78.83,20],[79.03,25],[79.15,31],[79.26,36],[79.38,40],[79.53,answerText.length]]
 answer.textContent=answerText.slice(0,stream.filter(([time])=>time<=t).at(-1)?.[1]??0)
 const cap=[[68.82,72.68,'黄豆黄豆，躲进鞋口……'],[73.13,74.9,'老许，关了。'],[86.02,89.95,'我当时以为他明天还会接着唱。']].find(a=>t>=a[0]&&t<a[1])
 sub.style.opacity=cap?1:0;sub.textContent=cap?.[2]||''
 return [...fades,cam.style.transform,cur.style.transform,keytime,sub.textContent,t>=6.4,answer.textContent,time,f,mark.textContent,t<13.68,qActive,reply.textContent,t>=40,t>=17.45,t>=38.82,t>=16.88,t>=49.12,t>=51.44,t>=58.4,t>=68.35,t>=75.86,t>=11.8,t>=26.04,t>=55.57,t>=52.24,t>=53.04,t>=42].join('/')
}
return events
}
