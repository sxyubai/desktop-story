// Virtual paths only. The same picker can live in a scaled story window or a shell modal.
(()=>{
  const host=window.desktop,fs=host.files,xp=!!document.querySelector('#work-space')
  const base=p=>p.slice(0,p.lastIndexOf('\\')).replace(/^([CD]):$/,'$1:\\')
  function show({root,mode='open',title,scope='picker',confirm,multiple=false,initial=[],start,
      filename='',defaultExtension='',accept=()=>true,submit,cancel}){
    const save=mode==='save',folder=mode==='folder'
    if(!submit)throw Error('缺少文件选择回调')
    const embedded=!!root
    root=root||document.body
    const doc=root.ownerDocument
    root.querySelector(':scope > [data-picker]')?.remove()
    function make(parent,tag,css,label=''){
      const n=doc.createElement(tag)
      n.style.cssText=css;n.textContent=label;parent.append(n);return n
    }
    const shade=make(root,embedded?'div':'dialog',embedded?
      'position:absolute;inset:0;z-index:500;background:#0004;display:grid;place-items:center':
      'padding:0;border:none;margin:auto;background:transparent;max-width:96vw;overflow:visible')
    shade.dataset.picker=scope
    if(!xp){
      shade.dataset.scheme=host.theme?.current()||'dark'
      const styles=doc.createElement('style')
      styles.textContent='[data-picker][data-scheme=light]{--dialog:#f4f4f4;--text:#171717;--head:#eee;--base:white;--selected:#cce8ff;--error:#a00000;color-scheme:light}'
      shade.append(styles)
    }
    shade.onclick=e=>e.stopPropagation()
    shade.onpointerdown=e=>e.stopPropagation()
    const panel=make(shade,'section','display:flex;flex-direction:column;width:37em;max-width:98%;max-height:98%;box-shadow:0 12px 48px #0006;text-align:left;overflow:hidden;box-sizing:border-box;'+
      (xp?'background:#ece9d8;color:#111;border:4px solid #065ce3;border-radius:7px 7px 0 0;font:24px Tahoma,SimSun':
        'background:var(--dialog,#242424);color:var(--text,#eee);border:1px solid #8888;border-radius:12px;font:22px Microsoft YaHei UI'))
    if(!embedded){panel.style.fontSize='14px';panel.style.maxWidth='94vw';panel.style.maxHeight='88vh'}
    panel.style.fontSize=embedded&&doc!==document?'clamp(15px,1.9vw,23px)':'14px'
    const head=make(panel,'div','padding:.55em .85em;display:flex;justify-content:space-between;align-items:center;'+
      (xp?'background:linear-gradient(#398aff,#0050e5);color:white;font-weight:bold':'background:var(--head,#303030)'),title||(save?'另存为':folder?'选择文件夹':'打开'))
    const tools=make(panel,'div','display:flex;gap:.35em;padding:.65em .8em;align-items:center')
    const list=make(panel,'div','margin:0 .8em;overflow:auto;flex:1 1 13em;min-height:5em;border:1px solid #8887;background:'+(xp?'white':'var(--base,#181818)'))
    const footer=make(panel,'div','display:flex;gap:.45em;align-items:center;padding:.65em .8em')
    const status=make(footer,'div','flex:1;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis')
    function run(fn){try{return fn()}catch(e){status.textContent=e.message;status.title=e.message;status.style.color=xp?'#b02000':'var(--error,#ffb79e)'}}
    function button(parent,key,label,fn){
      const b=make(parent,'button','font:inherit;color:inherit;border:1px solid #8888;border-radius:4px;background:transparent;padding:.3em .65em;cursor:pointer;white-space:nowrap',label)
      b.type='button';b.dataset.control=scope+'.'+key
      b.onclick=e=>{e.stopPropagation();run(()=>fn(e))}
      return b
    }
    function field(parent,key){
      const b=make(parent,'input','font:inherit;color:inherit;min-width:0;flex:1;padding:.32em .45em;border:1px solid #8888;background:'+(xp?'white':'var(--base,#141414)'))
      b.dataset.control=scope+'.'+key
      return b
    }
    let dir,overwrite=null,selected=new Map(),rows=new Map(),nameBox
    const dismiss=()=>{if(!embedded)shade.close();shade.remove()}
    const abort=()=>{dismiss();cancel?.()}
    button(head,'close','×',abort).style.border='none'
    button(tools,'drives',xp?'我的电脑':'此电脑',()=>browse())
    button(tools,'desktop','桌面',()=>browse(fs.desktop))
    button(tools,'up','↑',()=>browse(dir&&base(dir)))
    const address=field(tools,'address')
    address.onkeydown=e=>{
      if(e.key==='Enter'){e.preventDefault();e.stopPropagation();run(()=>browse(address.value))}
    }
    function paint(){
      status.style.color=''
      for(const [id,b] of rows)b.style.background=selected.has(id)?xp?'#bbd9ff':'var(--selected,#324e6a)':'transparent'
      status.textContent=selected.size>1?'已选择 '+selected.size+' 个文件':selected.size?[...selected.values()][0].name:folder?dir||'请选择文件夹':''
      status.title=status.textContent
    }
    function browse(path,preselect=[]){
      const current=path?fs.stat(path):null
      if(current&&!current.dir)throw Error('请选择目录')
      dir=current?.path;address.value=dir||''
      const entries=(dir?fs.list(dir):fs.drives()).filter(f=>f.dir||!folder&&accept(f))
        .sort((a,b)=>Number(b.dir)-Number(a.dir)||a.name.localeCompare(b.name,'zh-CN',{numeric:true}))
      list.replaceChildren();rows.clear();selected.clear();overwrite=null
      if(!entries.length)make(list,'p','opacity:.65;text-align:center;padding:1em','没有符合条件的项目')
      for(const f of entries){
        const key=encodeURIComponent(dir?f.name:f.path[0])
        const b=button(list,'item.'+key,(f.dir?'▸  ':'    ')+(dir?f.name:f.path),event=>{
          if(f.dir)return browse(f.path)
          if(!multiple||!event.ctrlKey)selected.clear()
          if(selected.has(f.id))selected.delete(f.id)
          else selected.set(f.id,f)
          if(save){nameBox.value=f.name;overwrite=null}
          paint()
        })
        rows.set(f.id,b)
        b.style.cssText+=';display:block;text-align:left;width:100%;border:none;border-radius:0;white-space:pre;text-overflow:ellipsis;overflow:hidden'
        b.title=f.name
        if(!f.dir)b.ondblclick=()=>run(finish)
      }
      for(const f of preselect)if(rows.has(f.id))selected.set(f.id,f)
      list.scrollTop=0;paint()
    }
    function finish(){
      if(save){
        if(!dir)throw Error('请选择保存目录')
        if(!nameBox.value||/[\\/:]/.test(nameBox.value))throw Error('请输入有效的文件名')
        const label=nameBox.value+(nameBox.value.includes('.')?'':defaultExtension)
        const path=dir.replace(/\\$/,'')+'\\'+label
        if(fs.exists(path)){
          const existing=fs.stat(path)
          if(existing.dir)throw Error('已存在同名文件夹')
          if(overwrite!==existing.id){overwrite=existing.id;status.textContent='文件已存在，再点保存确认替换';return}
        }
        submit(path)
      }else if(folder){
        if(!dir)throw Error('请选择目录')
        submit(fs.stat(dir))
      }else{
        if(!selected.size)throw Error('请选择文件')
        const live=[...selected.values()].map(f=>host.apps.lookup({ref:host.apps.reference(f)}))
        if(live.some(f=>f.dir||!accept(f)))throw Error('文件类型不符合要求')
        submit(live)
      }
      dismiss()
    }
    if(save){
      const row=make(panel,'label','display:flex;align-items:center;gap:1em;padding:.5em .8em;order:1','文件名')
      footer.style.order=2
      nameBox=field(row,'name');nameBox.value=filename
      nameBox.oninput=()=>{overwrite=null;paint()}
    }
    const ok=button(footer,confirm==='发送'?'send':'ok',confirm||(save?'保存':folder?'选择':'打开'),finish)
    if(!xp){ok.style.background='#96d5ff';ok.style.color='#111'}
    button(footer,'cancel','取消',abort)
    shade.oncancel=e=>{e.preventDefault();abort()}
    shade.onkeydown=e=>{
      e.stopPropagation()
      if(e.key==='Escape'){e.preventDefault();abort()}
      else if(e.key==='Enter'&&e.target.tagName!=='BUTTON'){e.preventDefault();run(finish)}
    }
    if(!embedded)shade.showModal()
    browse(initial.length?base(initial[0].path):start,initial)
    if(initial.length>1){
      selected=new Map(initial.map(f=>[f.id,f]))
      paint()
    }
    if(initial.length)rows.get(initial[0].id)?.scrollIntoView({block:'nearest'})
    ;(nameBox||ok).focus({preventScroll:true})
    return abort
  }
  host.picker=Object.freeze({show})
  host.apps.register('picker',{label:'文件选择器',actions:{
    open:({start}={})=>{show({start,submit:([f])=>host.apps.open({ref:host.apps.reference(f)})})},
    saveText:({text,filename,start})=>{
      if(typeof text!=='string')throw Error('需要文本内容')
      show({mode:'save',start:start||fs.desktop,filename,submit:path=>fs.write(path,text)})
    }
  }})
})()
