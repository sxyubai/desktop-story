// Opt-in film camera preview. Coordinates follow the supplied window references.
window.browserPreview = async function(mode, tiles, data={}) {
 const xp=mode==='ie-space', results=mode==='edge-results'
 const atlas=new Image()
 atlas.src='browser-preview/atlas.png'
 await atlas.decode()
 document.querySelector('#browser-proof')?.remove()
 for(const el of document.querySelectorAll('#cursor,#subtitle,#qq-panel,#qq-chat,#stage>canvas,#fx-scan,#fx-flash,#blackout'))
   el.style.setProperty('visibility','hidden','important')
 const root=document.createElement('div')
 root.id='browser-proof'
 document.querySelector('#camera').append(root)
 root.style.cssText='position:absolute;z-index:800;overflow:hidden;transform-origin:0 0;font-family:"Microsoft YaHei UI",sans-serif;'+
   (xp?'width:1210px;height:1168px;top:16px;left:450px;transform:scale(.844);background:#ece9d8;border-radius:13px 13px 0 0;box-shadow:4px 6px 16px #0007':
       'width:2560px;height:1368px;top:0;left:0;transform:scale(.75,.74269);background:#333;color:white')
 function rect(x,y,w,h,bg='',css=''){
   const el=document.createElement('div')
   el.style.cssText=`position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${bg||'transparent'};${css}`
   root.append(el)
   return el
 }
 function label(x,y,v,size,color,w=1500,css=''){
   const d=rect(x,y,w,size*1.5,'',`color:${color};font-size:${size}px;line-height:1.5;white-space:pre;overflow:hidden;text-overflow:ellipsis;${css}`)
   d.textContent=v
   return d
 }
 function icon(key,x,y,css=''){
   const [l,t,w,h]=tiles[key]
   return rect(x,y,w,h,`url("${atlas.src}") -${l}px -${t}px no-repeat`,css)
 }
 const edge=document.querySelector('.tb-btn img[src$="edge.svg"]')
 edge?.parentElement.classList.toggle('active',!xp)
 if(xp){
   const name=data.name||'小雨', title=name+'的QQ空间 - Microsoft Internet Explorer'
   const tasks=document.querySelectorAll('.xp-task')
   tasks[1].style.display='none'
   tasks[0].classList.add('active')
   tasks[0].querySelector('span').textContent=name+'的QQ空间'
   tasks[0].querySelector('img').style.display='none'
   const taskIcon=icon('ie',0,0,'position:relative;zoom:.77;margin-right:5px')
   tasks[0].querySelector('.ie-mark')?.remove()
   taskIcon.className='ie-mark';tasks[0].prepend(taskIcon)
   rect(0,0,1210,49,'linear-gradient(#53a4ff,#0053ee 12%,#0059f6 77%,#0045ce)')
   icon('ie',8,10);label(44,8,title,22,'#fff',1010,'font-weight:600;text-shadow:1px 1px #163b90')
   icon('ieCtrl',1089,6)
   label(17,51,'文件(F)    编辑(E)    查看(V)    收藏(A)    工具(T)    帮助(H)',19,'#111')
   icon('flag',1142,51)
   rect(4,85,1202,62,'linear-gradient(#fffef9,#ebe8d9)','border-block:2px outset #fffcf1')
   for(const [x,arrow] of [[19,'←'],[135,'→']]){
    rect(x,102,30,30,'linear-gradient(#ccc,#aaa)','border-radius:50%;border:1px solid #aaa')
    label(x+2,94,arrow,26,'#eee',30,'font-weight:700')
   }
   label(55,101,'后退 ▾',19,'#999')
   icon('ieTools',188,87)
   label(14,151,'地址(D)',18,'#555')
   rect(89,149,1018,33,'white','border:2px inset #c5d5e3')
   icon('favicon',92,152)
   label(124,151,data.url||'http://xiaoyu.qzone.qq.com/',19,'#111',950,'font-family:Consolas,monospace')
   icon('go',1079,149)
   const pink='#963f5c',border='#deb0bf'
   rect(5,186,1200,941,'#fae7ee')
   rect(5,186,1173,168,'linear-gradient(#eb96b1,#fae7ee)')
   label(44,220,data.heading||name+'的窝~',37,'white',810,'font-weight:700;text-shadow:2px 2px #a9516b')
   label(46,283,data.tagline||'下雨天  草莓  粉色',20,pink)
   label(901,200,name+'     进入管理   |   退出',20,'white',268,'text-align:right;padding-right:14px')
   rect(5,354,1173,45,'white','border-block:2px solid '+border)
   ;['主页','日志','相册','心情','留言板','个人档'].forEach((v,i)=>{
    let x=[28,105,181,258,335,431][i]
    if(i===3)rect(x,355,77,42,'#e68fae')
    label(x,361,v,20,i===3?'white':pink,i>3?96:77,'text-align:center')
   })
   function card(x,y,w,h,title){
    rect(x,y,w,h,'white','border:2px solid '+border)
    rect(x+2,y+2,w-4,35,'#fbdde6')
    label(x+14,y+4,title,20,pink)
   }
   card(21,415,241,273,'个人档')
   icon('profile',110,474)
   ;[name,'女    20岁','雾川  雾溪','签名：我在'].forEach((v,i)=>label(22,545+32*i,v,18,'#323232',239,'text-align:center'))
   card(21,703,241,257,'最近访客')
   ;['阿凯','无限、','林静','夜猫','☆Mia☆','霞霞班长'].forEach((v,i)=>{
    label(35,754+32*i,v,19,'#272727')
    label(200,756+32*i,'11-'+[27,27,24,21,17,15][i],17,'#888')
   })
   card(21,976,241,129,'背景音乐')
   label(35,1024,'音乐播放器',19,'#444');label(35,1059,'暂停',19,pink,80,'text-decoration:underline')
   card(278,415,884,544,'心情')
   const posts=data.posts||[['20  23:12','雾好大～ 某只猪说要来接我  哼  等着。＝'],['13  22:40','降温了  冻成狗  明天要穿那件厚的'],['11  20:05','新买的围巾  嘿嘿  好看不 ^_^'],['08  21:31','某只猪又跑飞车去了  不理他  哼'],['02  19:48','实习课  小朋友们好可爱~~']]
   posts.slice(0,5).forEach(([date,msg],i)=>{
    let y=468+i*101
    label(301,y,'2008-11-'+date,18,'#888')
    label(1053,y-2,'评论  删除',19,pink,108,'text-decoration:underline')
    label(301,y+30,msg,22,'#222',843)
    rect(280,y+82,878,1,'','border-top:2px dashed #e6bdc8')
   })
   icon('xpScroll',1178,187);icon('status',9,1130)
   rect(0,0,1210,1168,'','border:5px solid #0055e5;border-top:2px solid #63beff;border-radius:inherit;box-shadow:inset 0 0 2px #06309f')
   return
 }
 const query=data.query||'抖音'
 icon(results?'backOn':'back',0,0)
 rect(114,6,1745,48,'#242424','border-radius:26px;border:2px solid #494949')
 icon(results?'lock':'magnify',122,14)
 label(162,13,results?'https://www.bing.com/search?q='+query+'&form=ANNTH1':'搜索或输入 Web 地址',22,'#d2d2d2',1630)
 if(results)icon('star',1814,15)
 icon('tools',1869,6);icon('avatar',2085,12,'border-radius:50%').dataset.role='profile'
 icon('controls',2130,0);icon(results?'tabsOn':'tabs',0,69)
 if(!results){
   icon('bookmarkMenu',72,62)
   const folders=data.bookmarks??[]
   let x=142
   for(const name of folders){
     const title=label(x+36,70,name,18,'#eee',310)
     title.style.cssText+='width:max-content;max-width:310px'
     if(x+36+title.offsetWidth>2340){title.remove();label(2340,63,'»',26,'#eee',36);break}
     icon('folder',x,68)
     x+=36+title.offsetWidth+27
   }
   rect(2384,72,2,24,'#555')
   icon('folder',2407,68);label(2443,70,'其他收藏夹',18,'#eee',115)
   icon('sky',63,111,'border-radius:12px 12px 0 0')
   // Fill behind the rounded panel from adjacent landscape columns.
   for(const [key,x,origin] of [['west',63,'left'],['east',2040,'right']]){
     icon(key,x,299,'transform-origin:'+origin+';transform:scaleX(1.07)')
     icon(key,x,299)
   }
   icon('field',63,1032,'border-radius:0 0 12px 12px')
   rect(578,299,1462,733,'white','border-radius:32px;box-shadow:0 3px 14px #0004')
   rect(1936,299,104,70,'#0078d4','border-top-right-radius:32px');icon('find',1965,311)
   rect(578,368,1358,1,'#ddd')
   const typed=label(602,314,data.input||'',26,'#222',1300)
   typed.style.width='max-content'
   rect(602+typed.offsetWidth,317,1,32,'#222')
   const history=data.history||['搜狗输入法','抖音','旧硬盘数据恢复','QQ 聊天记录怎么找回','QQ 空间老照片','离线消息能保存多久','键盘敲击声','流星雨观测时间','2009 年 6 月日历','本地天气预报']
   const trends=data.trends||['周末大范围降温','多地迎来秋季最佳观星期','新一轮冷空气即将抵达','本市老城区改造启动','深秋的第一场流星雨','秋季摄影大赛作品展','今年最后一次超级月亮','市图书馆延长开放时间','夜间公交线路调整','老照片修复展开放预约']
   history.slice(0,10).forEach((v,i)=>{icon('recent',588,398+i*54);label(642,396+i*54,v,24,'#7130ad',659)})
   label(1333,390,'今日热点',20,'#444',600,'font-weight:700')
   trends.slice(0,10).forEach((v,i)=>{icon('trend',1343,439+i*54);label(1398,432+i*54,v,24,'#111',605)})
   rect(578,970,1462,62,'#f5f5f5','border-top:2px solid #ddd;border-radius:0 0 32px 32px')
   label(608,991,'管理搜索历史记录',18,'#064bca')
   return
 }
 const dark='#1c1b1a',link='#7ccaff'
 rect(63,60,2491,1302,dark,'border-radius:13px;overflow:hidden')
 icon('scroll',2532,62)
 icon('ms',116,112);icon('account',2251,98)
 rect(303,93,1338,71,'#3c3b3a','border-radius:40px;box-shadow:0 3px 10px #0003')
 icon('plus',307,98);label(379,110,query,25,'white',1075);icon('inputTools',1476,105)
 icon('nav',309,184);rect(63,240,2469,1,'#555')
 icon('logos',300,274);label(414,281,'44,000,000 条结果',21,'#aaa')
 function entry(y,name,title,desc,path=''){
   icon('logo',301,y+7);label(362,y,name,21,'#aaa')
   label(362,y+27,'https://www.douyin.com'+path,21,'#ddd')
   label(303,y+66,title,30,y===350?'#99a9ff':link,970,y===350?'text-decoration:underline':'')
   label(303,y+108,desc,22,'#ccc',970,'white-space:normal;height:70px')
 }
 entry(350,query,query+'-记录美好生活','抖音让每一个人看见并连接更大的世界，鼓励表达、沟通和记录，激发创造，丰富人们的精神世界，让现实生活更美好。')
 ;['下载抖音','首页','关注','我的','直播'].forEach((v,i)=>{
   const y=549+91*i
   rect(303,y,972,1,'#333');label(333,y+24,v,27,link);label(1234,y+22,'›',28,'white')
 })
 rect(303,1004,972,1,'#333');label(333,1028,'douyin.com 的更多搜索结果',21,link)
 entry(1101,query,query+' - '+query,'抖音（Douyin）是字节跳动于2016年9月上线的音乐创意类短视频社交平台。其定位为一个帮助用户表达自我、记录美好生活的平台。  ...  阅读更多',' › search › '+query)
 label(1425,347,'深入了解 '+query,30,'white')
 ;['抖音电脑版','抖音来客','抖音官网','抖音网页版','抖音电脑版下载','douyin.com','抖音短视频','抖音搜索'].forEach((v,i)=>{
   const y=414+i*86
   rect(1425,y,648,74,dark,'border:1px solid #353535;border-radius:39px')
   icon('related',1450,y+19);label(1504,y+17,v,24,'white',535,'font-weight:600')
 })
}


