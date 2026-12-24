'use strict'
// In the Windows app, the stage is a second WebView over the measured aperture.
// No web capture, simulated input or duplicated machine state is needed here.
window.createWorkbench=({el,btn,icon,avatar,caption,chosen,run,form,modal,submit,pointForm,
                          showTab,lineup,pcForm,dialog,current,choose})=>{
  const $=id=>document.getElementById(id),root=$('desk')
  document.body.classList.add('native')
  document.title='星茫桌面引擎'
  document.querySelector('.brand-title').textContent='桌面引擎'
  const shell=document.querySelector('.shell')
  const post=(op,id='',data={})=>chrome.webview.postMessage({op,id,...data})
  let expanded=false,focus=false,previous='',pendingExit=false,recordStart=0
  function fit(){
    const box=$('aperture'),surface=current().model?.surface
    const rect=box?.getBoundingClientRect()
    if(!surface||!rect?.width||root.hidden||dialog.open||!$('working').hidden){
      if(previous!=='')post('show')
      previous=''
      return
    }
    const dpi=devicePixelRatio,px=x=>Math.round(x*dpi)
    // Use whole multiples of the aspect ratio so zoom never changes the guest's CSS dimensions.
    const geometry={x:px(rect.left),y:px(rect.top),w:px(rect.width),h:px(rect.height),
      dpi,width:surface.width,height:surface.height}
    const stamp=surface.id+JSON.stringify(geometry)
    if(previous!==stamp||focus)post('show',surface.id,{...geometry,focus})
    previous=stamp;focus=false
  }
  let raf
  function layout(){cancelAnimationFrame(raf);raf=requestAnimationFrame(fit)}
  const resize=new ResizeObserver(layout)
  addEventListener('resize',layout)
  for(const node of [dialog,$('working')]){
    new MutationObserver(layout).observe(node,{attributes:true,attributeFilter:['hidden','open']})
  }
  function exit(){
    if(current().busy){pendingExit=true;return}
    pendingExit=false
    if(dialog.open)dialog.close()
    const {model}=current()
    if(model.retaking){
      modal('退出工作台')
      form.append(el('p','','退出会取消本次接管，原片仍然保留。'))
      submit('仍要退出',()=>run('exit'))
    }else run('exit')
  }
  chrome.webview.addEventListener('message',e=>{if(e.data==='exit')exit()})
  function label(name,count){
    const h=el('div','wb-heading')
    h.append(el('h2','',name))
    if(count!=null)h.append(el('small','count',count))
    return h
  }
  function time(ms){
    let seconds=Math.floor(Math.max(ms,0)/1000)
    return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(x=>String(x).padStart(2,'0')).join(':')
  }
  function clock(){if($('wbClock'))$('wbClock').textContent=time(recordStart?Date.now()-recordStart:0)}
  setInterval(clock,250)
  const txt=(pc,model)=>pc.roleName||model.roles[pc.role]?.name||pc.label
  function wallpaper(slot,pc){
    let code=pc.wallpaper
    if(!code||code==='system')code=pc.os==='xp'?'bliss':pc.theme
    if(code.startsWith('#'))slot.style.backgroundColor=code
    else slot.style.backgroundImage=['light','dark','bliss'].includes(code)?
      'url(/'+code+'.jpg)':'url(/wallpaper/'+encodeURIComponent(pc.id)+')'
  }
  function action(name,glyph,key,fn){
    return btn('wb-'+key,name,fn,'wb-action',glyph)
  }
  function render(){
    const {model,tab,device}=current()
    const {surface,live,retaking,controls:s}=model
    if(pendingExit)queueMicrotask(exit)
    root.hidden=tab!=='workbench'
    shell.hidden=!root.hidden
    resize.disconnect()
    if(root.hidden){fit();return}
    const machines=surface?.devices||Object.fromEntries(Object.entries(model.computers).filter(([id])=>!model.excluded.includes(id)))
    const key=s?.device||(Object.hasOwn(machines,device)?device:Object.keys(machines)[0])
    const pc=machines[key],actor=txt(pc,model)
    const ids=Object.keys(machines)
    const stage=!!surface,rec=!!s?.recording
    const ready=s?.phase==='desktop'
    if(!stage)expanded=false
    root.classList.toggle('wide',expanded)
    focus=focus||!!model.focusStage
    model.focusStage=false
    function control(name,extra={}){
      focus=true
      run('control',{device:key,key:name,...extra})
    }
    const left=el('section','wb-left'),right=el('section','wb-right'),center=el('section','wb-center')
    left.append(label('本场电脑',ids.length))
    const list=el('div','wb-machines')
    for(const [id,item] of Object.entries(machines)){
      const entry=chosen(btn('wb-device-'+id,null,()=>{
        if(!stage)choose(id)
        else if(id!==key){focus=true;run('focus',{device:id})}
        else{focus=true;layout()}
      },'wb-device'),id===key)
      const name=txt(item,model)
      const info=(item.name||id)+' · '+(item.os==='xp'?'XP':'Win11')
      entry.title=name+' · '+info
      entry.setAttribute('aria-label',entry.title)
      entry.disabled=retaking
      entry.append(avatar(item.roleAvatar??model.roles[item.role]?.avatar??0),caption(name,info))
      if(id===key)entry.append(el('i','wb-signal'))
      list.append(entry)
    }
    left.append(list)
    const footer=el('div','wb-end')
    footer.append(action('角色与电脑','people','roles',()=>showTab('cast')))
    if(!stage)footer.append(action('选择本场电脑','computer','lineup',lineup))
    if(!retaking)left.append(footer)

    const title=el('div','wb-title'),head=el('div','wb-title-text')
    head.append(el('span','cut',actor+'  /  '+(pc.name||key)))
    title.append(head,el('span','wb-mode',retaking?'局部重录':live?.point?'拍摄副本':stage?'桌面布置':'壁纸预览'))
    const canvas=el('div','wb-canvas'),frame=el('div','wb-frame')
    frame.id='aperture'
    if(surface)frame.style.setProperty('--ratio',surface.width/surface.height)
    frame.style.aspectRatio=surface?surface.width+' / '+surface.height:'16 / 9'
    if(!stage){
      wallpaper(frame,pc)
      const intro=el('div','wb-intro')
      const start=btn('wb-start','进入桌面',()=>run('launch',{device:key}),'primary','start')
      intro.append(start)
      frame.append(intro)
    }
    canvas.append(frame)
    const bar=el('div','wb-bar')
    const meta=el('div','wb-meta')
    meta.append(icon('computer',15),el('span','',pc.os==='xp'?'Windows XP':'Windows 11'),el('i'),
      el('span','',surface?surface.width+' × '+surface.height:'16 : 9'))
    bar.append(meta)
    if(stage){
      const expand=btn('wb-expand',expanded?'还原面板':'放大画面',()=>{
        expanded=!expanded;focus=true;render()
      },'ghost',expanded?'collapse':'expand')
      bar.append(expand)
    }else bar.append(el('span','muted','已选 '+ids.length+' 台电脑'))
    center.append(title,canvas,bar)

    const upper=el('div','wb-section')
    if(stage){
      const line=label(retaking?'接管':'录制')
      const timer=el('span','wb-clock')
      timer.id='wbClock'
      recordStart=s.start||0
      timer.classList.toggle('active',rec)
      line.append(timer)
      upper.append(line)
      if(model.rates?.length){
        const row=el('label','wb-rate')
        const rate=el('select')
        rate.id='wbFps'
        rate.setAttribute('aria-label','录制帧率')
        rate.title='成片每秒帧数，桌面变化速度取决于实际采集'
        for(const value of model.rates)rate.add(new Option(value+' fps',String(value)))
        rate.value=String(s.fps)
        rate.disabled=retaking||rec
        rate.onchange=()=>control('fps',{fps:Number(rate.value)})
        row.append(el('span','',retaking?'原片帧率':'输出帧率'),rate)
        upper.append(row)
      }
      const record=btn('wb-record',retaking?'结束并另存':rec?'停止录制':'开始录制',
        ()=>{focus=true;run(retaking?'stopRetake':'F10')},'wb-rec'+(rec?' on':''))
      record.prepend(el('i'))
      upper.append(record)
      if(expanded)bar.insertBefore(record,bar.lastElementChild)
      if(retaking){
        upper.append(action('取消接管','close','cancel',()=>run('cancelRetake')))
      }else{
        const toEditor=action('导演台','film','director',()=>showTab('retake'))
        toEditor.disabled=rec
        upper.append(toEditor)
      }
    }else{
      upper.append(label('电脑设置'))
      const info=el('dl','wb-info')
      for(const [k,v] of [['登录用户',pc.user],['系统',pc.os==='xp'?'Windows XP':'Windows 11'],
        ['主题',pc.os==='xp'?'经典':pc.theme==='dark'?'深色':'浅色'],['通知',pc.quiet?'免打扰':'已开启']]){
        const line=el('div');line.append(el('dt','',k),el('dd','cut',v));info.append(line)
      }
      upper.append(info,action('编辑电脑','edit','edit',()=>pcForm(pc)))
    }
    right.append(upper)
    if(stage&&!retaking){
      const section=el('div','wb-section')
      section.append(label('桌面控制'))
      function switcher(name,glyph,id,value,disabled=false){
        const item=action(name,glyph,id,()=>control(id))
        item.disabled=disabled
        item.classList.add('wb-switch')
        item.setAttribute('aria-pressed',String(value))
        item.append(el('i'))
        section.append(item)
      }
      switcher('联网','wifi','network',s.online,!ready)
      if(s.transfers?.length||s.remotePending)
        section.append(action('本场待传输'+(s.transfers.length?' · '+s.transfers.length:''),'clock','transfers',()=>run('transfers')))
      if(pc.os==='w11')switcher('深色主题','moon','theme',s.theme==='dark',!ready)
      if(s.qqVersion){
        const item=action('QQ '+s.qqVersion.actual+(s.qqVersion.mode==='auto'?' · 自动':''),'chat','qqVersion',()=>{
          modal('XP 上的 QQ')
          const select=el('select')
          select.name='mode'
          for(const [value,name] of [['auto','按剧情年份切换'],['2006','经典版 · QQ 2006'],['2008','QQ 2008']])
            select.add(new Option(name,value))
          select.value=s.qqVersion.mode
          const year=el('input'),yearBox=el('label','xp-year','剧情年份')
          year.type='number';year.name='year';year.min='1000';year.max='9999'
          year.placeholder='留空沿用当前时间';year.value=s.qqVersion.year??''
          yearBox.append(year)
          select.onchange=()=>{yearBox.hidden=select.value!=='auto';year.disabled=yearBox.hidden}
          select.onchange()
          form.append(el('span','','QQ 界面'),select,yearBox,
            el('p','','填写年份会同步这台虚拟电脑的年份。自动模式下，未设年份用经典版，2008 年起用 QQ 2008。群聊始终显示成员。'))
          function apply(open){
            if(!form.reportValidity())return
            const settings={mode:select.value,open}
            if(!year.disabled&&year.value!==String(s.qqVersion.year??''))
              settings.year=year.value?Number(year.value):null
            dialog.close()
            control('qqVersion',settings)
          }
          for(const [name,key] of [['打开好友面板','qqPanel'],['打开聊天窗口','qq'],['演示登录过程','qqLogin']]){
            const b=action(name,'chat',key,()=>apply(key))
            b.type='button';form.append(b)
          }
          submit('应用',()=>apply())
        })
        item.disabled=!ready;section.append(item)
      }
      if(s.xpSound){
        const item=action('XP 音效','music','xpSound',()=>{
          modal('XP 音效')
          for(const [key,name] of [['system','系统事件和 QQ 提示'],['input','键盘和鼠标'],['fan','电脑风扇']]){
            const label=el('label'),slider=el('input'),value=el('output')
            slider.type='range';slider.min=0;slider.max=100
            slider.name=key;slider.value=Math.round(s.xpSound[key]*100)
            slider.oninput=()=>value.textContent=slider.value+'%'
            slider.oninput()
            label.append(el('span','',name),slider,value)
            label.className='xp-volume'
            form.append(label)
          }
          form.append(el('p','','0% 关闭该声部。音量只影响这台虚拟电脑的预览和录制。免打扰会静音消息提醒。'))
          submit('应用',data=>control('xpSound',{levels:Object.fromEntries(['system','input','fan'].map(k=>[k,Number(data[k])/100]))}))
        })
        item.disabled=!ready;section.append(item)
      }
      switcher('免打扰','quiet','quiet',s.quiet,!ready)
      switcher('小键盘鼠标','pointer','keyboard',s.keyboard,!ready)
      const verb={desktop:'锁屏',locked:'解锁',login:'登录',off:'开机'}[s.phase]
      const power=action(verb||'正在切换','lock','lock',()=>control('lock'))
      power.disabled=!verb
      section.append(power)
      if(ids.length>1){
        const remote=action(s.remote?'断开远程':'远程桌面','network','remote',()=>{
          if(s.remote)return control('remote')
          modal('连接远程桌面')
          const select=el('select')
          select.name='target'
          for(const [id,item] of Object.entries(machines))if(id!==key)
            select.add(new Option(txt(item,model)+' · '+(item.name||id),id))
          form.append(select)
          submit('连接',data=>control('remote',{target:data.target}))
        })
        remote.disabled=!ready||(!s.online&&!s.remote)
        section.append(remote)
      }
      right.append(section)
    }
    const scene=el('div','wb-section')
    if(!retaking){
      scene.append(label('场景'))
      if(stage){
        const save=action(live.point?'保存进度':'保存布置','save','save',()=>live.point?pointForm('progress'):control('save'))
        const point=action(live.point?'复位到起点':'保存拍摄起点',live.point?'reset':'branch','base',()=>live.point?
          run('reset'):pointForm('base'))
        point.disabled=rec
        scene.append(save,point)
      }else{
        scene.append(action('拍摄存档','branch','shots',()=>showTab('shots')),
          action('导演台','film','director',()=>showTab('retake')))
      }
      right.append(scene)
      const end=el('div','wb-end')
      if(stage){
        end.append(action('保存并结束','exit','finish',()=>run('finish')))
      }else end.append(action('打开录像目录','folder','folder',()=>run('openFolder')))
      right.append(end)
    }
    const foot=el('div','wb-foot')
    if(stage&&!retaking){
      for(const [app,name,glyph] of [['files','文件','folder'],['note','记事本','note'],['web','浏览器','browser'],
        ['qq','QQ','chat'],['wechat','微信','chat'],['gpt','GPT','chat'],['music','音乐','music']]){
        const b=btn('wb-app-'+app,name,()=>control(app==='qq'&&s.qqVersion?'qqPanel':app),'ghost',glyph)
        b.disabled=!ready;b.title='打开'+name;foot.append(b)
      }
    }else if(retaking)foot.append(el('span','muted','正在接管选定片段，结束后将保留原片。'))
    else{
      const recent=model.recordings[0]
      if(recent){
        const b=btn('wb-latest',null,()=>run('recordings',{recording:recent.id}),'wb-latest')
        b.append(icon('film'),el('span','','最近录像'),el('span','muted',recent.time),icon('next',14))
        foot.append(b)
      }else foot.append(el('span','muted','进入桌面后可直接操作。录制只包含中间的桌面画面。'))
    }
    center.append(foot)
    const listOffset=root.querySelector('.wb-machines')?.scrollTop||0
    const sideOffset=root.querySelector('.wb-right')?.scrollTop||0
    root.replaceChildren(left,center,right)
    list.scrollTop=listOffset
    right.scrollTop=sideOffset
    list.querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
    resize.observe(frame)
    clock();layout()
  }
  window.updateDesk=s=>{
    const {model,tab,busy}=current()
    if(!model?.surface)return
    model.controls=s
    if(model.live&&!model.retaking){
      model.live.device=s.device
      model.live.transfers=s.transfers
      model.live.remotePending=s.remotePending
    }
    if(tab==='workbench'&&!busy)render()
  }
  return {render}
}
