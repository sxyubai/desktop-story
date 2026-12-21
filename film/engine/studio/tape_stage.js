// Record in the coordinate system of the finished frame, including a scaled remote desktop.
(()=>{
  if(studio.tape)return
  let events=null,operator=null
  function push(device,entry){
    if(!events)return
    const event={stamp:performance.timeOrigin+performance.now(),...entry,device}
    const r=studio.remote
    if(r?.guest===device&&'x' in event){
      event.x=r.left+event.x*r.scale
      event.y=r.top+event.y*r.scale
    }
    if(['select','down','text','send'].includes(event.kind))operator=device
    events.push(event)
  }
  addEventListener('message',e=>{
    if(!events||!e.data?.performanceEvent)return
    const name=studio.sender(e)
    if(!name)return
    const entry=e.data.performanceEvent
    if(entry.kind==='action')studio.tape.cue({device:name,action:entry.action,scheduled:true})
    else push(name,entry)
  })
  const select=studio.select.bind(studio)
  studio.select=name=>{
    if(name!==studio.active)push(name,{kind:'select'})
    select(name)
  }
  studio.tape={
    start(){events=[];operator=studio.active},
    cue({device,action,scheduled=false}){
      const acting=(!scheduled||operator===device)&&(device===studio.active||device===studio.remote?.guest)
      const {app,verb,data}=action
      if(acting&&['qq','wechat'].includes(app)&&['draft','send'].includes(verb)){
        const target=app+'.input'
        if(typeof data?.text==='string')
          push(device,{kind:'text',target,text:data.text,insert:data.text,before:'',after:'',direct:true})
        if(verb==='send')push(device,{kind:'send',target,direct:true})
        return
      }
      push(device,{kind:'action',action})
    },
    stop(){const result=events;events=null;return result}
  }
})()
