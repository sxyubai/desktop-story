// Account editing happens in the manager, before opening a desktop.
// The model contains only cast and routing metadata, never message content.
window.castRelations=({el,btn,icon,avatar,caption,input,select,modal,submit,run,form,lock})=>{
  const names={wechat:'微信',qq:'QQ'}
  function row(dl,model,pc,channel){
    const account=model.accounts[channel][pc.id]
    const line=el('div','account-row'),dt=el('dt'),dd=el('dd')
    dt.append(icon('chat',16),names[channel])
    const label=account?account.id:'本地演示'
    const edit=lock(btn('account-'+channel,null,()=>editAccount(model,pc,channel),'account-edit'))
    edit.setAttribute('aria-label',names[channel]+' · '+label+' · 账号与群聊')
    edit.append(el('span','cut',label),el('b','',account?'管理':'配置'),icon('next',14))
    dd.append(edit);line.append(dt,dd);dl.append(line)
  }
  function roster(model,pc,channel,selected,group=false){
    const list=el('div','lineup account-roster')
    const fields=[]
    for(const [key,profile] of Object.entries(model.accounts[channel])){
      const own=key===pc.id
      if(own&&!group)continue
      const computer=model.computers[key],role=model.roles[computer.role]
      const label=el('label','check'),check=el('input')
      check.type='checkbox';check.name=group?'member':'peer';check.value=key
      check.checked=own||selected.includes(profile.id);check.disabled=own
      fields.push(check)
      const note=[role.name,computer.name,profile.id].join(' · ')
      const text=caption(profile.name+(own?'（当前账号）':''),note)
      text.title=note
      label.append(check,avatar(role.avatar),text)
      list.append(label)
    }
    const head=el('div','account-head')
    const count=el('span')
    head.append(el('strong','',group?'群成员':'双向联系人'),count)
    const result=()=>fields.filter(n=>n.checked).map(n=>n.value)
    const refresh=()=>{count.textContent='已选 '+result().length+' / '+fields.length}
    list.addEventListener('change',refresh);refresh()
    if(!fields.length)list.append(el('p','','其他电脑还没有配置'+names[channel]+'账号。'))
    form.append(head,list)
    return result
  }
  function identity(model,pc,title){
    const line=el('div','account-identity')
    const role=model.roles[pc.role]
    line.append(avatar(role.avatar),caption(role.name+' · '+pc.name,title))
    form.append(line)
    return line
  }
  function editAccount(model,pc,channel){
    const profile=model.accounts[channel][pc.id]
    modal(names[channel]+'账号与群聊')
    const card=identity(model,pc,profile?'虚拟账号 '+profile.id:'当前使用本地演示')
    const fields=el('div','account-fields')
    if(!profile){
      const id=input(fields,'accountId','虚拟账号编号','',true,'如 wx_01')
      id.maxLength=64;id.pattern='[A-Za-z0-9_\\-]{1,64}'
      id.title='使用字母、数字、下划线和短横线'
    }
    input(fields,'nickname','账号昵称',profile?.name||model.roles[pc.role].name)
    form.append(fields)
    if(!profile)form.append(el('p','','只用于虚拟桌面。创建后本地演示数据会单独保留。'))
    const contacts=roster(model,pc,channel,profile?.contacts||[])
    form.append(el('p','account-help','勾选后双方可以私聊。取消勾选会隐藏双方会话，重新连接可恢复原记录。'))
    if(profile){
      const head=el('div','account-head')
      const add=btn('newGroup','新建群聊',()=>editGroup(model,pc,channel),'ghost','plus')
      const enough=Object.keys(model.accounts[channel]).length>=2
      add.disabled=!enough
      head.append(el('strong','','群聊 · '+profile.groups.length),add)
      form.append(head)
      const buttons=[add]
      if(enough){
        const swap=btn('exchange','换机',()=>chooseDevice(model,pc,channel),'ghost','computer')
        card.append(swap);buttons.push(swap)
        const last=model.exchanges[channel]||[]
        if(last.includes(pc.id)){
          const back=btn('exchangeBack','换回',()=>run('previewExchange',{
            device:pc.id,channel,target:last.find(key=>key!==pc.id),undo:true
          }),'ghost','reset')
          card.append(back);buttons.push(back)
        }
      }
      for(const g of profile.groups){
        const b=btn('group-'+g.id,null,()=>editGroup(model,pc,channel,g),'account-group')
        b.append(icon('chat',18),caption(g.name,g.members.length+' 位成员'),g.managed?icon('next',16):el('small','','预设群'))
        b.disabled=!g.managed
        if(g.managed)buttons.push(b)
        form.append(b)
      }
      const hint=el('p','account-help',enough?'请先保存账号和联系人修改，再编辑群聊或换机。':'请先在另一台电脑配置同一应用的账号。')
      hint.hidden=enough;form.append(hint)
      form.oninput=()=>{
        hint.hidden=false
        for(const b of buttons)b.disabled=true
      }
    }
    submit(profile?'保存修改':'创建虚拟账号',data=>run('editAccount',{
      device:pc.id,channel,name:data.nickname,accountId:profile?.id||data.accountId,contacts:contacts()
    }))
  }
  function editGroup(model,pc,channel,group){
    modal(names[channel]+(group?'群聊设置':'新建群聊'))
    identity(model,pc,'当前账号 '+model.accounts[channel][pc.id].id)
    input(form,'groupName','群聊名称',group?.name||'')
    const members=roster(model,pc,channel,group?.members||[],true)
    form.append(el('p','account-help','至少选择两位成员。保存后统一更新群名和名单，移出的成员不再收取新消息。'))
    submit(group?'保存群聊':'创建群聊',data=>run('editGroup',{
      device:pc.id,channel,name:data.groupName,group:group?.id,members:members()
    }))
  }
  function deviceLabel(model,key){
    const pc=model.computers[key]
    return [model.roles[pc.role].name,pc.name,pc.os==='w11'?'Win11':'XP'].join(' · ')
  }
  function chooseDevice(model,pc,channel){
    modal(names[channel]+'账号换机')
    const accounts=model.accounts[channel]
    identity(model,pc,'当前账号 '+accounts[pc.id].id)
    const options=Object.keys(accounts).filter(k=>k!==pc.id)
      .sort((a,b)=>Number(model.computers[b].role===pc.role)-Number(model.computers[a].role===pc.role))
      .map(k=>[k,deviceLabel(model,k)+' · '+accounts[k].id])
    select(form,'target','选择互换账号的电脑',options[0][0],options)
    form.append(el('p','account-help','两台电脑交换各自的虚拟'+names[channel]+'账号。下一步可核对影响范围。'))
    submit('预览换机',data=>run('previewExchange',{device:pc.id,channel,target:data.target}))
  }
  function preview(model,{device,target,channel,undo,counts,token}){
    const other=model.computers[device].role!==model.computers[target].role
    const verb=undo?'换回':'交换'
    modal(verb+names[channel]+'账号')
    for(const [key,to] of [[device,target],[target,device]]){
      const account=model.accounts[channel][key],c=counts[key]
      const box=el('section','exchange-card')
      box.append(el('strong','',account.name+' · '+account.id))
      const arrow=el('div','exchange-route')
      arrow.append(el('span','',deviceLabel(model,key)),icon('arrow',17),el('span','',deviceLabel(model,to)))
      box.append(arrow,el('p','',[c.messages+' 条消息',c.drafts+' 份草稿',c.attachments+' 个附件',
        c.notices+' 条通知',...(c.queued?[c.queued+' 条待收']:[])].join(' · ')))
      form.append(box)
    }
    if(other)form.append(el('p','exchange-caution','这两台电脑属于不同角色。双方可以看到换入账号的历史消息和附件。'))
    form.append(el('p','account-help','联系人、群聊和以上记录随账号移动。已下载文件留在原机，附件可在新机重新保存。其他应用、桌面设置和拍摄副本保持原样。'))
    form.append(el('p','account-help',undo?'换回会保留换机后产生的新消息。':'可在账号管理中换回本应用最近一次交换的账号。'))
    submit('确认'+verb,()=>run('confirmExchange',{token}))
  }
  return {row,preview}
}
