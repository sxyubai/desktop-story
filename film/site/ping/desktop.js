// Pointing medians: Findlater & Zhang (2020), CC BY 4.0. See research/xp-port/calibrate.py.
// Pure functions so a seek, a repeat take and an interactive script trace the same curve.
window.pointerMotion=(()=>{
  const samples=[0,.064,.313,.586,.769,.861,.913,.948,.973,.991,1]
  const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))
  function progress(u){
    const t=clamp(u,0,1)*10,i=Math.min(9,Math.floor(t)),v=t-i
    const slope=k=>k===0||k===10?0:(samples[k+1]-samples[k-1])/2
    return samples[i]+(samples[i+1]-samples[i])*v*v*(3-2*v)
      +v*(1-v)*((1-v)*slope(i)-v*slope(i+1))
  }
  function plan(from,to,width=64){
    const dx=to[0]-from[0],dy=to[1]-from[1],d=Math.hypot(dx,dy)
    const w=clamp(width,20,100)
    const ms=clamp(153+149*Math.log2(1+d/w),150,1050)
    const settle=clamp(88-.42*w,46,80)
    const side=Math.sin(from[0]*.03+to[1]*.07+dy*.013)
    const bend=side*clamp(d*.046,0,31)
    return {from,to,dx,dy,ms,settle,bx:-dy/(d||1)*bend,by:dx/(d||1)*bend}
  }
  function point(p,u){
    if(u<=0)return p.from
    if(u>=1)return p.to
    const s=progress(u),arc=4*s*(1-s)
    return [p.from[0]+s*p.dx+arc*p.bx,p.from[1]+s*p.dy+arc*p.by]
  }
  return {plan,point,progress}
})()

// Serializable state. No DOM, wall clock, random source or episode timings here.
window.createDesktopEngine=function(layout,dialogs){
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
  function initial(){
    const windows={}
    for(const [id,{x,y}] of Object.entries(layout))
      windows[id]={x,y,max:false,closed:!['scan','qq'].includes(id),opened:-1}
    return {windows,stack:['scan','qq'],menu:false,selected:null,focus:null,
      chat:dialogs[0].id,clock:'20:31',ime:null,
      messages:Object.fromEntries(dialogs.map(d=>[d.id,d.messages.filter(m=>m.at<=0&&!m.mine)])),
      drafts:Object.fromEntries(dialogs.map(d=>[d.id,''])),gpt:'',shop:'',posted:'',marked:false,
      thread:[],attached:false,answer:'',audio:null,range:false,scan:null,paper:false,width:955,
      notice:'',noticeUntil:0,drag:null,todesk:'',todeskHidden:false,todeskDevice:false,todeskConnected:false,todeskLegacy:true}
  }
  function activate(s,id,t){
    const w=s.windows[id]
    if(!w)throw Error('未知窗口 '+id)
    if(s.stack.at(-1)!==id){s.focus=null;s.ime=null}
    if(!s.stack.includes(id)){
      w.opened=t
      w.motion=w.closed?'launch':'restore'
    }
    s.stack=s.stack.filter(k=>k!==id).concat(id)
    w.closed=false;s.menu=false
  }
  function hide(s,id,close,t){
    s.stack=s.stack.filter(k=>k!==id)
    s.focus=null;s.ime=null
    if(close){
      const {x,y}=layout[id]
      Object.assign(s.windows[id],{x,y,closed:true,max:false,opened:-1,motion:null})
      if(id==='gpt')s.audio=null
    }else Object.assign(s.windows[id],{opened:t,motion:'minimize'})
  }
  function field(s,id,text){
    if(id==='qq')s.drafts[s.chat]=text
    else s[id]=text
  }
  function system(s,kind,v,t){
    switch(kind){
      case 'incoming':s.messages[v.id].push(v);break
      case 'clock':s.clock=v;break
      case 'answer':s.answer=v;break
      case 'range':s.range=v;break
      case 'play':s.audio={at:t,offset:v,length:v===3?2:7};break
      case 'scan':s.scan=t;s.paper=v;break
      default:throw Error('不支持的桌面事件 '+kind)
    }
  }
  function dispatch(s,a){
    const {target,at:t}=a
    if(a.event){system(s,a.event,a.value,t);return}
    if(a.move){
      const g=s.drag
      if(!g)throw Error('没有正在进行的拖动')
      const [dx,dy]=a.move
      if(g.id==='scan.crop')s.width=clamp(g.width+dx,160,955)
      else if(g.id!=='files.audio'){
        const {w,scale}=layout[g.id]
        Object.assign(s.windows[g.id],{x:clamp(g.x+dx,240-w*scale,1770),y:clamp(g.y+dy,0,956)})
      }
      if(a.end){
        if(g.id==='files.audio'&&a.drop?.startsWith('gpt.')){
          activate(s,'gpt',t);s.attached=true
        }
        s.drag=null
      }
      return
    }
    const [id,op]=target.split('.')
    const say=text=>{s.notice=text;s.noticeUntil=t+3}
    if(id==='menu'){
      if(op==='toggle')s.menu=!s.menu
      else if(op==='clear'){s.menu=false;s.stack=[];s.focus=null;s.ime=null}
      else if(op==='reset')Object.assign(s,initial())
      else activate(s,op,t)
      return
    }
    s.menu=false
    if(id==='desktop'){
      s.selected=op
      if(a.double){
        if(op==='bin')say('回收站是空的')
        else activate(s,op==='pc'?'files':op,t)
      }
      return
    }
    if(id==='task'){
      if(s.stack.at(-1)===op)hide(s,op,false,t)
      else activate(s,op,t)
      return
    }
    if(id==='chat'){
      if(!Object.hasOwn(s.messages,op))throw Error('未知会话 '+op)
      activate(s,'qq',t);s.chat=op;s.focus=null;s.ime=null
      return
    }
    activate(s,id,t)
    const w=s.windows[id]
    if(op==='front')return
    if(op==='close'||op==='min'){hide(s,id,op==='close',t);return}
    if(op==='max'||(op==='title'&&a.double)){w.max=!w.max;return}
    if(a.begin){
      if(op==='title'&&w.max)throw Error('请先还原窗口')
      s.drag={id:op==='title'?id:target,x:w.x,y:w.y,width:s.width}
      return
    }
    if(op==='input'){
      s.focus=target
      if(a.text!==undefined)field(s,id,a.text)
      s.ime=a.py?{py:a.py,options:a.exact?a.options:window.imeCandidates(a.py,a.options),
        ...(a.highlight?{highlight:a.highlight}:{})}:null
      return
    }
    if(op==='send'){
      const text=(id==='qq'?s.drafts[s.chat]:s[id]).trim()
      if(!text)return
      if(id==='qq')s.messages[s.chat].push({at:t,mine:true,text,time:s.clock})
      if(id==='shop'){s.posted=text;say('已在本机模拟回复')}
      if(id==='gpt')s.thread.push(text)
      field(s,id,'');s.focus=id+'.input';s.ime=null
      return
    }
    if(id==='todesk'){
      if(op==='input'){s.focus=target;if(a.text!==undefined)s.todesk=a.text;return}
      if(op==='tab'){s.todeskTab=target.slice('todesk.tab.'.length);return}
      if(op==='eye'){s.todeskHidden=!s.todeskHidden;return}
      if(op==='copy'){say('邀请码已复制到本机剪贴板');return}
      if(op==='connect'){s.todeskConnected=!!s.todesk.trim();say(s.todeskConnected?'已连接到林遥的电脑':'请输入设备代码');return}
      if(op==='device'){s.todeskDevice=true;return}
      if(['remote','files','watch','add','edit','settings','history'].includes(op)){say({remote:'正在打开远程控制',files:'正在打开文件传输',watch:'已进入观看模式',add:'已打开添加设备',edit:'临时密码已更新',settings:'高级设置暂不可用',history:'暂无历史连接'}[op]||'');return}
    }
    switch(target){
      case 'shop.mark':s.marked=!s.marked;break
      case 'scan.preview':
        if(s.scan!==null&&t-s.scan<2)s.scan=null
        else system(s,'scan',!s.paper,t)
        break
      case 'files.photo':case 'files.disc':case 'files.receipt':
        activate(s,'scan',t);s.paper=op==='receipt';s.scan=null;break
      case 'gpt.new':s.thread=[];s.attached=false;s.gpt='';s.audio=null;s.range=false;s.answer='';break
      case 'files.audio':case 'gpt.attach':activate(s,'gpt',t);s.attached=true;break
      case 'gpt.play':system(s,'play',0,t);break
      case 'gpt.replay':s.range=true;system(s,'play',3,t);break
      case 'scan.crop':break
      default:if(op!=='title')throw Error('未知操作 '+target)
    }
  }
  return {initial,dispatch}
}
