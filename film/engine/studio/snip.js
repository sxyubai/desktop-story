// Capture an area of the active virtual desktop only. Store PNG bytes on its own disk.
(()=>{
  const host=desktop,fs=host.files
  let overlay,serial=0
  function start(target){
    if(overlay)return
    const previous=document.activeElement
    const glass=overlay=host.ui.node('div','sys-snip'),selection=host.ui.node('div')
    glass.dataset.control='snip.overlay'
    glass.tabIndex=-1;glass.append(selection);document.body.append(glass);glass.focus()
    function close(){
      glass.remove();overlay=null
      previous?.focus({preventScroll:true})
    }
    glass.oncontextmenu=e=>{e.preventDefault();close()}
    glass.onkeydown=e=>{e.stopPropagation();e.preventDefault();if(e.key==='Escape')close()}
    let anchor,owner
    glass.onpointercancel=e=>{if(e.pointerId===owner)close()}
    glass.onpointerdown=e=>{
      if(e.button!==0||anchor)return
      e.preventDefault()
      owner=e.pointerId
      anchor=[e.clientX,e.clientY];desktop.pointers.capture(glass,e.pointerId)
    }
    function bounds(e){
      const [a,b]=anchor,x=Math.max(0,Math.min(innerWidth,e.clientX)),y=Math.max(0,Math.min(innerHeight,e.clientY))
      return {x:Math.min(x,a),y:Math.min(y,b),width:Math.abs(x-a),height:Math.abs(y-b)}
    }
    glass.onpointermove=e=>{
      if(!anchor||e.pointerId!==owner)return
      const {x,y,width,height}=bounds(e)
      Object.assign(selection.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'})
      selection.dataset.area=Math.round(width)+' × '+Math.round(height)
    }
    glass.onpointerup=async e=>{
      if(!anchor||e.pointerId!==owner||e.button!==0)return
      const rect=bounds(e)
      close()
      if(rect.width<3||rect.height<3)return
      try{
        await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
        const bytes=Uint8Array.fromBase64(await window.studioSnip(rect))
        const dir='D:/截图'
        if(!fs.exists(dir))fs.mkdir(dir)
        let path
        do{path=dir+'/截图 '+String(++serial).padStart(3,'0')+'.png'}while(fs.exists(path))
        const file=fs.write(path,bytes)
        host.clipboard.write(host.transfer.files([file]))
        if(target?.isConnected&&target.getClientRects().length)host.drag.paste(target)
        else host.notifications.push({app:'files',verb:'reveal',title:'截图已复制',message:file.name,data:{ref:host.apps.reference(file)}})
      }catch(err){host.menu.notice(err.message)}
    }
  }
  host.snip=Object.freeze({start})
  host.apps.register('snip',{label:'截图',actions:{launch:()=>start()}})
})()
