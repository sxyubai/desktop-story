// Paths use a common 24 × 24 grid and inherit the active desktop palette.
window.createWechatArt=({ui:{node},files})=>{
  const shapes={
    chat:'M4 16C-2 10 4 3 12 3s13 7 9 12c-2 4-8 6-13 4l-4 2 1-4Z',
    contacts:'M13 6.8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM1.5 19q.4-5 7.5-5t7.5 5q0 1.5-1.5 1.5H3Q1.5 20.5 1.5 19ZM16 8h7m-6 3h6m-4 3h3',
    box:'M11 2.6Q12 2 13 2.6l8 4.5v9.8l-9 5.2-9-5.2V7.1ZM3 7l9 5 9-5M12 12v10',
    compass:'M12 22a10 10 0 1 1 .01 0M16.5 7.5l-3 6-6 3 3-6Z',
    phone:'M7 2h10q1.5 0 1.5 1.5v17Q18.5 22 17 22H7q-1.5 0-1.5-1.5v-17Q5.5 2 7 2ZM11 19h2',
    menu:'M3 6h18M3 12h18M3 18h18',
    pin:'M7 3h10l-2 5 4 6H5l4-6ZM12 14v7',
    min:'M4 12h16',max:'M6 4h12q2 0 2 2v12q0 2-2 2H6q-2 0-2-2V6q0-2 2-2Z',
    restore:'M8 7V4h12v12h-3M4 8h12v12H4Z',close:'M4 4l16 16M20 4 4 20',
    history:'M5 18C-2 12 2 3 12 3s14 10 6 15q-3 2-10 1l-4 2ZM8 11h.3m3.6 0h.3m3.6 0h.3',
    down:'M6 9l6 6 6-6',
    call:'M3 4q1-1 4-1l3 5-2 3q2 4 6 5l3-2 5 3q0 3-2 4C13 23 0 11 3 4ZM14 4h4v5h-4ZM18 6l4-2v5l-4-2',
    members:'M4 12h.01M12 12h.01M20 12h.01',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
    add:'M12 22a10 10 0 1 1 .01 0M7 12h10M12 7v10',
    emoji:'M12 22a10 10 0 1 1 .01 0M9 8v1M15 8v1M7 13h10q-1 5-5 5t-5-5Z',
    chooseFile:'M2 19V5Q2 4 3 4H9L12 7H21Q22 7 22 8V19Q22 20 21 20H3Q2 20 2 19ZM2 10H22',
    chooseVoice:'M9 11V5a3 3 0 0 1 6 0V11a3 3 0 0 1-6 0M5 10a7 7 0 0 0 14 0M12 17V22',
    scissors:'M9 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM8 16 15 2M16 16 9 2',
    audio:'M12 22a10 10 0 1 1 .01 0M8 12h.01M11 9q2 3 0 6M14 7q4 5 0 10',
    mute:'M6 10v5l-2 3h13M7 6q4-6 9-2 2 1 2 9M10 21h4M2 2l20 20',
    mail:'M2 4h20v16H2ZM3 6l9 6 9-6',
    channels:'M2 4q6 0 9 4v12q-9-2-9-9Zm20 0q-6 0-9 4v12q9-2 9-9Z',
    service:'M2 12L7 3l5 9-5 9ZM12 12l5-9 5 9-5 9Z',
    helper:'M3 4h18v13H3ZM7 21h10M12 17v4',
    pay:'M4 13l5 5L21 6',
    transfer:'M2 5h8l2 2h10v13H2ZM7 13h10m-3-3 3 3-3 3'
  }
  function glyph(key){
    const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg')
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
    svg.dataset.glyph=key
    const path=document.createElementNS(ns,'path')
    path.setAttribute('d',shapes[key]);svg.append(path)
    return svg
  }
  function tile(index){
    const n=node('span','wx-tile')
    n.style.backgroundPosition=(index%3*50)+'% '+(Math.floor(index/3)*50)+'%'
    return n
  }
  function portrait(person){
    const n=node('span','wx-face'),{name,avatar,members,id}=person
    n.title=name||id
    if(avatar==='blank'){
      n.dataset.kind='blank';n.textContent='-'
    }else if(['mail','service','channels','helper','pay','transfer'].includes(avatar)){
      n.dataset.kind=avatar;n.append(glyph(avatar))
    }else if(Number.isInteger(avatar)&&avatar>=0&&avatar<9)n.append(tile(avatar))
    else if(typeof avatar==='string'&&/\.(png|jpg|jpeg|webp|bmp|gif)$/i.test(avatar)&&files.exists(avatar)){
      const img=node('img'),url=URL.createObjectURL(new Blob([files.read(avatar)]))
      img.src=url;img.alt=name;img.draggable=false;img.onload=img.onerror=()=>URL.revokeObjectURL(url)
      n.append(img)
    }else if(members?.length){
      n.classList.add('wx-group')
      n.style.setProperty('--tiles',members.length>4?3:2)
      for(const m of members.slice(0,9))n.append(portrait({...m,members:null}))
    }else{
      const hash=Array.from(id||name||'').reduce((a,b)=>(a*31+b.codePointAt(0))%97,0)
      n.append(tile([0,1,2,3,5,6,7,8][hash%8]))
    }
    return n
  }
  const sticker=()=>{const n=tile(4);n.classList.add('wx-sticker');return n}
  return {glyph,portrait,sticker}
}
