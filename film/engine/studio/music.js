// APlayer owns the transport. Both shells and the recording bridge follow its media events.
window.installMusic=(panel,xp,show)=>{
  const fs=desktop.files
  const $=s=>panel.querySelector(s)
  const btn=(key,label,glyph)=>'<button data-control="music.'+key+'" title="'+label+'">'+glyph+'</button>'
  panel.innerHTML='<header data-control="music.title">'+(xp?'千千静听':'媒体播放器')+
    btn('min','最小化','─')+btn('max','最大化 / 还原','□')+btn('close','关闭','×')+'</header>'+
    '<main><section><div class="m-clock">00:00</div><div class="m-track"></div><div class="m-info"></div></section>'+
    '<div class="m-progress"><input type="range" data-control="music.seek" aria-label="播放进度" min="0" max="1000" value="0"><time>00:00</time></div>'+
    '<nav>'+btn('prev','上一首','❙◀')+btn('play','播放','▶')+btn('stop','停止','■')+btn('next','下一首','▶❙')+
    btn('mute','静音','音量')+'<input type="range" aria-label="音量" data-control="music.volume" value="75"></nav>'+
    '<div class="m-listhead">播放列表<small></small></div><div class="m-list"></div></main><i data-control="music.resize"></i>'
  const engine=document.createElement('div')
  engine.style.display='none'
  document.body.append(engine)
  const control=id=>$('[data-control="music.'+id+'"]')
  const clock=t=>[Math.floor(t/60),Math.floor(t%60)].map(v=>String(v).padStart(2,'0')).join(':')
  let ap, tracks=[], volume=.75, lastVolume=.75, error='', playing=false
  const state=()=>({playing,position:ap?.audio.currentTime||0,duration:ap?.audio.duration||0,
    index:ap?.list.index??-1,name:tracks[ap?.list.index]?.name||'',volume,count:tracks.length,error})
  function paint(){
    const s=state()
    const write=(el,value)=>{if(el.textContent!==value)el.textContent=value}
    write($('.m-clock'),clock(s.position))
    write($('time'),clock(s.duration))
    write($('.m-track'),s.name||'暂无播放内容')
    write($('.m-info'),error||[playing?'正在播放':s.position?'已暂停':'已停止',s.name.split('.').at(-1).toUpperCase()].filter(Boolean).join('   ·   '))
    write(control('play'),playing?'Ⅱ':'▶')
    control('play').title=playing?'暂停':'播放'
    write(control('mute'),volume?'音量':'静音')
    control('volume').value=Math.round(volume*100)
    control('seek').value=s.duration?1000*s.position/s.duration:0
    for(const slider of panel.querySelectorAll('input')){
      slider.style.setProperty('--fill',100*slider.value/slider.max+'%')
    }
    for(const row of $('.m-list').children)row.classList.toggle('current',+row.value===s.index)
  }
  control('volume').max=100
  function stop(){
    if(!ap)return
    ap.pause()
    if(ap.audio.readyState)ap.seek(0)
    paint()
  }
  function setVolume(v){
    volume=v
    if(v)lastVolume=v
    if(ap)ap.audio.volume=v
    paint()
  }
  function select(index){
    if(!ap)return
    ap.list.switch((index+tracks.length)%tracks.length)
    ap.play()
  }
  control('prev').onclick=()=>select((ap?.list.index||0)-1)
  control('next').onclick=()=>select((ap?.list.index||0)+1)
  control('play').onclick=()=>ap?.toggle()
  control('stop').onclick=stop
  control('mute').onclick=()=>setVolume(volume?0:lastVolume)
  control('volume').oninput=e=>setVolume(e.target.value/100)
  control('seek').oninput=e=>{if(ap?.audio.duration)ap.seek(ap.audio.duration*e.target.value/1000)}
  function track(f){
    const bytes=fs.read(f.path)
    const ext=f.name.split('.').at(-1).toLowerCase()
    const url=URL.createObjectURL(new Blob([bytes],{type:'audio/'+(ext==='mp3'?'mpeg':ext)}))
    return {id:f.id,name:f.name,url,bytes}
  }
  function renderList(){
    const list=$('.m-list')
    list.replaceChildren()
    $('small').textContent=tracks.length+' 首'
    tracks.forEach((t,i)=>{
      const row=document.createElement('button')
      row.value=i;row.dataset.control='music.track.'+i
      row.textContent=String(i+1).padStart(2,'0')+'.   '+t.name
      row.ondblclick=()=>select(i)
      desktop.drag.file(row,()=>desktop.apps.reference(t))
      list.append(row)
    })
  }
  desktop.drag.target(panel.querySelector('main'),'music.list',{
    label:'添加到播放列表',
    accept:data=>desktop.transfer.accepts(data,item=>!item.dir&&desktop.apps.supports('music',item))&&'copy',
    drop(data){
      const files=desktop.transfer.resolve(data)
      if(!ap)return open(files,files[0].id,false)
      for(const f of files){
        if(tracks.some(t=>t.id===f.id))continue
        const t=track(f)
        tracks.push(t)
        ap.list.add([{name:'Track '+(tracks.length-1),url:t.url,artist:'-',type:'normal'}])
      }
      renderList();paint()
    }
  })
  function open(files,id,autoplay=true,showWindow=true){
    if(showWindow)show()
    if(ap){
      // Retiring an element can discard its queued pause event on a rapid reopen.
      if(playing)window.studioMusicEvent?.({at:performance.timeOrigin+performance.now(),
        url:ap.audio.src,pos:ap.audio.currentTime,gain:0,event:'replace'})
      ap.destroy()
      for(const t of tracks)URL.revokeObjectURL(t.url)
      engine.replaceChildren()
    }
    error='';playing=false
    tracks=files.map(track)
    renderList()
    const current=ap=new APlayer({container:engine,loop:'none',mutex:false,volume,autoplay:false,
      audio:tracks.map(({url},i)=>({name:'Track '+i,url,artist:'-',type:'normal'}))})
    const a=ap.audio
    const sent=new Set()
    for(const event of ['playing','waiting','pause','seeking','seeked','ended','volumechange','error','emptied']){
      a.addEventListener(event,()=>{
        if(current!==ap)return
        if(event==='error')error='无法播放该文件'
        if(event==='playing'||event==='seeked')playing=!a.paused&&!a.seeking
        else if(event!=='volumechange')playing=false
        const track=tracks.find(t=>t.url===a.src)
        if(track&&window.studioMusicEvent){
          const data={at:performance.timeOrigin+performance.now(),url:track.url,
            pos:a.currentTime,gain:playing&&!a.muted?a.volume:0,event}
          if(!sent.has(track.url)){data.bytes=track.bytes.toBase64();sent.add(track.url)}
          window.studioMusicEvent(data)
        }
        paint()
      })
    }
    for(const event of ['timeupdate','loadedmetadata','durationchange'])a.addEventListener(event,paint)
    let raf
    a.addEventListener('playing',()=>{
      cancelAnimationFrame(raf)
      const animate=()=>{
        if(ap!==current||a.paused||a.ended)return
        if(!panel.hidden&&a.duration) {
          const slider=control('seek')
          slider.value=1000*a.currentTime/a.duration
          slider.style.setProperty('--fill',slider.value/10+'%')
        }
        raf=requestAnimationFrame(animate)
      }
      animate()
    })
    a.volume=volume
    if(autoplay)select(tracks.findIndex(t=>t.id===id))
    paint()
  }
  paint()
  function reveal(){
    const track=tracks[ap?.list.index]
    if(!track)throw Error('尚未打开音频')
    return desktop.apps.send('files','reveal',{ref:desktop.apps.reference(track)})
  }
  const location=$('.m-track')
  location.title='双击打开文件所在的位置'
  location.dataset.control='music.reveal'
  location.ondblclick=()=>{
    if(!ap)return
    try{reveal()}catch(e){write($('.m-info'),e.message)}
  }
  desktop.apps.register('music',{label:xp?'千千静听':'媒体播放器',extensions:['wav','mp3','flac','ogg'],actions:{
    launch:show,state,stop,reveal,
    open(data){
      const file=desktop.apps.lookup(data)
      if(!desktop.apps.supports('music',file))throw Error('不支持的音频格式')
      const folder=file.path.slice(0,file.path.lastIndexOf('\\')+1)
      const list=fs.list(folder).filter(item=>desktop.apps.supports('music',item))
      open(list,file.id)
    },
    play(){
      if(!ap)throw Error('尚未打开音频')
      ap.play()
    },
    pause(){ap?.pause()},
    seek({seconds}){
      if(!Number.isFinite(seconds)||seconds<0||!ap?.audio.duration||seconds>ap.audio.duration)
        throw Error('音频未就绪或位置越界')
      ap.seek(seconds)
    }
  }})
  function save(){return {...state(),ids:tracks.map(t=>t.id)}}
  function load(saved){
    volume=saved.volume
    const items=saved.ids.map(id=>fs.pathOf(id)).filter(Boolean).map(path=>fs.stat(path))
    if(!items.length){
      if(ap)ap.destroy()
      for(const t of tracks)URL.revokeObjectURL(t.url)
      ap=null;tracks=[];playing=false;error='';renderList();paint();return
    }
    const id=saved.ids[saved.index]
    open(items,id,false,false)
    const pos=items.findIndex(f=>f.id===id)
    if(pos>0)ap.list.switch(pos)
    ap.pause()
    const current=ap
    const seek=()=>{if(ap===current&&pos>=0&&saved.position>0)ap.seek(saved.position)}
    if(ap.audio.readyState)seek()
    else ap.audio.addEventListener('loadedmetadata',seek,{once:true})
    paint()
  }
  return {open,state,stop,reveal,save,load}
}
