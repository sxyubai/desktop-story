// File viewers share the normal shell, clipboard, picker and window manager.
(()=>{
  const host=desktop,fs=host.files,{node,button,symbol,panel}=host.ui
  const ext=f=>f.name.split('.').at(-1).toLowerCase()
  const mediaUrl=(f,type)=>URL.createObjectURL(new Blob([fs.read(f.path)],{type}))
  const imgTypes=['png','jpg','jpeg','bmp','gif','webp']
  const vidTypes=['mp4','webm','m4v']
  const docTypes=['pdf','docx','xlsx','csv','txt','md','log','srt','json']
  const imageIcon=symbol('#126eae','M6 31l8-12 6 6 6-10 8 16zM9 13a4 4 0 1 1 8 0 4 4 0 1 1-8 0','M2 26L38 8V38H2')
  const videoIcon=symbol('#a73a72','M15 10l16 10-16 10z','M2 32L38 11V38H2')
  const docIcon=symbol('#3576ca','M10 7h14l6 6v20H10zm4 8v2h12v-2zm0 6v2h12v-2zm0 6v2h8v-2z')
  function viewer(id,label,icon,extensions,geometry={}){
    if(host.ui.xp){
      icon=node('img')
      icon.src='/images/xp/icons/'+({photo:'WindowsPictureandFaxViewer',video:'WindowsMediaPlayer9',reader:'Wordpad'})[id]+'.png'
      icon.draggable=false
    }
    let file,release,dispose
    const ui=panel({id,label,icon,...geometry,close:()=>{dispose?.();release?.();file=null}})
    const toolbar=node('nav','sys-tools'),stage=node('div','view-stage'),info=node('div','sys-info','尚未打开文件')
    ui.body.append(toolbar,stage,info)
    const supports=f=>!f.dir&&extensions.includes(ext(f))
    const current=()=>{
      if(!file)throw Error('请先打开一个文件')
      return host.apps.lookup({ref:host.apps.reference(file)})
    }
    const tool=(key,title,fn)=>{const b=button(id+'.'+key,title,fn);toolbar.append(b);return b}
    function choose(){host.picker.show({accept:supports,submit:([f])=>open({path:f.path})})}
    function open(data){
      const v=host.apps.lookup(data)
      if(!supports(v))throw Error('文件类型不支持')
      dispose?.();release?.()
      file=v;ui.title.textContent=v.name+'  —  '+label
      ui.launch()
      info.dataset.control=id+'.file'
      release=host.drag.file(info,()=>host.apps.reference(v))
      info.textContent=v.name
      stage.replaceChildren()
      api.display(v)
    }
    function cycle(step){
      const f=current()
      const all=fs.list(f.path.slice(0,f.path.lastIndexOf('\\')+1)).filter(supports)
        .sort((a,b)=>a.name.localeCompare(b.name,'zh-CN',{numeric:true}))
      const i=all.findIndex(v=>v.id===f.id)
      open({path:all[(i+step+all.length)%all.length].path})
    }
    const copy=()=>host.clipboard.write(host.transfer.files([current()]))
    tool('open','打开',choose)
    tool('prev','上一份',()=>cycle(-1))
    tool('next','下一份',()=>cycle(1))
    tool('copy','复制文件',copy)
    host.menu.bind(stage,id,()=>[
      {id:'open',label:'打开…',run:choose},
      {id:'copy',label:'复制文件',disabled:!file,run:copy},
      {id:'reveal',label:'打开所在文件夹',disabled:!file,run:()=>host.apps.send('files','reveal',{path:current().path})}
    ])
    host.drag.target(stage,id+'.view',{label:'打开',accept:data=>data.kind==='file'&&host.transfer.accepts(data,supports)&&'copy',drop:open})
    host.viewerSessions??={}
    host.viewerSessions[id]={
      save:()=>file&&fs.pathOf(file.id)?{ref:host.apps.reference(file),view:api.state(),scroll:[stage.scrollLeft,stage.scrollTop]}:null,
      async restore(data){
        open({ref:data.ref})
        await api.restore?.(data.view)
        stage.scrollTo(...data.scroll)
      }
    }
    const actions={open,launch:ui.launch,choose,copy,prev:()=>cycle(-1),next:()=>cycle(1),
      state:()=>({name:file?.name,...api.state?.()})}
    const api={...ui,stage,info,tool,open,current,actions,
      cleanup:fn=>dispose=fn,
      register(){
        host.apps.register(id,{label,extensions,actions})
      }}
    stage.append(node('p','view-empty','将文件拖到这里，或点击“打开”'))
    ui.root.addEventListener('keydown',e=>{
      if(e.ctrlKey&&e.key.toLowerCase()==='o'){e.preventDefault();choose()}
      if(e.ctrlKey&&e.key.toLowerCase()==='c'&&file&&!getSelection().toString()){e.preventDefault();copy()}
    })
    return api
  }
  function photos(){
    const v=viewer('photo','照片',imageIcon,imgTypes,{width:730,height:540})
    let scale=1,turn=0,image,url,fit=true
    function update(){
      if(!image?.naturalWidth)return
      const swap=turn%180!==0,w=swap?image.naturalHeight:image.naturalWidth,h=swap?image.naturalWidth:image.naturalHeight
      if(fit)scale=Math.min((v.stage.clientWidth-20)/w,(v.stage.clientHeight-20)/h,1)
      image.style.transform='translate(-50%,-50%) rotate('+turn+'deg) scale('+scale+')'
      image.parentNode.style.width=Math.max(w*scale,v.stage.clientWidth-2)+'px'
      image.parentNode.style.height=Math.max(h*scale,v.stage.clientHeight-2)+'px'
      v.info.textContent=image.naturalWidth+' × '+image.naturalHeight+' 像素　　'+Math.round(scale*100)+'%　　'+turn+'°'
    }
    function zoom({factor}){
      if(!Number.isFinite(factor)||factor<=0)throw Error('缩放比例无效')
      fit=false;scale=Math.max(.04,Math.min(12,scale*factor));update()
    }
    function rotate(){turn=(turn+90)%360;update()}
    function reset(){fit=true;update()}
    v.tool('out','−',()=>zoom({factor:.8}));v.tool('in','＋',()=>zoom({factor:1.25}))
    v.tool('fit','适应窗口',reset);v.tool('rotate','旋转',rotate)
    v.stage.addEventListener('wheel',e=>{
      if(!e.ctrlKey)return
      e.preventDefault();zoom({factor:e.deltaY<0?1.15:1/1.15})
    },{passive:false})
    new ResizeObserver(update).observe(v.stage)
    v.display=f=>{
      turn=0;scale=1;fit=true
      const box=node('div','photo-canvas')
      image=node('img');image.alt=f.name;image.draggable=false
      image.onload=update;image.onerror=()=>v.info.textContent='无法解码图片'
      box.append(image);v.stage.append(box)
      url=mediaUrl(f,'image/'+(ext(f)==='jpg'?'jpeg':ext(f)));image.src=url
      host.drag.file(image,()=>host.apps.reference(f))
    }
    v.cleanup(()=>{if(url)URL.revokeObjectURL(url);image=null})
    v.restore=async data=>{
      await image.decode()
      ;({turn,scale,fit}=data)
      update()
    }
    v.state=()=>({turn,scale,fit,width:image?.naturalWidth,height:image?.naturalHeight})
    Object.assign(v.actions,{zoom,rotate,fit:reset})
    v.register()
  }
  function videos(){
    const v=viewer('video','视频播放器',videoIcon,vidTypes,{width:775,height:526})
    let media,url
    const play=()=>{if(media)media.play().catch(()=>v.info.textContent='播放失败，请检查视频编码')}
    const pause=()=>media?.pause()
    const seek=({seconds})=>{
      if(!Number.isFinite(seconds)||!media?.duration||seconds<0||seconds>media.duration)throw Error('无效播放位置')
      media.currentTime=seconds
    }
    function fullscreen(){
      if(!media)return
      const active=v.root.classList.toggle('video-full')
      if(active){
        v.launch()
        v.root.focus()
      }
    }
    v.root.addEventListener('keydown',e=>{
      if(e.key==='Escape')v.root.classList.remove('video-full')
      if(e.key===' '&&e.target===v.root){e.preventDefault();media?.paused?play():pause()}
    })
    const exit=button('video.exit','退出全屏',fullscreen)
    exit.className='exit-full';v.body.append(exit)

    v.tool('play','播放',play);v.tool('pause','暂停',pause);v.tool('full','全屏',fullscreen)
    v.display=f=>{
      const video=media=node('video')
      video.controls=true;video.preload='auto';video.playsInline=true
      video.disablePictureInPicture=true;video.controlsList='nodownload noremoteplayback nofullscreen noplaybackrate'
      const bytes=fs.read(f.path)
      const src=url=URL.createObjectURL(new Blob([bytes],{type:ext(f)==='webm'?'video/webm':'video/mp4'}))
      video.src=src;v.stage.append(video)
      let sent=false
      for(const event of ['playing','pause','waiting','seeking','seeked','ended','error','volumechange']){
        video.addEventListener(event,()=>{
          if(video!==media)return
          if(event==='error')v.info.textContent='无法解码视频'
          const gain=(!video.paused&&!video.seeking&&!video.muted&&!['waiting','error','ended'].includes(event))?video.volume:0
          const data={at:performance.timeOrigin+performance.now(),url:src,channel:'video',event,gain,pos:video.currentTime}
          if(!sent&&gain&&video.webkitAudioDecodedByteCount>0){data.bytes=bytes.toBase64();sent=true}
          if(sent)window.studioMusicEvent?.(data)
        })
      }
      video.ontimeupdate=()=>{if(media===video)v.info.textContent=f.name+'　'+video.currentTime.toFixed(1)+' / '+video.duration.toFixed(1)+' 秒'}
      video.ondblclick=fullscreen
    }
    v.cleanup(()=>{
      v.root.classList.remove('video-full')
      if(!media)return
      media.pause()
      window.studioMusicEvent?.({at:performance.timeOrigin+performance.now(),url,channel:'video',event:'stop',gain:0,pos:media.currentTime})
      media.removeAttribute('src');media.load();media=null;URL.revokeObjectURL(url)
    })
    v.restore=async data=>{
      if(!media.readyState)await new Promise((resolve,reject)=>{
        media.addEventListener('loadedmetadata',resolve,{once:true})
        media.addEventListener('error',()=>reject(Error('视频无法恢复')),{once:true})
      })
      if(data.seconds)seek({seconds:data.seconds})
      if(data.fullscreen)fullscreen()
    }
    v.state=()=>({fullscreen:v.root.classList.contains('video-full'),playing:!!media&&!media.paused,seconds:media?.currentTime,duration:media?.duration||0})
    Object.assign(v.actions,{play,pause,seek,fullscreen})
    v.register()
  }
  function documents(){
    const v=viewer('reader','文档阅读器',docIcon,docTypes,{width:785,height:580})
    let index=0,pages=1,ticket=0,zoom=1,status='empty'
    const back=v.tool('back','上一页',()=>go(index-1)),forward=v.tool('forward','下一页',()=>go(index+1))
    const resize=amount=>{zoom=Math.max(.45,Math.min(3,zoom+amount));if(v.stage.firstChild)v.stage.firstChild.style.zoom=zoom}
    v.tool('smaller','−',()=>resize(-.1));v.tool('larger','＋',()=>resize(.1))
    function go(number){
      if(!Number.isInteger(number)||number<0||number>=pages)throw Error('页码超出范围')
      render(v.current(),number)
    }
    function table(root,rows){
      const t=node('table')
      root.append(t)
      for(const row of rows){
        const tr=node('tr')
        for(const cell of row)tr.append(node('td','',cell))
        t.append(tr)
      }
    }
    async function render(f,page){
      const token=++ticket
      status='loading';index=page
      v.info.textContent='正在读取 '+f.name
      back.disabled=forward.disabled=true
      const paper=node('article','reader-paper')
      paper.style.zoom=zoom
      v.stage.replaceChildren(paper);v.stage.scrollTop=0
      const kind=ext(f)
      try{
        const bytes=fs.read(f.path)
        let note=''
        if(['pdf','docx','xlsx'].includes(kind)){
          const data=await window.studioDocument(kind,bytes.toBase64(),page)
          if(ticket!==token)return
          if(data.error)throw Error(data.error)
          pages=data.pages
          if(data.image){
            const img=node('img')
            img.src='data:image/png;base64,'+data.image
            img.alt=f.name+'　第 '+(page+1)+' 页';paper.append(img)
            await img.decode()
            if(ticket!==token)return
          }
          if(data.rows){
            note=data.sheet+(data.limited?'（仅预览前 500 行、40 列）':'')
            table(paper,data.rows)
          }
          for(const part of data.blocks||[]){
            if(part.rows)table(paper,part.rows)
            else paper.append(node(/^(Heading|Title)/.test(part.style)?'h2':'p','',part.text))
          }
        }else{
          pages=1
          const value=new TextDecoder().decode(bytes)
          if(kind==='csv')table(paper,value.split(/\r?\n/).slice(0,500).map(r=>r.split(',').slice(0,40)))
          else if(kind==='md')renderReply(paper,value)
          else paper.textContent=value
        }
        status='ready'
        v.info.textContent=[f.name,note,(index+1)+' / '+pages].filter(Boolean).join('　')
        back.disabled=!index;forward.disabled=index+1>=pages
      }catch(error){
        if(token!==ticket)return
        status='error';paper.textContent='无法打开此文档';v.info.textContent=error.message
      }
    }
    v.display=f=>{zoom=1;render(f,0)}
    v.cleanup(()=>{ticket++;status='empty'})
    v.restore=async data=>{
      zoom=data.zoom
      await render(v.current(),data.page-1)
    }
    v.state=()=>({status,page:index+1,pages,zoom})
    v.actions.page=({page})=>go(page-1)
    v.register()
  }
  photos();videos();documents()
})()
