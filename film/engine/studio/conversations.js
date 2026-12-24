// Conversation storage is independent of the stage's animation timeline.
window.installConversations=({host,story,d,thread,read,draw})=>{
  const chats=new Map()
  let current='1',sequence=0
  const side=d.querySelector('.gpt-side')
  const view=story.chatView
  const win=d.querySelector('#gpt-window')
  const defaultUser=side.querySelector('.gpt-me-name').textContent
  let projects=[],user=defaultUser
  const recent=d.createElement('div'),project=d.createElement('div'),filter=d.createElement('input')
  recent.className='gpt-recent'
  project.className='gpt-project-list'
  filter.className='gpt-search-box';filter.placeholder='搜索聊天';filter.hidden=true
  filter.dataset.control='gpt.filter'
  filter.onclick=e=>e.stopPropagation()
  filter.oninput=()=>sidebar()
  filter.onkeydown=e=>{
    if(e.key==='Escape')hideSearch()
    if(e.key==='Enter')recent.firstElementChild?.click()
  }
  function hideSearch(){filter.value='';filter.hidden=true;sidebar()}
  view.search.onclick=e=>{
    e.stopPropagation()
    if(!filter.hidden){hideSearch();return}
    filter.hidden=false;filter.focus()
  }
  side.querySelector('.gpt-newchat').after(filter)
  side.querySelector('.gpt-side-folder').after(project)
  const rows=[...side.querySelectorAll('.gpt-side-item:not(.gpt-side-folder)')]
  rows[0].before(recent)
  function empty(title){return {title,history:[],files:[],draft:''}}
  for(const row of rows){
    chats.set(String(++sequence),empty(row.firstElementChild.textContent.trim()))
    row.remove()
  }
  function sidebar(){
    recent.replaceChildren();project.replaceChildren()
    d.querySelector('#gpt-title').textContent=chats.get(current).title
    side.querySelector('.gpt-me-name').textContent=user
    win.classList.toggle('gpt-grouped',projects.length>0)
    const grouped=projects.length>0&&win.classList.contains('gpt-black')
    const folders=new Map()
    view.landing(chats.get(current).project||side.querySelector('.gpt-side-folder').textContent.trim())
    if(grouped)for(const {name,editable} of projects){
      const group=d.createElement('section'),head=d.createElement('div')
      group.className='cx-group';head.className='cx-folder'
      head.append(view.icon('folder'),name)
      head.dataset.control='gpt.project.'+name
      const first=[...chats].find(([,c])=>c.project===name)
      if(first){
        head.style.cursor='pointer'
        head.onclick=e=>{e.stopPropagation();hideSearch();select(first[0])}
      }
      if(editable)head.append(view.icon('edit'))
      group.append(head);project.append(group);folders.set(name,group)
    }
    const q=filter.value.trim().toLowerCase()
    for(const [id,chat] of chats){
      if(q&&!chat.title.toLowerCase().includes(q)&&!(id===current?read():chat).history.some(m=>m.text?.toLowerCase().includes(q)))continue
      const row=d.createElement('div'),label=d.createElement('span')
      row.className='gpt-side-item'+(id===current?' active':'')
      if(id===current)row.dataset.current=''
      row.style.cssText='cursor:pointer;white-space:nowrap;overflow:hidden'
      row.dataset.control='gpt.chat.'+id
      label.style.cssText='overflow:hidden;text-overflow:ellipsis'
      label.textContent=chat.title
      row.append(label);recent.append(row)
      row.title=chat.title
      row.onclick=e=>{e.stopPropagation();hideSearch();select(id)}
      row.oncontextmenu=e=>{
        e.preventDefault();e.stopPropagation()
        host.menu?.open(e,[
          {id:'pin',label:'置顶',hint:'P',disabled:true},
          {id:'rename',label:'重命名',hint:'R',disabled:true},
          {id:'share',label:'分享',disabled:true},
          {id:'copy',label:'复制',disabled:true},
          {separator:true},
          {id:'unread',label:'标记为未读',hint:'U',disabled:true},
          {id:'project',label:'移至项目',disabled:true},
          {id:'section',label:'移至分区',disabled:true},
          {separator:true},
          {id:'branch',label:'分叉',disabled:true},
          {separator:true},
          {id:'window',label:'在新窗口中打开',hint:'W',disabled:true},
          {separator:true},
          {id:'archive',label:'归档',hint:'A',disabled:true},
          {id:'delete',label:'删除',run:()=>remove(id)}
        ],'gpt-chat',{el:row,event:e})
      }
      const folder=folders.get(chat.project)
      if(grouped?folder:project.childElementCount<6){
        if(grouped&&chat.title==='新对话'&&!chat.history.length&&!(id===current&&read().history.length))continue
        const copy=row.cloneNode(true)
        if(chat.status)copy.dataset.status=chat.status
        copy.dataset.control='gpt.projectChat.'+id
        copy.onclick=row.onclick;(folder||project).append(copy)
      }
    }
    for(const f of folders.values())if(f.childElementCount===1){
      const empty=d.createElement('div');empty.className='cx-empty';empty.textContent='暂无聊天';f.append(empty)
    }
  }
  // Map the active thread and optional supporting threads to real selectable project rows.
  function organize({groups,account}={}){
    if(!Array.isArray(groups)||new Set(groups.map(p=>p.name)).size!==groups.length||
       groups.some(p=>typeof p.name!=='string'||!p.name.trim()||!Array.isArray(p.chats)||
         p.chats.some(c=>!c||typeof c.title!=='string'||!c.title.trim())))throw Error('请提供项目名称与会话列表')
    const rows=groups.flatMap(p=>p.chats)
    if(rows.filter(c=>c.current).length!==(groups.length?1:0))throw Error('请指定一个当前会话')
    if(account!==undefined&&typeof account!=='string')throw Error('账号名称应为文字')
    user=account||defaultUser
    const prior=[...chats].filter(([id,c])=>id!==current&&c.project)
    for(const chat of chats.values()){delete chat.project;delete chat.status}
    projects=groups.map(({name,editable})=>({name,editable:!!editable}))
    for(const group of groups)for(const row of group.chats){
      const match=prior.find(([id,c])=>!c.project&&c.title===row.title)
      const id=row.current?current:match?.[0]||String(++sequence)
      const chat=chats.get(id)||empty(row.title)
      Object.assign(chat,{title:row.title,project:group.name,status:row.status})
      chats.set(id,chat)
    }
    sidebar()
  }
  function remember(){Object.assign(chats.get(current),read())}
  function display(id){
    const chat=chats.get(id)
    if(!chat)throw Error('会话不存在')
    current=id
    draw(chat)
    story.restoreGPT({draft:chat.draft,prompts:chat.history.filter(m=>m.role==='user'&&m.text).map(m=>m.text)})
    sidebar();thread.scrollTop=thread.scrollHeight;view.position()
  }
  function select(id){
    if(id===current)return
    remember();display(id)
  }
  function create(){
    if(!filter.hidden)hideSearch()
    const id=String(++sequence),old=[...chats]
    chats.clear()
    chats.set(id,{...empty('新对话'),project:old.find(([key])=>key===current)?.[1].project})
    for(const entry of old)chats.set(...entry)
    display(id)
  }
  function remove(id){
    if(!chats.has(id))return
    const ids=[...chats.keys()]
    if(ids.length===1){chats.set(id,empty('新对话'));display(id);return}
    const next=ids.find(key=>key!==id)
    chats.delete(id)
    if(current===id)display(next);else sidebar()
  }
  function title(value){
    if(typeof value!=='string'||!value.trim())throw Error('请输入会话标题')
    chats.get(current).title=value.trim()
    sidebar()
  }
  sidebar()
  host.gptSession={
    save(){remember();return structuredClone({current,sequence,chats:[...chats],appearance:view.style(),folded:view.folded(),
      projects,user,preferences:view.preferences()})},
    load(data){
      projects=structuredClone(data.projects||[]);user=data.user||defaultUser
      view.appearance(data.appearance||'chatgpt',data.preferences?.skin||'default');view.setFolded(data.folded)
      view.restorePreferences(data.preferences)
      filter.value='';filter.hidden=true
      chats.clear()
      for(const [id,c] of structuredClone(data.chats))chats.set(id,c)
      sequence=data.sequence
      display(data.current)
    }
  }
  return {
    create,remove,select,title,remember,organize,sidebar,
    find({id,project,title}){
      if(id!==undefined)return String(id)
      if(!project&&!title)throw Error('请指定会话编号、项目或标题')
      const found=[...chats].filter(([,c])=>(!project||c.project===project)&&(!title||c.title===title))
      if(found.length!==1)throw Error('没有找到唯一的会话')
      return found[0][0]
    },
    suggest:value=>{if(chats.get(current).title==='新对话'&&value)title(value.slice(0,24))},
    list:()=>[...chats].map(([id,c])=>({id,title:c.title,current:current===id}))
  }
}

// Format plain story text using DOM nodes. Never treat role dialogue as HTML.
window.renderReply=(node,text)=>{
  const doc=node.ownerDocument
  function add(parent,tag,value){
    const el=doc.createElement(tag)
    if(value!==undefined)el.textContent=value
    parent.append(el);return el
  }
  function inline(parent,line){
    for(const part of line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)){
      if(part.startsWith('**')&&part.endsWith('**')&&part.length>4)add(parent,'strong',part.slice(2,-2))
      else if(part.startsWith('`')&&part.length>2&&part.endsWith('`'))add(parent,'code',part.slice(1,-1))
      else parent.append(part)
    }
  }
  node.replaceChildren()
  let pre,list,paragraph
  for(const line of text.replace(/\r\n?/g,'\n').split('\n')){
    if(line.startsWith('```')){
      pre=pre?null:add(node,'pre')
      list=paragraph=null;continue
    }
    if(pre){pre.append(line+'\n');continue}
    const h=line.match(/^(#{1,3}) (.+)/),bullet=line.match(/^\s*([-*]|\d+[.)])\s+(.+)/)
    if(bullet){
      paragraph=null
      const tag=bullet[1].length===1?'ul':'ol'
      if(!list||list.localName!==tag)list=add(node,tag)
      inline(add(list,'li'),bullet[2]);continue
    }
    list=null
    if(!line.trim()){paragraph=null;continue}
    if(h){inline(add(node,'h'+(h[1].length+1)),h[2]);paragraph=null;continue}
    if(!paragraph)paragraph=add(node,'p')
    else paragraph.append('\n')
    inline(paragraph,line)
  }
}
