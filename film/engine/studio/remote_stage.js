// Never reparent the guest iframe: doing so would reload XP and lose its state.
(()=>{
  let view=null
  const last=new Map()
  function notify(){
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
    if(studio.active!=='w11'||!view||!view.parts.length){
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
      studio.project()
    }
  })
  addEventListener('resize',studio.project)
})()
