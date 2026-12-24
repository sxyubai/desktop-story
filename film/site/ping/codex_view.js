// Codex-only controls. All command output is inert text from the scene.
window.installCodexView=({win,doc,body,compose,topIcons,engine,input,elem,icon,button})=>{
  const welcome=elem('div','cx-welcome'),caption=elem('span','')
  welcome.append(icon('codex'),caption)
  const location=elem('div','cx-location'),project=elem('span','')
  location.append(icon('pc'),'此计算机',icon('folder'),project,icon('down'))
  compose.before(welcome,location)
  const landing=value=>{
    project.textContent=value
    caption.textContent=value?'我们应该在'+value+'中做些什么？':'我们应该做些什么？'
  }
  landing('')
  let skin='default'
  const intensity=installCodexEffort({win,doc,compose,engine,elem,icon,button})

  const pane=elem('aside','gpt-workbench')
  pane.hidden=true
  pane.setAttribute('aria-label','工作区')
  body.append(pane)
  let state=null
  const togglePane=button('panel','workspace','切换工作区',()=>workspace({open:pane.hidden}))
  topIcons.append(togglePane,icon('more'))
  function tokens(line,row){
    // Highlight comments, numbers and literals without running or inserting markup.
    for(const token of line.split(/(\/\/.*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:const|let|function|if|else|for|of|return|export|default|continue|break|true|false|new|async|await)\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$]\w*(?=\())/g)){
      if(!token)continue
      const cls=token.startsWith('//')?'comment':/^['"]/.test(token)?'str':/^\d/.test(token)?'num':
        /^(const|let|function|if|else|for|of|return|export|default|continue|break|true|false|new|async|await)$/.test(token)?'kw':
        /^[A-Za-z_$]\w*$/.test(token)?'call':''
      row.append(cls?elem('span','cx-'+cls,token):doc.createTextNode(token))
    }
  }
  const head=elem('div','cx-pane-head'),bar=elem('div','cx-tab')
  const file=elem('span',''),extension=elem('b',''),count=elem('span','cx-delta')
  const hide=button('close','workspaceClose','收起工作区',()=>workspace({open:false}))
  const expand=button('enlarge','workspaceExpand','展开或还原工作区',()=>workspace({expanded:!state.expanded}))
  const terminalTab=elem('button','','终端'),changesTab=elem('button','','更改')
  for(const [key,tab] of [['terminal',terminalTab],['changes',changesTab]]){
    tab.dataset.control='gpt.'+key
    tab.onclick=e=>{e.stopPropagation();workspace({terminalOnly:key==='terminal',hideTerminal:false})}
  }
  head.append(terminalTab,changesTab,expand,hide)
  const editor=elem('div','gpt-workbench-code'),terminal=elem('div','cx-shell')
  const closeShell=button('close','terminalClose','关闭终端',()=>workspace({hideTerminal:true,terminalOnly:false}))
  const label=elem('div','cx-prompt'),log=elem('pre','gpt-workbench-terminal')
  label.append('终端',elem('span','','PowerShell'),icon('plus'),icon('down'),closeShell)
  terminal.append(label,log)
  bar.append(icon('down'),extension,file,count)
  pane.append(head,bar,editor,terminal)
  function workspace(data={}){
    if(data===null){state=null;pane.hidden=true;win.classList.remove('gpt-has-workspace');return}
    const old=state
    state={...state,open:true,...data}
    pane.hidden=!state.open
    win.classList.toggle('gpt-has-workspace',state.open)
    togglePane.setAttribute('aria-expanded',String(state.open))
    if(pane.hidden)return
    pane.classList.toggle('cx-expanded',!!state.expanded)
    terminalTab.textContent=state.title||'终端'
    changesTab.textContent=state.tab||'更改'
    terminalTab.classList.toggle('active',!!state.terminalOnly)
    changesTab.classList.toggle('active',!state.terminalOnly)
    editor.hidden=bar.hidden=!!state.terminalOnly
    terminal.hidden=!!state.hideTerminal
    terminal.classList.toggle('only',!!state.terminalOnly)
    const filename=state.file||''
    file.textContent=filename
    extension.textContent=filename.includes('.')?filename.split('.').pop().toUpperCase():''
    const lines=(state.code||'').split('\n')
    count.textContent=state.code?'+'+(state.additions??lines.length):''
    if(!old||old.code!==state.code){
      editor.replaceChildren()
      lines.forEach((line,i)=>{
        const row=elem('div','cx-line')
        row.append(elem('span','cx-number',String(i+1)))
        tokens(line,row);editor.append(row)
      })
      editor.scrollTop=0
    }
    if(!old||old.terminal!==state.terminal||old.status!==state.status){
      log.replaceChildren()
      for(const line of [state.terminal,state.status].filter(Boolean).join('\n').split('\n')){
        log.append(elem('div',/^PS /.test(line)?'cx-ps':/^✓/.test(line)?'cx-ok':'',line))
      }
      log.scrollTop=log.scrollHeight
    }
  }
  function appearance(codex,value){
    if(value!==undefined){
      if(!['default','black'].includes(value))throw Error('未知 Codex 皮肤')
      skin=value
    }
    win.classList.toggle('gpt-black',codex&&skin==='black')
    // The effort picker remains available in both visual shells.
    input.setAttribute('aria-placeholder',codex?(skin==='black'?'随心输入':'和 Codex 一起工作'):'询问任何问题')
    togglePane.replaceChildren(icon(skin==='black'?'next':'panel'))
  }
  return {appearance,actions:{workspace,landing,effort:intensity.effort,skin:()=>skin,
    workState:()=>state?{...state}:null,
    preferences:()=>({skin,...intensity.preferences()}),
    restorePreferences:intensity.restore}}
}

