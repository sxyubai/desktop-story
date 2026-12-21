// The sender snapshots bytes once. Only descriptors enter chat history or action logs.
window.installQQMedia=(host,story,mailbox)=>{
  const disk=host.files,clips=host.clips,xp=story.qqDefaults.seconds
  const entries=new Map()
  const record=id=>{
    const entry=entries.get(id)
    if(!entry)throw Error('附件不可用')
    return entry
  }
  function send(data,voice){
    const file=host.apps.lookup(data)
    if(file.dir)throw Error('请选择单个文件')
    const bytes=disk.read(file.path)
    const id=crypto.randomUUID()
    const a={id,name:file.name,size:bytes.length,modified:file.modified,type:voice?'voice':'file'}
    if(voice)Object.assign(a,inspectPCM(bytes,40))
    entries.set(id,{a,bytes,status:'sent',ref:host.apps.reference(file)})
    try{
      const uid=mailbox().send((voice?'[语音] ':'[文件] ')+a.name,a)
      return {uid,id}
    }catch(e){entries.delete(id);throw e}
  }
  function receive(packet,body,visible){
    const a=packet.attachment
    if(!a.id||entries.has(a.id)||!(body instanceof Uint8Array)||body.length!==a.size||
      typeof a.name!=='string'||/[\\/:]/.test(a.name)||!['file','voice'].includes(a.type))return
    const entry={a,bytes:body,status:'pending'}
    entries.set(a.id,entry)
    try{
      if(!mailbox().receive(packet,visible))entries.delete(a.id)
    }catch(e){entries.delete(a.id);throw e}
  }
  function accept({id,path}){
    const entry=record(id)
    if(entry.status!=='pending')throw Error('此文件已处理')
    if(!path&&!xp){
      const dir=disk.desktop.replace(/Desktop$/,'Downloads')
      if(!disk.exists(dir))disk.mkdir(dir)
      path=dir+'/'+entry.a.name
    }
    const dest=path||disk.desktop+'\\'+entry.a.name
    if(disk.exists(dest))throw Error('同名文件已存在，请更换保存位置')
    const file=disk.write(dest,entry.bytes,{modified:entry.a.modified})
    entry.ref=host.apps.reference(file)
    entry.status='saved'
    entry.refresh?.()
    return file.path
  }
  function reject({id}){
    const entry=record(id)
    if(entry.status!=='pending')throw Error('此文件已处理')
    entry.status='rejected';entry.bytes=null;entry.refresh?.()
  }
  function local(id){
    const entry=record(id)
    if(!entry.ref)throw Error('尚未接收文件')
    return {ref:entry.ref}
  }
  function render(node,m){
    const a=m.attachment,entry=record(a.id),doc=node.ownerDocument
    node.replaceChildren()
    const add=(p,tag,text,style='')=>{
      const n=doc.createElement(tag)
      n.style.cssText=style;n.textContent=text;p.append(n);return n
    }
    const button=(p,verb,label,fn)=>{
      const b=add(p,'button',label,'cursor:pointer;border:0;background:none;padding:0;color:inherit;font:inherit')
      b.dataset.control='qq.'+verb+'.'+m.uid
      b.onclick=e=>{e.stopPropagation();try{fn()}catch(err){notice.textContent=err.message}}
      return b
    }
    const body=add(node,'div','','font-size:inherit;line-height:1.5;max-width:100%;white-space:normal')
    const notice=add(node,'div','','font-size:.85em;color:'+(xp?'#bd2727':'#ffba97'))
    if(a.type==='voice'&&!xp){
      const row=button(body,'voice','',()=>clips.play(a.id,entry.bytes,paint))
      row.style.cssText+=';display:flex;align-items:center;gap:13px;line-height:39px'
      const icon=add(row,'span','▶','width:22px;font-size:17px')
      const strip=add(row,'span','','display:flex;gap:3px;align-items:center;height:38px')
      const count=Math.min(40,8+Math.round(a.seconds*1.4))
      const bars=Array.from({length:count},(_,i)=>{
        const peak=Math.max(...a.peaks.slice(Math.floor(i*40/count),Math.ceil((i+1)*40/count)))
        return add(strip,'i','','width:4px;border-radius:3px;height:'+(5+29*Math.sqrt(peak))+'px')
      })
      add(row,'span',Math.max(1,Math.round(a.seconds))+'″')
      function paint(state){
        icon.textContent=state?.playing?'Ⅱ':'▶'
        const fraction=state?state.position/a.seconds:1
        bars.forEach((bar,i)=>bar.style.background=i<count*fraction?'#eee':'#888')
        if(state?.error)notice.textContent=state.error
      }
      clips.bind(a.id,paint)
      const current=clips.state()
      paint(current?.key===a.id?current:null)
      return
    }
    if(!xp){
      const card=body
      card.style.cssText='position:relative;box-sizing:border-box;width:339px;height:135px;padding:15px;color:#eee;font:21px/33px "Microsoft YaHei UI";cursor:pointer;user-select:none'
      card.title=a.name
      const name=add(card,'div',a.name,'width:232px;overflow-wrap:anywhere;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden')
      const chars=Array.from(a.name)
      if(chars.length>18){
        const measure=doc.createElement('canvas').getContext('2d')
        measure.font='21px "Microsoft YaHei UI"'
        if(measure.measureText(a.name).width>440){
          let prefix=chars.slice(0,-8)
          while(prefix.length&&measure.measureText(prefix.join('')+'…').width>232)prefix.pop()
          name.textContent=prefix.join('')+'…'+chars.slice(-8).join('')
        }
      }
      const ext=a.name.split('.').pop().toUpperCase()
      const icon=add(card,'div',ext==='DOCX'?'W':ext==='WAV'?'♫':ext.slice(0,3),'position:absolute;right:19px;top:18px;width:51px;height:60px;background:white;color:#0097ed;font:bold '+(['DOCX','WAV'].includes(ext)?'34':'18')+'px/66px Arial;text-align:center;clip-path:polygon(0 0,75% 0,100% 22%,100% 100%,0 100%);border-radius:5px')
      add(icon,'i','','position:absolute;right:0;top:0;width:13px;height:13px;background:#bbe5ff')
      const arrow=add(card,'div','','position:absolute;right:15px;top:18px;width:60px;height:60px;background:#0007;border-radius:7px;color:white;display:grid;place-items:center')
      arrow.dataset.control='qq.download.'+m.uid
      const disc=add(arrow,'span','↓','position:absolute;border:1px solid #ccc;border-radius:50%;width:30px;height:30px;background:#17242cbf;text-align:center;font:24px/27px Arial')
      const info=add(card,'div','','position:absolute;left:15px;bottom:14px;color:#999;font:18px/26px "Microsoft YaHei UI"')
      const unit=Math.min(3,Math.floor(Math.log2(Math.max(1,a.size))/10))
      const size=+(a.size/1024**unit).toFixed(2)+' '+['B','KB','MB','GB'][unit]
      const paint=()=>{
        const pending=entry.status==='pending'
        arrow.style.display=pending?'grid':'none'
        card.dataset.control='qq.'+(pending?'accept':'file')+'.'+m.uid
        info.textContent=size+({saved:'    已下载',rejected:'    已拒绝'}[entry.status]||'')
        info.style.whiteSpace='pre'
      }
      entry.refresh=paint;paint()
      let drag,moved=false
      const error=e=>{info.textContent=e.message;info.style.color='#ffad98'}
      card.onclick=e=>{
        e.stopPropagation()
        if(moved||entry.status!=='pending')return
        if(entry.timer){
          if(arrow.contains(e.target)){clearTimeout(entry.timer);entry.timer=null;disc.textContent='↓'}
          return
        }
        disc.textContent='×'
        entry.timer=setTimeout(()=>{
          entry.timer=null;disc.textContent='↓'
          try{if(entry.status==='pending')accept({id:a.id})}catch(e){error(e)}
        },350)
      }
      card.ondblclick=()=>{if(entry.ref&&!moved)try{host.apps.open(local(a.id))}catch(e){error(e)}}
      card.onpointerdown=e=>{
        if(e.button!==0)return
        moved=false
        if(!entry.ref)return
        card.setPointerCapture(e.pointerId)
        drag={x:e.clientX,y:e.clientY}
      }
      const over=e=>doc.elementFromPoint(e.clientX,e.clientY)?.closest('.gpt-main')&&
        document.elementFromPoint(e.clientX,e.clientY)===doc.defaultView.frameElement
      card.onpointermove=e=>{
        if(!drag||!moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return
        moved=true
        if(!drag.badge)drag.badge=add(doc.body,'span','+','position:fixed;pointer-events:none;z-index:2147483647;background:white;border:1px solid #555;color:#222;font:bold 12px/11px Arial;padding:0 2px')
        Object.assign(drag.badge.style,{left:e.clientX+11+'px',top:e.clientY+15+'px',display:over(e)?'block':'none'})
        story.onGPT.hover(!!over(e))
        card.style.cursor=over(e)?'copy':'grabbing'
      }
      function finish(e){
        if(!drag)return
        drag.badge?.remove();drag=null;card.style.cursor='pointer'
        story.onGPT.hover(false)
        if(moved&&e.type==='pointerup'&&over(e)){
          try{story.onGPT.drop(local(a.id))}catch(e){error(e)}
        }
      }
      card.onpointerup=card.onpointercancel=card.onlostpointercapture=finish
      return
    }
    const refresh=()=>{
      body.replaceChildren();notice.textContent=''
      add(body,'div',a.name,'font-weight:600;overflow-wrap:anywhere')
      add(body,'div',a.size.toLocaleString('zh-CN')+' 字节','opacity:.72;font-size:.84em')
      const links=add(body,'div','','display:flex;gap:20px;margin-top:7px;color:'+(xp?'#063cc1':'#70bcff'))
      if(entry.status==='pending'){
        button(links,'accept','接收到桌面',()=>accept({id:a.id}))
        button(links,'reject','拒绝',()=>reject({id:a.id}))
      }else if(entry.status==='rejected')links.textContent='已拒绝'
      else{
        button(links,'openFile','打开',()=>host.apps.open(local(a.id)))
        button(links,'reveal','打开文件夹',()=>host.apps.send('files','reveal',local(a.id)))

      }
    }
    entry.refresh=refresh;refresh()
  }
  function choose(root,voice=false){
    root.querySelector('[data-picker]')?.remove()
    const make=(p,t,s,label)=>{
      const n=root.ownerDocument.createElement(t)
      n.style.cssText=s;n.textContent=label||'';p.append(n);return n
    }
    const shade=make(root,'div','position:absolute;inset:0;z-index:500;background:#0003;display:grid;place-items:center')
    shade.dataset.picker='true'
    shade.onclick=e=>e.stopPropagation()
    const panel=make(shade,'section','width:770px;box-shadow:0 10px 40px #0006;border-radius:12px;overflow:hidden;'+
      (xp?'background:#ece9d8;color:#111;border:5px solid #0054e3;font:29px SimSun':'background:#282828;color:#eee;border:1px solid #666;font:22px Microsoft YaHei UI'))
    make(panel,'div','padding:14px 22px;color:white;'+(xp?'background:linear-gradient(#398aff,#0050e5);font-weight:bold':''),voice?'发送语音':'发送文件')
    const tools=make(panel,'div','display:flex;gap:14px;padding:16px')
    const list=make(panel,'div','margin:0 16px;overflow:auto;height:320px;border:1px solid #888;background:'+(xp?'white':'#191919'))
    const footer=make(panel,'div','display:flex;gap:18px;align-items:center;padding:18px')
    const status=make(footer,'div','flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis')
    function btn(parent,key,label,fn){
      const b=make(parent,'button','font:inherit;color:inherit;border:1px solid #888;border-radius:5px;background:transparent;padding:7px 16px;cursor:pointer',label)
      b.dataset.control='qq.pick.'+key
      b.onclick=()=>{try{fn()}catch(e){status.textContent=e.message}}
      return b
    }
    let selected,previous
    function submit(){
      if(!selected)return
      send({path:selected.path},voice);shade.remove()
    }
    function show(path){
      const items=path?disk.list(path):disk.drives()
      status.textContent=path||'请选择磁盘'
      list.replaceChildren();selected=previous=null
      items.filter(f=>f.dir||!voice||/\.wav$/i.test(f.name)).forEach(f=>{
        const b=btn(list,'item.'+encodeURIComponent(path?f.name:f.path[0]),f.dir?'▸  '+(path?f.name:f.path):f.name,()=>{
          if(f.dir)return show(f.path)
          if(previous)previous.style.background='transparent'
          selected=f;previous=b;b.style.background=xp?'#b9dafd':'#3b556b'
          status.textContent=f.name
        })
        b.style.cssText+=';display:block;text-align:left;width:100%;border:none;border-radius:0;white-space:nowrap;text-overflow:ellipsis;overflow:hidden'
        if(!f.dir)b.ondblclick=submit
      })
      list.scrollTop=0
    }
    btn(tools,'drives',xp?'我的电脑':'此电脑',()=>show())
    btn(tools,'desktop','桌面',()=>show(disk.desktop))
    btn(footer,'send','发送',submit)
    btn(footer,'cancel','取消',()=>shade.remove())
    show()
  }
  host.qqMedia={render,choose}
  return {
    receive,outgoing:p=>p.attachment?record(p.attachment.id).bytes:null,
    actions:{
      sendFile:data=>send(data,false),sendVoice:data=>send(data,true),accept,reject,
      openFile:({id})=>host.apps.open(local(id)),
      reveal:({id})=>host.apps.send('files','reveal',local(id)),
      media:({id})=>{const e=record(id);return {status:e.status,path:e.ref?disk.pathOf(e.ref.id):null}},
      clip:clips.state
    }
  }
}
