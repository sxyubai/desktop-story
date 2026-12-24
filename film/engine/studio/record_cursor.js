// A video frame has no hardware pointer. Keep left/top at the real hit point,
// including through a scaled guest. Offset only the pixels of the cursor itself.
({recording,pack})=>{
  window.__recording=recording
  const cursor=document.createElement('div')
  cursor.id='studioCursor'
  cursor.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;left:-40px;top:0;line-height:0;image-rendering:pixelated'
  const arrow='<svg width="18" height="24"><path fill="white" stroke="black" stroke-width="1.5" d="M1 1V19L6 14L10 22L13 20L9 13H16Z"/></svg>'
  // Windows' hand.ani is the optional horizontal animation, not the link pointer.
  const hand='<svg width="20" height="24" shape-rendering="crispEdges"><path fill="white" stroke="black" d="M5.5 13V2L7 .5 8.5 2V8L10 7.5 11.5 9 13 8.5 14.5 10 16 9.5 17.5 11V17L15.5 21V22.5H7.5V21L1 13.5 2 12 4 12.5 5.5 14M8.5 8V13M11.5 9V13M14.5 10V14"/></svg>'
  window.studioCursor=cursor
  document.body.append(cursor)
  const hide=document.createElement('style')
  hide.textContent='html,body,body *{cursor:none!important}'
  document.head.append(hide)
  const busy=new Map(),xp=window.studio?.xpMachines||[]
  let machine,shape,last,timer,liveTrace=false
  function paint(){
    const type=pack&&xp.includes(machine)?busy.get(machine)||shape:'native'
    if(type===last)return
    last=type
    clearTimeout(timer)
    cursor.dataset.shape=type
    cursor.style.transform=''
    const frames=pack?.[type]
    if(!frames){
      cursor.innerHTML=type==='pointer'?hand:arrow
      if(type==='pointer')cursor.style.transform='translate(-7px,0)'
      return
    }
    cursor.replaceChildren()
    const img=document.createElement('img')
    img.width=img.height=32
    cursor.append(img)
    let i=0
    function advance(){
      const [url,hx,hy,ms]=frames[i]
      cursor.style.transform='translate('+-hx+'px,'+-hy+'px)'
      cursor.dataset.frame=i
      img.src=url
      i=(i+1)%frames.length
      if(ms&&!cursor.hidden)timer=setTimeout(advance,ms)
    }
    advance()
  }
  window.studioPointerShape=(name,kind='default')=>{
    machine=name
    shape=kind==='pointer'||Object.hasOwn(pack||{},kind)?kind:'default'
    paint()
  }
  window.studioPointerBusy=(name,kind)=>{
    if(['wait','progress'].includes(kind))busy.set(name,kind)
    else busy.delete(name)
    if(machine===name)paint()
  }
  window.studioPointerCapture=on=>{
    cursor.hidden=!on
    hide.disabled=!on||liveTrace
    last=null
    paint()
  }
  studioPointerShape(window.studio?.active)
  studioPointerCapture(recording)
  // Capture the pointer separately from damage-based desktop paints. During
  // manual filming the operator still sees the native, uncaptured pointer.
  window.studioTraceCursor=(manual=false)=>{
    liveTrace=manual
    if(liveTrace)hide.disabled=true
    const icons=[], ids=new Map(), samples=[]
    const save=()=>{
      const el=cursor.firstElementChild
      if(!el)return
      const svg=el.localName==='svg'
      const src=svg?new XMLSerializer().serializeToString(el):el.src
      if(!src)return
      let icon=ids.get(src)
      if(icon===undefined){
        icon=icons.length
        ids.set(src,icon)
        icons.push({src,svg,w:parseInt(el.getAttribute('width')),h:parseInt(el.getAttribute('height'))})
      }
      const pos=new DOMMatrix(cursor.style.transform||undefined)
      const hidden=cursor.hidden||['off','shutdown','boot','restart'].includes(document.body.dataset.phase)
      const state=[parseFloat(cursor.style.left),parseFloat(cursor.style.top),hidden?-1:icon,pos.e,pos.f]
      const last=samples.at(-1)
      if(!last||state.some((v,i)=>last[i+1]!==v))samples.push([performance.timeOrigin+performance.now(),...state])
    }
    cursor.style.opacity='0'
    const observer=new MutationObserver(save)
    observer.observe(cursor,{attributes:true,childList:true,subtree:true})
    observer.observe(document.body,{attributes:true,attributeFilter:['data-phase']})
    save()
    window.studioStopCursor=async()=>{
      observer.disconnect()
      cursor.style.opacity=''
      liveTrace=false
      hide.disabled=cursor.hidden
      delete window.studioStopCursor
      for(const icon of icons){
        if(!icon.svg)continue
        const image=new Image()
        image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(icon.src)
        await image.decode()
        const canvas=document.createElement('canvas')
        const scale=manual?1:devicePixelRatio
        canvas.width=icon.w*scale
        canvas.height=icon.h*scale
        canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
        icon.src=canvas.toDataURL()
      }
      return {icons,samples}
    }
  }
  addEventListener('pointermove',e=>{
    if(e.isTrusted&&window.studio?.pointerLayer&&!studio.pointerLayer.moves)return
    if(e.isTrusted)studioPointerShape(window.studio?.active)
    cursor.style.left=e.clientX+'px';cursor.style.top=e.clientY+'px'
  },true)
}
