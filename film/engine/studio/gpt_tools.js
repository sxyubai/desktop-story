// Studio-only dialogue. Scripted replies are local. File observations use actual disk bytes.
window.installGPTTools=(host,story,launch,d)=>{
  const thread=d.querySelector('#gpt-thread')
  const history=[],clips=host.clips,view=story.chatView
  const input=d.querySelector('.gpt-input')
  let compare,stream,pending,editTimer,serial=0,restoring=false
  const el=(p,tag,css,text)=>{
    const n=d.createElement(tag);n.style.cssText=css
    if(text!==undefined)n.textContent=text
    p.append(n);return n
  }
  function part(parent,name,value){
    const n=el(parent,'div','',value);n.className='gpt-'+name;return n
  }
  const block=()=>part(thread,'turn')
  function button(parent,key,label,fn){
    const b=el(parent,'button','font:inherit;color:#eee;background:#393939;border:0;border-radius:22px;padding:6px 18px;cursor:pointer',label)
    b.dataset.control='gpt.'+key
    b.onclick=e=>{e.stopPropagation();fn()}
    return b
  }
  function refresh(){
    view.update({empty:!history.length,files:attachments.size>0,typing:!!input.textContent.trim(),busy:!!stream||!!pending})
  }
  function stop(status='stopped'){
    clearInterval(editTimer)
    if(pending){
      pending.node.querySelector('.cx-writing')?.classList.remove('cx-writing')
      pending.status=status;pending=null
      refresh()
    }
    if(!stream)return
    const {timer,item}=stream
    clearInterval(timer);item.status=status;stream=null
    item.node.classList.remove('gpt-generating')
    if(item.text){
      item.time=new Date().toTimeString().slice(0,5)
      answer(item.node,item.text,item.time)
    }
    else{item.node.remove();history.splice(history.indexOf(item),1)}
    refresh();view.position()
  }
  const main=d.querySelector('.gpt-main'),compose=d.querySelector('.gpt-compose')
  const win=main.closest('#gpt-window')
  const veil=el(win,'div','')
  veil.className='cx-drag';el(veil,'span','','松开即可添加')
  const overlay=el(main,'div','display:none;position:absolute;inset:0;pointer-events:none;z-index:999;background:rgba(13,85,168,.31);border:2px dashed #6394c7;border-radius:12px')
  const attachments=new Map()
  const tray=part(compose,'tray')
  compose.prepend(tray)
  function hover(on){
    win.classList.toggle('cx-dragging',on)
    overlay.style.display=on&&!win.classList.contains('gpt-black')?'block':'none'
  }
  // The composer itself lights up while a photo is still over an overlapping window.
  host.drag.observe(data=>{
    if(!win.classList.contains('gpt-black')||!win.getClientRects().length)return
    hover(!!data&&host.transfer.accepts(data))
  })
  host.drag.target(main,'gpt.composer',{label:'添加附件',accept:data=>host.transfer.accepts(data)&&'copy',hover,
    drop(data){for(const file of host.transfer.resolve(data))drop({ref:host.apps.reference(file)})}})
  const addFile=d.querySelector('.gpt-plus')
  addFile.title='添加照片和文件'
  const menu=part(compose,'plus-menu')
  menu.hidden=true
  const choose=view.button('clip','addFile','添加照片和文件',()=>{
    menu.hidden=true
    host.picker.show({root:main,scope:'gpt.pick',title:'添加文件',multiple:true,
      submit:files=>files.forEach(file=>drop({ref:host.apps.reference(file)}))})
  })
  choose.append('添加照片和文件');menu.append(choose)
  d.addEventListener('pointerdown',e=>{if(!menu.contains(e.target)&&!addFile.contains(e.target))menu.hidden=true},true)
  d.addEventListener('keydown',e=>{if(e.key==='Escape')menu.hidden=true})
  addFile.onclick=e=>{
    e.stopPropagation()
    if(view.style()==='codex')choose.click()
    else menu.hidden=!menu.hidden
  }
  function clearFile(){tray.replaceChildren();attachments.clear();menu.hidden=true;refresh()}
  function previewImage(root,file){
    if(!file||!/^.*\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name))return false
    const url=URL.createObjectURL(new Blob([host.files.read(file.path)]))
    const image=el(root,'img','')
    image.onload=image.onerror=()=>URL.revokeObjectURL(url)
    image.src=url;image.draggable=false;image.alt=file.name
    image.onclick=e=>{e.stopPropagation();host.apps.open({ref:host.apps.reference(file)})}
    return true
  }
  function fileCard(root,name,ref){
    const n=part(root,'file');n.title=name
    let file
    try{file=host.apps.lookup({ref})}catch{}
    if(previewImage(n,file)){
      n.classList.add('gpt-image')
      const caption=el(n,'span','',name);caption.className='cx-filename'
    }else{
      const ext=name.match(/\.([\w]{1,10})$/)?.[1]?.toUpperCase()||'文件'
      if(ext==='PDF')n.classList.add('gpt-pdf')
      part(n,'file-icon').append(view.icon('paper'))
      const title=part(n,'file-label')
      const art=host.fileArt?.(name)
      if(art)title.append(art)
      el(title,'div','',name);el(title,'small','',ext)
    }
    return n
  }
  function drop(data){
    const file=host.apps.lookup(data)
    if(!restoring)launch()
    if(attachments.has(file.id)){
      attachments.get(file.id).chip.scrollIntoView({block:'nearest',inline:'nearest'})
      return
    }
    const chip=fileCard(tray,file.name,data.ref)
    chip.append(view.button('close','removeFile','移除附件',()=>{
      chip.remove();attachments.delete(file.id);refresh();input.focus({preventScroll:true})
    }))
    chip.onclick=e=>e.stopPropagation()
    chip.ondblclick=e=>{e.stopPropagation();try{host.apps.open(data)}catch(error){host.menu.notice(error.message)}}
    chip.dataset.control='gpt.file.'+file.name
    host.drag.file(chip,()=>data.ref)
    attachments.set(file.id,{chip,data,name:file.name})
    refresh()
    if(!restoring){
      tray.scrollLeft=tray.scrollWidth
      if(story.snapshot().focus!=='gpt.input')story.action({target:'gpt.input'})
      input.focus({preventScroll:true})
    }
  }
  function reset(){
    clearFile();hover(false)
    stop()
    if(clips.state()?.key.startsWith('gpt:'))clips.stop()
    for(const item of history)item.node.remove()
    history.length=0;compare=null;serial=0;refresh()
  }
  function userTurn(node,item){
    node.classList.add('gpt-user')
    const files=part(node,'sent-files')
    for(const [i,name] of (item.files||[]).entries())fileCard(files,name,item.refs?.[i])
    if(item.text){
      const bubble=part(node,'bubble')
      for(const text of item.text.split(/(https?:\/\/[^\s]+)/g)){
        if(/^https?:\/\//.test(text))el(bubble,'span','color:#9ac8f8',text).className='gpt-link'
        else bubble.append(text)
      }
    }
  }
  function prompt(text){
    if(!text.trim()&&!attachments.size)return
    stop()
    const node=block(),files=[...attachments.values()]
    const item={role:'user',text,node,refs:files.map(f=>f.data.ref),...(files.length?{file:files[0].name,files:files.map(f=>f.name)}:{})}
    userTurn(node,item)
    const first=!history.length
    history.push(item)
    if(first){chats.suggest(text||files[0]?.name);chats.sidebar()}
    clearFile()
    thread.scrollTop=thread.scrollHeight
  }
  function feedback(node,text){
    const copy=view.button('copy','copy.'+history.findIndex(m=>m.node===node),'复制',b=>{
      host.clipboard.write({kind:'text',text})
      b.replaceChildren(view.icon('check'))
      setTimeout(()=>b.replaceChildren(view.icon('copy')),1300)
    })
    const tools=el(node,'div','');tools.className='cx-feedback'
    copy.classList.add('gpt-copy');tools.append(copy,view.icon('good'),view.icon('good'),view.icon('more'))
  }
  function answer(node,text,time){
    node.classList.add('gpt-answer')
    renderReply(node,text)
    if(time&&node.lastElementChild?.tagName==='P')node.lastElementChild.dataset.replyTime=time
    feedback(node,text)
  }
  function activityRow(node,item){
    node.classList.add('gpt-activity')
    const line=part(node,'log')
    line.append(view.icon(item.ref?'photo':item.kind==='edit'?'edit':'terminal'),item.text)
    if(item.kind)node.dataset.kind=item.kind
    else delete node.dataset.kind
    if(item.lines?.length){
      const diff=el(node,'div','');diff.className='cx-diff'
      for(const value of item.lines){
        const row=el(diff,'div','',value)
        if(value.startsWith('-'))row.className='minus'
      }
    }
    if(item.ref){
      let file
      try{file=host.apps.lookup({ref:item.ref})}catch{}
      if(file){
        const box=part(node,'log-image')
        if(previewImage(box,file)){
          line.append(view.button('down','detail.'+history.length,'展开或收起',()=>{box.hidden=!box.hidden}))
        }else box.remove()
      }
    }
  }
  function activity({text,path,id,lines,kind,cps,running=false,background=false}){
    if(view.style()!=='codex')throw Error('操作记录只用于 Codex 外观')
    if(typeof text!=='string'||!text.trim())throw Error('请提供操作记录')
    const ref=path?host.apps.reference(host.apps.lookup({path})):null
    if(lines!==undefined&&(!Array.isArray(lines)||lines.some(v=>typeof v!=='string')))throw Error('请提供逐行改动')
    if(cps!==undefined&&(!Number.isFinite(cps)||cps<=0||!lines?.length))throw Error('逐字显示改动需要代码行和正数速度')
    if(!background)launch()
    const follow=thread.scrollHeight-thread.clientHeight-thread.scrollTop<60
    const old=id&&history.findLast(m=>m.role==='activity'&&m.id===id)
    if(stream)stop('done')
    clearInterval(editTimer)
    if(pending&&pending!==old){
      pending.node.querySelector('.cx-writing')?.classList.remove('cx-writing')
      pending.status='done'
    }
    const item=old||{role:'activity',node:block()}
    if(old&&!lines&&old.lines)lines=old.lines
    Object.assign(item,{text,ref,id,lines:cps?[]:lines,kind:kind||old?.kind,status:running||cps?'running':'done'})
    item.node.replaceChildren()
    activityRow(item.node,item)
    if(!old)history.push(item)
    pending=running||cps?item:null
    if(cps){
      const start=performance.now(),chars=Array.from(lines.join('\n'))
      const diff=el(item.node,'div','')
      diff.className='cx-diff cx-writing'
      let drawn=0
      const tick=()=>{
        const n=Math.min(chars.length,1+Math.floor((performance.now()-start)*cps/1000))
        if(n===drawn&&n<chars.length)return
        const bottom=thread.scrollHeight-thread.clientHeight-thread.scrollTop<60
        drawn=n
        item.lines=chars.slice(0,n).join('').split('\n')
        item.lines.forEach((value,i)=>{
          const row=diff.children[i]||el(diff,'div','')
          if(row.textContent!==value)row.textContent=value
          row.classList.toggle('minus',value.startsWith('-'))
        })
        if(n===chars.length){
          clearInterval(editTimer)
          diff.classList.remove('cx-writing')
          if(!running){item.status='done';pending=null;refresh()}
        }
        if(bottom)thread.scrollTop=thread.scrollHeight
      }
      editTimer=setInterval(tick,32)
      tick()
    }
    refresh();if(follow)thread.scrollTop=thread.scrollHeight
  }
  function outputRow(node,item){
    node.classList.add('gpt-result')
    if(item.artifacts?.length){
      const list=el(node,'div','')
      list.className='cx-created'
      const summary=part(list,'log')
      summary.append(view.icon('terminal'),'已创建 '+item.artifacts.length+' 个文件')
      for(const artifact of item.artifacts){
        const row=el(list,'button','')
        row.type='button';row.className='gpt-log'
        row.dataset.control='gpt.artifact.'+artifact.name
        row.append(view.icon('terminal'),artifact.name+(artifact.detail?'   ·   '+artifact.detail:''))
        row.onclick=e=>{
          e.stopPropagation()
          try{host.apps.send('files','reveal',{ref:artifact.ref})}catch(error){host.menu.notice(error.message)}
        }
        host.drag.file(row,()=>artifact.ref)
      }
    }
    const card=el(node,'button','')
    card.type='button';card.className='cx-output'
    card.dataset.control='gpt.output.'+item.name
    const video=/\.(mp4|webm|m4v)$/i.test(item.name)
    el(card,'span','',video?'▶':'↗')
    const label=el(card,'span','',item.name+' · '+(item.size>=1048576?(item.size/1048576).toFixed(1)+' MB':Math.ceil(item.size/1024)+' KB'))
    el(label,'small','',item.detail||item.name.split('.').pop().toUpperCase())
    card.append(view.icon('external'))
    card.onclick=e=>{
      e.stopPropagation()
      try{
        if(item.reveal)host.apps.send('files','reveal',{ref:item.ref})
        else host.apps.open({ref:item.ref})
      }catch(error){host.menu.notice(error.message)}
    }
    host.drag.file(card,()=>item.ref)
    feedback(node,history.findLast(m=>m.role==='assistant')?.text||item.name)
  }
  function output({path,detail,artifacts=[],reveal=false,background=false}){
    const file=host.apps.lookup({path})
    if(file.dir)throw Error('请选择输出文件')
    const created=artifacts.map(({path,detail})=>{
      const f=host.apps.lookup({path})
      if(f.dir)throw Error('交付列表只能包含文件')
      return {name:f.name,ref:host.apps.reference(f),detail}
    })
    if(!background)launch()
    stop('done')
    const follow=thread.scrollHeight-thread.clientHeight-thread.scrollTop<60
    const item={role:'output',name:file.name,ref:host.apps.reference(file),size:file.size,artifacts:created,detail,reveal,node:block()}
    history.push(item);outputRow(item.node,item)
    refresh();if(follow)thread.scrollTop=thread.scrollHeight
    return file.path
  }
  story.onGPT={remember:()=>chats.remember(),reset:()=>chats.create(),prompt,refresh,busy:()=>!!stream||!!pending,stop,
    hasFile:()=>attachments.size>0,close:()=>{
      menu.hidden=true;hover(false);stop()
      if(clips.state()?.key.startsWith('gpt:'))clips.stop()
    }}
  function reply({text,cps=72,delayMs=0,background=false,instant=false,continueTask=false}){
    if(typeof text!=='string'||!text.trim()||!Number.isFinite(cps)||cps<=0||!Number.isFinite(delayMs)||delayMs<0)
      throw Error('请提供回复、正数输出速度与非负等待时间')
    if(!background)launch()
    stop('done')
    const follow=thread.scrollHeight-thread.clientHeight-thread.scrollTop<60
    const node=block(),chars=Array.from(text),start=performance.now()+delayMs
    node.classList.add('gpt-answer','gpt-generating')
    const item={role:'assistant',text:'',status:'streaming',node}
    history.push(item)
    if(instant){
      item.status='done';item.text=text;item.time=new Date().toTimeString().slice(0,5)
      node.classList.remove('gpt-generating');answer(node,text,item.time)
      refresh();if(follow)thread.scrollTop=thread.scrollHeight
      return
    }
    let count=0
    const tick=()=>{
      const now=performance.now()
      if(now<start)return
      const size=Math.min(chars.length,1+Math.floor((now-start)*cps/1000))
      if(count===size)return
      const follow=thread.scrollHeight-thread.scrollTop-thread.clientHeight<60
      count=size;item.text=chars.slice(0,count).join('')
      if(count===chars.length){
        stop('done')
        if(continueTask){pending=item;item.status='running';refresh()}
      }
      else renderReply(node,item.text)
      if(follow)thread.scrollTop=thread.scrollHeight
    }
    stream={item,timer:setInterval(tick,32)}
    refresh();if(follow)thread.scrollTop=thread.scrollHeight;tick()
  }
  function inspectAudio(data){
    // Historical test takes ask explicitly for the measuring panel; a normal upload is inert.
    if(data.lastAttachment){
      const last=history.findLast(m=>m.role==='user'&&m.refs?.length)
      const index=last?.files?.findLastIndex(name=>/\.wav$/i.test(name))
      if(!last?.refs?.[index])throw Error('最近一批附件中没有 WAV')
      data={...data,ref:last.refs[index]}
    }
    const file=host.apps.lookup(data)
    if(file.dir)throw Error('请选择音频文件')
    const bytes=host.files.read(file.path)
    const {peaks,...result}=inspectPCM(bytes,360)
    const {sampleRate,channels,seconds,bits}=result
    const label=channels===1?'单声道':channels===2?'立体声':channels+' 声道'
    const summary='时长 '+Number(seconds.toFixed(3))+' 秒，'+sampleRate+' Hz，'+bits+' 位 PCM，'+label+'。'
    if(!restoring)launch()
    stop()
    if(data.prompt)prompt(data.prompt)
    const node=block(),key='gpt:'+ ++serial
    const card=el(node,'section','border-radius:20px;background:#212121;border:1px solid #444;padding:20px 24px;white-space:normal')
    const meta=el(card,'details','font-size:17px;color:#aaa')
    el(meta,'summary','cursor:pointer','已分析音频 · '+file.name)
    el(meta,'div','padding:10px 0;font:16px/1.7 Consolas;white-space:pre-wrap',file.path+'\nRIFF / WAVE · PCM · '+result.frames.toLocaleString('en-US')+' 帧')
    const chart=el(card,'div','position:relative;cursor:pointer;margin:18px 0 8px;height:104px;background:#191919;border-radius:8px;overflow:hidden')
    const canvas=el(chart,'canvas','width:100%;height:100%')
    canvas.width=1440;canvas.height=208
    const ctx=canvas.getContext('2d');ctx.fillStyle='#91b9db'
    peaks.forEach((a,i)=>ctx.fillRect(i*4,104-100*a,2.8,Math.max(1,a*200)))
    const head=el(chart,'div','position:absolute;top:0;bottom:0;width:2px;background:white;left:0')
    const ticks=el(card,'div','display:flex;justify-content:space-between;color:#999;font:16px Consolas')
    for(let i=0;i<=7;i++)el(ticks,'span','',+(seconds*i/7).toFixed(2)+'s')
    const controls=el(card,'div','margin-top:14px;display:flex;align-items:center;gap:16px;font-size:18px')
    let offset=0
    const paint=s=>{
      play.textContent=s?.playing?'暂停':'播放'
      offset=s?.position||0
      head.style.left=100*offset/seconds+'%'
      counter.textContent=s?.error||offset.toFixed(2)+' / '+seconds.toFixed(2)+' s'
    }
    const play=button(controls,'audio.'+serial,'播放',()=>clips.play(key,bytes,paint,offset))
    const counter=el(controls,'span','color:#bbb;font:17px Consolas')
    chart.dataset.control='gpt.wave.'+serial
    chart.onclick=e=>{
      e.stopPropagation()
      const r=chart.getBoundingClientRect()
      offset=seconds*Math.max(0,Math.min(.999,(e.clientX-r.left)/r.width))
      if(clips.state()?.key===key)clips.seek(key,offset)
      else paint({position:offset})
    }
    paint(null)
    compare=({ranges})=>{
      if(!Array.isArray(ranges)||ranges.length!==2||ranges.includes(null))throw Error('需要两段时间范围')
      const values=ranges.map(range=>{
        const peak=inspectPCM(bytes,1,range).peaks[0]
        return {range,peak,db:peak?Number((20*Math.log10(peak)).toFixed(1)):null}
      })
      if(!restoring)launch()
      stop()
      chart.querySelectorAll('.selection').forEach(e=>e.remove())
      const row=block()
      row.style.cssText+=';display:flex;gap:16px'
      values.forEach(({range:[a,b],peak,db},i)=>{
        const color=i?'#ffbf76':'#68dac7',name=i?'B':'A'
        const mark=el(chart,'div',`position:absolute;inset:0 auto 0 ${100*a/seconds}%;width:${100*(b-a)/seconds}%;background:${color}29;border-inline:1px solid ${color};pointer-events:none;text-align:center;font:bold 15px/26px Consolas;color:${color}`,name)
        mark.className='selection'
        const box=el(row,'div','flex:1;padding:12px 20px;background:#262626;border:1px solid #444;border-radius:14px;font-size:18px')
        el(box,'span','color:'+color,name+'   '+a.toFixed(2)+' – '+b.toFixed(2)+' s')
        el(box,'span','float:right','峰值 '+(db===null?'−∞':db.toFixed(1))+' dBFS')
        const bar=el(box,'div','margin-top:10px;height:5px;background:#444')
        el(bar,'div',`height:100%;background:${color};width:${100*peak}%`)
      })
      history.push({role:'tool',tool:'compareRanges',path:file.path,result:values,node:row})
      thread.scrollTop=thread.scrollHeight
      return values
    }
    el(node,'div','margin-top:14px',summary)
    history.push({role:'tool',tool:'inspectAudio',path:file.path,ref:host.apps.reference(file),modified:file.modified,result,node})
    refresh()
    if(!restoring)story.action({event:'answer',value:'已读取音频文件头 · '+file.name+'\n'+summary})
    thread.scrollTop=thread.scrollHeight
    return {path:file.path,...result}
  }
  const chats=installConversations({host,story,d,thread,
    read:()=>({
      history:history.filter(m=>m.role!=='assistant'||m.text).map(({node,...item})=>['streaming','running'].includes(item.status)?{...item,status:'stopped'}:item),
      workspace:view.workState(),
      files:[...attachments.values()].map(v=>v.data.ref),draft:d.querySelector('.gpt-input').innerText
    }),
    draw(chat){
      reset();restoring=true
      try{
        view.workspace(chat.workspace||null)
        for(const item of chat.history){
          if(item.tool==='inspectAudio'){
            compare=null
            try{
              if(host.apps.lookup(item).modified===item.modified){inspectAudio(item);continue}
            }catch{}
          }else if(item.tool==='compareRanges'&&compare){
            try{compare({ranges:item.result.map(r=>r.range)});continue}catch{}
          }
          const node=block()
          history.push({...item,node})
          if(item.role==='assistant')answer(node,item.text,item.time)
          else if(item.role==='user')userTurn(node,item)
          else if(item.role==='activity')activityRow(node,item)
          else if(item.role==='output')outputRow(node,item)
          else node.textContent='历史分析 · '+item.path+'（文件已变化或不可用）'
        }
        for(const ref of chat.files)try{drop({ref})}catch{}
      }finally{restoring=false;refresh()}
    }
  })
  function appearance({mode,skin}={}){
    if(mode||skin){
      const follow=thread.scrollHeight-thread.scrollTop-thread.clientHeight<60
      view.appearance(mode||view.style(),skin);menu.hidden=true;chats.sidebar();story.refreshChat()
      if(follow)thread.scrollTop=thread.scrollHeight
    }
    return view.style()
  }
  function workspace(data={}){
    if(!data||typeof data!=='object')throw Error('工作区参数必须是对象')
    if(view.style()!=='codex')throw Error('工作区只用于 Codex 外观')
    const {background,path,...patch}=data
    if(path){
      const file=host.apps.lookup({path})
      if(file.dir||file.actualSize>1024*1024)throw Error('请选择 1 MB 内的代码文件')
      patch.file=file.name;patch.code=new TextDecoder().decode(host.files.read(file.path))
    }
    if(!background)launch()
    const follow=thread.scrollHeight-thread.clientHeight-thread.scrollTop<60
    view.workspace(patch)
    if(follow)thread.scrollTop=thread.scrollHeight
    return {open:patch.open!==false,title:view.workState().title||'终端'}
  }
  host.menu.register('desktop',({item})=>{
    if(item&&item.id!=='desktop.gpt')return []
    const mode=view.style()==='codex'?'chatgpt':'codex'
    return [{id:'gptMode',label:'GPT 界面换为 '+(mode==='codex'?'Codex':'ChatGPT'),
      run:()=>host.apps.send('gpt','appearance',{mode})}]
  })
  refresh()
  return {inspectAudio,activity,appearance,workspace,output,projects:chats.organize,effort:view.effort,reply,stop:()=>stop(),
    attach({path,ref}={}){
      const file=ref?host.apps.lookup({ref}):host.files.stat(path)
      if(!file||file.dir)throw Error('GPT 附件必须是文件')
      launch();drop({ref:host.apps.reference(file)})
      return {path:file.path,name:file.name}
    },
    chats:chats.list,select:data=>{const id=chats.find(data);launch();chats.select(id)},
    rename:({title})=>chats.title(title),compareRanges(data){
    if(!compare)throw Error('请先分析音频')
    return compare(data)
  },newChat(){story.action({target:'gpt.new'})},
    ask({text}){if(typeof text!=='string'||!text.trim())throw Error('请提供问题')
      launch();stop();story.action({target:'gpt.input',text});story.action({target:'gpt.send'})},
    state:()=>history.map(({node,...item})=>item)}
}
