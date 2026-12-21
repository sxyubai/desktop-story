// Offset wall time for story machines without touching OS time or animation timers.
(offsets=>{
  const offset=offsets[location.origin]
  if(!Number.isFinite(offset))return
  const RealDate=Date
  const now=()=>RealDate.now()+offset
  window.Date=new Proxy(RealDate,{
    get(target,key){return key==='now'?now:Reflect.get(target,key)},
    construct(target,args,ctor){return Reflect.construct(target,args.length?args:[now()],ctor)},
    apply(){return new RealDate(now()).toString()}
  })
})(__CLOCK_OFFSETS__)
