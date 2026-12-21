// Never reparent the guest iframe: doing so would reload XP and lose its state.
(()=>{
  let view=null
  const last=new Map()
  let sharing=false,lastShare='',generation=0
  const endpoints=['w11','xp']
  function send(name,data){
    const frame=systems.get(name)
    frame?.contentWindow.postMessage(data,new URL(frame.src).origin)
  }
  function share(){
    const active=sharing&&studio.remote&&endpoints.every(n=>(studio.phases.get(n)||'desktop')==='desktop')
    const remoteShare=active?studio.remote:null
    const key=JSON.stringify(remoteShare)
    if(key===lastShare)return
    lastShare=key
    if(!active)generation++
    for(const n of endpoints)send(n,{remoteShare,guest:n==='xp'})
  }
  studio.sharing=()=>!!(sharing&&studio.remote&&lastShare!=='null')
  studio.shareRemote=value=>{
    if(value&&!studio.remote)throw Error('请先显示远程桌面')
    sharing=!!value;share()
  }
  studio.deliverCross=(to,{packet,epoch})=>{
    if(studio.sharing()&&epoch===generation)send(to,{cross:packet})
  }
  function bytes(items){return items?.reduce((s,e)=>s+(e.bytes?.length||bytes(e.children)),0)||0}
  addEventListener('message',e=>{
    const from=studio.sender?.(e)
    if(!endpoints.includes(from))return
    if(from==='w11'&&typeof e.data?.shareRemote==='boolean'){
      if(!e.data.shareRemote||studio.remote)studio.shareRemote(e.data.shareRemote)
    }
    const packet=e.data?.cross
    if(!packet||!studio.sharing())return
    const to=from==='w11'?'xp':'w11'
    if(['query','reply'].includes(packet.op))send(to,{cross:packet})
    else if(['copy','drop'].includes(packet.op))
      studio.send(from,to,{crossTransfer:{packet,epoch:generation}},bytes(packet.data.entries))
  })
  function notify(){
    share()
    for(const [name,frame] of systems){
      const qqVisible=studio.active===name||(name==='xp'&&!!studio.remote)
      if(studio.ready&&last.get(name)!==qqVisible){
        last.set(name,qqVisible)
        frame.contentWindow.postMessage({qqVisible},new URL(frame.src).origin)
      }
    }
  }
  studio.project=()=>{
    const guest=systems.get('xp')
    studio.remote=null
    if(!guest)return notify()
    if((studio.phases?.get('w11')||'desktop')!=='desktop'||studio.active!=='w11'||!view||!view.parts.length){
      notify()
      guest.removeAttribute('style')
      if(studio.active==='w11'&&document.activeElement===guest)systems.get('w11').focus()
      return
    }
    const {x,y,w,h,parts}=view
    const scale=Math.min(w/innerWidth,h/innerHeight)
    const left=x+(w-innerWidth*scale)/2,top=y+(h-innerHeight*scale)/2
    const path=parts.map(([l,t,r,b])=>{
      const a=(l-left)/scale,c=(t-top)/scale,dx=(r-l)/scale,dy=(b-t)/scale
      return 'M'+a+' '+c+'h'+dx+'v'+dy+'h-'+dx+'Z'
    }).join(' ')
    Object.assign(guest.style,{visibility:'visible',zIndex:2,transformOrigin:'0 0',
      transform:'translate('+left+'px,'+top+'px) scale('+scale+')',
      clipPath:'path("'+path+'")'})
    studio.remote={left,top,scale,parts}
    notify()
  }
  addEventListener('message',e=>{
    const host=systems.get('w11')
    if(e.source===host?.contentWindow&&host&&e.origin===new URL(host.src).origin&&
        Object.hasOwn(e.data||{},'guestView')){
      view=e.data.guestView
      if(!view)sharing=false
      studio.project()
    }
  })
  addEventListener('resize',studio.project)
})()
