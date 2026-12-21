// Coordinates use the parent camera's local pixels. Anchor directly under the committed text.
window.classicComposition = function(parent, caret, {pinyin,candidates,scale=1,highlight}) {
  parent.querySelector('.classic-composition')?.remove()
  if (!pinyin || !candidates?.length) return
  const layer=document.createElement('div')
  layer.className='classic-composition'
  layer.style.cssText='position:absolute;z-index:610;pointer-events:none;white-space:nowrap;color:#000;width:max-content'
  const input=document.createElement('div')
  input.style.cssText='box-sizing:border-box;width:max-content;min-width:96px;height:32px;background:white;border:3px solid;border-color:#d4d0c8 #404040 #404040 #d4d0c8;box-shadow:inset 1px 1px #808080,inset -1px -1px #ddd;padding:0 4px;font:bold 15px/27px "Courier New",monospace'
  input.textContent=pinyin
  const red=document.createElement('span')
  red.style.cssText='display:inline-block;vertical-align:-3px;width:2px;height:17px;background:#f20b00;margin-left:1px'
  input.append(red)
  const row=document.createElement('div')
  row.style.cssText='margin-top:2px;background:#d4d0c8;border:1px solid;border-color:white #333 #333 white;box-shadow:inset -1px -1px #888;display:flex;gap:12.6px;padding:0 5px;height:31px;align-items:center;font:16px SimSun,serif;-webkit-text-stroke:.35px'
  candidates.forEach((word,i)=>{
    const item=document.createElement('span'),number=document.createElement('span')
    number.style.color='#000080'
    number.textContent=(i+1)+'.'
    const han=document.createElement("span");han.style.fontFamily="SimHei, Microsoft YaHei";han.textContent=word;item.append(number,han)
    if(i+1===highlight){item.style.background='#000080';item.style.color=number.style.color='white'}
    row.append(item)
  })
  layer.append(input,row)
  parent.append(layer)
  const bounds=parent.getBoundingClientRect(), r=caret.getBoundingClientRect()
  const factor=bounds.width/parent.offsetWidth
  const k=Math.min(scale,(parent.clientWidth-6)/layer.offsetWidth)
  const left=Math.max(0,Math.min((r.right-bounds.left)/factor,parent.clientWidth-layer.offsetWidth*k-3))
  const below=(r.bottom-bounds.top)/factor
  const top=below+layer.offsetHeight*k<=parent.clientHeight?below:Math.max(0,(r.top-bounds.top)/factor-layer.offsetHeight*k)
  Object.assign(layer.style,{left:left+'px',top:top+'px',transformOrigin:'0 0',transform:'scale('+k+')'})
  return layer
}

