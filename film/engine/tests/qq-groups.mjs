import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const engineDir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const coreSource=readFileSync(path.join(engineDir,'core/qq.js'),'utf8')
const routerSource=readFileSync(path.join(engineDir,'studio/qq_router.js'),'utf8')
const studioSource=readFileSync(path.join(engineDir,'studio/qq.js'),'utf8')
const plain=value=>structuredClone(value)

const coreContext={window:{},structuredClone}
vm.createContext(coreContext)
vm.runInContext(coreSource,coreContext,{filename:'film/engine/core/qq.js'})
const createQQMailbox=coreContext.window.createQQMailbox

function directMailbox(profile,clock=()=> '12:00'){
  const sent=[]
  const mailbox=createQQMailbox({
    profile,
    clock,
    sendPacket:packet=>sent.push(plain(packet)),
    changed:()=>{}
  })
  return {mailbox,sent}
}

function makeRouter(profiles,systems){
  let onMessage=null
  const context={
    profiles,
    systems,
    URL,
    structuredClone,
    addEventListener(type,handler){
      if(type==='message')onMessage=handler
    }
  }
  vm.createContext(context)
  const register=vm.runInContext('('+routerSource+'\n)',context,{filename:'film/engine/studio/qq_router.js'})
  register(profiles)
  if(typeof onMessage!=='function')throw Error('路由未注册 message 监听')
  return {dispatch:event=>onMessage(event)}
}

function makeNetwork(options){
  const profiles=options.profiles
  const clocks=options.clocks||{}
  const sources=options.sources||{}
  const systems=new Map()
  const endpoints=new Map()
  const router=makeRouter(profiles,systems)
  const entries={}
  for(const [os,profile] of Object.entries(profiles)){
    const src=sources[os]??`https://${os}.qq.test/qq.html`
    const frame={src}
    const ep={
      os,
      id:profile.id,
      profile,
      src,
      origin:new URL(src).origin,
      visible:false,
      sent:[],
      deliveries:[],
      received:[],
      paints:[],
      mailbox:null,
      frame
    }
    frame.contentWindow={
      postMessage(data,origin){
        ep.deliveries.push({data:plain(data),origin})
        if(data?.qqReceive){
          ep.received.push(plain(data.qqReceive))
          ep.mailbox.receive(data.qqReceive,ep.visible)
        }
      }
    }
    systems.set(os,frame)
    entries[os]=ep
  }
  for(const ep of Object.values(entries)){
    ep.mailbox=createQQMailbox({
      profile:ep.profile,
      clock:clocks[ep.os]??(()=> '12:00'),
      sendPacket:packet=>{
        ep.sent.push(plain(packet))
        router.dispatch({
          data:{qqSend:packet},
          source:ep.frame.contentWindow,
          origin:ep.origin
        })
      },
      changed:snapshot=>ep.paints.push(plain(snapshot))
    })
    endpoints.set(ep.id,ep)
  }
  function dispatchFrom(id,packet,{origin=endpoints.get(id).origin,source=endpoints.get(id).frame.contentWindow}={}){
    router.dispatch({data:{qqSend:packet},source,origin})
  }
  return {systems,endpoints,router,dispatchFrom,byId:id=>endpoints.get(id)}
}

function makeRawRouter(profiles){
  const systems=new Map()
  const frames={}
  const deliveries=[]
  for(const os of Object.keys(profiles)){
    const src=`https://${os}.qq.test/qq.html`
    const frame={src}
    frame.contentWindow={
      postMessage(data,origin){
        deliveries.push({to:os,data:plain(data),origin})
      }
    }
    frames[os]=frame
    systems.set(os,frame)
  }
  const router=makeRouter(profiles,systems)
  return {
    frames,
    systems,
    deliveries,
    reset(){deliveries.length=0},
    send(os,packet,{origin=new URL(frames[os].src).origin,source=frames[os].contentWindow}={}){
      router.dispatch({data:{qqSend:packet},source,origin})
    }
  }
}

const member=(id,name)=>({id,name})
const familyMembers=[member('man','许满'),member('dad','爸爸'),member('mom','妈妈')]
const familyGroup={id:'family',name:'家人',members:familyMembers}
const workGroup={id:'work',name:'同事',members:familyMembers}

let passed=0
function test(name,fn){
  fn()
  passed++
  console.log('ok - '+name)
}

test('群配置校验、默认会话与旧私聊数据形状',()=>{
  const onlyGroups={id:'man',name:'许满',groups:[{...familyGroup,messages:[
    {at:0,from:'dad',text:'历史消息',uid:'h0'},
    {at:9,from:'mom',text:'未来消息',uid:'h1'}
  ]}]}
  const onlyMailbox=directMailbox(onlyGroups).mailbox
  // No group message may enter through the private-message fallback.
  for(const from of ['family',undefined]){
    assert.throws(()=>onlyMailbox.receive({from,to:'man',uid:'bad',text:'错误私聊'},false))
  }
  const snap=onlyMailbox.snapshot()
  assert.equal(snap.selected,'family')
  assert.equal(snap.dialogs.length,1)
  const dialog=snap.dialogs[0]
  assert.equal(dialog.id,'family')
  assert.equal(dialog.kind,'group')
  assert.equal(dialog.name,'家人')
  assert.deepEqual(dialog.members,familyMembers)
  assert.deepEqual(dialog.messages.map(m=>m.text),['历史消息'])
  assert.equal(dialog.messages[0].at,0)
  assert.equal(dialog.draft,'')
  assert.equal(dialog.unread,0)

  const legacy={id:'man',name:'许满',contacts:[
    {id:'dad',name:'爸爸',messages:[{at:0,from:'dad',text:'旧历史',uid:'old',mine:false}]}
  ]}
  const oldMailbox=directMailbox(legacy).mailbox
  const oldSnap=oldMailbox.snapshot()
  assert.equal(oldSnap.selected,'dad')
  assert.equal(oldSnap.dialogs.length,1)
  assert.deepEqual(Object.keys(oldSnap.dialogs[0]).sort(),['draft','id','messages','name','unread'])
  assert.equal(oldSnap.dialogs[0].kind,undefined)
  assert.equal(oldSnap.dialogs[0].messages[0].text,'旧历史')

  const mixed={id:'man',name:'许满',contacts:[{id:'dad',name:'爸爸'}],groups:[familyGroup,workGroup]}
  const mix=directMailbox(mixed).mailbox
  const mixSnap=mix.snapshot()
  assert.equal(mixSnap.selected,'dad')
  assert.deepEqual(mixSnap.dialogs.map(d=>d.id),['dad','family','work'])
  assert.equal(mixSnap.dialogs.filter(d=>d.kind==='group').length,2)

  const badProfiles=[
    {id:'man',name:'许满',contacts:[],groups:[]},
    {id:'man',name:'许满',groups:[{...familyGroup,id:'man'}]},
    {id:'man',name:'许满',contacts:[{id:'dad',name:'爸爸'}],groups:[{...familyGroup,id:'dad'}]},
    {id:'man',name:'许满',groups:[familyGroup,{...workGroup,id:'family'}]},
    {id:'man',name:'许满',groups:[{...familyGroup,members:[member('man','许满'),member('man','管理员'),member('dad','爸爸')]}]},
    {id:'man',name:'许满',groups:[{...familyGroup,members:[member('dad','爸爸'),member('mom','妈妈')]}]},
    {id:'man',name:'许满',groups:[{...familyGroup,members:[member('man','许满'),member('dad','')]}]},
    {id:'man',name:'许满',groups:[{...familyGroup,members:[member('man','许满'),member('dad','爸爸'),member('__proto__','坏')]}]}
  ]
  for(const profile of badProfiles){
    assert.throws(()=>directMailbox(profile),/QQ/)
    assert.throws(()=>makeRouter({xp:profile},new Map()),/QQ/)
  }
  assert.doesNotThrow(()=>directMailbox({id:'man',name:'许满',groups:[familyGroup]}))
  assert.doesNotThrow(()=>makeRouter({xp:{id:'man',name:'许满',groups:[familyGroup]}},new Map()))
})

test('双向群聊：非好友成员、真实发件人、本地时钟、发送端只显示一次',()=>{
  const profiles={
    xp:{id:'man',name:'许满',groups:[familyGroup]},
    w11:{id:'dad',name:'爸爸',groups:[familyGroup]}
  }
  const net=makeNetwork({
    profiles,
    clocks:{xp:()=> '08:01',w11:()=> '20:02'}
  })
  const man=net.byId('man'),dad=net.byId('dad')
  assert.equal(man.profile.contacts,undefined)
  assert.equal(dad.profile.contacts,undefined)
  assert.equal(man.mailbox.snapshot().selected,'family')
  assert.equal(man.mailbox.snapshot().dialogs[0].kind,'group')

  const uid=man.mailbox.send('  晚饭吃了吗  ')
  assert.equal(uid,'man-1')
  assert.equal(man.sent.length,1)
  assert.deepEqual(man.sent[0],{from:'man',to:'family',text:'晚饭吃了吗',uid:'man-1',groupId:'family'})
  assert.deepEqual(Object.keys(man.sent[0]).sort(),['from','groupId','text','to','uid'])
  assert.equal(man.deliveries.length,0)
  assert.equal(dad.deliveries.length,1)
  assert.equal(dad.deliveries[0].origin,dad.origin)
  assert.deepEqual(dad.received[0],man.sent[0])

  const manSnap=man.mailbox.snapshot(),dadSnap=dad.mailbox.snapshot()
  assert.equal(manSnap.dialogs[0].messages.length,1)
  assert.equal(dadSnap.dialogs[0].messages.length,1)
  const manMsg=manSnap.dialogs[0].messages[0]
  const dadMsg=dadSnap.dialogs[0].messages[0]
  assert.equal(manMsg.from,'man')
  assert.equal(manMsg.to,'family')
  assert.equal(manMsg.groupId,'family')
  assert.equal(manMsg.mine,true)
  assert.equal(manMsg.time,'08:01')
  assert.equal(dadMsg.from,'man')
  assert.equal(dadMsg.to,'family')
  assert.equal(dadMsg.groupId,'family')
  assert.equal(dadMsg.mine,false)
  assert.equal(dadMsg.time,'20:02')
  assert.equal(manSnap.dialogs[0].unread,0)
  assert.equal(dadSnap.dialogs[0].unread,1)

  dad.mailbox.select('family')
  dad.visible=true
  man.visible=true
  const replyUid=dad.mailbox.send('吃了')
  assert.equal(replyUid,'dad-1')
  assert.equal(dad.sent.length,1)
  assert.deepEqual(dad.sent[0],{from:'dad',to:'family',text:'吃了',uid:'dad-1',groupId:'family'})
  assert.equal(dad.mailbox.snapshot().dialogs[0].messages.length,2)
  assert.equal(man.mailbox.snapshot().dialogs[0].messages.length,2)
  assert.equal(man.mailbox.snapshot().dialogs[0].unread,0)
  assert.equal(dad.mailbox.snapshot().dialogs[0].unread,0)
  const manReply=man.mailbox.snapshot().dialogs[0].messages[1]
  const dadReply=dad.mailbox.snapshot().dialogs[0].messages[1]
  assert.equal(manReply.from,'dad')
  assert.equal(manReply.mine,false)
  assert.equal(manReply.time,'08:01')
  assert.equal(dadReply.from,'dad')
  assert.equal(dadReply.mine,true)
  assert.equal(dadReply.time,'20:02')
  assert.equal(man.deliveries.length,1)
  assert.equal(dad.deliveries.length,1)
})

test('离线入队、上线顺序补收、已读/未读与草稿隔离',()=>{
  const profiles={
    xp:{id:'man',name:'许满',contacts:[{id:'dad',name:'爸爸'}],groups:[familyGroup,workGroup]},
    w11:{id:'dad',name:'爸爸',contacts:[{id:'man',name:'许满'}],groups:[familyGroup,workGroup]}
  }
  const net=makeNetwork({profiles,clocks:{xp:()=> '09:00',w11:()=> '21:00'}})
  const man=net.byId('man'),dad=net.byId('dad')

  man.mailbox.select('family')
  man.mailbox.draft('家人草稿')
  man.mailbox.select('work')
  man.mailbox.draft('工作草稿')
  man.mailbox.select('dad')
  man.mailbox.draft('私聊草稿')
  const drafts=Object.fromEntries(man.mailbox.snapshot().dialogs.map(d=>[d.id,d.draft]))
  assert.deepEqual(drafts,{dad:'私聊草稿',family:'家人草稿',work:'工作草稿'})
  man.mailbox.select('family')
  assert.equal(man.mailbox.snapshot().dialogs.find(d=>d.id==='work').draft,'工作草稿')
  assert.equal(man.mailbox.snapshot().dialogs.find(d=>d.id==='dad').draft,'私聊草稿')
  for(const id of ['dad','family','work']){
    man.mailbox.select(id)
    man.mailbox.draft('')
  }
  const local=directMailbox(profiles.xp)
  local.mailbox.select('family')
  local.mailbox.draft('群默认草稿')
  local.mailbox.send()
  assert.equal(local.sent[0].text,'群默认草稿')
  assert.equal(local.sent[0].groupId,'family')
  assert.equal(local.mailbox.snapshot().dialogs.find(d=>d.id==='family').draft,'')

  dad.mailbox.setOnline(false,false)
  man.mailbox.select('family')
  man.mailbox.send('离线一')
  man.mailbox.send('离线二')
  man.mailbox.select('work')
  man.mailbox.send('工作离线')
  const offline=dad.mailbox.snapshot()
  assert.equal(offline.pending,3)
  assert.equal(offline.dialogs.every(d=>d.messages.length===0),true)
  assert.equal(offline.dialogs.every(d=>d.unread===0),true)

  const firstFamilyPacket=plain(man.sent.find(p=>p.text==='离线一'))
  net.dispatchFrom('man',firstFamilyPacket)
  net.dispatchFrom('man',firstFamilyPacket)
  assert.equal(dad.mailbox.snapshot().pending,3)

  dad.mailbox.setOnline(true,false)
  const online=dad.mailbox.snapshot()
  assert.equal(online.pending,0)
  const family=online.dialogs.find(d=>d.id==='family')
  const work=online.dialogs.find(d=>d.id==='work')
  assert.deepEqual(family.messages.map(m=>m.text),['离线一','离线二'])
  assert.deepEqual(work.messages.map(m=>m.text),['工作离线'])
  assert.equal(family.messages[0].time,'21:00')
  assert.equal(family.messages[0].at<family.messages[1].at,true)
  assert.equal(family.unread,2)
  assert.equal(work.unread,1)

  dad.mailbox.select('family')
  assert.equal(dad.mailbox.snapshot().dialogs.find(d=>d.id==='family').unread,0)
  dad.visible=true
  man.mailbox.select('family')
  man.mailbox.send('当前可见')
  assert.equal(dad.mailbox.snapshot().dialogs.find(d=>d.id==='family').unread,0)
  assert.equal(dad.mailbox.snapshot().dialogs.find(d=>d.id==='family').messages.length,3)

  man.mailbox.select('work')
  man.mailbox.send('后台消息')
  assert.equal(dad.mailbox.snapshot().dialogs.find(d=>d.id==='work').unread,2)
  dad.mailbox.select('work')
  assert.equal(dad.mailbox.snapshot().dialogs.find(d=>d.id==='work').unread,0)

  dad.mailbox.select('family')
  dad.visible=false
  man.mailbox.select('family')
  man.mailbox.send('后台家人')
  assert.equal(dad.mailbox.snapshot().dialogs.find(d=>d.id==='family').unread,1)
  dad.mailbox.read()
  assert.equal(dad.mailbox.snapshot().dialogs.find(d=>d.id==='family').unread,0)
})

test('重复包与跨会话相同 uid 去重',()=>{
  const profile={id:'man',name:'许满',contacts:[{id:'dad',name:'爸爸'}],groups:[familyGroup,workGroup]}
  const {mailbox}=directMailbox(profile)
  const receiveGroup=(from,uid,text='消息',groupId='family',to=groupId)=>
    mailbox.receive({from,to,uid,text,groupId},false)

  assert.equal(receiveGroup('dad','same-uid','群里第一句'),true)
  assert.equal(receiveGroup('dad','same-uid','重复'),false)
  assert.equal(receiveGroup('dad','same-uid','另一个群', 'work','work'),true)
  assert.equal(mailbox.receive({from:'dad',to:'man',uid:'same-uid',text:'私聊'},false),true)
  assert.equal(mailbox.receive({from:'dad',to:'man',uid:'same-uid',text:'私聊重复'},false),false)
  assert.equal(receiveGroup('mom','same-uid','同群不同发送者'),true)
  let snap=mailbox.snapshot()
  assert.deepEqual(snap.dialogs.find(d=>d.id==='family').messages.map(m=>m.text),['群里第一句','同群不同发送者'])
  assert.deepEqual(snap.dialogs.find(d=>d.id==='work').messages.map(m=>m.text),['另一个群'])
  assert.deepEqual(snap.dialogs.find(d=>d.id==='dad').messages.map(m=>m.text),['私聊'])

  assert.throws(()=>receiveGroup('dad','bad-uid','   '),/无效 QQ 消息/)
  assert.throws(()=>receiveGroup('stranger','bad-uid','非成员'),/无效 QQ 群成员/)
  assert.throws(()=>receiveGroup('dad','bad-uid','未知群','missing','missing'),/未知 QQ 群/)
  assert.equal(receiveGroup('dad','bad-uid','非法包不占用去重键'),true)

  mailbox.setOnline(false,false)
  assert.equal(receiveGroup('dad','offline-uid','离线重复'),true)
  assert.equal(receiveGroup('dad','offline-uid','离线重复2'),false)
  assert.equal(mailbox.snapshot().pending,1)
  mailbox.setOnline(true,false)
  snap=mailbox.snapshot()
  assert.equal(snap.pending,0)
  assert.equal(snap.dialogs.find(d=>d.id==='family').messages.filter(m=>m.uid==='offline-uid').length,1)
})

test('路由校验成员表、未配置群、伪造来源/发件人、未知群与空文本',()=>{
  const validProfiles={
    xp:{id:'man',name:'许满',groups:[familyGroup]},
    w11:{id:'dad',name:'爸爸',groups:[familyGroup]}
  }
  const raw=makeRawRouter(validProfiles)
  const packet=(overrides={})=>({from:'man',to:'family',text:'你好',uid:'u1',groupId:'family',...overrides})
  raw.send('xp',packet())
  assert.equal(raw.deliveries.length,1)
  assert.equal(raw.deliveries[0].to,'w11')
  assert.deepEqual(raw.deliveries[0].data,{qqReceive:packet()})
  assert.equal(raw.deliveries[0].origin,'https://w11.qq.test')

  raw.reset()
  raw.send('xp',packet({from:'dad'}))
  assert.equal(raw.deliveries.length,0)
  raw.send('xp',packet(),{origin:'https://evil.qq.test'})
  assert.equal(raw.deliveries.length,0)
  raw.send('xp',packet(),{source:{}})
  assert.equal(raw.deliveries.length,0)
  raw.send('xp',packet({groupId:'unknown',to:'unknown'}))
  assert.equal(raw.deliveries.length,0)
  raw.send('xp',packet({to:'dad'}))
  assert.equal(raw.deliveries.length,0)
  raw.send('xp',packet({text:'   '}))
  assert.equal(raw.deliveries.length,0)
  raw.send('xp',packet({text:123}))
  assert.equal(raw.deliveries.length,0)
  raw.send('xp',packet({uid:''}))
  assert.equal(raw.deliveries.length,0)
  raw.send('xp',{from:'man',to:'family',text:'缺群',uid:'u2'})
  assert.equal(raw.deliveries.length,0)
  raw.send('xp',packet({uid:'u1'}))
  assert.equal(raw.deliveries.length,1)

  raw.reset()
  const saved=raw.systems.get('w11')
  raw.systems.delete('w11')
  raw.send('xp',packet())
  assert.equal(raw.deliveries.length,0)
  raw.systems.set('w11',saved)

  const noGroup={xp:{id:'man',name:'许满',groups:[familyGroup]},w11:{id:'dad',name:'爸爸',groups:[workGroup]}}
  const rawNoGroup=makeRawRouter(noGroup)
  rawNoGroup.send('xp',packet())
  assert.equal(rawNoGroup.deliveries.length,0)

  const asymmetricMembers={
    xp:{id:'man',name:'许满',groups:[familyGroup]},
    w11:{id:'dad',name:'爸爸',groups:[{...familyGroup,members:[member('dad','爸爸'),member('mom','妈妈')]}]}
  }
  const rawAsym=makeRawRouter(asymmetricMembers)
  rawAsym.send('xp',packet())
  assert.equal(rawAsym.deliveries.length,0)
})

test('旧私聊兼容：不收群包格式、不增加会话、原私聊去重',()=>{
  const profiles={
    xp:{id:'man',name:'许满',contacts:[{id:'dad',name:'爸爸',messages:[{at:0,from:'dad',text:'旧历史',uid:'h'}]}]},
    w11:{id:'dad',name:'爸爸',contacts:[{id:'man',name:'许满'}]}
  }
  const net=makeNetwork({profiles})
  const man=net.byId('man'),dad=net.byId('dad')
  const manSnap=man.mailbox.snapshot()
  assert.equal(manSnap.selected,'dad')
  assert.equal(manSnap.dialogs.length,1)
  assert.deepEqual(Object.keys(manSnap.dialogs[0]).sort(),['draft','id','messages','name','unread'])
  assert.equal(manSnap.dialogs[0].messages[0].text,'旧历史')

  const uid=man.mailbox.send('私聊你好')
  assert.equal(uid,'man-1')
  assert.deepEqual(man.sent[0],{from:'man',to:'dad',text:'私聊你好',uid:'man-1'})
  assert.equal('groupId' in man.sent[0],false)
  assert.deepEqual(Object.keys(man.sent[0]).sort(),['from','text','to','uid'])
  assert.equal(dad.deliveries.length,1)
  assert.deepEqual(dad.received[0],man.sent[0])
  assert.equal(dad.mailbox.snapshot().dialogs.length,1)
  assert.equal(dad.mailbox.snapshot().dialogs[0].messages.at(-1).from,'man')
  assert.equal(man.mailbox.snapshot().dialogs[0].messages.length,2)
  assert.equal(dad.mailbox.snapshot().dialogs[0].messages.length,1)

  net.dispatchFrom('man',man.sent[0])
  assert.equal(dad.mailbox.snapshot().dialogs[0].messages.length,1)
  dad.mailbox.send('私聊回复')
  const manMessages=man.mailbox.snapshot().dialogs[0].messages
  assert.equal(manMessages.length,3)
  assert.equal(manMessages[0].text,'旧历史')
  assert.deepEqual(manMessages.slice(-2).map(m=>[m.from,m.text,m.mine]),[
    ['man','私聊你好',true],
    ['dad','私聊回复',false]
  ])
})

test('Studio incoming 显式 groupId 与安装入口收发',()=>{
  const handlers=[]
  const posted=[]
  const context={
    structuredClone,
    parent:{postMessage(message,origin){posted.push({message:plain(message),origin})}},
    addEventListener(type,handler){
      if(type==='message')handlers.push(handler)
    }
  }
  vm.createContext(context)
  vm.runInContext('globalThis.window=globalThis',context)
  vm.runInContext(coreSource+'\n'+studioSource,context,{filename:'film/engine/studio/qq.js'})
  const installQQ=vm.runInContext('installQQ',context)
  const profile={
    id:'man',
    name:'许满',
    contacts:[{id:'dad',name:'爸爸'}],
    groups:[familyGroup]
  }
  const story={
    painted:[],
    mailbox:null,
    qqDefaults:{seconds:false},
    paintQQ(snapshot){this.painted.push(plain(snapshot))},
    connectQQ(mailbox){this.mailbox=mailbox}
  }
  const host={qqProfile:profile}
  let launched=0
  const api=installQQ(host,story,()=>{launched++})
  assert.equal(api.state().selected,'dad')

  assert.equal(api.incoming({from:'dad',text:'私聊来信',uid:'p1'}),true)
  let snap=api.state()
  assert.equal(snap.dialogs.find(d=>d.id==='dad').messages.at(-1).to,'man')
  assert.equal('groupId' in snap.dialogs.find(d=>d.id==='dad').messages.at(-1),false)

  api.open({id:'family'})
  assert.equal(launched,1)
  assert.equal(api.state().selected,'family')
  assert.equal(api.incoming({from:'mom',text:'群聊来信',groupId:'family'}),true)
  snap=api.state()
  const family=snap.dialogs.find(d=>d.id==='family')
  assert.equal(family.messages.at(-1).from,'mom')
  assert.equal(family.messages.at(-1).to,'family')
  assert.equal(family.messages.at(-1).groupId,'family')
  assert.equal(family.messages.at(-1).uid,'script-1')
  assert.equal(family.messages.at(-1).mine,false)
  assert.equal(story.painted.length>0,true)

  api.draft({text:'准备发送'})
  assert.equal(api.state().dialogs.find(d=>d.id==='family').draft,'准备发送')
  const uid=api.send({text:'群回复'})
  assert.equal(uid,'man-1')
  assert.equal(posted.length,1)
  assert.equal(posted[0].origin,'https://studio.xgram.invalid')
  assert.deepEqual(posted[0].message,{qqSend:{from:'man',to:'family',text:'群回复',uid:'man-1',groupId:'family'}})
  assert.equal(api.state().dialogs.find(d=>d.id==='family').draft,'')
  assert.equal(api.state().dialogs.find(d=>d.id==='family').messages.at(-1).mine,true)

  assert.equal(handlers.length,1)
  handlers[0]({
    source:context.parent,
    origin:'https://studio.xgram.invalid',
    data:{qqReceive:{from:'dad',to:'family',text:'窗口群消息',uid:'g2',groupId:'family'}}
  })
  snap=api.state()
  assert.equal(snap.dialogs.find(d=>d.id==='family').messages.at(-1).text,'窗口群消息')
  assert.equal(snap.dialogs.find(d=>d.id==='family').messages.at(-1).from,'dad')
})

console.log(`\n${passed} tests passed`)
