// Story data schedules the same controls available on the interactive desktop.
window.openingScore=function(dialogs){
const steps=[]
const click=(at,target)=>steps.push({at,target})
const system=(at,event,value)=>steps.push({at,event,value})
for(const chat of dialogs)for(const m of chat.messages){
 if(!m.mine&&m.at>0)system(m.at,'incoming',{id:chat.id,...m})
}
for(const [t,k] of [
 [13.68,'chat.yao'],[14.82,'qq.input'],[19.97,'task.shop'],[21.08,'shop.mark'],
 [21.98,'shop.input'],[26.04,'task.scan'],[31.27,'task.qq'],[32.11,'qq.input'],
 [50.70,'task.gpt'],[50.91,'gpt.input'],[51.44,'gpt.send'],[52.24,'task.scan'],[53.04,'scan.preview'],
 [55.10,'task.gpt'],[55.57,'task.files'],[61.94,'gpt.input'],[76.4,'gpt.replay']
])click(t,k)
steps.push({at:27.43,target:'scan.crop',dx:-24,dy:0,duration:.63})
steps.push({at:56.97,target:'files.audio',drop:'gpt.input',duration:1.43})
system(23.76,'scan',false)
system(42,'clock','20:32')
steps.push({at:50.99,target:'gpt.input',text:'🖌️'})
system(68.5,'play',0)
system(75.86,'range',true)
const sessions=[
 [14.92,16.63,16.88,'liu 留 流 刘 六 柳|zhe 着 这 者 折 车|ne 呢 哪 那 内 讷','qq'],
 [22.08,24.85,25.32,'zhidao 只到 知道 直到 指导 制导|sdb 十点半 山东省 上大班 水电表|，|lq 来前 领取 离去 力气 两千|xianzai 先在 现在 先再 显在 现宰|zl 这里 资料 质量 重量 种类|qr 确认 亲人 前日 全日 情人','shop'],
 [32.19,38.5,38.82,'boli 玻璃 剥离 薄利 柏丽 玻利|bs 边上 表示 不是 本身 比赛|nd 那道 难道 能到 那点 年代|hz 还在 或者 孩子 汉字 后者|。|n 你 那 能 呢 年|mt 明天 每天 媒体 面谈 木头|dzh 带张 大众 导致 打折 地址|dade 大的 打的 大德 达德 打得|l 来 了 里 啦 老|ss 试试 实施 事实 说说 时间|。','qq'],
 [43.57,48.82,49.12,'gw 给我 国外 各位 岗位 购物|yg 一个 应该 阳光 英国 员工|jx 就行 继续 进行 教学 精选|，|lyg 另一个 连云港 老员工|g 给 个 更 刚 过|bt 帮她 不同 白天 半天 标题|gzw 改作文 工作网 工资外|d 的 得 地 到 都|。','qq'],
 [62.1,67.29,68.35,'wb 我爸 微博 外部 文本 网吧|td 停的 听到 他的 特点 态度|df 地方 对方 东方 大夫 豆腐|，|sbs 是不是 上班时 算不算 说不说|jd 剪掉 见到 简单 记得 觉得|le 了 乐 勒 雷 类|yj 一截 已经 意见 以及 研究|？','gpt']
]
for(const [start,end,send,str,target] of sessions){
 let states=[],txt='',t=0
 for(const part of str.split('|')){
  let [py,...opts]=part.split(' ')
  if(opts.length){
   for(let j=1;j<=py.length;j++){
     let prefix=py.slice(0,j)
     const initial={l:'了 来 里 啦 老',z:'在 这 做 字 最',n:'你 那 能 呢 年',s:'是 说 上 时 所',b:'不 把 吧 比 被',d:'的 到 都 大 点',w:'我 为 问 完 无',g:'个 给 过 更 高',j:'就 将 家 叫 进',h:'和 好 还 会 很',m:'吗 没 买 每 明',y:'有 一 要 也 用',x:'想 先 小 行 新',q:'去 请 钱 前 起',zh:'这 中 只 知 找',zhi:'只 知 之 至 指',bo:'波 播 博 玻 伯',da:'大 打 答 达 搭',xi:'西 系 喜 洗 吸',xian:'先 线 现 县 显',liu:'留 六 刘 流 柳',lu:'路 录 陆 鲁 露',li:'里 力 李 理 离',sb:'上班 是吧 失败 设备 随便',ly:'留言 旅游 理由 利用 来源',gz:'工作 关注 工资 广州 改装',dz:'地址 打字 大众 电子 动作',sd:'收到 速度 说的 山东 十点',bol:'玻璃 波浪 波兰 柏林 剥离',xianz:'现在 先走 限制 选择 先在',xianza:'现在 先在 显在'}
     states.push([t,txt,prefix,j==py.length?opts:(initial[prefix]?.split(' ')||opts),'key']);t+=.085+.019*((states.length*7)%5)
   }
   t+=.072;txt+=opts[0];states.push([t,txt,'',[],'enter']);t+=.128
  }else{txt+=py;states.push([t,txt,'',[],'key']);t+=.34}
 }

 const span=states.at(-1)[0]
 for(const [offset,text,py,options,sound] of states)
   steps.push({at:start+offset*(end-start)/span,target:target+'.input',text,py,options,sound})
 steps.push({at:send,target:target+'.send',keyboard:target!=='shop'})
}
const answer='话没唱完，背景还接着。文件到这儿就没了。\n光凭这七秒，分不出是当时挂断，还是后来截短。'
const stream=[[78.50,5],[78.59,10],[78.69,15],[78.83,20],[79.03,25],[79.15,31],[79.26,36],[79.38,40],[79.53,answer.length]]

for(const [at,n] of stream)system(at,'answer',answer.slice(0,n))
const thought='我当时以为他明天还会接着唱。'
for(let i=1;i<=thought.length;i++)steps.push({at:85+i*.24,target:'gpt.input',text:thought.slice(0,i)})
return steps.sort((a,b)=>a.at-b.at)
}

const focus=(t,x,y,w,h)=>{
 const z=Math.min(1920/w,1080/h)
 return [t,z,960-z*x,540-z*y]
}
const wide=t=>focus(t,960,540,1920,1080)
const chat=t=>focus(t,1080,610,1680,945)
const composeShot=t=>focus(t,1098,620,1616,909)
const audio=t=>focus(t,1098,515,1344,756)
const cams=[wide(0),wide(3.6),chat(5.05),chat(17.98),wide(19.51),
 wide(58.83),composeShot(61.15),composeShot(68.45),audio(70.68),audio(90)]
function between(a,t){
 const i=a.findIndex(q=>q[0]>t)
 if(i<0)return a.at(-1).slice(1)
 if(!i)return a[0].slice(1)
 let u=a[i-1],v=a[i],f=(t-u[0])/(v[0]-u[0]);f=f*f*(3-2*f)
 return u.slice(1).map((x,j)=>x+(v[j+1]-x)*f)
}

window.openingCamera=t=>between(cams,t)
