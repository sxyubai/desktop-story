// Share one virtual wall clock with this machine's story and application frames.
(offsets=>{
  const origin=location.origin,offset=offsets[origin]
  if(!Number.isFinite(offset))return
  const RealDate=Date
  let base=RealDate.now()+offset,epoch=RealDate.now(),rate=1
  const now=()=>Math.round(base+(RealDate.now()-epoch)*rate)
  const clock=window.storyClock=parent!==top&&parent!==window&&parent.storyClock||{
    now,
    state:()=>({time:now(),rate}),
    set({time=now(),rate:speed=rate}){
      const value=typeof time==='string'?RealDate.parse(time):time
      if(!Number.isFinite(value)||Math.abs(value)>8.64e15||!Number.isFinite(speed)||speed<0||speed>86400)
        throw Error('无效的虚拟时间或速率')
      base=value;epoch=RealDate.now();rate=speed
      return this.state()
    }
  }
  window.Date=new Proxy(RealDate,{
    get(target,key){return key==='now'?clock.now:Reflect.get(target,key)},
    construct(target,args,ctor){return Reflect.construct(target,args.length?args:[clock.now()],ctor)},
    apply(){return new RealDate(clock.now()).toString()}
  })
})(__CLOCK_OFFSETS__)
