// A clock-free pointer model for one virtual desktop. All times are milliseconds.
(()=>{
  const types=new Set(['move','down','up','click','dblclick','cancel'])
  function validate(action){
    if(!action||typeof action.id!=='string'||!action.id.trim()||!types.has(action.type))
      throw Error('无效指针编号或操作')
    if(![action.at,action.x,action.y].every(n=>Number.isFinite(n)&&n>=0))
      throw Error('指针时间和坐标必须是非负有限数')
  }
  function transition(held,{id,type}){
    if(held&&['down','click','dblclick'].includes(type))throw Error(id+' 已经按下')
    if(!held&&type==='up')throw Error(id+' 尚未按下')
  }
  globalThis.createPointerPlan=actions=>{
    if(!Array.isArray(actions)||!actions.length)throw Error('缺少指针轨迹')
    const ordered=actions.map(action=>{validate(action);return {...action}}).sort((a,b)=>a.at-b.at)
    const groups=[],held=new Set()
    for(const action of ordered){
      const {id,type,at}=action
      transition(held.has(id),action)
      if(type==='down')held.add(id)
      if(type==='up'||type==='cancel')held.delete(id)
      if(groups.at(-1)?.at!==at)groups.push({at,actions:[]})
      groups.at(-1).actions.push(action)
    }
    if(held.size)throw Error('有未释放的指针 '+[...held].join('、'))
    return groups
  }
  globalThis.createVirtualPointers=emit=>{
    const states=new Map()
    const far=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)>4
    let sequence=0
    function apply(action){
      validate(action)
      const {id,type,x,y,at,target}=action
      const p=states.get(id)||{pointerId:++sequence,at:0}
      transition(!!p.down,action)
      if(at<p.at)throw Error('指针时间倒退 '+id)
      states.set(id,p)
      function send(type,detail=0){
        emit({id,pointerId:p.pointerId,type,at,x,y,detail,buttons:p.down?1:0})
      }
      const moved=x!==p.x||y!==p.y
      Object.assign(p,{x,y,at})
      if(p.down&&far(p.down,p))p.dragged=true
      if(type==='cancel'){
        p.down=p.last=null
        send('cancel')
        states.delete(id)
        return
      }
      if(moved||type==='move')send('move')
      if(type==='move')return
      function down(){
        const last=p.last
        p.detail=last&&at-last.at<=450&&!far(last,p)&&last.target===target?2:1
        p.down={x,y,target}
        p.dragged=false
        send('down',p.detail)
      }
      function up(){
        const click=!p.dragged&&p.down.target===target
        p.down=null
        send('up',p.detail)
        p.last=null
        if(!click)return
        send('click',p.detail)
        if(p.detail===2)send('dblclick',2)
        else p.last={x,y,at,target}
      }
      if(type==='down')return down()
      if(type==='up')return up()
      if(type==='dblclick')p.last=null
      down();up()
      if(type==='dblclick'){down();up()}
    }
    function cancelAll(){
      for(const [id,p] of states)if(p.down)apply({id,at:p.at,type:'cancel',x:p.x,y:p.y})
      states.clear()
    }
    return {apply,cancelAll}
  }
})()
