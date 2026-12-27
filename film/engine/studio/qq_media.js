window.installQQMedia=(host,story,mailbox,d,launch)=>{
  const clips=host.clips,xp=story.qqDefaults.seconds
  const media=createChatFiles(host,mailbox,xp,'qq')
  const {record,local,accept,reject,choose}=media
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
    if(a.type==='image'&&entry.bytes){
      const img=add(body,'img','','display:block;max-width:335px;max-height:265px;object-fit:contain;cursor:pointer')
      img.alt=a.name;img.draggable=false;img.dataset.control='qq.image.'+m.uid
      const url=URL.createObjectURL(new Blob([entry.bytes]))
      img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url
      const save=button(body,'accept','',()=>{
        if(entry.ref)host.apps.open(local(a.id))
        else accept({id:a.id})
      })
      entry.refresh=()=>{
        save.textContent=entry.ref?'查看原图':'保存图片'
        save.dataset.control='qq.'+(entry.ref?'file':'accept')+'.'+m.uid
      }
      entry.refresh()
      host.drag.file(img,()=>entry.ref)
      img.onclick=()=>save.click()
      return
    }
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
    host.drag.file(body,()=>entry.ref)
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
      const error=e=>{info.textContent=e.message;info.style.color='#ffad98'}
      card.onclick=e=>{
        e.stopPropagation()
        if(entry.status!=='pending')return
        if(entry.timer){
          if(arrow.contains(e.target)){clearTimeout(entry.timer);entry.timer=null;disc.textContent='↓'
            host.notifications?.push({id:a.id,title:'已取消下载',message:a.name,silent:true})}
          return
        }
        disc.textContent='×'
        host.notifications?.push({id:a.id,title:'QQ 文件传输',message:a.name,progress:0,silent:true})
        entry.timer=setTimeout(()=>{
          entry.timer=null;disc.textContent='↓'
          try{if(entry.status==='pending')accept({id:a.id})}catch(e){error(e)}
        },350)
      }
      card.ondblclick=()=>{if(entry.ref)try{host.apps.open(local(a.id))}catch(e){error(e)}}
      return
    }
    const refresh=()=>{
      if(entry.ref)body.dataset.control='qq.file.'+m.uid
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
  const input=d.querySelector('[data-control="qq.input"]')
  const root=input.closest('[data-app="qq"]')
  host.drag.target(input,'qq.composer',{
    label:'添加附件',
    accept:data=>host.transfer.accepts(data)&&!root.querySelector('[data-picker]')&&'copy',
    drop(data){launch();choose(root,false,host.transfer.resolve(data))}
  })
  function tools(type){
    root.querySelector('[data-chat-tools]')?.remove()
    const layer=d.createElement('section')
    layer.dataset.chatTools=type
    layer.style.cssText='position:absolute;bottom:19%;left:30%;z-index:190;box-sizing:border-box;width:57%;max-height:65%;padding:24px;border-radius:12px;box-shadow:0 5px 26px #0004;overflow:auto;font:24px/1.65 Microsoft YaHei UI;'+(xp?'background:white;color:black;border:2px solid #68a2e2':'background:#303030;color:#eee;border:1px solid #ffffff26')
    root.append(layer)
    const close=()=>{layer.remove();d.removeEventListener('pointerdown',outside,true)}
    const outside=e=>{if(!layer.contains(e.target))close()}
    d.addEventListener('pointerdown',outside,true)
    const action=(key,text,fn)=>{
      const b=d.createElement('button')
      b.textContent=text;b.dataset.control='qq.'+key
      b.style.cssText='font:inherit;background:transparent;color:inherit;border:0;cursor:pointer;padding:6px 12px'
      b.onclick=e=>{e.stopPropagation();fn()};layer.append(b);return b
    }
    action('toolsClose','×',close).style.float='right'
    if(type==='emoji'){
      for(const [i,emoji] of Array.from('😊😅😂🤔😴🥺😡😭🥰😳😮🙃👍👏🙏🤝👋🌹🎉🍵').entries()){
        action('emoji.'+i,emoji,()=>{
          const box=mailbox(),s=box.snapshot()
          box.draft(s.dialogs.find(c=>c.id===s.selected).draft+emoji)
          close();input.click()
        }).style.fontSize='44px'
      }
    }else{
      const search=d.createElement('input'),result=d.createElement('div')
      search.placeholder='查找聊天记录';search.dataset.control='qq.historySearch'
      search.style.cssText='width:76%;padding:10px 20px;background:#8882;color:inherit;border:0;border-radius:8px;font:inherit'
      layer.append(search,result)
      const s=mailbox().snapshot(),chat=s.dialogs.find(c=>c.id===s.selected)
      search.oninput=()=>{
        result.replaceChildren()
        for(const m of chat.messages.slice().reverse()){
          if(!m.text?.toLowerCase().includes(search.value.toLowerCase()))continue
          const row=d.createElement('div')
          row.style.cssText='padding:12px 2px;border-bottom:1px solid #8885;overflow-wrap:anywhere;white-space:pre-wrap;user-select:text'
          row.textContent=[m.time,m.mine?s.name:chat.members?.find(c=>c.id===m.from)?.name||chat.name,m.text].join('  ')
          result.append(row)
        }
        if(!result.childElementCount)result.textContent='没有找到聊天记录'
      }
      search.oninput();search.focus()
    }
    layer.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape')close()}
  }
  host.qqMedia={render,choose,tools}
  return media
}
