// The viewer never owns a guest's DOM. Keep each role mounted at its original origin.
(()=>{
  const views=new Map(),visibility=new Map()
  let pair=[],sharing=false,lastShare='',generation=0,projected=null
  function send(name,data){
    const frame=systems.get(name)
    if(frame)frame.contentWindow.postMessage(data,new URL(frame.src).origin)
  }
  function disconnect(){
    sharing=false;generation++;lastShare=''
    studio.cancelRemoteTransfers()
    for(const n of pair)send(n,{remoteShare:null,guest:n===pair[1]})
    pair=[]
  }
  function notify(){
    const remote=studio.remote
    if(pair.length&&(!remote||pair[0]!==studio.active||pair[1]!==remote.guest))disconnect()
    if(remote)pair=[studio.active,remote.guest]
    if(sharing&&pair.some(n=>(studio.phases.get(n)||'desktop')!=='desktop'))disconnect()
    const remoteShare=sharing?remote:null
    const key=JSON.stringify(remoteShare)
    if(key!==lastShare){
      lastShare=key
      for(const n of pair)send(n,{remoteShare,guest:n===pair[1]})
    }
    for(const name of systems.keys()){
      const qqVisible=studio.active===name||name===remote?.guest
      const foreground=studio.active===name
      const state=foreground?'active':qqVisible?'remote':'hidden'
      if(studio.ready&&visibility.get(name)!==state){
        visibility.set(name,state)
        send(name,{qqVisible,foreground})
      }
    }
  }
  studio.sharing=()=>sharing&&pair.length===2
  studio.shareRemote=value=>{
    if(value&&(!studio.remote||pair.length!==2||pair.some(n=>(studio.phases.get(n)||'desktop')!=='desktop')))
      throw Error('请先连接并登录远程桌面')
    if(!value){generation++;studio.cancelRemoteTransfers()}
    sharing=!!value;notify()
  }
  studio.deliverCross=(to,{packet,epoch})=>{
    if(studio.sharing()&&epoch===generation&&pair.includes(to))send(to,{cross:packet})
  }
  function bytes(items){return items?.reduce((s,e)=>s+(e.bytes?.length||bytes(e.children)),0)||0}
  addEventListener('message',e=>{
    const from=studio.sender?.(e)
    if(!from)return
    if(Object.hasOwn(e.data||{},'guestView')){
      const view=e.data.guestView
      if(view&&(view.target===from||!systems.has(view.target)))return
      views.set(from,view)
      if(from===studio.active)studio.project()
      return
    }
    if(!pair.includes(from))return
    if(from===pair[0]&&typeof e.data?.shareRemote==='boolean'){
      try{studio.shareRemote(e.data.shareRemote)}catch{}
    }
    const packet=e.data?.cross
    if(!packet||!studio.sharing())return
    const to=pair[1-pair.indexOf(from)]
    if(['query','reply'].includes(packet.op))send(to,{cross:packet})
    else if(['copy','drop'].includes(packet.op))
      studio.send(from,to,{crossTransfer:{packet,epoch:generation}},bytes(packet.data.entries))
  })
  studio.project=()=>{
    const name=studio.active,view=views.get(name),guest=systems.get(view?.target)
    const show=guest&&(studio.phases.get(name)||'desktop')==='desktop'&&
      studio.network.state(name).online&&studio.network.state(view.target).online
    if(projected&&(!show||projected!==guest)){
      projected.removeAttribute('style')
      if(document.activeElement===projected&&projected!==systems.get(name))systems.get(name).focus()
      projected=null
    }
    studio.remote=null
    if(!show)return notify()
    const {x,y,w,h,parts,target}=view
    const width=guest.offsetWidth,height=guest.offsetHeight
    const scale=Math.min(w/width,h/height)
    const left=x+(w-width*scale)/2,top=y+(h-height*scale)/2
    const px=x=>(x-left)/scale,py=y=>(y-top)/scale
    const path=view.strips.map(([t,b,l,r,p,q])=>
      'M'+px(l)+' '+py(t)+'H'+px(r)+'L'+px(q)+' '+py(b)+'H'+px(p)+'Z').join(' ')
    Object.assign(guest.style,{visibility:'visible',zIndex:2,transformOrigin:'0 0',
      transform:'translate('+left+'px,'+top+'px) scale('+scale+')',clipPath:path?'path("'+path+'")':'inset(100%)',
      pointerEvents:view.blocked?'none':'auto'})
    projected=guest
    studio.remote={host:name,guest:target,left,top,scale,parts}
    notify()
  }
  addEventListener('resize',studio.project)
})()
