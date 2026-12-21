// One live transport for inline QQ/GPT clips per machine. Audio bytes stay outside UI state.
window.createClipTransport=()=>{
  let current,raf
  const state=()=>current?{key:current.key,position:current.audio.currentTime,
    playing:!current.audio.paused,error:current.error}:null
  function tick(){
    cancelAnimationFrame(raf)
    if(!current)return
    current.paint(state())
    if(!current.audio.paused)raf=requestAnimationFrame(tick)
  }
  function stop(){
    if(!current)return
    const old=current
    old.audio.pause()
    old.record('stop',0)
    current=null
    cancelAnimationFrame(raf)
    old.paint(null)
    URL.revokeObjectURL(old.url)
    old.audio.removeAttribute('src');old.audio.load()
  }
  function play(key,bytes,paint,start=0){
    if(current?.key===key){
      current.paint=paint
      if(!current.audio.paused){current.audio.pause();tick();return}
    }else{
      stop()
      const url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}))
      const audio=new Audio(url)
      let sent=false
      const record=(event,gain)=>{
        const data={channel:'clip',url,event,gain,pos:audio.currentTime,at:performance.timeOrigin+performance.now()}
        if(!sent&&gain){data.bytes=bytes.toBase64();sent=true}
        if(sent)window.studioMusicEvent?.(data)
      }
      const entry=current={key,url,audio,paint,record,error:''}
      for(const event of ['playing','pause','waiting','seeking','seeked','ended','error']){
        audio.addEventListener(event,()=>{
          if(current!==entry)return
          if(event==='error')entry.error='音频解码失败'
          record(event,(['playing','seeked'].includes(event)&&!audio.paused&&!audio.seeking)?1:0)
          if(event==='ended'){stop();return}
          tick()
        })
      }
      if(start)audio.currentTime=start
    }
    const entry=current
    entry.audio.play().catch(e=>{
      if(current===entry&&e.name!=='AbortError'){entry.error='无法播放音频';tick()}
    })
  }
  function seek(key,time){
    if(current?.key===key){current.audio.currentTime=time;tick()}
  }
  return {play,seek,stop,state,bind(key,paint){if(current?.key===key)current.paint=paint}}
}
