// Only the virtual XP desktop and its local nested editors get XP pointers.
pack=>{
  const host=desktop,docs=new Set(),origin='https://studio.xgram.invalid'
  const source=([url,x,y])=>'url("'+url+'") '+x+' '+y
  const rule=key=>source(pack[key][0])+','+key
  function attach(doc){
    if(!doc||!doc.head||docs.has(doc))return
    docs.add(doc)
    const style=doc.createElement('style')
    style.textContent=`
      html,body,#work-space,.qq-vintage,.qq-vintage button,.qq-vintage .drag-handle,.qq-vintage .qq-title-text{cursor:${rule('default')}}
      input:is([type=text],[type=search],:not([type])),textarea,[contenteditable=true],[contenteditable=plaintext-only],.qq-vintage .qq-im-chat-msg-list{cursor:${rule('text')}!important}
      .qq-vintage .qq-title-icon,.qq-vintage .qq-im-friend-info,.qq-vintage .xp-face{cursor:pointer}
      :is(.music-window,.shell-window)>i,[style*="cursor: nwse-resize"]{cursor:${rule('nwse-resize')}!important}
      html[data-xp-busy],html[data-xp-busy] body,html[data-xp-busy] body *{cursor:var(--xp-busy)!important}`
    doc.head.append(style)
    for(const frame of doc.querySelectorAll('iframe'))attach(frame.contentDocument)
    doc.addEventListener('load',e=>{if(e.target.tagName==='IFRAME')attach(e.target.contentDocument)},true)
    doc.defaultView.addEventListener('pagehide',()=>docs.delete(doc),{once:true})
  }
  attach(document)
  let pending,animation,kind
  function change(value){
    clearTimeout(pending)
    if(value===kind)return
    kind=value
    clearTimeout(animation)
    top.postMessage({studioBusy:value},origin)
    let i=0
    function tick(){
      const frames=pack[value]
      for(const doc of docs){
        const html=doc.documentElement
        if(!html)continue
        if(frames){
          html.dataset.xpBusy=value
          html.style.setProperty('--xp-busy',source(frames[i])+','+value)
        }else delete html.dataset.xpBusy
      }
      if(frames){
        animation=setTimeout(tick,frames[i][3])
        i=(i+1)%frames.length
      }
    }
    tick()
  }
  function launch(){
    if(kind==='wait')return
    change('progress')
    pending=setTimeout(()=>change(''),720)
  }
  host.xpBusy=change
  host.apps.subscribe(({id,action})=>{
    if(['launch','open','panel','login'].includes(action)&&id!=='machine')launch()
  })
  document.addEventListener('dblclick',e=>{
    if(e.target.closest('[data-control^="desktop."]'))launch()
  },true)
  addEventListener('machinephase',()=>change(''))
}
