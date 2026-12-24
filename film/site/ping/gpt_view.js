// Live desktop layer. Preserve the template's edit nodes and control names for existing takes.
window.createChatView=(win,studio)=>{
  const doc=win.ownerDocument,find=s=>win.querySelector(s)
  const main=find('.gpt-main'),side=find('.gpt-side'),input=find('.gpt-input')
  const compose=find('.gpt-compose'),send=find('#gpt-send')
  const body=find('.gptw-body')
  const glyphs={
    terminal:'M5 3h14q3 0 3 3v12q0 3-3 3H5q-3 0-3-3V6q0-3 3-3M6 8l4 4-4 4m7-1h4',
    flash:'M13.5 3.4c.7-.9 2.1-.3 1.9.8L14.5 9h4.9c1 0 1.4 1.1.8 1.9l-9.7 9.7c-.7.9-2 .3-1.8-.8L9.6 15H4.7c-1 0-1.4-1.1-.8-1.9Z',
    reset:'M3.4 8A8.8 8.8 0 1 1 3 15M3 3v5h5',
    external:'M11 4H6q-2 0-2 2v12q0 2 2 2h12q2 0 2-2v-5M14 3h7v7M21 3 11 13',
    enlarge:'M4 14v6h6M20 10V4h-6M20 4 4 20',
    more:'M5 12h.3m6.55 0h.3m6.55 0h.3',
    good:'M5 11v9H2v-9zm3 0 4-8q3-1 3 2v4h4q3 0 2 4l-2 6q-.5 2-3 2l-8-1z',
    gear:'M10 3h4l1 3 3 1 2-1 2 4-2 2v2l2 2-2 3-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-3 2-2v-3l-2-1 2-4 3 1 2-1zM15.5 12.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
    folder:'M2 6q0-2 2-2h6l2.5 3H20q2 0 2 2v9q0 2-2 2H4q-2 0-2-2ZM2 9h19',
    pc:'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6Q2 4 4 4M12 18v3M7 21h10',
    codex:'M4 8Q6 2 11 3q5-3 8 2 5 2 3 7 2 6-4 7-3 5-8 2-6 1-6-5-5-4 0-8ZM6 9l2 3-2 3m6 0h5',
    panel:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M9 4v16',
    new:'M11 4H7a4 4 0 0 0-4 4v9a4 4 0 0 0 4 4h9a4 4 0 0 0 4-4v-5M17 4l3 3M9 15l1-4 8-8a2.1 2.1 0 0 1 3 3l-8 8z',
    plus:'M4 12h16M12 4v16',mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4',
    voice:'M4 10v4M8 6v12M12 3v18M16 7v10M20 9v6',
    send:'M12 20V4M5 11l7-7 7 7',stop:'M6 6h12v12H6Z',
    down:'M6 9l6 6 6-6',copy:'M9 10q0-2 2-2h8q2 0 2 2v9q0 2-2 2h-8q-2 0-2-2zM5 16q-2 0-2-2V5q0-2 2-2h8q2 0 2 2',
    check:'M4 12l5 5L20 6',close:'M6 6l12 12M18 6 6 18',
    paper:'M5 5q0-2 2-2h7l5 5v11q0 2-2 2H7q-2 0-2-2zM14 3v5h5',
    clip:'M20 11l-9 9a5.6 5.6 0 0 1-8-8l9-9a4 4 0 0 1 6 6l-9 9a2.2 2.2 0 0 1-3-3l8-8',
    jump:'M12 4v16M5 13l7 7 7-7',
    prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6',
    filter:'M3 6h18M6 12h12M9 18h6',
    upload:'M12 16V3M7 8l5-5 5 5M3 14v4q0 3 3 3h12q3 0 3-3v-4',
    list:'M10 6h11M10 12h11M10 18h11M6 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M6 15a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    edit:'M15 5l4 4M4 20l5-1L21 7q1-1-1-3t-3-1L5 15z',
    photo:'M5 7l9-3q2-1 3 2l3 10q0 2-2 2L8 21q-2 0-2-2L3 9q-1-2 2-2M5 16l3-4 5 2 2-3 4 2M10 8h.1',
    branch:'M5 7v10M19 17c0-6-8-3-8-10M7 5a2 2 0 1 0-4 0 2 2 0 0 0 4 0M7 19a2 2 0 1 0-4 0 2 2 0 0 0 4 0M21 19a2 2 0 1 0-4 0 2 2 0 0 0 4 0M9 7l2-3 3 3',
    grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    box:'M4 8h10v12H4zM8 8V4h11v12h-5',
    plug:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M7 14l3-6 3 6M12 13l3-4 2 5',
    dot:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12h1m3 0h.2m3 0h1',
    infinity:'M12 12C9 8.5 7.9 7.5 5.6 7.5a4.5 4.5 0 1 0 0 9C10 16.5 14 7.5 18.4 7.5a4.5 4.5 0 1 1 0 9c-2.3 0-3.4-1-6.4-4.5'
  }
  function icon(id){
    const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
    svg.classList.add('gpt-glyph')
    const p=doc.createElementNS(svg.namespaceURI,'path')
    p.setAttribute('d',glyphs[id]);if(id==='stop')p.setAttribute('fill','currentColor')
    svg.append(p);return svg
  }
  function elem(tag,cls,text=''){
    const n=doc.createElement(tag);n.className=cls;n.textContent=text;return n
  }
  function button(id,key,label,callback){
    const b=elem('button','gpt-btn')
    b.type='button';b.title=label;b.setAttribute('aria-label',label)
    b.dataset.control='gpt.'+key;b.append(icon(id))
    b.onclick=e=>{e.stopPropagation();callback(b)}
    return b
  }
  win.classList.add('gpt-live','gpt-effort-enabled')
  const mark=elem('img','gpt-mark')
  mark.alt='';mark.src='assets/logos/openai.svg'
  find('.gptw-tl').replaceChildren(mark.cloneNode(),'ChatGPT')
  find('.gptw-tr').replaceChildren()
  const bar=elem('div','gpt-top')
  const fold=button('panel','collapse','收起侧栏',()=>win.classList.add('gpt-folded'))
  const unfold=button('panel','expand','展开侧栏',()=>win.classList.remove('gpt-folded'))
  const brand=find('.gpt-brand')
  brand.replaceChildren(mark,fold)
  find('.gpt-newchat svg').replaceWith(icon('new'))
  const model=elem('span','gpt-model-name','ChatGPT')
  model.title='切换 ChatGPT / Codex'
  model.style.cursor='pointer'
  model.onclick=e=>{e.stopPropagation();appearance(win.classList.contains('gpt-codex')?'chatgpt':'codex')}
  find('#gpt-title').style.cursor='pointer'
  find('#gpt-title').onclick=e=>{e.stopPropagation();appearance(win.classList.contains('gpt-codex')?'chatgpt':'codex')}
  find('.gptw-title').addEventListener('click',e=>{
    if(e.target.closest('button'))return
    appearance(win.classList.contains('gpt-codex')?'chatgpt':'codex')
  })
  const topIcons=elem('div','gpt-codex-controls')
  topIcons.append(icon('upload'),icon('list'))
  bar.append(unfold,button('new','quickNew','新建聊天',()=>find('.gpt-newchat').click()),model,find('#gpt-title'),icon('down'),topIcons)
  main.prepend(bar)
  const welcome=elem('div','gpt-welcome','有什么可以帮忙的？')
  compose.before(welcome)
  const footer=elem('div','gpt-legal','ChatGPT 也可能会犯错。请核查重要信息。')
  compose.after(footer)
  const plus=find('.gpt-plus')
  plus.replaceChildren(icon('plus'))
  find('.gpt-mic').replaceChildren(icon('mic'))
  const search=side.querySelector('.gpt-navitem')
  search.classList.add('gpt-find')
  search.querySelector('span').textContent='搜索聊天'
  const thread=find('#gpt-thread')
  const native=elem('div','gpt-native')
  const menuFold=button('panel','panel','切换侧栏',()=>win.classList.toggle('gpt-folded'))
  native.append(menuFold,icon('prev'),icon('next'))
  for(const menu of ['文件','编辑','视图','帮助'])native.append(elem('span','',menu))
  find('.gptw-title').append(native)
  const name=elem('span','gpt-codex-name','Codex')
  name.append(icon('down'))
  brand.append(name,icon('filter'),button('search','find','搜索聊天',()=>search.click()),icon('gear'))
  const nav=elem('div','gpt-codex-nav')
  for(const [key,label] of [['dot','dot'],['box','资料空间'],['branch','代码审查'],['plug','插件'],['grid','更多']]){
    const item=elem('div','gpt-codex-item')
    item.append(icon(key),label);nav.append(item)
  }
  find('.gpt-newchat').after(nav)
  const access=elem('span','gpt-access','完全访问')
  const engine=elem('button','gpt-engine')
  plus.after(access,engine)
  const activity=elem('div','gpt-progress')
  const duration=elem('span','')
  activity.append(icon('infinity'),'处理中',duration)
  compose.before(activity)
  const codexView=installCodexView({win,doc,body,compose,topIcons,engine,input,elem,icon,button})
  let timer=0,since=0
  const clock=()=>{
    const seconds=Math.floor((performance.now()-since)/1000)
    duration.textContent=(seconds>=60?Math.floor(seconds/60)+'分钟 ':'')+seconds%60+'秒'
  }
  const jump=button('jump','bottom','滚动到底部',()=>{thread.scrollTop=thread.scrollHeight})
  jump.classList.add('gpt-jump');jump.hidden=true;compose.before(jump)
  const position=()=>{
    const on=thread.scrollHeight-thread.clientHeight-thread.scrollTop>64
    jump.hidden=!on
    if(on)jump.style.bottom=(compose.offsetHeight+footer.offsetHeight+activity.offsetHeight+30)+'px'
  }
  thread.addEventListener('scroll',position,{passive:true})
  new ResizeObserver(position).observe(compose)
  input.setAttribute('aria-placeholder','询问任何问题')
  input.setAttribute('role','textbox')
  input.setAttribute('aria-multiline','true')
  let mode
  function appearance(value,skin){
    if(!['chatgpt','codex'].includes(value))throw Error('请选择 chatgpt 或 codex')
    const codex=value==='codex'
    win.classList.toggle('gpt-codex',codex)
    model.textContent=codex?'Codex':'ChatGPT'
    codexView.appearance(codex,skin)
    find('.gpt-newchat span').textContent=codex?'新聊天':'新建聊天'
    find('[data-prop="gpt.sec.recent"]').textContent=codex?'最近':'聊天'
    position()
  }
  // The shipped desktop opens on the Codex shell, matching the supplied
  // reference. Saved sessions can still restore ChatGPT explicitly.
  appearance('codex')
  const update=({empty,files,typing,busy})=>{
    win.classList.toggle('gpt-empty',empty)
    win.classList.toggle('gpt-busy',!!busy)
    if(busy&&!timer){since=performance.now();clock();timer=setInterval(clock,1000)}
    if(!busy&&timer){clearInterval(timer);timer=0}
    const next=busy?'stop':files||typing||(!empty&&win.matches('.gpt-codex.gpt-black'))?'send':'voice'
    if(mode!==next){
      mode=next;send.replaceChildren(icon(mode));send.dataset.mode=mode
      send.title=busy?'停止生成':mode==='send'?'发送':'语音模式（仅显示）'
      send.setAttribute('aria-label',send.title)
    }
  }
  // The original standalone page has no history service.
  if(!studio){
    search.hidden=true
    side.querySelectorAll('.gpt-side-item').forEach(n=>n.classList.add('gpt-static'))
  }
  return {update,icon,button,search,position,appearance,...codexView.actions,
    style:()=>win.classList.contains('gpt-codex')?'codex':'chatgpt',
    folded:()=>win.classList.contains('gpt-folded'),
    setFolded:on=>win.classList.toggle('gpt-folded',!!on)}
}

