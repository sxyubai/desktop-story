// A fictional tethered studio camera. Only mounted by a scene with proofing enabled.
// The proof monitor, camera review and exported files have independent lifetimes.
async config=>{
  const host=desktop, {node,button,symbol,panel}=host.ui, fs=host.files
  const opt=config===true?{}:config
  const ui=panel({id:'proof',label:'老许照相馆  ·  联机拍摄',shortcut:false,
    x:70,y:21,width:1136,height:621,minWidth:850,minHeight:518,
    icon:symbol('#325fc9','M4 10H13L16 6H24L27 10H36V32H4ZM20 12A9 9 0 1 0 20.1 12M20 16A5 5 0 1 1 19.9 16','')})
  const pictures=[]
  // These are four-up camera sheets. Materialize each exposure just once, at source resolution.
  for(const key of (opt.sheets||['burst','pickup'])){
    if(!/^[a-zA-Z0-9_-]+$/.test(key))throw Error('无效底片名')
    const source=new Image()
    source.src='/story/site/assets/single/'+key+'.png'
    await source.decode()
    const tile=node('canvas'),g=tile.getContext('2d')
    tile.width=Math.floor(source.naturalWidth/2);tile.height=Math.floor(source.naturalHeight/2)
    for(let k=0;k<4;k++){
      g.drawImage(source,-(k%2)*tile.width,-(k>>1)*tile.height)
      pictures.push(tile.toDataURL('image/png'))
    }
  }
  const mark=n=>String(n+1).padStart(2,'0')
  const make=(tag,cls='',text='')=>node(tag,'pr-'+cls,text)
  const btn=(key,name,fn,cls='',hint=name)=>{
    const b=button('proof.'+key,name,fn,hint);b.className='pr-'+cls;return b
  }
  function glyph(d){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox','0 0 24 24')
    const p=document.createElementNS(svg.namespaceURI,'path')
    p.setAttribute('d',d);svg.append(p);return svg
  }
  function photo(index){
    const img=make('img','image')
    img.draggable=false;img.alt='原片 '+mark(index);img.src=pictures[index];return img
  }
  const capacity=pictures.length, initial=opt.count??4
  if(!Number.isInteger(initial)||initial<1||initial>capacity)throw Error('初始张数不符')
  let s={count:initial,focus:0,picked:[0],shown:[],notice:'',draft:'',call:'',exports:[],screenLog:[]}
  const stage=make('section','review'),side=make('aside','side')
  const head=make('div','toolbar'),count=make('span','count'),plate=make('div','plate')
  const reel=make('nav','reel'),actions=make('div','actions')
  const mainshot=make('div','negative')
  function select(index){
    if(index<0||index>=s.count)return
    s.focus=index;showLocal()
  }
  const prev=btn('prev','',()=>select(s.focus-1),'step','上一张')
  const next=btn('next','',()=>select(s.focus+1),'step','下一张')
  prev.append(glyph('m15 5-7 7 7 7'));next.append(glyph('m9 5 7 7-7 7'))
  head.append(make('b','title','双人登记照'),make('span','order','订单 '+(opt.order||'0718-026')),count)
  plate.append(prev,mainshot,next)
  const choose=btn('all','全选',()=>{
    s.picked=s.picked.length===s.count?[]:Array.from({length:s.count},(_,i)=>i)
    showLocal()
  },'neutral')
  const pickedCount=make('span','picked')
  function toggle(i){
    if(s.picked.includes(i))s.picked=s.picked.filter(n=>n!==i)
    else s.picked.push(i)
    showLocal()
  }
  const send=btn('send','送到选片屏',()=>{
    if(!s.picked.length)return
    s.shown=[...s.picked].sort((a,b)=>a-b)
    s.picked=[];s.notice='';s.call=''
    project();showLocal()
  },'primary')
  const save=btn('save','导出原片',()=>{
    let path,serial=0
    const stem=fs.desktop+'\\'+(opt.order||'0718-026')+'_'+mark(s.focus)
    do{path=stem+(serial?' ('+serial+')':'')+'.png';serial++}while(fs.exists(path))
    const file=fs.write(path,Uint8Array.fromBase64(pictures[s.focus].split(',')[1]))
    s.exports.push({path:file.path,index:s.focus})
    confirmation.textContent='已导出到桌面  ·  '+file.name
    confirmation.hidden=false
    clearTimeout(timer);timer=setTimeout(()=>confirmation.hidden=true,3500)
  },'neutral','将当前原片导出到桌面')
  const confirmation=make('div','confirmation');confirmation.hidden=true
  let timer
  save.prepend(glyph('M12 3v12m-5-5 5 5 5-5M5 14H3v6h18v-6h-2'))
  send.prepend(glyph('M3 4h18v13H3zM8 21h8m-4-4v4'))
  actions.append(choose,pickedCount,save,send)
  stage.append(head,plate,reel,actions,confirmation)
  const label=make('div','monitor-title'),screen=make('div','screen'),call=make('div','call')
  const status=make('span','status')
  label.append(make('b','room',(opt.room||'02 号棚')+'  ·  顾客屏'),status)
  const handles=make('div','message-top')
  const draft=make('textarea','draft')
  draft.dataset.control='proof.draft';draft.maxLength=68
  draft.placeholder='输入给顾客的拍摄提示';draft.spellcheck=false
  draft.oninput=()=>{s.draft=draft.value;display.disabled=!s.draft.trim()}
  function shortcut(text){
    draft.value=text
    draft.dispatchEvent(new Event('input'));draft.focus()
  }
  const display=btn('show','显示提示',()=>{
    if(!s.draft.trim())return
    s.notice=s.draft.trim();s.call='';project()
  },'neutral')
  const hide=btn('hide','返回选片',()=>{s.notice='';project()},'link')
  handles.append(make('b','subtitle','补拍提示'),hide)
  const controls=make('div','prompts')
  controls.append(btn('pose','请保持姿势',()=>shortcut('请保持姿势。'),'link'),display)
  const shutter=btn('shoot','拍摄',()=>{
    if(s.count>=capacity)return
    s.focus=s.count++;s.picked=[];s.call='';showLocal();showRemote()
  },'shutter')
  shutter.prepend(glyph('M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0'))
  side.append(label,screen,call,handles,draft,controls,shutter)
  ui.body.classList.add('proof-console');ui.body.append(stage,side)
  function showLocal(){
    prev.disabled=s.focus===0;next.disabled=s.focus===s.count-1
    count.textContent='原片   '+mark(s.focus)+' / '+String(s.count).padStart(2,'0')
    if(mainshot.dataset.index!==String(s.focus)){
      mainshot.dataset.index=s.focus
      mainshot.replaceChildren(photo(s.focus))
    }
    if(reel.children.length!==s.count){
      reel.replaceChildren()
      for(let i=0;i<s.count;i++){
        const slot=make('div','slot')
        const b=btn('photo'+i,'',()=>select(i),'thumb','查看第 '+(i+1)+' 张')
        b.append(photo(i),make('small','no',mark(i)))
        const pick=btn('tick'+i,'',()=>toggle(i),'tick','勾选第 '+(i+1)+' 张')
        pick.append(glyph('m5 12 4 4L19 6'))
        slot.append(b,pick);reel.append(slot)
      }
    }
    for(const [i,slot] of Array.from(reel.children).entries()){
      slot.firstChild.setAttribute('aria-current',i===s.focus)
      slot.lastChild.setAttribute('aria-pressed',s.picked.includes(i))
    }
    choose.textContent=s.picked.length===s.count?'取消全选':'全选'
    choose.title=choose.textContent
    pickedCount.textContent='已选 '+s.picked.length+' 张'
    send.disabled=!s.picked.length
    shutter.disabled=s.count>=capacity
  }
  function showRemote(){
    call.textContent=s.call
    call.classList.toggle('active',!!s.call)
    status.textContent=s.notice?'提示中':s.shown.length?'已送 '+s.shown.length+' 张':'在线'
    hide.disabled=!s.notice
    screen.replaceChildren()
    screen.classList.toggle('multi',!s.notice&&s.shown.length>1)
    if(s.notice)screen.append(make('p','notice',s.notice))
    else if(!s.shown.length)screen.append(make('p','idle','等待选片'))
    else for(const index of s.shown)screen.append(photo(index))
  }
  function project(){
    s.screenLog.push({images:s.notice?[]:[...s.shown],text:s.notice})
    showRemote()
  }
  function state(){return structuredClone(s)}
  function load(data){
    s=structuredClone(data);draft.value=s.draft;display.disabled=!s.draft.trim()
    confirmation.hidden=true;showLocal();showRemote()
  }
  function ring({text}={}){
    s.call=text||'顾客想看全部 '+s.count+' 张'
    showRemote()
  }
  ui.root.addEventListener('keydown',e=>{
    if(e.target===draft||e.ctrlKey||e.altKey||e.metaKey)return
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();select(s.focus+(e.key==='ArrowLeft'?-1:1))}
  })
  host.session.register('proof',{save:state,load})
  host.apps.register('proof',{label:'联机拍摄',actions:{launch:ui.launch,open:ui.launch,state,ring}})
  load(s)
}
