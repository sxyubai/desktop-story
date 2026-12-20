// QQ2008 optional layout, loaded only for the archived skin.
window.qq2008Layout=function({panel,root,W,H,grad,box,txt,pic,my,peer,room,group}){
 if(panel){
  root.style.background=grad('#28adff','#69caff 18%','#65c4ff 89%','#2b96dd')
  pic('pctrl',248,2);txt(10,6,'QQ2008 - '+my,19,'#07365b',600)
  pic('my',8,45);pic('sun',329,40);pic('online',107,51);txt(150,49,my+'    [在线]',20,'black',700);pic('level',102,91)
  box(7,137,394,32,grad('#e9f4fa','#fff'),'border:2px solid #4588a9;border-radius:17px');txt(15,138,'搜索我的好友...',18,'#888');txt(368,129,'⚲',26,'#157bd5',600,30,'transform:rotate(45deg)')
  pic('rail',5,178);box(56,177,346,612,'#fff','border:2px solid #61acdd')
  for(const [i,v] of ['QQ 好友','通讯录','QQ群/社区','最近联系人'].entries()){
   let y=[181,691,724,757][i];box(61,y,336,30,grad('#f6ffff','#b9e3fc'),'border:1px solid #5db0dd;box-shadow:inset 0 0 3px white');txt(61,y,v,19,'#123757',500,336,'justify-content:center')
  }
  ;[['我的好友   (0/2)',219],['家人   (0/1)',395],['同学   (2/3)',504]].forEach(([v,y])=>{box(74,y+4,21,21,grad('#a1de48','#338824'),'border-radius:50%');txt(78,y+7,'▼',13,'white');txt(102,y,v,19,'#152f47',600)})
  ;[254,328,433,540,614].forEach((y,i)=>{pic(i===3?'rain3':'p'+i,75,y,64);txt(149,y+17,['林静','☆Mia☆','夜猫',peer,'王胖子'][i],20,i<3?'#898989':'#111',500)})
  box(375,214,19,473,'#edf8ff','border:1px solid #abd7eb');txt(376,216,'▲',15,'#4494c9')
  pic('bottom',3,795);box(0,0,W,H,'','border:2px solid #04507d;border-radius:10px;box-shadow:inset 1px 1px 2px #fff');return
  }
 box(0,0,W,67,'#78caff');pic(group?'tabhead':'rain3',20,8,51);pic('tabctrl',1065,2)
 txt(89,8,group?room+'  -  群':'与 '+peer+' 交谈中',33,'#043359')
 box(0,67,W,58,grad('#cff0ff','#9dd7ff'),'border-block:2px solid #489ecb')
 box(18,71,135,57,grad('#aadfff','#6fcaff'),'border:3px solid #4faacf;border-bottom:none;border-radius:12px 12px 0 0')
 ;['聊天','娱乐','应用','工具'].forEach((v,i)=>txt(52+i*136,73,v,33,'#05365f'))
 box(0,126,W,108,grad('#76caff','#66c3ff','#55b5f6'))
 if(group)pic('tabbar',8,127)
 else {
  ;['短信','视频','语音','传文件','邀请'].forEach((q,i)=>{
   const x=[26,210,392,575,790][i]
   pic('op'+i,x,145,66);txt(x+74,151,q,33,'#07335c')
  })
  for(const [y,key,name] of [[247,'rain3',peer],[768,'my',my]]){
   box(959,y,339,395,'#eff9ff','border:3px solid #7cb5dc')
   box(962,y+3,333,55,grad('#fff','#cbeaff'))
   txt(986,y+8,name+'  [在线]',29,'#0a4772')
   box(975,y+76,110,110,'white','border:2px solid #97c2df;border-radius:6px')
   pic(key==='rain3'?'old1':key,981,y+82,98)
   txt(1103,y+80,name,29,'#0b3966',600)
   pic('online',1104,y+132,39);txt(1151,y+122,'在线',24,'#27704c')
   box(975,y+210,305,2,'#cde1ef')
   txt(976,y+226,name===peer?'暑假还剩好多天 ^_^':'离高考，还有 361 天',25,'#476077')
   txt(976,y+312,'查看资料    QQ空间',26,'#1d69a5')
  }
 }
}
