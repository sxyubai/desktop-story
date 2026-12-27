// Selection is keyed by stable file or launcher IDs. It survives redraws and renames.
window.createSelection=(view,activate)=>{
  let ids=new Set(),anchor,lead
  view.records=new Map()
  view.items=new Map()
  const ordered=()=>view.order||[...view.records.values()]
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
      const keys=ordered().map(v=>v.id)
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
  function reveal(){
    const el=view.items.get(lead)
    if(!el)return
    el.focus({preventScroll:true})
    el.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  function selectResults(items){
    const keys=items.map(v=>v.id).filter(id=>view.items.has(id))
    if(!keys.length)return
    activate()
    anchor=keys[0]
    set(keys)
    reveal()
  }
  function navigate(key,event){
    const list=ordered(),here=view.items.get(lead)
    let next
    if(key==='End')next=list.at(-1)
    else if(key==='Home'||!here)next=list[0]
    else{
      // Follow the displayed rows/columns, including manually placed icons.
      const horizontal=key==='ArrowLeft'||key==='ArrowRight'
      const sign=key==='ArrowLeft'||key==='ArrowUp'?-1:1
      const origin=here.getBoundingClientRect()
      let best=Infinity
      for(const item of list){
        const r=view.items.get(item.id).getBoundingClientRect()
        const dx=r.left-origin.left,dy=r.top-origin.top
        const forward=sign*(horizontal?dx:dy)
        const side=Math.abs(horizontal?dy:dx)
        if(forward<=0||side>forward)continue
        const score=forward+side*2
        if(score<best){next=item;best=score}
      }
    }
    if(next){choose(next,{shiftKey:event.shiftKey});reveal()}
  }
  function bind(item,v){
    view.items.set(v.id,item)
    view.records.set(v.id,v)
    let deferred
    item.onpointerdown=e=>{
      if(e.target.closest('input'))return
      activate()
      // Ctrl held before pressing a selected item means copy on drag, deselect on click.
      deferred=e.button===0&&ids.has(v.id)?e.pointerId:null
      if(deferred!==null)return
      choose(v,e)
    }
    item.onclick=e=>{
      if(e.target.closest('input'))return
      if(deferred===e.pointerId)choose(v,e)
      else if(!e.ctrlKey&&!e.shiftKey)choose(v)
      deferred=null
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
        if(origin.isConnected)desktop.pointers.capture(origin,ev.pointerId)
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
      if(event.pointerId!=null&&event.pointerId!==e.pointerId)return
      if(event.type==='keydown'&&event.key!=='Escape')return
      if(event.type!=='pointerup')set(old)
      anchor=lead
      rect?.remove()
      desktop.pointers.release(origin,e.pointerId)
      controller.abort()
    }
    const controller=new AbortController()
    const options={capture:true,signal:controller.signal}
    addEventListener('pointermove',move,options)
    for(const type of ['pointerup','pointercancel','keydown','blur'])addEventListener(type,cancel,options)
  }
  return {bind,choose,box,selected,navigate,selectResults,has:id=>ids.has(id),
    all(){activate();set(view.records.keys());anchor=[...ids][0]},
    refresh(){set([...ids].filter(id=>view.records.has(id)),ids.has(lead)?lead:null)}
  }
}

window.createIconLayout=(view,xp)=>{
  const dx=xp?86:90,dy=xp?84:90
  let positions=new Map(),auto=false,snap=true,sort='default'
  const dimensions=()=>({
    w:view.root.clientWidth||innerWidth,h:view.root.offsetHeight||innerHeight-(xp?30:48)
  })
  const clamp=(v,low,high)=>Math.max(low,Math.min(v,high))
  function arrange(){
    const {w,h:height}=dimensions()
    const width=Math.max(1,Math.floor(w/dx))
    const crowded=view.records.size>width*Math.max(1,Math.floor((height-2)/dy))
    // Reserve space for a horizontal scrollbar only once the desktop fills up.
    const h=height-(crowded?16:0)
    const rows=Math.max(1,Math.floor((h-2)/dy)),cols=Math.max(width,Math.ceil(view.records.size/rows))
    const used=[]
    function free([x,y]){
      return used.every(([a,b])=>Math.abs(a-x)>=dx-8||Math.abs(b-y)>=dy-4)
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
    const points=new Map()
    // Reserve valid saved positions before finding gaps for displaced icons.
    for(const v of records){
      let point=!auto&&positions.get(v.id)
      if(point&&snap)point=cell(clamp(Math.round((point[0]-4)/dx),0,cols-1)*rows+
        clamp(Math.round((point[1]-6)/dy),0,rows-1))
      if(!point||point[0]<0||point[1]<0||point[0]+dx-8>Math.max(w,cols*dx)||point[1]+dy-4>h||!free(point))continue
      used.push(point)
      points.set(v.id,point)
    }
    let next=0
    for(const v of records){
      const item=view.items.get(v.id)
      let point=points.get(v.id)
      if(!point){
        while(!free(cell(next)))next++
        point=cell(next++)
        used.push(point)
        points.set(v.id,point)
      }
      Object.assign(item.style,{left:point[0]+'px',top:point[1]+'px',width:(dx-8)+'px',height:(dy-4)+'px'})
    }
    view.order=records.map(v=>({v,x:points.get(v.id)[0],y:points.get(v.id)[1]}))
      .sort((a,b)=>a.x-b.x||a.y-b.y).map(p=>p.v)
    view.root.classList.toggle('zf-overflow',used.some(([x])=>x+dx-8>w))
  }
  function place(ids,x,y){
    if(auto||!ids.length)throw Error('请先关闭自动排列')
    const elements=ids.map(id=>view.items.get(id))
    if(elements.some(v=>!v))throw Error('桌面项目已变化')
    const root=view.root,rect=root.getBoundingClientRect()
    x+=root.scrollLeft-rect.left
    y-=rect.top
    const bounds=elements.map(el=>({x:el.offsetLeft,y:el.offsetTop,width:el.offsetWidth,height:el.offsetHeight,
      left:el.offsetLeft,top:el.offsetTop,right:el.offsetLeft+el.offsetWidth,bottom:el.offsetTop+el.offsetHeight}))
    const w=root.scrollWidth,h=root.clientHeight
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
