window.mountDesktop=async function(tiles,conversations,wave){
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
await qqPreview(classic?'xp-private':'nt-private',tiles,{me:'许满',peer:conversations[0].name,
  draft:'',messages:[],conversations:conversations.map(d=>({...d,messages:[]}))})
const qq=$('#qq-proof')
const draft=classic?add(qq,46,840,1290,183,'','font:40px/1.4 SimSun;color:black;overflow:auto'):
  add(qq,493,1044,1080,50,'','font-size:23px;color:white')
if(classic){
  const log=add(qq,42,280,1300,475,'','overflow:auto;font:40px/1.38 SimSun;color:#111;white-space:pre-wrap;overflow-wrap:anywhere')
  const histories=new Map()
  qq.setMessages=(id,items)=>histories.set(id,items)
  qq.renderChat=id=>{
    log.replaceChildren()
    for(const m of histories.get(id)||[]){
      const name=document.createElement('div'),text=document.createElement('div')
      name.textContent=(m.mine?'许满':conversations.find(d=>d.id===id).name)+'  '+(m.time||'')
      name.style.cssText='font-size:37px;color:'+(m.mine?'#007955':'#0718c4')
      text.textContent=m.text||'';text.style.cssText='padding:0 0 24px 46px'
      log.append(name,text)
    }
    log.scrollTop=log.scrollHeight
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
if(classic)qq.style.left='420px'
const icons=[...document.querySelectorAll('.tb-btn')]
const [lx,ly,lw]=tiles.qq
icons[7].replaceChildren()
icons[7].style.position='relative'
add(icons[7],8,7,31,31,'','background:url(qq-preview/atlas.png) -'+lx*31/lw+'px -'+ly*31/lw+'px / '+1800*31/lw+'px '+2200*31/lw+'px no-repeat;')
return {cam,stage,cur,sub,ime,scan,qq,gpt,browser,shop,folder,rows,mark,reply,scanBtn,status,receipt,crop,line,swept,draft,icons,player,playName,head,range,answer,thread,gText,float}
}
