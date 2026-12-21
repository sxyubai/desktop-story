// Conversation storage is independent of the stage's animation timeline.
window.installConversations=({host,story,d,thread,read,draw})=>{
  const chats=new Map()
  let current='1',sequence=0
  const side=d.querySelector('.gpt-side')
  const recent=d.createElement('div')
  recent.style.cssText='min-height:0;overflow:auto;scrollbar-width:thin'
  const rows=[...side.querySelectorAll('.gpt-side-item:not(.gpt-side-folder)')]
  rows[0].before(recent)
  function empty(title){return {title,history:[],files:[],draft:''}}
  for(const row of rows){
    chats.set(String(++sequence),empty(row.firstElementChild.textContent.trim()))
    row.remove()
  }
  function sidebar(){
    recent.replaceChildren()
    d.querySelector('#gpt-title').textContent=chats.get(current).title
    for(const [id,chat] of chats){
      const row=d.createElement('div'),label=d.createElement('span')
      row.className='gpt-side-item'+(id===current?' active':'')
      row.style.cssText='cursor:pointer;white-space:nowrap;overflow:hidden'
      row.dataset.control='gpt.chat.'+id
      label.style.cssText='overflow:hidden;text-overflow:ellipsis'
      label.textContent=chat.title
      row.append(label);recent.append(row)
      row.onclick=e=>{e.stopPropagation();select(id)}
    }
  }
  function remember(){Object.assign(chats.get(current),read())}
  function display(id){
    const chat=chats.get(id)
    if(!chat)throw Error('会话不存在')
    current=id
    draw(chat)
    story.restoreGPT({draft:chat.draft,prompts:chat.history.filter(m=>m.role==='user'&&m.text).map(m=>m.text)})
    sidebar();thread.scrollTop=thread.scrollHeight
  }
  function select(id){
    if(id===current)return
    remember();display(id)
  }
  function create(){
    remember()
    const id=String(++sequence),old=[...chats]
    chats.clear()
    chats.set(id,empty('新对话'))
    for(const entry of old)chats.set(...entry)
    display(id)
  }
  function title(value){
    if(typeof value!=='string'||!value.trim())throw Error('请输入会话标题')
    chats.get(current).title=value.trim()
    sidebar()
  }
  sidebar()
  host.gptSession={
    save(){remember();return structuredClone({current,sequence,chats:[...chats]})},
    load(data){
      chats.clear()
      for(const [id,c] of structuredClone(data.chats))chats.set(id,c)
      sequence=data.sequence
      display(data.current)
    }
  }
  return {
    create,select,title,
    suggest:value=>{if(chats.get(current).title==='新对话'&&value)title(value.slice(0,24))},
    list:()=>[...chats].map(([id,c])=>({id,title:c.title,current:current===id}))
  }
}

// Format a small, non-executable Markdown subset. Never insert script-provided HTML.
window.renderReply=(node,text)=>{
  const doc=node.ownerDocument
  function add(parent,tag,css,value){
    const el=doc.createElement(tag)
    el.style.cssText=css;el.textContent=value;parent.append(el);return el
  }
  node.replaceChildren()
  let pre
  for(const line of text.split('\n')){
    if(line.startsWith('\x60\x60\x60')){
      pre=pre?null:add(node,'pre','background:#151515;padding:14px;border-radius:10px;white-space:pre-wrap','')
      continue
    }
    if(pre){pre.append(line+'\n');continue}
    const heading=/^#{1,3} /.test(line)
    const row=add(node,'div',heading?'font-size:1.18em;font-weight:600;margin:7px 0':'min-height:1em','')
    for(const part of line.replace(/^#{1,3} /,'').replace(/^[-*] /,'•  ').split(/(\*\*[^*]+\*\*|\x60[^\x60]+\x60)/g)){
      if(part.startsWith('**')&&part.endsWith('**'))add(row,'strong','',part.slice(2,-2))
      else if(part.startsWith('\x60')&&part.length>2)add(row,'code','background:#383838;border-radius:4px;padding:2px 5px',part.slice(1,-1))
      else row.append(part)
    }
  }
}
