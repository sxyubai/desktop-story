// Studio-only dialogue. Scripted replies are local. File observations use actual disk bytes.
window.installGPTTools=(host,story,launch,d)=>{
  const thread=d.querySelector('#gpt-thread')
  const history=[],clips=host.clips
  let compare,stream,serial=0,restoring=false
  const el=(p,tag,css,text)=>{
    const n=d.createElement(tag);n.style.cssText=css
    if(text!==undefined)n.textContent=text
    p.append(n);return n
  }
  const block=()=>el(thread,'div','position:relative;width:min(841px,90%);margin:18px auto;color:#ececec;line-height:1.65;font-size:21px;white-space:pre-wrap;overflow-wrap:anywhere')
  function button(parent,key,label,fn){
    const b=el(parent,'button','font:inherit;color:#eee;background:#393939;border:0;border-radius:22px;padding:6px 18px;cursor:pointer',label)
    b.dataset.control='gpt.'+key
    b.onclick=e=>{e.stopPropagation();fn()}
    return b
  }
  function stop(){
    if(stream){clearInterval(stream.timer);stream.item.status='stopped';stream=null}
  }
  const main=d.querySelector('.gpt-main'),compose=d.querySelector('.gpt-compose')
  const overlay=el(main,'div','display:none;position:absolute;inset:0;pointer-events:none;z-index:999;background:rgba(13,85,168,.31);border:2px dashed #6394c7;border-radius:12px')
  const attachments=new Map()
  const tray=el(compose,'div','display:flex;gap:10px;overflow-x:auto;scrollbar-width:thin')
  compose.prepend(tray)
  function hover(on){overlay.style.display=on?'block':'none'}
  host.drag.target(main,'gpt.composer',{accept:data=>host.transfer.accepts(data)&&'copy',hover,
    drop(data){for(const file of host.transfer.resolve(data))drop({ref:host.apps.reference(file)})}})
  const addFile=d.querySelector('.gpt-plus')
  addFile.title='添加文件'
  addFile.onclick=e=>{
    e.stopPropagation()
    host.picker.show({root:main,scope:'gpt.pick',title:'添加文件',multiple:true,
      submit:files=>files.forEach(file=>drop({ref:host.apps.reference(file)}))})
  }
  function clearFile(){tray.replaceChildren();attachments.clear()}
  function drop(data){
    const file=host.apps.lookup(data)
    if(!restoring)launch()
    if(attachments.has(file.id)){
      attachments.get(file.id).chip.scrollIntoView({block:'nearest',inline:'nearest'})
      return
    }
    const chip=el(tray,'div','flex:none;position:relative;background:#202020;border:1px solid #505050;border-radius:13px;width:245px;padding:12px;margin-bottom:10px;display:flex;align-items:center;gap:12px;color:#eee')
    el(chip,'span','background:#384456;color:white;border-radius:9px;width:40px;text-align:center;font:24px/40px Arial',/\.wav$/i.test(file.name)?'♫':'▤')
    const title=el(chip,'span','font-size:17px;max-width:158px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis',file.name)
    title.title=file.name
    const close=button(chip,'removeFile','×',()=>{chip.remove();attachments.delete(file.id)})
    close.style.cssText+=';position:absolute;right:5px;top:5px;padding:0;width:24px;height:24px;line-height:22px'
    chip.onclick=e=>e.stopPropagation()
    chip.ondblclick=e=>{e.stopPropagation();try{host.apps.open(data)}catch(error){host.menu.notice(error.message)}}
    previewImage(chip,file,true)
    chip.dataset.control='gpt.file.'+file.name
    host.drag.file(chip,()=>data.ref)
    attachments.set(file.id,{chip,data,name:file.name})
    tray.scrollLeft=tray.scrollWidth
    if(!restoring)d.querySelector('.gpt-input').focus()
  }
  function previewImage(root,file,small=false){
    if(!/\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name))return
    const image=el(root,'img',small?'width:40px;height:40px;object-fit:cover;border-radius:8px;flex:none':'display:block;max-width:340px;max-height:215px;border-radius:10px;margin-top:6px;cursor:pointer')
    if(small)root.firstChild.replaceWith(image)
    const url=URL.createObjectURL(new Blob([host.files.read(file.path)]))
    image.onload=image.onerror=()=>URL.revokeObjectURL(url)
    image.src=url;image.draggable=false
    image.onclick=e=>{e.stopPropagation();host.apps.open({ref:host.apps.reference(file)})}
  }
  function reset(){
    clearFile();hover(false)
    stop()
    if(clips.state()?.key.startsWith('gpt:'))clips.stop()
    for(const item of history)item.node.remove()
    history.length=0;compare=null
  }
  function prompt(text){
    if(!text.trim()&&!attachments.size)return
    stop()
    const node=block(),files=[...attachments.values()]
    clearFile()
    for(const pending of files){
      const tile=el(node,'div','margin:0 0 10px auto;width:fit-content;background:#282828;padding:12px 20px;border:1px solid #454545;border-radius:15px;font-size:18px','附件   '+pending.name)
      try{previewImage(tile,host.apps.lookup(pending.data))}catch{}
    }
    if(text.trim())el(node,'div','width:fit-content;max-width:80%;margin-left:auto;background:#303030;padding:13px 22px;border-radius:24px',text)
    if(!history.length)chats.suggest(text||files[0]?.name)
    history.push({role:'user',text,node,refs:files.map(f=>f.data.ref),...(files.length?{file:files[0].name,files:files.map(f=>f.name)}:{})})
    for(const pending of files)if(/\.wav$/i.test(pending.name)){
      try{inspectAudio(pending.data)}
      catch(e){el(node,'div','color:#ffb094',e.message)}
    }
    thread.scrollTop=thread.scrollHeight
  }
  story.onGPT={reset:()=>chats.create(),prompt,hasFile:()=>attachments.size>0,close:()=>{hover(false);clearFile();stop();if(clips.state()?.key.startsWith('gpt:'))clips.stop()}}
  function reply({text,cps=72}){
    if(typeof text!=='string'||!text.trim()||!Number.isFinite(cps)||cps<=0)throw Error('请提供回复与正数输出速度')
    launch();stop()
    const node=block(),chars=Array.from(text),start=performance.now()
    const item={role:'assistant',text:'',status:'streaming',node}
    history.push(item)
    const tick=()=>{
      const follow=thread.scrollHeight-thread.scrollTop-thread.clientHeight<60
      const count=Math.min(chars.length,1+Math.floor((performance.now()-start)*cps/1000))
      node.textContent=item.text=chars.slice(0,count).join('')
      if(follow)thread.scrollTop=thread.scrollHeight
      if(count===chars.length){stop();item.status='done';renderReply(node,item.text)}
    }
    stream={item,timer:setInterval(tick,32)};tick()
  }
  function inspectAudio(data){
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
    if(!restoring)story.action({event:'answer',value:'已读取音频文件头 · '+file.name+'\n'+summary})
    thread.scrollTop=thread.scrollHeight
    return {path:file.path,...result}
  }
  const chats=installConversations({host,story,d,thread,
    read:()=>({
      history:history.map(({node,...item})=>item.status==='streaming'?{...item,status:'stopped'}:item),
      files:[...attachments.values()].map(v=>v.data.ref),draft:d.querySelector('.gpt-input').innerText
    }),
    draw(chat){
      reset();restoring=true
      try{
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
          if(item.role==='assistant')renderReply(node,item.text)
          else if(item.role==='user'){
            for(const [i,name] of (item.files||[]).entries()){
              const tile=el(node,'div','margin-left:auto;width:fit-content;background:#292929;padding:10px;border-radius:10px','附件   '+name)
              try{previewImage(tile,host.apps.lookup({ref:item.refs[i]}))}catch{}
            }
            if(item.text)el(node,'div','margin-left:auto;width:fit-content;background:#303030;border-radius:16px;padding:12px 20px',item.text)
          }else node.textContent='历史分析 · '+item.path+'（文件已变化或不可用）'
          history.push({...item,node})
        }
        for(const ref of chat.files)try{drop({ref})}catch{}
      }finally{restoring=false}
    }
  })
  return {inspectAudio,reply,stop,chats:chats.list,select:({id})=>{launch();chats.select(String(id))},
    rename:({title})=>chats.title(title),compareRanges(data){
    if(!compare)throw Error('请先分析音频')
    return compare(data)
  },newChat(){story.action({target:'gpt.new'})},
    ask({text}){if(typeof text!=='string'||!text.trim())throw Error('请提供问题')
      launch();story.action({target:'gpt.input',text});story.action({target:'gpt.send'})},
    state:()=>history.map(({node,...item})=>item)}
}
