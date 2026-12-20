const take3=async (tiles)=>{
 const $=s=>document.querySelector(s),T=TL.T,base=window.__setTime
 const el=(parent,css,text='')=>{let d=document.createElement('div');d.style.cssText='position:absolute;'+css;d.textContent=text;parent.append(d);return d}
 const css=document.createElement('style')
 css.textContent=`
 #qq-modern,#qq-panel,#qq-chat,#gpt-window,.classic-composition:not(.live-ime){visibility:hidden!important}
 #world-w11,#world-xp{transform:none!important}
 #w11-toast{z-index:500!important}
 .ime-modern{z-index:650!important}
 #stage #take-thread{position:absolute;left:550px;top:102px;width:980px;height:721px;padding:18px 12px 10px;overflow:hidden;color:#fafafa}
 #stage #take-thread .g-ub{background:#193e73;color:#ecf3ff;border-radius:32px;font-size:23px;padding:14px 23px}
 #stage #take-thread .g-a p{font-size:24px;color:#f7f7f7;line-height:1.48;margin:0 0 5px}
 #stage #take-thread .g-meta,#stage #take-thread .g-think{color:#aaa;font-size:19px}
 #stage #take-thread .g-caret{background:white}
 #stage #take-thread .g-u,#stage #take-thread .g-a{margin-bottom:16px}
 #take-thread .g-a:last-child p:last-child{font-weight:500}
 #subtitle{font-size:44px;bottom:42px}
 `
 document.head.append(css)
 const make=async(mode,id,parent,props={})=>{
   await qqPreview(mode,tiles,props)
   const n=$('#qq-proof');n.id=id;parent.append(n);n.style.zIndex=240;return n
 }
 const xp=$('#world-xp'),modern=$('#world-w11')
 const panel=await make('xp-panel','old-list',xp)
 const chat=await make('xp-private','old-chat',xp,{messages:[],draft:''})
 chat.style.left='226px'
 const log=el(chat,'top:277px;left:45px;width:1280px;height:482px;overflow:hidden')
 const draft=chat.querySelector('[data-role=composition-anchor]')
 // The original take locates Chen Yu in row five.
 const sidebar=['摄影爱好者','老同学聚会','周末出游计划','群助手','陈屿'].map((name,i)=>({
   name,avatar:'n'+i,selected:i===4,preview:i===4?'北哥，在吗。':'',time:i===4?'23:41':''
 }))
 const nt=await make('nt-private','nt-chat',modern,{me:'顾小北',sidebar,history:[[171,'23:41',[[236,'北哥，在吗。'],[425,'陈屿？',true]]]]})
 const nodes=[...nt.children]
 const incoming=nodes.filter(n=>[236,425].includes(parseFloat(n.style.top)))
 const preview=nodes.find(n=>n.style.left==='178px'&&n.textContent==='北哥，在吗。')
 const status=el(nt,'left:562px;top:84px;font-size:21px;color:#aaa')
 const ntInput=el(nt,'left:492px;top:1043px;font-size:24px;color:white;line-height:33px')
 const dot=el(nt,'left:147px;top:579px;border-radius:50%;width:15px;height:15px;border:2px solid #333')
 const face=nodes.find(n=>n.style.left==='100px'&&n.style.top==='538px')
 const [l,u]=tiles.face
 $('.toast-av').style.cssText+=';background:url(qq-preview/atlas.png) -'+l+'px -'+u+'px/1800px 2200px!important;width:48px!important;height:48px!important;flex:0 0 48px!important'
 for(const n of document.querySelectorAll('#cursor,#subtitle,#fx-noise,#fx-scan,#fx-flash,#blackout'))n.style.removeProperty('visibility')
 const ai=el(modern,'inset:0 0 64px;background:#181818;color:#eee;z-index:300;font-size:20px')
 const art=async(key,x,y,w,h)=>{
  const img=new Image();img.src='take3/'+key+'.png';await img.decode()
  el(ai,`left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:url(${img.src}) center/100% 100%`)
 }
 el(ai,'inset:0 0 auto;height:43px;background:#201c1d')
 el(ai,'left:0;top:43px;bottom:0;width:300px;background:#201c1d;border-right:1px solid #292627')
 await art('menu',0,0,350,42);await art('buttons',1750,0,170,41);await art('sidebar',0,43,294,271)
 await art('actions',1792,52,115,30)
 el(ai,'top:52px;left:327px;font-weight:600','旧硬盘恢复  ﹀')
 el(ai,'top:342px;left:21px;color:#9b9899','项目')
 el(ai,'top:389px;left:24px','▱   小北的资料')
 el(ai,'top:430px;left:12px;border-radius:13px;background:#302c2d;padding:10px 44px;width:274px','旧硬盘恢复')
 el(ai,'top:524px;left:21px;color:#9b9899','最近')
 ;['离职补偿怎么算','爸的体检报告','周末回家车票','宽带怎么续费'].forEach((q,i)=>el(ai,'left:25px;top:'+(574+i*46)+'px;color:#ccc',q))
 el(ai,'left:23px;bottom:20px;color:#ccc','小北')
 const thread=el(ai,'');thread.id='take-thread'
 const compose=el(ai,'left:550px;top:842px;width:980px;height:149px;background:#343434;border:1px solid #474747;border-radius:32px')
 const input=el(compose,'left:25px;top:18px;font-size:24px;line-height:33px')
 el(compose,'left:19px;bottom:20px;color:#bababa','＋     完全访问 ﹀')
 el(compose,'right:103px;bottom:23px;color:#ccc','GPT-5.2  思考   ﹀')
 el(compose,'right:18px;bottom:14px;width:46px;height:46px;border-radius:50%;text-align:center;background:#286ed1;font-size:30px','↑')
 TL.ime.forEach((i,j)=>{
  if(i.target==='xpqq')i.scheme='classic'
  i.iv*=window.rhythm[j]??1
 })
 TL.imeLegacyStateOn=1e9
 TL.camera=[
 [0,1],[2.65,1],[3.35,1.32,1310,727],[4.87,1.32,1310,727],[5.55,1],[5.78,1],[6.31,1.14,953,537],[7.22,1.14,953,537],[7.95,1],
 [8.49,1],[9.18,1.55,992,797],[15.62,1.55,992,797],[16.33,1],[17.65,1],[18.55,1.31,1060,415],[20.87,1.31,1060,415],[21.56,1.49,1030,790],[23.06,1.49,1030,790],[23.82,1.27,1059,467],[28.9,1.27,1059,467],[29.8,1.52,1040,530],[31.41,1.52,1040,530],[32.16,1],
 [32.36,1],[32.98,1.52,944,785],[33.96,1.52,944,785],[34.52,1.22,979,420],[35.8,1.22,979,420],[36.25,1],
 [39.85,1],[40.65,1.41,765,416],[48.95,1.41,765,416],[50.06,1.48,730,528],[52.95,1.48,730,528],[53.61,1.65,780,709],[54.7,1.65,780,709],[55.74,1.28,833,679],[58.72,1.28,833,679],[60,1.28,833,679]
 ].map(([at,zoom,x=960,y=540])=>({at,zoom,focus:{x,y}}))
 const center=sel=>{let r=$(sel).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}
 const g=center('[data-anchor="taskbar.gpt"]'),q=center('[data-anchor="taskbar.qq"]')
 TL.autoCursor=false
 TL.mouse=[[0,954,568],[2.2,1005,596],[3.28,1005,596],[3.58,1083,618],[4.49,1650,907],[4.76,1632,913],[5.19,1632,913],[6.66,948,872],[7.44,948,872],[7.98,...g],[8.23,...g],[8.78,829,876],[9.34,829,876],[10.08,1468,788],[31.29,1468,788],[32.14,...q],[32.32,...q],[32.75,855,879],[32.91,855,879],[33.34,1152,762],[38.36,1152,762],[39.62,1101,538],[49.7,1101,538],[52.8,751,736],[54.36,751,736],[55.14,1148,869],[55.37,1148,869],[55.94,1153,951],[60,1153,951]]
 const show=(n,v)=>n.style.visibility=v?'visible':'hidden'
 const caret=(node,yes)=>node.style.borderRight=yes?'2px solid currentColor':'2px solid transparent'
 let prev=''
 window.__setTime=t=>{
  base(t)
  const last=TL.clickTargets.find(e=>t>=e.at&&t<e.at+.12)
  $('#cursor svg').style.transform=last?'scale(.88)':'none'
  $('#cursor svg').style.transformOrigin='4px 2px'
  const send=[...chat.children].find(n=>n.textContent==='发送(S)')
  send.style.color=t>=55.78?'#145797':'#101820'
  const busy=t>=8.05&&t<32.2
  ai.style.display=busy?'block':'none'
  ai.style.opacity=$('#gpt-window').style.opacity
  nt.style.display=t>=4.95?'block':'none'
  nt.style.opacity=$('#qq-modern').style.opacity
  nt.style.scale=String(.98+.02*Number(nt.style.opacity))
  status.textContent=TL.typingIndicators.some(([a,b])=>t>=a&&t<b)?'对方正在输入…':t>=5.6?'在线':'离线'
  dot.style.background=t>=5.6?'#14cf70':'#888'
  face.style.filter=t>=5.6?'':'grayscale(1)'
  preview.textContent=t>=33.95?'陈屿？':'北哥，在吗。'
  incoming.forEach(n=>show(n,t>=(n.style.top==='236px'?6.4:33.95)))
  const blink=t%1<.6
  ntInput.textContent=$('#qqm-input-text').textContent
  caret(ntInput,blink&&(t>=6.85&&t<8.05||t>=32.8&&t<33.95))
  if(busy){
   const html=$('#gpt-thread').innerHTML
   if(html!==prev){thread.innerHTML=prev=html;thread.scrollTop=thread.scrollHeight}
   input.textContent=$('#gpt-input-text').textContent
   caret(input,t>=8.85&&blink)
  }
  const sg=$('.ime-modern')
  if(sg.style.display==='block'){
    const x=busy?575+input.offsetWidth:685+ntInput.offsetWidth*.786
    sg.style.left=Math.min(x,1414-sg.offsetWidth)+'px'
    sg.style.top=(busy?904:891)+'px'
  }
  const front=busy?'gpt':t>=4.95?'qq':''
  for(const key of ['gpt','qq'])$('[data-anchor="taskbar.'+key+'"]').classList.toggle('active',key===front)
  panel.style.display=t>=T.panelIn?'block':'none'
  panel.style.opacity=$('#qq-panel').style.opacity
  panel.style.translate=$('#qq-panel').style.transform.replace('translateX(','').replace(')','')
  chat.style.display=t>=T.chatIn?'block':'none'
  chat.style.opacity=$('#qq-chat').style.opacity
  if(t>=T.chatIn){
    let msgs=TL.xpMsgs.filter(m=>m[0]<=t)
    if(log.childElementCount!==msgs.length*2){
     log.replaceChildren()
     msgs.forEach(([,who,time,v],i)=>{
       el(log,'top:'+(6+i*67)+'px;font:24px Microsoft YaHei;color:'+(who==='北'?'#007955':'#0718c4'),who+'  '+time)
       el(log,'left:32px;top:'+(34+i*67)+'px;font:26px Microsoft YaHei',v)
     })
    }
    draft.textContent=$('#qqc-input').textContent
    caret(draft,blink)
    const im=TL.ime.find(i=>i.target==='xpqq'&&t>=i.start&&t<i.selectAt)
    window.classicComposition(chat,draft,{pinyin:im?.pinyin.slice(0,1+Math.floor((t-im.start)/im.iv)),candidates:im?.candidates,scale:2.15})?.classList.add('live-ime')
    $('#cursor').style.opacity=1
  }
 }
}
