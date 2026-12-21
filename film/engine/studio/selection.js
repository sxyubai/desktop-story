// Selection is keyed by stable file or launcher IDs. It survives redraws and renames.
window.createSelection=(view,activate)=>{
  let ids=new Set(),anchor,lead
  view.records=new Map()
  view.items=new Map()
  const ordered=()=>[...view.records.values()]
  const selected=()=>ordered().filter(v=>ids.has(v.id))
  function paint(){
    for(const [key,node] of view.items){
      node.classList.toggle('zf-selected',ids.has(key))
      node.setAttribute('aria-selected',String(ids.has(key)))
    }
    view.selected=view.records.get(lead)||selected().at(-1)
    view.count?.(ids.size)
  }
  function set(values,focus){
    ids=new Set(values)
    lead=focus??[...ids].at(-1)
    paint()
  }
  function choose(v,event={}){
    activate()
    const id=v?.id
    if(!v){anchor=null;set([]);return}
    if(event.button===2&&ids.has(id)){lead=id;paint();return}
    if(event.shiftKey&&view.records.has(anchor)){
      const keys=[...view.records.keys()]
      const a=keys.indexOf(anchor),b=keys.indexOf(id)
      const range=keys.slice(Math.min(a,b),Math.max(a,b)+1)
      set(event.ctrlKey?[...ids,...range]:range,id)
    }else{
      anchor=id
      if(event.ctrlKey){
        if(ids.has(id))ids.delete(id)
        else ids.add(id)
        set(ids,ids.has(id)?id:null)
      }else set([id],id)
    }
  }
  function bind(item,v){
    view.items.set(v.id,item)
    view.records.set(v.id,v)
    item.onpointerdown=e=>{
      if(e.target.closest('input'))return
      activate()
      // Defer collapsing an existing selection until click, so it can be dragged.
      if(e.button===0&&ids.has(v.id)&&!e.ctrlKey&&!e.shiftKey)return
      choose(v,e)
    }
    item.onclick=e=>{
      if(!e.ctrlKey&&!e.shiftKey&&!e.target.closest('input'))choose(v)
    }
    item.onfocus=()=>{if(item.matches(':focus-visible')&&!ids.has(v.id))choose(v)}
  }
  function box(e,container){
    if(e.button!==0||e.target.closest('.zf-item,input,button,.zf-columns,.zf-group'))return
    activate()
    const old=new Set(ids)
    if(!e.ctrlKey)choose(null)
    const bounds=container.getBoundingClientRect()
    const start=[e.clientX,e.clientY],origin=e.target
    let rect
    const move=ev=>{
      if(e.pointerId!==ev.pointerId)return
      const x=Math.min(bounds.right,Math.max(bounds.left,ev.clientX))
      const y=Math.min(bounds.bottom,Math.max(bounds.top,ev.clientY))
      const left=Math.min(start[0],x),top=Math.min(start[1],y)
      const width=Math.abs(start[0]-x),height=Math.abs(start[1]-y)
      if(!rect&&width+height<5)return
      if(!rect){
        rect=document.createElement('div');rect.className='zf-marquee'
        document.body.append(rect)
        if(origin.isConnected)origin.setPointerCapture(ev.pointerId)
      }
      Object.assign(rect.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'})
      const next=new Set(e.ctrlKey?old:[])
      for(const [id,item] of view.items){
        const r=item.getBoundingClientRect()
        if(r.right<=left||r.bottom<=top||r.x>=left+width||r.y>=top+height)continue
        if(e.ctrlKey&&old.has(id))next.delete(id)
        else next.add(id)
      }
      set(next)
    }
    const cancel=event=>{
      if(event.type==='keydown'&&event.key!=='Escape')return
      if(event.type!=='pointerup')set(old)
      anchor=lead
      rect?.remove()
      if(origin.hasPointerCapture(e.pointerId))origin.releasePointerCapture(e.pointerId)
      controller.abort()
    }
    const controller=new AbortController()
    const options={capture:true,signal:controller.signal}
    addEventListener('pointermove',move,options)
    for(const type of ['pointerup','pointercancel','keydown','blur'])addEventListener(type,cancel,options)
  }
  return {bind,choose,box,selected,has:id=>ids.has(id),
    all(){activate();set(view.records.keys());anchor=[...ids][0]},
    refresh(){set([...ids].filter(id=>view.records.has(id)),ids.has(lead)?lead:null)}
  }
}

window.createIconLayout=(view,xp)=>{
  const dx=xp?86:90,dy=xp?84:90
  let positions=new Map(),auto=false,snap=true,sort='default'
  const dimensions=()=>({
    w:view.root.clientWidth||innerWidth,h:view.root.clientHeight||innerHeight-(xp?30:48)
  })
  const clamp=(v,low,high)=>Math.max(low,Math.min(v,high))
  function arrange(){
    const {w,h}=dimensions()
    const rows=Math.max(1,Math.floor((h-2)/dy)),cols=Math.max(1,Math.floor(w/dx))
    const used=[]
    function free([x,y]){
      return x>=0&&y>=0&&x+dx-8<=w&&y+dy-4<=h&&
        used.every(([a,b])=>Math.abs(a-x)>=dx-8||Math.abs(b-y)>=dy-4)
    }
    const cell=i=>[4+dx*Math.floor(i/rows),Math.min(h-dy+4,6+dy*(i%rows))]
    const records=[...view.records.values()]
    if(sort!=='default')records.sort((a,b)=>{
      if(sort==='modified')return Date.parse(b.modified||0)-Date.parse(a.modified||0)
      if(sort==='type')return String(a.name.split('.').at(-1)).localeCompare(b.name.split('.').at(-1),'zh-CN')
      return a.name.localeCompare(b.name,'zh-CN',{numeric:true})
    })
    if(!auto){
      const rank=new Map([...positions.keys()].map((id,i)=>[id,i]))
      records.sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity))
    }
    let next=0
    for(const v of records){
      const item=view.items.get(v.id)
      let point=!auto&&positions.get(v.id)
      if(point&&snap)point=cell(clamp(Math.round((point[0]-4)/dx),0,cols-1)*rows+
        clamp(Math.round((point[1]-6)/dy),0,rows-1))
      if(!point||!free(point)){
        while(next<rows*cols&&!free(cell(next)))next++
        point=cell(next++)
      }
      used.push(point)
      Object.assign(item.style,{left:point[0]+'px',top:point[1]+'px',width:(dx-8)+'px',height:(dy-4)+'px'})
    }
  }
  function place(ids,x,y){
    if(auto||!ids.length)throw Error('请先关闭自动排列')
    const elements=ids.map(id=>view.items.get(id))
    if(elements.some(v=>!v))throw Error('桌面项目已变化')
    const bounds=elements.map(el=>el.getBoundingClientRect())
    const {w,h}=dimensions()
    const r=bounds[0]
    let mx=x-r.x-r.width/2,my=y-r.y-r.height/2
    if(snap){
      mx=Math.round((x-r.width/2-4)/dx)*dx+4-r.x
      my=Math.round((y-r.height/2-6)/dy)*dy+6-r.y
    }
    mx=clamp(mx,-Math.min(...bounds.map(b=>b.left)),w-Math.max(...bounds.map(b=>b.right)))
    my=clamp(my,-Math.min(...bounds.map(b=>b.top)),h-Math.max(...bounds.map(b=>b.bottom)))
    const next=new Map()
    bounds.forEach((b,i)=>next.set(ids[i],[Math.round(b.left+mx),Math.round(b.top+my)]))
    for(const [id,el] of view.items)if(!next.has(id))next.set(id,[el.offsetLeft,el.offsetTop])
    positions=next
    arrange()
  }
  function configure(data){
    if(data.sort!==undefined){
      if(!['default','name','type','modified'].includes(data.sort))throw Error('未知图标排序方式')
      sort=data.sort;positions.clear()
    }
    if(data.auto!==undefined){auto=!!data.auto;if(auto)positions.clear()}
    if(data.snap!==undefined)snap=!!data.snap
    arrange()
  }
  function snapshot(){return {auto,snap,sort,positions:[...positions]}}
  function restore(data){
    const next=new Map(data.positions)
    if([...next].some(([id,p])=>typeof id!=='string'||!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))
      throw Error('图标位置无效')
    configure(data);positions=next;arrange()
  }
  return {arrange,place,configure,snapshot,restore,get auto(){return auto},get snap(){return snap}}
}
