window.imeCandidates=(()=>{
  // Keep the scripted choice first, including while a syllable is being typed.
  const words={
    zhou:'周 州 洲 粥 舟',yao:'要 遥 姚 摇 药',zhouyao:'周遥 周瑶 周尧 周耀 周姚',
    dangshi:'当时 当事 党史 当世 当是',yiwei:'以为 意味 一位 依偎 移位',
    mingtian:'明天 明田 明 天 鸣',haihui:'还会 还回 海汇 还 海',jiezhe:'接着 借着 接者 结着 接',
    zh:'这 中 找 只 知',zho:'周 中 种 重 钟',zhe:'这 着 者 折 哲',ya:'呀 压 牙 丫 雅',
    ji:'几 记 级 即 机',jian:'见 件 间 剪 建',jie:'接 界 节 解 姐',da:'大 打 达 答 搭',
    dan:'但 单 蛋 丹 淡',dang:'当 党 档 挡 荡',yi:'一 以 已 意 依',mi:'米 密 迷 眯 蜜',
    min:'民 敏 闽 皿 悯',ming:'明 名 命 鸣 铭',ha:'哈 蛤 哈哈 还 好',hai:'还 海 孩 害 嗨',
    ch:'出 成 唱 吃 车',cha:'查 差 茶 插 察',chan:'产 颤 馋 缠 铲',
    wo:'我 握 窝 卧 沃',dao:'到 道 倒 岛 刀',jia:'家 加 佳 假 价',le:'了 乐 勒 肋 叻',
    kan:'看 砍 刊 堪 坎',zheduan:'这段 折断 遮断 这端 折段',luyin:'录音 绿荫 路引 绿茵 录印',
    zher:'这儿 折耳 遮耳 这人 这日',jianguo:'剪过 见过 坚果 建国 煎锅',ma:'吗 妈 马 嘛 骂',
    ds:'当时 但是 多少 都是 电视',yw:'以为 因为 意外 英文 业务',ta:'他 她 它 塔 踏',
    mt:'明天 每天 媒体 面谈 木头',hh:'还会 好好 哈哈 回话 后悔',jz:'接着 记住 家长 记者 紧张',
    chang:'唱 长 常 场 厂',ni:'你 呢 泥 逆 拟',hao:'好 号 浩 豪 毫',shi:'是 时 事 十 使',
    a:'啊 阿 爱 按 安',b:'不 把 吧 比 被',c:'才 从 次 出 此',d:'的 到 都 大 点',e:'额 饿 嗯 俄 恶',
    f:'发 分 放 非 风',g:'个 给 过 更 高',h:'和 好 还 会 很',i:'一 以 已 意 易',j:'就 将 家 叫 进',
    k:'可 看 开 快 空',l:'了 来 里 啦 老',m:'吗 没 买 每 明',n:'你 那 能 呢 年',o:'哦 噢 欧 偶 喔',
    p:'跑 拍 朋友 怕 平',q:'去 请 钱 前 起',r:'人 让 日 如 热',s:'是 说 上 时 所',t:'他 她 天 听 太',
    u:'有 于 与 雨 鱼',v:'这 中 只 知 找',w:'我 为 问 完 无',x:'想 先 小 行 新',y:'有 一 要 也 用',z:'在 这 做 字 最'
  }
  return function candidates(py,options=[]){
    const result=new Set(options.filter(Boolean))
    const key=py.toLowerCase().replaceAll("'","")
    const continuation=Object.keys(words).find(p=>p.length>key.length&&p.startsWith(key)&&p.length>=4)
    for(const pool of [words[key]||words[continuation],words[key[0]],words.w]){
      if(result.size>=5)break
      if(pool)for(const word of pool.split(' ')){
        result.add(word)
        if(result.size>=5)break
      }
    }
    return [...result]
  }
})()

// Keep the preedit and the candidate panel in sync as a second syllable grows.
window.sogouSpelling=py=>{
  if(py.includes("'"))return py
  for(const [first,second] of [['dang','shi'],['yi','wei'],['ming','tian'],['hai','hui'],
    ['jie','zhe'],['jian','guo'],['zhou','yao'],['zhe','duan'],['lu','yin']]){
    if(py.length>first.length&&(first+second).startsWith(py))return first+"'"+py.slice(first.length)
  }
  return py
}

// One template for the film iframe and native Win11 editors. Both keep
// scripted candidate order, including deliberate blanks and a non-first pick.
window.paintSogou=(panel,py,options,highlight=1)=>{
  panel.querySelector('.sg-pinyin').textContent=window.sogouSpelling(py)+'|'
  const doc=panel.ownerDocument
  const list=panel.querySelector('.sg-cands')
  list.replaceChildren()
  options.forEach((word,i)=>{
    const item=doc.createElement('span'),index=doc.createElement('i')
    item.className='sg-item'+((highlight??1)===i+1?' sel':'')
    index.textContent=i+1
    item.append(index,word)
    list.append(item)
  })
}
