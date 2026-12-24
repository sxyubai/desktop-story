// Bind the shell's real textarea (Win11) or Ace editor (XP) to the virtual disk.
// Keep the file ID across moves. A replacement at the old path is a different file.
(()=>{
  const host=desktop,fs=host.files,{node,button,xp}=host.ui
  const shortcut=host.icons.get('desktop.note')
  if(!shortcut)return
  const launchNative=shortcut.launch
  const extensions=['txt','log','md','csv','srt','json']
  const accepts=f=>!f.dir&&host.apps.supports('note',f)
  const endings={Windows:'\r\n',Unix:'\n',Mac:'\r'}
  const eolLabel={Windows:'CRLF',Unix:'LF',Mac:'CR'}
  const encodings=['UTF-8','UTF-8 BOM','UTF-16 LE','UTF-16 BE']
  function decode(path){
    const bytes=fs.read(path)
    const little=bytes[0]===255&&bytes[1]===254
    const big=bytes[0]===254&&bytes[1]===255
    const encoding=little?'utf-16le':big?'utf-16be':'utf-8'
    // Retain the BOM in the original for conflicts, including an encoding-only change.
    const original=new TextDecoder(encoding,{fatal:true,ignoreBOM:true}).decode(bytes)
    const diskEncoding=little?'UTF-16 LE':big?'UTF-16 BE':original.startsWith('\uFEFF')?'UTF-8 BOM':'UTF-8'
    return {original,diskEncoding}
  }
  function encode(raw,encoding){
    if(!encoding.startsWith('UTF-16'))return raw
    const bytes=new Uint8Array(raw.length*2),view=new DataView(bytes.buffer)
    const little=encoding==='UTF-16 LE'
    for(let i=0;i<raw.length;i++)view.setUint16(i*2,raw.charCodeAt(i),little)
    return bytes
  }
  function documentState(data){
    // Pre-existing takes saved the original UTF-8 string but no explicit format.
    const diskEncoding=data.diskEncoding||(data.original.startsWith('\uFEFF')?'UTF-8 BOM':'UTF-8')
    const diskEol=data.diskEol||({'\n':'Unix','\r':'Mac'}[data.original.match(/\r\n?|\n/)?.[0]]||'Windows')
    return {...data,diskEncoding,diskEol,encoding:data.encoding||diskEncoding,eol:data.eol||diskEol}
  }
  const normalize=text=>text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  const blank=()=>documentState({id:null,name:'无标题',original:'',text:''})
  const container=()=>document.querySelector('[data-app="note"]')
  const documents=new WeakMap()
  let pending=null
  function renderMarkdown(preview,text){
    const lines=text.split('\n')
    const out=document.createDocumentFragment()
    function inline(parent,str){
      const tags={'**':'strong','*':'em','~~':'s','\x60':'code'}
      let end=0
      for(const m of str.matchAll(/(\*\*|~~|\*|\x60)(.+?)\1|\[([^\]]+)\]\(([^)]*)\)/g)){
        const child=m[1]?node(tags[m[1]],'',m[2]):node('u','',m[3])
        if(m[4])child.title=m[4]
        parent.append(str.slice(end,m.index),child)
        end=m.index+m[0].length
      }
      parent.append(str.slice(end))
    }
    for(let i=0;i<lines.length;i++){
      const line=lines[i]
      if(line.startsWith('|')&&/^\|(?:\s*:?-+:?\s*\|)+$/.test(lines[i+1]||'')){
        const table=node('table')
        const row=(line,type)=>{
          const tr=node('tr')
          for(const cell of line.replace(/^\||\|$/g,'').split('|')){
            const td=node(type)
            inline(td,cell.trim())
            tr.append(td)
          }
          table.append(tr)
        }
        row(line,'th')
        i++
        while(lines[i+1]?.startsWith('|'))row(lines[++i],'td')
        out.append(table)
        continue
      }
      const heading=line.match(/^(#{1,6}) /)
      const block=node(heading?'h'+heading[1].length:'div')
      inline(block,heading?line.slice(heading[0].length):line.replace(/^[-*] /,'• ')||'\u00a0')
      out.append(block)
    }
    preview.replaceChildren(out)
  }
  // Retain the shell's textarea, drag region, window controls and file commands.
  function decorate(win,field,title,change){
    const screen=win.querySelector('.windowScreen')
    const bar=screen.querySelector('.topBar')
    win.dataset.sheet='win11'
    function glyph(cls,paths){
      const el=node('span',cls)
      el.innerHTML='<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>'
      el.setAttribute('aria-hidden','true')
      return el
    }
    const arrow=()=>glyph('np-caret','<path d="m5 8 5 5 5-5"/>')
    const plus=glyph('np-plus','<path d="M4 10h12M10 4v12"/>')
    title.after(plus)
    function tabStrip(actions){
      const strip=title.parentElement
      const back=glyph('np-tab-nav','<path d="m12 6-5 4 5 4z"/>')
      const forward=glyph('np-tab-nav','<path d="m8 6 5 4-5 4z"/>')
      const close=node('button','np-tab-close')
      close.type='button'
      title.setAttribute('role','tab')
      title.setAttribute('aria-selected','true')
      title.after(close,forward)
      title.before(back)
      command(plus,'tab.add','新建标签页',actions.add)
      command(close,'tab.close','关闭标签页',actions.close)
      command(back,'tab.back','上一个标签页',()=>actions.step(-1))
      command(forward,'tab.forward','下一个标签页',()=>actions.step(1))
      for(const el of [plus,close,back,forward]){
        el.addEventListener('mousedown',e=>e.stopPropagation())
        el.ondblclick=e=>e.stopPropagation()
      }
      const render=()=>{
        strip.querySelectorAll('.np-peer').forEach(el=>el.remove())
        const {pages,current}=actions.state()
        const avail=win.clientWidth-266
        const overflow=pages.length>1&&avail<pages.length*94
        back.hidden=forward.hidden=!overflow
        back.setAttribute('aria-disabled',String(current===0))
        forward.setAttribute('aria-disabled',String(current===pages.length-1))
        title.dataset.control='note.tab.'+current
        if(pages.length===1){strip.style.removeProperty('--np-tab-width');return}
        const count=overflow?Math.max(1,Math.floor((avail-52)/94)):pages.length
        const start=Math.max(0,current-count+1)
        const size=overflow?Math.min(94,Math.max(80,(avail-52)/count)):Math.min(239,avail/count)
        strip.style.setProperty('--np-tab-width',size+'px')
        for(let i=start;i<start+count;i++){
          if(i===current)continue
          const page=pages[i]
          const el=node('div','np-peer',actions.name(page))
          command(el,'tab.'+i,el.textContent,()=>actions.select(i))
          el.setAttribute('role','tab')
          el.setAttribute('aria-selected','false')
          el.dataset.dirty=String(actions.dirty(page))
          el.ondblclick=e=>e.stopPropagation()
          if(i<current)title.before(el)
          else forward.before(el)
        }
      }
      const resize=new ResizeObserver(render)
      resize.observe(win)
      render()
      return render
    }
    const tools=node('div','np-tools')
    tools.append(glyph('np-heading','<path d="M2 4v12M10 4v12M2 10h8M14 7l3-3v12"/>'),arrow(),
      glyph('np-list','<path d="M2 5h.5M2 10h.5M2 15h.5M6 5h12M6 10h12M6 15h12"/>'),arrow(),
      node('span','np-more','···'),node('b','np-extra','B'),node('i','np-extra','I'),
      glyph('np-extra','<path d="M16 6c-1-5-12-4-11 0 .5 2 2 2 4 2.5M4 14c1 5 12 4 11 0-.2-.8-.5-1.3-2-2M2 10h16"/>'),
      glyph('np-extra','<path d="M8 6H6a4 4 0 0 0 0 8h2M12 6h2a4 4 0 0 1 0 8h-2M7 10h6"/>'),
      glyph('np-extra np-table','<rect x="2.5" y="2.5" width="15" height="15" rx="2"/><path d="M3 9h14M9 3v14"/>'),arrow(),
      glyph('np-extra','<path d="M1 13 6 2l4 8M3 9h5M14 4l4 4-8 9H7l-2-3zM10 9l4 4M12 18h6"/>'))
    const end=node('div','np-end')
    end.setAttribute('aria-hidden','true')
    end.append(glyph('np-news','<path d="M2 8h4l11-4v12L6 12H2zM5 13l2 4h2l-1-4"/><circle cx="18" cy="1" r="2.4" stroke="none" fill="#38e5f3"/>'),
      glyph('np-settings','<path d="M8 1h4l.6 2.6 2 .9 2.3-.9 2 3.5-1.8 1.8v2.2l1.8 1.8-2 3.5-2.3-.9-2 .9L12 19H8l-.6-2.6-2-.9-2.3.9-2-3.5 1.8-1.8V8.9L1.1 7.1l2-3.5 2.3.9 2-.9z"/><circle cx="10" cy="10" r="3"/>'))
    bar.append(tools,end)
    const status=node('div','np-status')
    status.setAttribute('role','status')
    function part(key,click){
      const el=button('note.status.'+key,'',click)
      el.className='np-'+key
      el.onmousedown=e=>e.preventDefault()
      status.append(el)
      return el
    }
    function menu(anchor,items,layout){
      const r=anchor.getBoundingClientRect()
      const tools=anchor.closest('.np-tools')
      const bottom=tools?bar.getBoundingClientRect().bottom+3:r.bottom
      host.menu.open({target:anchor,clientX:tools?r.left+r.width/2:r.left,clientY:bottom},items,'note',{layout,center:!!tools})
    }
    function options(el,key,values,label){
      menu(el,values.map((value,i)=>({id:key+'.'+i,label:label(value),checked:doc[key]===value,
        run:()=>{change(key,value);field.focus()}})))
    }
    let doc,zoom=100,line=1,total=0,selected=0,source=null,lines=1,formatted=false
    const where=part('where',goTo),count=part('count',()=>menu(count,[
      {id:'characters',label:total+' 个字符，共 '+lines+' 行',disabled:true},
      selected&&{id:'selected',label:'已选择 '+selected+' 个字符',disabled:true},
      {id:'all',label:'全选',hint:'Ctrl+A',run:()=>{showFormat(false);field.focus();field.select()}}
    ]))
    const format=part('format',toggleFormat)
    const level=part('zoom',()=>menu(level,zoomItems()))
    const eol=part('eol',()=>options(eol,'eol',Object.keys(endings),longEol))
    const encoding=part('encoding',()=>options(encoding,'encoding',encodings,v=>v))
    const longEol=key=>key+' ('+eolLabel[key]+')'
    screen.append(status)
    const write=(el,text)=>{if(el.textContent!==text)el.textContent=text}
    const length=s=>/[\uD800-\uDBFF]/.test(s)?Array.from(s).length:s.length
    function locate(){
      const text=field.value
      if(text!==source){
        source=text
        total=length(text)
        lines=1+(text.match(/\n/g)?.length||0)
      }
      const pos=field.selectionDirection==='backward'?field.selectionStart:field.selectionEnd
      const before=text.slice(0,pos)
      const lineStart=before.lastIndexOf('\n')+1
      line=1+(before.match(/\n/g)?.length||0)
      selected=length(text.slice(field.selectionStart,field.selectionEnd))
      write(where,'行 '+line+'，列 '+(length(before.slice(lineStart))+1))
      write(count,(selected?selected+' / ':'')+total+' 个字符')
      where.title=where.textContent+' · 转到行 (Ctrl+G)'
      count.title=selected?'已选择 '+selected+' 个字符，共 '+total+' 个字符':lines+' 行，'+total+' 个字符'
      status.classList.toggle('np-selecting',selected>0)
    }
    for(const event of ['select','selectionchange','keyup','pointerup','focus'])field.addEventListener(event,locate)
    function goTo(){
      showFormat(false)
      const dialog=node('dialog','zf-dialog zf-win np-goto')
      const input=node('input')
      input.type='number';input.min=1;input.max=lines;input.value=line;input.required=true
      input.dataset.control='note.goto.line'
      const label=node('label','','行号')
      label.append(input)
      const end=()=>{dialog.close();dialog.remove();field.focus()}
      const submit=()=>{
        if(!input.reportValidity())return
        const index=input.valueAsNumber-1
        let at=0
        for(let i=0;i<index;i++)at=field.value.indexOf('\n',at)+1
        end()
        field.setSelectionRange(at,at)
        field.scrollTop=Math.max(0,index*parseFloat(getComputedStyle(field).lineHeight)-field.clientHeight/2)
        locate()
      }
      const row=node('div','zf-foot')
      row.append(button('note.goto.ok','转到',submit),button('note.goto.cancel','取消',end))
      dialog.append(node('div','zf-head','转到指定行'),label,row)
      dialog.oncancel=e=>{e.preventDefault();end()}
      input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submit()}}
      document.body.append(dialog);dialog.showModal();input.select()
    }
    function setZoom(value){
      zoom=Math.max(10,Math.min(500,value))
      win.style.setProperty('--np-zoom',zoom/100)
      write(level,zoom+'%')
      level.title='缩放 '+zoom+'%'
    }
    const zoomItems=()=>[
      {id:'zoomIn',label:'放大',hint:'Ctrl++',disabled:zoom===500,run:()=>setZoom(zoom+10)},
      {id:'zoomOut',label:'缩小',hint:'Ctrl+-',disabled:zoom===10,run:()=>setZoom(zoom-10)},
      {id:'zoomReset',label:'还原默认缩放',hint:'Ctrl+0',run:()=>setZoom(100)}
    ]
    // The textarea stays the source of truth. Never execute markup, links or embedded HTML.
    const preview=node('article','np-preview')
    preview.tabIndex=0
    preview.hidden=true
    field.after(preview)
    function setWrap(value){
      field.wrap=value?'soft':'off'
      screen.classList.toggle('np-nowrap',!value)
    }
    setWrap(true)
    function formatName(){
      const markdown=/\.md$/i.test(doc?.name)||/^(?:#{1,6} |[-*] |\d+\. |\|)|\*\*[^*]+\*\*|~~[^~]+~~|\[.+?\]\(.+?\)/m.test(field.value)
      write(format,formatted?'Markdown':markdown?'Markdown 语法':'纯文本')
      format.title=formatted?'显示源文本':'显示 Markdown 格式'
    }
    function showFormat(on){
      formatted=on
      if(on)renderMarkdown(preview,field.value)
      preview.hidden=!on
      field.hidden=on
      formatName()
    }
    function toggleFormat(){
      showFormat(!formatted)
      ;(formatted?preview:field).focus()
    }
    function command(el,key,label,run){
      el.dataset.control='note.'+key
      el.setAttribute('role','button')
      el.setAttribute('aria-label',label)
      el.removeAttribute('aria-hidden')
      el.title=label
      el.onmousedown=e=>e.preventDefault()
      el.onclick=e=>{e.stopPropagation();run()}
    }
    function lineRange(){
      const a=field.selectionStart,b=field.selectionEnd,v=field.value
      const start=a?v.lastIndexOf('\n',a-1)+1:0
      const end=v.indexOf('\n',b>a&&v[b-1]==='\n'?b-1:b)
      return [start,end<0?v.length:end]
    }
    function applyStyle(kind,level=1){
      showFormat(false)
      field.focus()
      let a=field.selectionStart,b=field.selectionEnd
      let before='',after='',s=field.value.slice(a,b)
      const caretOnly=a===b
      if(['heading','list','number','indent','outdent'].includes(kind)){
        ;[a,b]=lineRange()
        const items=field.value.slice(a,b).split('\n')
        const marker=kind==='list'?/^\s*[-*] /:/^\s*\d+\. /
        const remove=items.every(v=>marker.test(v))
        s=items.map((v,i)=>{
          if(kind==='heading')return (level?'#'.repeat(level)+' ':'')+v.replace(/^#{1,6} /,'')
          if(kind==='indent')return '    '+v
          if(kind==='outdent')return v.replace(/^(?: {1,4}|\t)/,'')
          const prefix=remove?'':kind==='list'?'- ':(i+1)+'. '
          return v.replace(/^(\s*)(?:(?:[-*]|\d+\.) )?/,'$1'+prefix)
        }).join('\n')
      }else if(kind==='table'){
        before='| ';after=' |  |\n| --- | --- |\n|  |  |'
      }else if(kind==='link'){
        before='[';after=']()'
      }else if(kind==='clear'){
        if(a===b){a=0;b=field.value.length;s=field.value}
        s=s.replace(/^(?:#{1,6} |[-*] |\d+\. )/gm,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1')
          .replace(/(\*\*|~~|\*)(.+?)\1/g,'$2')
      }else{
        const marker={bold:'**',italic:'*',strike:'~~'}[kind]
        if(a>=marker.length&&field.value.slice(a-marker.length,a)===marker&&field.value.slice(b,b+marker.length)===marker){
          a-=marker.length;b+=marker.length
        }else before=after=marker
      }
      field.setSelectionRange(a,b)
      const value=before+s+after
      if(value)document.execCommand('insertText',false,value)
      else if(a!==b)document.execCommand('delete')
      const i=a+before.length
      field.setSelectionRange(caretOnly?i+s.length:i,i+s.length)
      locate()
    }
    const cmds=['heading','list','bold','italic','strike','link','table','clear'].map((id,i)=>({
      id,label:['标题','列表','加粗','斜体','删除线','链接','表格','清除格式'][i],run:()=>applyStyle(id)
    }))
    const icons=tools.querySelectorAll('.np-heading,.np-list,.np-extra')
    const headingMenu=()=>menu(icons[0],[
      ...['标题','副标题','标题','副标题','节','小节'].map((label,i)=>({
        id:'h'+(i+1),label,run:()=>applyStyle('heading',i+1)
      })),{separator:true},{id:'body',label:'正文',run:()=>applyStyle('heading',0)}
    ],'headings')
    function listMenu(){
      const line=field.value.slice(...lineRange())
      const inList=/^\s*(?:[-*]|\d+\.) /.test(line)
      menu(icons[1],[
        {id:'bullets',label:'项目符号列表',run:cmds[1].run},
        {id:'numbers',label:'编号列表',run:()=>applyStyle('number')},
        {id:'indent',label:'增加缩进量',disabled:!inList,run:()=>applyStyle('indent')},
        {id:'outdent',label:'减少缩进量',disabled:!inList||!/^[\t ]/.test(line),run:()=>applyStyle('outdent')}
      ])
    }
    icons.forEach((el,i)=>{
      const cmd=cmds[i],run=i===0?headingMenu:i===1?listMenu:cmd.run
      command(el,'format.'+cmd.id,cmd.label,run)
      if(i<2||cmd.id==='table')command(el.nextElementSibling,'format.'+cmd.id+'.arrow',cmd.label,run)
    })
    const more=tools.querySelector('.np-more')
    command(more,'format.more','更多选项',()=>menu(more,cmds.slice(2).map((cmd,i)=>{
      const icon=icons[i+2].cloneNode(true)
      icon.removeAttribute('data-control')
      icon.removeAttribute('role')
      icon.setAttribute('aria-hidden','true')
      return {...cmd,icon}
    }),'tools'))
    const [edit,view]=Array.from(bar.children).slice(1,3)
    command(view,'view','查看',()=>menu(view,[
      {id:'zoom',label:'缩放',children:zoomItems()},
      {id:'status',label:'状态栏',checked:!status.hidden,run:()=>{status.hidden=!status.hidden}},
      {id:'wrap',label:'自动换行',checked:field.wrap!=='off',run:()=>setWrap(field.wrap==='off')},
      {separator:true},
      {id:'markdown',label:'Markdown',checked:formatted,disabled:format.textContent==='纯文本',run:toggleFormat}]))
    command(edit,'edit','编辑',()=>menu(edit,[
      {id:'undo',label:'撤销',hint:'Ctrl+Z',run:()=>{showFormat(false);field.focus();document.execCommand('undo')}},
      {id:'all',label:'全选',hint:'Ctrl+A',run:()=>{showFormat(false);field.focus();field.select()}},
      {id:'goTo',label:'转到',hint:'Ctrl+G',run:goTo},cmds.at(-1)
    ]))
    setZoom(100)
    formatName()
    win.addEventListener('wheel',e=>{
      if(e.ctrlKey&&e.deltaY){e.preventDefault();e.stopPropagation();setZoom(zoom-Math.sign(e.deltaY)*10)}
    },{capture:true,passive:false})
    win.addEventListener('keydown',e=>{
      if(!e.ctrlKey||e.altKey||e.isComposing)return
      const fn=({'+':()=>setZoom(zoom+10),'=':()=>setZoom(zoom+10),'-':()=>setZoom(zoom-10),
        '0':()=>setZoom(100),g:goTo})[e.key.toLowerCase()]
      if(fn){e.preventDefault();e.stopImmediatePropagation();fn()}
    },true)
    function update(file,dirty){
      doc=file
      const name=file.id?file.name:(field.value.split('\n',1)[0].trim()||file.name)
      write(title,name)
      title.title=name
      title.dataset.dirty=String(dirty)
      write(eol,file.eol)
      eol.dataset.suffix=' ('+eolLabel[file.eol]+')'
      eol.title=longEol(file.eol)
      write(encoding,file.encoding)
      encoding.title=file.encoding
      status.classList.toggle('np-utf8',file.encoding==='UTF-8')
      formatName()
      locate()
    }
    return {update,tabStrip,state:()=>({zoom,formatted,wrap:field.wrap!=='off',status:!status.hidden}),restore:view=>{
      setZoom(view?.zoom??zoom)
      if(view){setWrap(view.wrap??true);status.hidden=view.status===false}
      showFormat(!!view?.formatted)
    }}
  }
  function make(win,field){
    const editor=xp?field.contentWindow:null
    const title=win.querySelector(xp?'.titlebar p':'.appFullName')
    const win11=xp||!title?null:decorate(win,field,title,(key,value)=>{
      file[key]=value
      caption()
    })
    const read=()=>xp?editor.get_content().replace(/\r\n?/g,'\n'):field.value
    const focus=()=>xp?editor.editor.focus():(field.hidden?win.querySelector('.np-preview'):field).focus()
    let file=blank(),closing=false
    const modified=(f,text=f.text)=>text!==normalize(f.original)||f.encoding!==f.diskEncoding||f.eol!==f.diskEol
    const dirty=()=>modified(file,read())
    const path=()=>file.id&&fs.pathOf(file.id)
    function markClean(){
      if(!xp)return
      // Ace bookmarks a numeric revision. Passing true never matches a revision.
      editor.editor.session.getUndoManager().markClean()
      editor.dirty_state_changed?.()
    }
    function caption(){
      const current=path()
      if(current)file.name=fs.stat(current).name
      if(win11)return win11.update(file,dirty())
      const value=(dirty()?'*':'')+file.name+' - 记事本'
      if(title&&title.textContent!==value)title.textContent=value
    }
    function load(data){
      file=documentState(data)
      if(xp){
        editor.set_content(data.text)
        markClean()
        editor.editor.clearSelection()
        editor.editor.moveCursorTo(0,0)
      }else{
        field.value=data.text
        field.setSelectionRange(data.selection?.[0]||0,data.selection?.[1]||0,data.selection?.[2])
        win11?.restore(data.view)
        field.scrollTop=data.scroll?.[0]||0
        field.scrollLeft=data.scroll?.[1]||0
      }
      caption()
    }
    function write(dest){
      if(!accepts({name:dest.split('\\').pop()}))throw Error('请选择支持的文本扩展名')
      const text=read()
      const raw=(file.encoding==='UTF-8'?'':'\uFEFF')+text.replace(/\n/g,endings[file.eol])
      const item=fs.write(dest,encode(raw,file.encoding))
      file=documentState({id:item.id,name:item.name,original:raw,text,diskEncoding:file.encoding,diskEol:file.eol})
      markClean()
      caption()
    }
    function saveAs(done=focus,title='另存为'){
      const current=path()
      host.picker.show({scope:'note.save',mode:'save',title,defaultExtension:'.txt',
        start:current?current.slice(0,current.lastIndexOf('\\'))+'\\':fs.desktop,
        filename:file.id?file.name:'无标题.txt',cancel:focus,
        submit:dest=>{write(dest);queueMicrotask(done)}})
    }
    function save(done=focus){
      const current=path()
      if(!current)return saveAs(done,file.id?'原文件已移除，请另存为':'另存为')
      let unchanged=false
      try{
        const disk=decode(current)
        unchanged=disk.original===file.original&&disk.diskEncoding===file.diskEncoding
      }catch{}
      if(!unchanged)return saveAs(done,'原文件已更改，请另存或确认替换')
      if(dirty())write(current)
      done()
    }
    function guard(next){
      if(!dirty())return next()
      const prompt=node('dialog','zf-dialog '+(xp?'zf-xp':'zf-win'))
      const end=fn=>{prompt.close();prompt.remove();fn()}
      const row=node('div','zf-foot')
      row.append(button('note.confirm.save','保存',()=>end(()=>save(next))),
        button('note.confirm.discard','不保存',()=>end(next)),
        button('note.confirm.cancel','取消',()=>end(focus)))
      prompt.append(node('div','zf-head','记事本'),node('div','zf-error','是否保存对“'+file.name+'”的更改？'),row)
      prompt.oncancel=e=>{e.preventDefault();end(focus)}
      document.body.append(prompt);prompt.showModal()
    }
    function close(){
      if(xp)markClean()
      else load(blank())
      closing=true
      try{win.querySelector('[data-control="note.close"]').click()}finally{closing=false}
    }
    // Only the selected tab owns the native editing surface. Other tabs hold
    // independent drafts and the disk versions used by the conflict check.
    let pages=[null],current=0
    const capture=()=>({...file,text:read(),...(win11?{
      view:win11.state(),selection:[field.selectionStart,field.selectionEnd,field.selectionDirection],
      scroll:[field.scrollTop,field.scrollLeft]}:{})})
    function activate(i){
      const page=pages[i]
      pages[current=i]=null
      load(page)
      redrawTabs?.()
      focus()
    }
    function selectTab(i){
      if(i===current||!pages[i])return
      pages[current]=capture()
      activate(i)
    }
    function addTab(){
      pages.splice(current+1,0,blank())
      selectTab(current+1)
    }
    function closeTab(all=false){
      guard(()=>{
        if(pages.length===1)return close()
        pages.splice(current,1)
        activate(Math.min(current,pages.length-1))
        if(all)closeTab(true)
      })
    }
    const redrawTabs=win11?.tabStrip({
      state:()=>({pages,current}),select:selectTab,step:n=>selectTab(current+n),add:addTab,close:()=>closeTab(),
      name:page=>{
        const p=page.id&&fs.pathOf(page.id)
        return p?fs.stat(p).name:page.id?page.name:page.text.split('\n',1)[0].trim()||page.name
      },
      dirty:modified
    })
    const commands={
      new:()=>guard(()=>{load(blank());focus()}),
      open:()=>host.picker.show({scope:'note.open',start:fs.desktop,accept:accepts,cancel:focus,
        submit:([item])=>{const data=fromFile(item);queueMicrotask(()=>replace(data))}}),
      save:()=>save(),saveAs:()=>saveAs(),close:()=>closeTab(true)
    }
    function replace(data){
      if(win11&&data.id){
        const index=pages.findIndex(p=>p?.id===data.id)
        if(index>=0){selectTab(index);return}
      }
      if(data.id&&data.id===file.id&&dirty()){focus();return}
      guard(()=>{load(data);focus()})
    }
    const menu=xp?[...win.querySelectorAll('.group > div:first-child')].find(n=>['File','文件'].includes(n.textContent.trim())):
      win.querySelector('.topBar > div')
    if(menu){
      menu.dataset.control='note.file'
      menu.parentElement.classList.toggle('note-file-group',xp)
      menu.addEventListener('click',e=>{
        e.preventDefault();e.stopImmediatePropagation()
        const r=menu.getBoundingClientRect()
        const actions=[['new','新建','Ctrl+N'],['open','打开…','Ctrl+O'],['save','保存','Ctrl+S'],
          ['saveAs','另存为…','Ctrl+Shift+S'],['close','退出']]
        host.menu.open({target:menu,clientX:r.left,clientY:r.bottom},
          actions.map(([id,label,hint])=>({id,label,hint,run:commands[id]})),'note')
      },true)
    }
    win.addEventListener('click',e=>{
      if(closing||!e.target.closest('[data-control="note.close"]'))return
      e.preventDefault();e.stopImmediatePropagation()
      commands.close()
    },true)
    function keydown(e){
      if(!e.ctrlKey||e.altKey||e.isComposing||document.querySelector('dialog[open]'))return
      const key=e.key.toLowerCase()
      if(win11&&['t','w','tab'].includes(key)){
        e.preventDefault();e.stopImmediatePropagation()
        if(e.repeat)return
        if(key==='t')addTab()
        else if(key==='w')closeTab()
        else selectTab((current+(e.shiftKey?-1:1)+pages.length)%pages.length)
        return
      }
      const op=({n:'new',o:'open',s:e.shiftKey?'saveAs':'save'})[key]
      if(!op)return
      e.preventDefault();e.stopImmediatePropagation()
      if(!e.repeat)commands[op]()
    }
    if(xp){
      editor.addEventListener('keydown',keydown,true)
      editor.editor.on('change',caption)
    }else{field.addEventListener('input',caption);caption()}
    win.addEventListener('keydown',keydown,true)
    const api={replace,caption,focus,commands,redrawTabs,
      load({tabs,...data}){
        pages=win11&&tabs?structuredClone(tabs.pages):[null]
        current=win11&&tabs?tabs.current:0
        load(data)
        redrawTabs?.()
      },
      snapshot:()=>({...capture(),...(pages.length>1?{tabs:{current,pages:structuredClone(pages)}}:{})}),
      state:()=>({path:path()||null,name:file.name,dirty:dirty(),text:read(),
        ...(win11?{encoding:file.encoding,eol:eolLabel[file.eol],tab:current,tabCount:pages.length,...win11.state()}:{})})}
    documents.set(win,api)
    return api
  }
  function attach(){
    const win=container()
    const field=win?.querySelector('[data-control="note.input"]')
    if(!field||xp&&!field.contentWindow?.get_content)return
    const api=documents.get(win)||make(win,field)
    if(pending){
      const apply=pending
      pending=null
      apply(api)
    }
    return api
  }
  function show(apply){
    const win=container()
    pending=apply
    if(!win||win.dataset.hide==='true')launchNative()
    else if(!host.windows.inFront(win))document.querySelector('[data-control="task.note"]')?.click()
    attach()
  }
  function fromFile(item){
    if(!accepts(item))throw Error('不支持的文本文件类型')
    let disk
    try{disk=decode(item.path)}catch{throw Error('无法读取，请使用 UTF-8 或带字节顺序标记的 UTF-16 文本')}
    if(disk.original.includes('\0'))throw Error('此文件含有二进制内容')
    return {id:item.id,name:item.name,...disk,text:normalize(disk.original)}
  }
  if(xp){
    document.addEventListener('load',e=>{
      // Let the native iframe's load handler initialize its empty Ace session first.
      if(e.target.matches?.('iframe[src*="notepad"]'))setTimeout(attach,0)
    },true)
  }else attach()
  fs.subscribe(()=>{
    const doc=documents.get(container())
    doc?.caption()
    doc?.redrawTabs?.()
  })
  shortcut.launch=()=>show(api=>api.focus())
  host.apps.register('note',{label:'记事本',extensions,actions:{
    launch:shortcut.launch,
    open(data){
      const doc=fromFile(host.apps.lookup(data))
      show(api=>api.replace(doc))
    },
    state:()=>documents.get(container())?.state()||null,
    save:()=>show(api=>api.commands.save()),
    saveAs:()=>show(api=>api.commands.saveAs())
  }})
  host.apps.restoreDefaults({txt:'note'})
  host.notepad={
    snapshot:()=>documents.get(container())?.snapshot()||null,
    restore:doc=>show(api=>api.load(doc))
  }
})()
