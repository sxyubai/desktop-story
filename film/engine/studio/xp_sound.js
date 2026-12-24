// Virtual device only. Preview and export use the same normalized PCM samples.
(()=>{
  const host=desktop
  const groups={
    system:['boot','shutdown','login','lock','message','balloon','alert','error','start','recycle'],
    input:['click0','click1','click2','key0','key1','key2','key3','key4','key5','heavy'],
    fan:['fan']
  }
  let levels={system:0,input:0,fan:0},foreground=false,visible=false,phase='desktop',unlock=false
  let bus,loop,fanLevel=0,playerError='',key=0,click=0
  const sources=new Map()
  const event=(kind,sample,gain,params)=>window.studioInputEvent?.({
    kind,sample,gain,xp:true,at:performance.timeOrigin+performance.now(),...params
  })
  function sample(id){
    if(!sources.has(id)){
      bus??=new AudioContext({sampleRate:48000})
      const load=fetch('/story/xp-audio/'+id+'.wav').then(r=>{
        if(!r.ok)throw Error('XP sound '+id)
        return r.arrayBuffer()
      }).then(b=>bus.decodeAudioData(b)).catch(err=>{
        sources.delete(id);playerError=err.message
      })
      sources.set(id,load)
    }
    return sources.get(id)
  }
  function resume(){
    if(bus?.state==='suspended')bus.resume().catch(e=>playerError=e.message)
  }
  for(const doc of [document,document.querySelector('iframe[name=story]').contentDocument]){
    for(const name of ['pointerdown','keydown'])doc.addEventListener(name,resume,true)
  }
  function play(buffer,gain,repeat=false,slice){
    if(!buffer||!bus)return
    const node=bus.createBufferSource(),vol=bus.createGain()
    node.buffer=buffer;node.loop=repeat
    vol.gain.value=gain
    node.connect(vol);vol.connect(bus.destination)
    if(slice)node.start(bus.currentTime+slice.delay,slice.offset,slice.duration)
    else node.start()
    return node
  }
  function fan(){
    const next=foreground&&phase!=='off'?levels.fan*.075:0
    if(next===fanLevel)return
    loop?.stop();loop=null
    fanLevel=next
    event('fan','fan',next)
    if(next)sample('fan').then(b=>{
      if(next===fanLevel&&!loop)loop=play(b,next,true)
    })
  }
  function fx(kind,app,mouse){
    const input=['click','release','key','heavy'].includes(kind)
    const volume=input?levels.input:levels.system
    if(!volume)return false
    if(!visible)return true
    let id=kind
    // The first two recordings have a clean gap between switch down and up.
    // Keep the same recording for both halves in preview and in the final mix.
    let slice
    if(mouse?.pair){
      const n=(mouse.pair-1)%2
      id='click'+n
      const up=kind==='release'
      slice={...mouse,offset:up ? (n ? .116 : .124) : .017,duration:up ? .061 : .051,
        delay:up?Math.max(0,.056-mouse.held/1000):0}
    }else if(kind==='click')id='click'+click++%3
    if(kind==='key')id='key'+key++%6
    if(kind==='message'&&app&&app!=='qq')id='alert'
    if(kind==='alert'&&app)id='balloon'
    if(!groups[input?'input':'system'].includes(id))return false
    const gain=volume*(input ? .7 : .52)
    event(kind,id,gain,slice)
    sample(id).then(buffer=>{if(visible&&bus?.state==='running')play(buffer,gain,false,slice)})
    return true
  }
  function set(data){
    const next={...levels}
    for(const [k,n] of Object.entries(data)){
      if(!Object.hasOwn(groups,k)||!Number.isFinite(n)||n<0||n>1)
        throw Error('XP 音量须为 0 到 1')
      next[k]=n
    }
    levels=next
    for(const [key,ids] of Object.entries(groups))if(levels[key])ids.forEach(sample)
    resume();fan()
  }
  addEventListener('message',e=>{
    if(e.source!==parent||e.origin!=='https://studio.xgram.invalid'||typeof e.data?.qqVisible!=='boolean')return
    visible=e.data.qqVisible
    foreground=!!e.data.foreground
    fan()
  })
  addEventListener('machinephase',e=>{
    phase=e.detail
    fan()
    if(phase==='locked'){unlock=true;fx('lock')}
    if(phase==='desktop'&&unlock){unlock=false;fx('login')}
    if(phase==='shutdown'||phase==='restart'){unlock=false;fx('shutdown')}
    // direction.js dispatches the existing boot cue for both OSes.
  })
  host.files.subscribe(({op,operation})=>{if((operation||op)==='purge')fx('recycle')})
  host.xpSound={set,fx,state:()=>({...levels}),
    ready:async()=>{await Promise.all(sources.values());return {error:playerError,samples:sources.size,fanLevel}}}
})()
