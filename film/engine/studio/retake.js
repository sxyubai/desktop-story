'use strict'
window.retakeEditor=({el,icon,btn,run,caption,chosen,stamp,message,modal,submit,form,dialog})=>{
  const $=id=>document.getElementById(id)
  const typing={rhythm:'按键控制节奏',auto:'沿用原片输入',free:'自由输入'}
  const apps={wechat:'微信',qq:'QQ',gpt:'ChatGPT',note:'记事本',shop:'清仓管理',files:'文件资源管理器',web:'浏览器'}
  const timed=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+(t%60).toFixed(2).padStart(5,'0')
  const clamp=(val,lo,hi)=>Math.min(hi,Math.max(lo,val))
  let id,first,end,position=0
  function sidebar(model,search){
    const all=model.recordings,top=$('asideTop'),items=$('items')
    top.replaceChildren(el('h2','','可接管录像'),el('span','count',all.length),
      btn('refresh','刷新',()=>run('recordings'),'','reset'))
    search.placeholder='搜索角色或录制时间'
    search.setAttribute('aria-label',search.placeholder)
    const term=search.value.trim().toLowerCase()
    items.replaceChildren()
    for(const row of all){
      if(term&&!(row.label+row.time+row.id).toLowerCase().includes(term))continue
      const b=chosen(btn('clip-'+row.id,null,()=>run('recordings',{recording:row.id}),'person clip-item'),row.id===model.clip?.id)
      const text=caption(row.label,row.time.slice(5)+' · '+timed(row.frames/row.fps)+' · '+row.fps+' fps')
      b.append(stamp(row.parent?'branch':'film'),text)
      b.title=row.id
      if(row.parent)text.prepend(el('em','','重录'))
      items.append(b)
    }
    if(!items.childElementCount)items.append(el('p','empty muted',all.length?'没有匹配的录像':'还没有操作轨'))
    $('summary').replaceChildren(icon('disk'),el('span','','录像与操作轨仅保存在本机'))
  }
  function settings(s){
    modal('接管设置')
    const pane=el('div','retake-settings')
    function row(key,title,note,choices){
      const label=el('label','option')
      const copy=caption(title,note)
      let field
      if(choices){
        field=el('select')
        for(const [k,v] of Object.entries(choices))field.add(new Option(v,k))
        field.value=String(s[key])
      }else{
        field=el('input','switch')
        field.type='checkbox';field.checked=s[key];field.value='yes'
      }
      field.name=key;field.setAttribute('aria-label',title)
      label.append(copy,field);pane.append(label)
    }
    row('move','接管鼠标移动','关闭时沿用原片轨迹。')
    row('click','接管点击和滚轮','关闭时按原片时刻在当前指针处点击。')
    row('typing','文字输入','节奏模式下，连续按 a 也能按剧本打字。',typing)
    row('enter','回车决定发送','开启后，原片的发送动作和发送按钮都不会抢发。')
    row('duration','重录时长','固定时长到出点停止。手动结束会顺延或提前后续画面。',
      {fixed:'与选区等长',manual:'按 F10 结束'})
    row('countdown','开始前倒计时','倒计时和导演界面都不会录入成片。',{0:'立即开始',3:'3 秒',5:'5 秒'})
    row('camera','沿用原片镜头','重录导出时保留原来的推拉和特写。')
    form.append(pane,el('p','setting-note','设置会保存在当前工作区。接管时按 F7 取消，按 F10 提前结束并保存。'))
    dialog.dataset.add='retake'
    submit('保存设置',values=>{
      const config={typing:values.typing,duration:values.duration,countdown:Number(values.countdown)}
      for(const k of ['move','click','enter','camera'])config[k]=values[k]==='yes'
      run('retakeSettings',{settings:config})
    })
  }
  function render(model,body){
    const clip=model.clip,s=model.settings
    body.classList.add('retake-editor')
    if(model.retaking){
      const action=el('div','row')
      action.append(btn('resumeRetake','返回桌面',()=>run('resumeRetake'),'primary','computer'),
        btn('stopRetake','结束并另存',()=>run('stopRetake'),'outline','save'),
        btn('cancelRetake','取消接管',()=>run('cancelRetake'),'ghost'))
      const card=el('div','empty')
      card.append(stamp('film'),el('h2','','接管中'),el('p','muted','仅录制虚拟桌面。F10 保存，F7 取消。'),action)
      body.append(card);return
    }
    const top=el('div','edit-top row')
    const gear=btn('retakeSettings','接管设置',()=>settings(s),'outline','key')
    top.append(el('h1','grow','局部重录'),gear)
    body.append(top)
    if(!clip){
      const empty=el('div','empty')
      empty.append(stamp('film'),el('h2','','先录一段桌面操作'),
        el('p','muted','在虚拟桌面按 F10 开始，再按一次保存。录制会同时保存起点和操作轨，之后就能选择任意一段重新表演。'),
        el('p','muted','旧录像仅有视频时，需要从剧本或拍摄存档重新录制一次。'))
      body.append(empty);return
    }
    const {fps,frames}=clip,duration=frames/fps
    if(clip.id!==id){
      id=clip.id;first=clip.edit?.first??0;end=clip.edit?first+clip.edit.length:frames;position=first
    }
    const wrap=el('div','edit-grid'),stage=el('section','edit-stage'),panel=el('section','edit-panel')
    const video=el('video')
    video.src='/recording/'+clip.id;video.preload='auto'
    video.playsInline=true
    video.setAttribute('aria-label','原片预览')
    const frame=el('div','screen')
    const unavailable=el('p','unavailable','视频预览不可用，请检查本地录像')
    unavailable.hidden=true
    video.onerror=()=>unavailable.hidden=false
    frame.append(video,unavailable)
    const playback=el('div','playback row')
    const now=el('time','grow')
    const play=btn('play','播放',()=>toggle(false),'ghost','start')
    const piece=btn('playRange','预览选区',()=>toggle(true),'outline')
    const prev=btn('prevFrame','上一帧',()=>jump(position-1),'ghost')
    const next=btn('nextFrame','下一帧',()=>jump(position+1),'ghost')
    playback.append(play,now,prev,next,piece)
    const track=el('div','timeline-track')
    const bar=el('div','selection-band'),head=el('i','playhead'),ticks=el('div','ticks')
    const rail=(name,title,lo,hi)=>{
      const n=el('input',name)
      n.type='range';n.name=name;n.min=lo;n.max=hi;n.step=1;n.setAttribute('aria-label',title)
      return n
    }
    const scrub=rail('position','播放位置',0,frames-1),left=rail('inMark','拖动入点',0,frames),
      right=rail('outMark','拖动出点',0,frames)
    for(const line of clip.cues.filter(c=>c.kind==='line')){
      const tick=el('i')
      tick.style.left=(100*line.first/1000/duration)+'%'
      tick.style.width=Math.max(.45,100*(line.last-line.first)/1000/duration)+'%'
      ticks.append(tick)
    }
    track.append(bar,ticks,head,scrub,left,right)
    const boundaries=el('div','boundary-row')
    function boundary(name,title){
      const block=el('div','boundary')
      const n=el('input')
      n.type='number';n.name=name;n.step=1/fps;n.max=duration;n.min=0
      n.setAttribute('aria-label',title+'秒数')
      n.onchange=()=>setBound(name,Math.round(Number(n.value)*fps))
      n.onkeydown=e=>{if(e.key==='Enter')n.blur()}
      const mark=btn('mark-'+name,'设为'+title,()=>setBound(name,position+(name==='end'?1:0)),'outline')
      block.append(mark,n,el('span','muted','秒'))
      boundaries.append(block);return n
    }
    const a=boundary('first','入点'),b=boundary('end','出点')
    boundaries.append(btn('selectAll','全片',()=>{first=0;end=frames;update();jump(0)},'ghost','reset'))
    stage.append(frame,playback,track,boundaries)
    const location=el('details','media-location')
    const path=el('input')
    path.value=clip.path;path.readOnly=true;path.onclick=()=>path.select()
    location.append(el('summary','','成片位置'),path)
    if(clip.edit){
      const parent=model.recordings.find(r=>r.id===model.recordings.find(r=>r.id===clip.id)?.parent)
      if(parent)location.append(btn('parent','查看上一版',()=>run('recordings',{recording:parent.id}),'ghost','branch'))
    }
    stage.append(location)
    const title=el('div','edit-role'),span=el('strong','range-length')
    title.append(el('small','','接管时段'),span)
    const actor=el('div','cast-at-in row')
    const transcript=el('div','transcript')
    const manual=el('div','manual-list')
    for(const [glyph,text] of [
      ['computer',(s.move?'手动移动':'原片轨迹')+' · '+(s.click?'手动点击':'原片点击')],
      ['key',typing[s.typing]+' · '+(s.enter?'回车发送':'原片发送')],
      ['clock',(s.duration==='fixed'?'到出点停止':'F10 结束')+' · '+(s.countdown?'倒计时 '+s.countdown+' 秒':'立即开始')]]){
      const row=el('div','row');row.append(icon(glyph),el('span','',text));manual.append(row)
    }
    const go=btn('retake','开始接管',()=>{
      video.pause()
      run('retake',{recording:clip.id,first,end})
    },'primary','start')
    const notice=el('p','edit-note',model.live?.recording?'请先按 F10 保存正在录制的片段。':'自动另存新版本，保留原片。')
    go.disabled=!!model.live?.recording
    panel.append(title,actor,el('h3','','选区台词'),transcript,manual,go,notice)
    wrap.append(stage,panel);body.append(wrap)
    let range=false
    function pointer(index){
      position=clamp(index,0,frames-1)
      now.textContent=timed(position/fps)+' / '+timed(duration)
      head.style.left=(100*position/frames)+'%'
      scrub.value=position
    }
    function jump(index){
      video.pause();range=false
      pointer(index)
      if(video.readyState>=1)video.currentTime=(position+.12)/fps
    }
    function update(){
      left.value=first;right.value=end
      a.value=(first/fps).toFixed(3);b.value=(end/fps).toFixed(3)
      span.textContent=timed(first/fps)+' – '+timed(end/fps)
      bar.style.left=(first*100/frames)+'%';bar.style.right=((frames-end)*100/frames)+'%'
      const inMs=1000*first/fps,outMs=1000*end/fps
      const focus=clip.cues.filter(c=>c.kind==='select'&&c.first<=inMs).at(-1)
      const current=focus?.device||clip.active
      const remote=focus?.host&&focus.host!==current
      const included=clip.cues.filter(c=>c.kind==='line'&&c.first<outMs&&c.last>=inMs)
      actor.replaceChildren(icon('person'),caption((remote?'远程 · ':'')+clip.labels[current],((end-first)/fps).toFixed(3)+' 秒 · '+(end-first)+' 帧 · '+fps+' fps'+(clip.camera&&s.camera?' · 保留镜头':'')))
      transcript.replaceChildren()
      if(!included.length)transcript.append(el('p','muted','这段没有台词。可移动入点或出点选择输入过程。'))
      for(const line of included){
        const lineBtn=btn('line-'+line.first,null,()=>jump(Math.max(first,Math.floor(line.first*fps/1000))),'line')
        const name=apps[line.target.split('.')[0]]||line.target
        lineBtn.append(el('small','cut',name+' · '+clip.labels[line.device]),
          el('span','',line.text||'发送已有草稿'))
        if(line.first<inMs||line.last>=outMs)lineBtn.append(el('em','','仅接管选区内的步骤'))
        transcript.append(lineBtn)
      }
    }
    function setBound(name,index){
      if(name==='first')first=clamp(index,0,end-1)
      else end=clamp(index,first+1,frames)
      update();jump(name==='first'?first:end-1)
    }
    function follow(){
      if(video.paused||!video.isConnected)return
      const at=Math.floor(video.currentTime*fps+.001)
      if(range&&at>=end){jump(end-1);return}
      pointer(at);requestAnimationFrame(follow)
    }
    function toggle(segment){
      if(!video.paused&&segment===range){video.pause();return}
      if(segment)jump(first)
      else if(position>=frames-1)jump(0)
      range=segment
      video.play().catch(()=>message('当前视频无法预览',true))
    }
    video.onclick=()=>toggle(false)
    video.onplay=()=>{play.querySelector('span').textContent='暂停';follow()}
    video.onpause=()=>{play.querySelector('span').textContent='播放'}
    video.onended=()=>pointer(range?end-1:frames-1)
    video.onloadedmetadata=()=>jump(position)
    scrub.oninput=()=>jump(Number(scrub.value))
    left.oninput=()=>setBound('first',Number(left.value))
    right.oninput=()=>setBound('end',Number(right.value))
    update();pointer(position)
  }
  return {render,sidebar}
}
