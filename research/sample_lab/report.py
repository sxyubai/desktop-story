"""生成 out/index.html：唯一日常入口（静态页；配合 serve 可持久化人工标记）。"""
from __future__ import annotations

import json
from pathlib import Path

from .util import OUT_DIR, ensure_out, ms_to_tc, now_iso, read_json, read_jsonl, write_json

HTML = r"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>桌面剧样片分析 · M0</title>
<style>
:root{--bg:#0e1117;--panel:#151a25;--panel2:#1b2130;--line:#273043;--txt:#dce3ef;--mut:#8a95a9;--acc:#7aa2f7;--cut:#ff6b6b;--act:#f5b455;--base:#64748b;--ok:#4ade80}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--txt);font:14px/1.55 "Microsoft YaHei UI","PingFang SC",system-ui,sans-serif}
a{color:var(--acc)}
header{position:sticky;top:0;z-index:20;background:#0e1117ee;backdrop-filter:blur(6px);border-bottom:1px solid var(--line);padding:12px 20px;display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px}
h1{font-size:17px;margin:0;letter-spacing:.5px}
.pill{font-size:12px;color:var(--mut);background:var(--panel2);border:1px solid var(--line);border-radius:20px;padding:2px 10px}
.wrap{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:18px;padding:16px 20px 90px;max-width:1900px;margin:0 auto}
@media(max-width:1100px){.wrap{grid-template-columns:1fr}aside{order:-1}}
.filters{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px}
select,input,textarea,button{font:inherit;color:var(--txt);background:var(--panel2);border:1px solid var(--line);border-radius:7px;padding:5px 8px}
textarea{width:100%;min-height:54px;resize:vertical}
button{cursor:pointer}
button:hover{border-color:var(--acc)}
button.primary{background:#1d3a6e;border-color:#2e5da7;color:#dbeafe}
button.ghost{background:transparent}
#count{color:var(--mut);font-size:12px;margin-left:auto}
.card{background:var(--panel);border:1px solid var(--line);border-radius:12px;margin-bottom:12px;padding:12px 14px}
.card.sel{border-color:#3b5b9a;box-shadow:0 0 0 1px #3b5b9a inset}
.chead{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:6px}
.ser{font-weight:700;color:#e8eefb}
.ep{font-size:12px;color:var(--mut);border:1px solid var(--line);border-radius:5px;padding:0 6px}
.tag{font-size:12px;padding:1px 8px;border-radius:20px;border:1px solid transparent}
.tag.cut{color:#ffd9d9;background:#5b2026;border-color:#7b2b33}
.tag.activity{color:#ffe5b8;background:#4a3a1d;border-color:#6b5227}
.tag.big_change{color:#ffe5b8;background:#4a3a1d;border-color:#6b5227}
.tag.baseline{color:#cbd5e1;background:#253041;border-color:#35445a}
.tag.manual{color:#c9f7dc;background:#143d29;border-color:#1f5a3c}
.tag.cut,.tag.activity,.tag.big_change,.tag.baseline,.tag.manual{background-clip:padding-box}
.conf{font-size:12px;color:var(--mut)}
.tc{font-family:Consolas,"Cascadia Mono",monospace;color:#b8c6e3;font-size:13px}
.frames{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:8px 0}
.frame{margin:0;background:#0b0e14;border:1px solid var(--line);border-radius:8px;overflow:hidden}
.frame img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:contain;background:#05070b}
.frame figcaption{padding:3px 7px;font-size:11px;color:var(--mut);display:flex;justify-content:space-between;gap:4px}
.obs{margin:6px 0 2px;font-size:13px}
.inf{margin:2px 0 8px;font-size:13px;color:#a9b4c9}
.actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.actions button{font-size:12px;padding:3px 10px}
.linkin{font-size:12px;padding:2px 6px;width:170px}
.meta{font-size:11px;color:#6f7a8f}
aside{position:sticky;top:66px;align-self:start;max-height:calc(100vh - 80px);overflow:auto;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:14px}
aside h2{font-size:15px;margin:0 0 8px}
aside h3{font-size:13px;color:var(--mut);margin:14px 0 6px;font-weight:600}
.formrow{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px}
.formrow label{display:flex;flex-direction:column;font-size:11px;color:var(--mut);gap:2px}
.formrow input,.formrow select{width:100%}
.full{display:flex;flex-direction:column;gap:2px;font-size:11px;color:var(--mut);margin-bottom:6px}
.mark{border:1px solid var(--line);border-radius:8px;padding:6px 8px;margin-bottom:6px;background:#121724}
.mark b{font-size:12px;color:#c9f7dc}
.mark p{margin:2px 0;font-size:12px;color:#b8c3d7}
.mark .rm{font-size:11px;padding:0 6px;float:right}
#playerBar{position:fixed;left:0;right:0;bottom:0;z-index:40;background:#0b0e15;border-top:1px solid var(--line);padding:8px 16px;display:none}
#playerBar.on{display:block}
#playerBar .row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
#playerBar video{max-height:36vh;width:auto;max-width:100%;border-radius:6px;background:#000}
#playerBar .info{font-size:12px;color:var(--mut);flex:1;min-width:180px}
.hint{font-size:11px;color:#7c879b;line-height:1.5}
.good{color:var(--ok)}
details summary{cursor:pointer;color:var(--mut);font-size:12px}
.filters label{font-size:12px;color:var(--mut);display:flex;align-items:center;gap:4px}
</style>
</head>
<body>
<header>
  <h1>桌面剧样片分析 <span style="color:var(--acc)">· M0</span></h1>
  <span class="pill" id="pillVideos"></span>
  <span class="pill" id="pillEvents"></span>
  <span class="pill" id="pillMarks"></span>
  <span class="pill" id="pillMode"></span>
  <span style="font-size:11px;color:#6f7a8f">只读原视频 · 产物全部在 sample_lab/out/</span>
</header>
<div class="wrap">
<main>
  <div class="filters">
    <label>系列 <select id="fSeries"><option value="">全部</option></select></label>
    <label>标签 <select id="fTag"><option value="">全部</option></select></label>
    <label>状态 <select id="fStatus">
      <option value="">全部</option><option value="pending">待复核</option><option value="selected">已选入导出</option><option value="manual">人工标记</option>
    </select></label>
    <label>排序 <select id="fSort">
      <option value="time">时间顺序</option><option value="score">置信度/变化</option><option value="tag">按标签</option>
    </select></label>
    <input id="fSearch" placeholder="搜索 文字/ID…" style="width:200px">
    <span id="count"></span>
  </div>
  <div id="cards"></div>
  <details style="margin-top:14px"><summary>使用说明 / 数据来源 / 限制</summary>
    <p class="hint" id="notes"></p>
  </details>
</main>
<aside>
  <h2>人工标记 · 复核队列</h2>
  <p class="hint">边看边标：从下面的视频里选一段，写一句“这里的智斗很精彩”。队列会进入给 GPT 的复核材料。用 <code>python -m research.sample_lab serve</code> 打开时直接保存到磁盘；用 file:// 打开时只存浏览器本地，请用「导出队列」。</p>
  <div class="formrow">
    <label style="grid-column:1/-1">视频 <select id="mVid"></select></label>
    <label>开始 <input id="mStart" placeholder="00:12 或 12.5"></label>
    <label>结束 <input id="mEnd" placeholder="00:26 或 26"></label>
    <label style="grid-column:1/-1">标签
      <select id="mTag">
        <option>智斗</option><option>伏笔/反转</option><option>运镜/节奏</option><option>输入法/UI</option><option>AI 工具</option><option>情绪/声音</option><option>其他精彩</option>
      </select>
    </label>
  </div>
  <label class="full">备注（必须听声音才能成立的线索、你的疑问…）
    <textarea id="mNote" placeholder="例：这里的智斗很精彩 / 候选词第一项被改过 / 切窗前的犹豫"></textarea>
  </label>
  <div class="formrow">
    <label>关联事件 ID（可空，逗号分隔）
      <input id="mRel" placeholder="例如 vd0bca0c442_…">
    </label>
    <label>&nbsp;
      <span><button class="primary" onclick="addMark()">+ 加入复核队列</button></span>
    </label>
  </div>
  <div id="markErr" class="hint" style="color:#fca5a5"></div>
  <h3>本机队列 <span id="qcount" style="color:var(--mut)"></span></h3>
  <div id="queue"></div>
  <div class="actions" style="margin:8px 0">
    <button onclick="exportQueue()">导出队列 JSON</button>
    <button onclick="document.getElementById('importQ').click()">载入队列</button>
    <input id="importQ" type="file" accept=".json" style="display:none" onchange="importQueue(this)">
  </div>
  <h3>给 GPT 的精选</h3>
  <p class="hint">勾选卡片左侧「选入导出」→ 运行 <code>python -m research.sample_lab export --selected</code> 生成 <code>out/handoff/给GPT.md</code>；或直接下载 JSON。</p>
  <div class="actions">
    <button onclick="exportSelected()">导出选中 JSON</button>
    <button onclick="document.getElementById('importS').click()">载入选中</button>
    <input id="importS" type="file" accept=".json" style="display:none" onchange="importSelected(this)">
    <button class="ghost" onclick="clearSel()">清空选中</button>
  </div>
</aside>
</div>
<div id="playerBar">
  <div class="row">
    <video id="player" controls playsinline preload="metadata"></video>
    <div class="info"><div id="pTitle"></div><div id="pTC" class="tc"></div>
      <label style="font-size:12px"><input type="checkbox" id="pLoop" checked> 循环本段</label>
      <button class="ghost" style="margin-left:8px" onclick="stopPlayer()">关闭</button>
    </div>
  </div>
</div>
<script>
const DATA = __DATA__;
const $ = s => document.querySelector(s);
const TC = ms => { ms=Math.round(ms||0); const h=Math.floor(ms/3600000), m=Math.floor(ms%3600000/60000), s=Math.floor(ms%60000/1000); return (h? h+':' :'') + String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0'); };
function parseTC(t){ t=String(t||'').trim(); if(!t) return NaN; const p=t.split(':').map(Number); if(p.some(isNaN)) return NaN; let s=0; for(const n of p) s=s*60+n; return Math.round(s*1000); }
function esc(s){ return String(s??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
const ENC = p => String(p).split('/').map(encodeURIComponent).join('/');
const isHttp = location.protocol === 'http:' || location.protocol === 'https:';
const mediaUrl = vid => isHttp ? '/media/' + encodeURIComponent(vid) : '../../../' + ENC((DATA.videos.find(v=>v.video_id===vid)||{}).source_path||'');
const storage = { get(k, d){ try{ const s=localStorage.getItem(k); return s? JSON.parse(s): d; }catch(e){ return d; } }, set(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} } };
let selected = new Set(storage.get('sl_selected', DATA.selected || []));
let marks = (DATA.marks || []).slice();
let currentEnd = 0, currentStart = 0;
const vidMap = Object.fromEntries(DATA.videos.map(v=>[v.video_id, v]));

function tagClass(t){ return t==='activity'? 'activity' : (t==='big_change'?'big_change' : (['cut','baseline','manual'].includes(t)? t : 'baseline')); }
function fillSelects(){
  const series = [...new Set(DATA.events.map(e=>e.series).concat(DATA.videos.map(v=>v.series)))];
  $('#fSeries').insertAdjacentHTML('beforeend', series.map(s=>`<option>${esc(s)}</option>`).join(''));
  const tags = [...new Set(DATA.events.map(e=>e.tag))];
  $('#fTag').insertAdjacentHTML('beforeend', tags.map(t=>`<option>${esc(t)}</option>`).join(''));
  $('#mVid').innerHTML = DATA.videos.map(v=>`<option value="${esc(v.video_id)}">${esc(v.series)} · ${esc(v.episode_label||('单篇 '+v.filename.slice(0,24)))} (${TC(v.duration_ms)})</option>`).join('');
}
function renderHeader(){
  $('#pillVideos').textContent = `${DATA.videos.length} 视频 · ${DATA.total_duration||''} 分钟`;
  $('#pillEvents').textContent = `${DATA.events.length} 候选事件`;
  $('#pillMarks').textContent = `${marks.length} 条人工标记`;
  $('#pillMode').textContent = isHttp ? '本地服务：标记会写入磁盘' : 'file:// 只读模式：标记存在浏览器本地';
  $('#qcount').textContent = `（${marks.length}）`;
}
function visibleEvents(){
  const fs=$('#fSeries').value, ft=$('#fTag').value, fst=$('#fStatus').value, q=$('#fSearch').value.trim().toLowerCase(), sort=$('#fSort').value;
  let list = DATA.events.concat(marks.map(m=>({...m, tag: m.tag||'manual', manual:true})));
  list = list.filter(e=>{
    if(fs && e.series!==fs) return false;
    if(ft && e.tag!==ft) return false;
    if(fst==='selected' && !selected.has(e.id)) return false;
    if(fst==='manual' && !e.manual) return false;
    if(fst==='pending' && (e.manual || selected.has(e.id))) return false;
    if(q && !(String(e.id)+' '+String(e.note||'')+' '+String(e.observed||'')+' '+String(e.inferred||'')+' '+String(e.series||'')).toLowerCase().includes(q)) return false;
    return true;
  });
  if(sort==='score') list.sort((a,b)=>(b.confidence||0)-(a.confidence||0));
  else if(sort==='tag') list.sort((a,b)=>String(a.tag).localeCompare(String(b.tag)) || (a.start_ms||0)-(b.start_ms||0));
  else list.sort((a,b)=>(a.video_id||'').localeCompare(b.video_id||'') || (a.start_ms||0)-(b.start_ms||0));
  return list;
}
function frameHtml(f){
  const src = isHttp ? '/'+ENC(f.path) : ENC(f.path);
  return `<figure class="frame"><img loading="lazy" src="${src}" alt="frame"><figcaption><span>${esc(f.role==='start'?'前':(f.role==='mid'?'中':'后'))}</span><span class="tc">${TC(f.t_ms)}</span></figcaption></figure>`;
}
function renderCards(){
  const list = visibleEvents();
  $('#count').textContent = `显示 ${list.length} / ${DATA.events.length + marks.length}`;
  $('#cards').innerHTML = list.map(e=>{
    const v = vidMap[e.video_id]||{};
    const frames = (e.frames||[]).map(frameHtml).join('');
    const sel = selected.has(e.id);
    const ep = e.episode? ('第'+e.episode+'集') : (v.series_kind==='single'?'单篇':'');
    const manual = e.manual || e.origin==='manual';
    return `<article class="card ${sel?'sel':''}" data-id="${esc(e.id)}">
      <div class="chead">
        <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" ${sel?'checked':''} onchange="toggleSel('${esc(e.id)}',this.checked)"></label>
        <span class="ser">${esc(e.series||v.series||'')}</span>${ep?`<span class="ep">${esc(ep)}</span>`:''}
        <span class="tag ${tagClass(e.tag)}">${esc(e.manual?'人工标记':e.tag)}</span>
        ${e.confidence!==undefined?`<span class="conf">conf ${e.confidence}</span>`:''}
        <span class="tc">${TC(e.start_ms)} – ${TC(e.end_ms)}</span>
        <span class="meta" style="margin-left:auto">${esc(e.id)}</span>
      </div>
      ${manual && e.note?`<p class="obs" style="color:#c9f7dc">📝 ${esc(e.note)}</p>`:''}
      <div class="frames">${frames}</div>
      ${e.observed?`<p class="obs"><b>画面事实：</b>${esc(e.observed)}</p>`:''}
      ${e.inferred?`<p class="inf"><b>解释（待复核）：</b>${esc(e.inferred)}</p>`:''}
      ${e.related_ids && e.related_ids.length?`<p class="inf">关联：${e.related_ids.map(x=>`<a href="#" onclick="document.getElementById('fSearch').value='${esc(x)}';renderCards();return false;">${esc(x)}</a>`).join('，')}</p>`:''}
      <div class="actions">
        <button onclick="playClip('${esc(e.id)}')">▶ 播放选段</button>
        <button onclick="prefillMark('${esc(e.id)}')">✎ 标记这段</button>
        <span class="meta">${esc(e.source_path||'')}</span>
      </div>
    </article>`;
  }).join('') || '<p class="hint">没有匹配的事件。试试清除筛选，或先在下方“人工标记”添加一段。</p>';
}
function rerender(){ renderHeader(); renderCards(); renderQueue(); }
function toggleSel(id, on){
  if(on) selected.add(id); else selected.delete(id);
  storage.set('sl_selected', [...selected]);
  if(isHttp) fetch('/api/state',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({selected:[...selected]})}).catch(()=>{});
  renderCards();
}
function clearSel(){ if(confirm('清空选中？')){ selected = new Set(); storage.set('sl_selected', []); renderCards(); } }

function playClip(id){
  let e = DATA.events.find(x=>x.id===id) || marks.find(x=>x.id===id);
  if(!e){ return; }
  const p = $('#player');
  const url = mediaUrl(e.video_id);
  if(p.getAttribute('data-vid') !== e.video_id){ p.src = url; p.setAttribute('data-vid', e.video_id); }
  currentStart = (e.start_ms||0)/1000; currentEnd = (e.end_ms||currentStart+5)/1000;
  $('#pTitle').textContent = `${e.series||''} · ${e.manual? '人工标记' : e.tag} · ${e.id}`;
  $('#pTC').textContent = `${TC(e.start_ms)} – ${TC(e.end_ms)}（${((e.end_ms-e.start_ms)/1000).toFixed(1)}s）`;
  $('#playerBar').classList.add('on');
  const go = ()=>{ try{ p.currentTime = currentStart; p.play().catch(()=>{}); }catch(err){} };
  if(p.readyState >= 1) go(); else p.onloadedmetadata = go;
  p.ontimeupdate = ()=>{ if(p.currentTime >= currentEnd - 0.03){ if($('#pLoop').checked){ try{p.currentTime=currentStart;}catch(err){} } else { p.pause(); } } };
}
function stopPlayer(){ const p=$('#player'); p.pause(); $('#playerBar').classList.remove('on'); }

function prefillMark(id){
  const e = DATA.events.find(x=>x.id===id)||marks.find(x=>x.id===id);
  if(!e) return;
  $('#mVid').value = e.video_id;
  $('#mStart').value = TC(e.start_ms); $('#mEnd').value = TC(e.end_ms);
  $('#mRel').value = e.related_ids ? e.related_ids.join(',') : '';
  $('#mNote').focus();
  document.querySelector('aside').scrollIntoView({behavior:'smooth', block:'start'});
}
function addMark(){
  const vid=$('#mVid').value; const s=parseTC($('#mStart').value), e=parseTC($('#mEnd').value);
  const err = $('#markErr');
  const v = vidMap[vid];
  if(!vid || !v){ err.textContent='请选择视频'; return; }
  if(isNaN(s) || isNaN(e)){ err.textContent='时间格式：秒数（12.5）或 mm:ss / h:mm:ss'; return; }
  if(e <= s){ err.textContent='结束时间必须大于开始时间'; return; }
  if(e > (v.duration_ms||1e12)+50){ err.textContent='结束时间超过视频时长 '+TC(v.duration_ms); return; }
  const note=$('#mNote').value.trim();
  if(!note){ err.textContent='请填一条备注（哪怕一句“这里好看”）'; return; }
  err.textContent='';
  const rel = $('#mRel').value.split(/[,，\s]+/).map(x=>x.trim()).filter(Boolean);
  const m = {id:'m_'+Date.now()+'_'+Math.floor(Math.random()*1000), video_id:vid, series:v.series, episode:v.episode, source_path:v.source_path,
    start_ms:s, end_ms:e, tag:'manual', label:$('#mTag').value, note:note, related_ids:rel, origin:'manual', manual:true,
    observed:'人工标记：'+$('#mTag').value, inferred:note, confidence:1, frames:[], review_status:'queued', created_at:new Date().toISOString()};
  marks.push(m); storage.set('sl_marks', marks);
  if(isHttp) fetch('/api/marks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(m)}).catch(()=>{});
  $('#mNote').value=''; $('#mRel').value='';
  rerender();
  alert('已加入复核队列');
}
function removeMark(id){
  if(!confirm('删除这条标记？')) return;
  marks = marks.filter(m=>m.id!==id); storage.set('sl_marks', marks);
  if(isHttp) fetch('/api/marks/delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})}).catch(()=>{});
  rerender();
}
function renderQueue(){
  $('#queue').innerHTML = marks.length ? marks.map(m=>`<div class="mark"><button class="rm" onclick="removeMark('${esc(m.id)}')">删</button>
    <b>${esc(m.series||'')} ${m.episode?'第'+m.episode+'集':''} · ${TC(m.start_ms)}–${TC(m.end_ms)}</b>
    <p>${esc(m.note)}</p><p class="meta">${esc(m.label||'')} ${m.related_ids&&m.related_ids.length?'· 关联 '+esc(m.related_ids.join(',')):''}</p>
    <button style="font-size:11px;padding:0 8px" onclick="playClip('${esc(m.id)}')">▶ 播放</button></div>`).join('') : '<p class="hint">还没有人工标记。</p>';
}
function download(name, obj){ const a=document.createElement('a'); const b=new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}); a.href=URL.createObjectURL(b); a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),2000); }
function exportQueue(){ download('sample_lab_queue.json', {kind:'sample_lab.queue', version:1, exported_at:new Date().toISOString(), marks}); }
function exportSelected(){ download('sample_lab_selection.json', {kind:'sample_lab.selection', version:1, exported_at:new Date().toISOString(), selected:[...selected], events: DATA.events.filter(e=>selected.has(e.id))}); }
function readFile(input, cb){ const f=input.files[0]; if(!f) return; const r=new FileReader(); r.onload=()=>{ try{ cb(JSON.parse(r.result)); }catch(err){ alert('JSON 解析失败'); } input.value=''; }; r.readAsText(f); }
function importQueue(input){ readFile(input, obj=>{ const arr = Array.isArray(obj)? obj : (obj.marks||[]); const have=new Set(marks.map(m=>m.id)); let n=0; for(const m of arr){ if(!have.has(m.id)){ marks.push({...m, manual:true, tag:'manual', origin:'manual'}); n++; } } storage.set('sl_marks', marks); rerender(); alert('载入 '+n+' 条标记'); }); }
function importSelected(input){ readFile(input, obj=>{ const arr = Array.isArray(obj)? obj : (obj.selected||[]); for(const id of arr) if(DATA.events.some(e=>e.id===id)) selected.add(id); storage.set('sl_selected',[...selected]); renderCards(); alert('已载入 '+arr.length+' 条选中'); }); }

function boot(){
  fillSelects();
  ['fSeries','fTag','fStatus','fSort'].forEach(id=>document.getElementById(id).addEventListener('change', renderCards));
  $('#fSearch').addEventListener('input', renderCards);
  $('#notes').textContent = DATA.notes || '';
  rerender();
  if(isHttp) syncFromServer();
}
async function syncFromServer(){
  try{
    const r = await fetch('/api/marks'); const j = await r.json();
    const have = new Set(marks.map(m=>m.id));
    for(const m of (j.marks||[])){ if(!have.has(m.id)) marks.push({...m, manual:true, tag:'manual', origin:'manual'}); }
    const r2 = await fetch('/api/state'); const s = await r2.json();
    for(const id of (s.selected||[])) selected.add(id);
  }catch(e){}
  rerender();
}
boot();
</script>
</body>
</html>
"""


def generate_report(verbose: bool = True) -> Path:
    ensure_out()
    idx = read_json(OUT_DIR / "index.json") or {}
    events = read_jsonl(OUT_DIR / "events.jsonl")
    marks = read_jsonl(OUT_DIR / "manual_marks.jsonl")
    selections = read_json(OUT_DIR / "selections.json", {}) or {}
    # 给页面用的精简 videos 字段
    videos = []
    for v in idx.get("videos", []):
        videos.append({k: v.get(k) for k in ("video_id", "series", "episode", "episode_label", "filename", "source_path", "duration_ms", "width", "height", "fps", "series_kind")})
    data = {
        "generated_at": now_iso(),
        "videos": videos,
        "events": events,
        "marks": marks,
        "selected": selections.get("selected", []) if isinstance(selections, dict) else [],
        "total_duration": round((idx.get("total_duration_ms") or 0) / 60000, 1),
        "notes": (
            "M0 低成本扫描：4Hz 灰度分区差分，只找“变化段”候选；会漏掉不足 250ms 的短暂变化（如一闪而过的输入法候选框），"
            "所以它只是筛选器，不是精确测量。“画面事实”是可复核的自动统计；“解释（待复核）”只是启发式猜测（切窗/弹窗/滚动/输入等都可能触发），必须人工或 GPT 看帧确认。"
            "精析（逐帧鼠标/镜头/输入法/OCR/语音转写）留给 M1 与插件（见 README）。"
            "每个事件的前/中/后三帧为原分辨率 JPG（未叠字），时间码为采样帧号换算。人工标记保存在 out/manual_marks.jsonl（serve 模式）或浏览器本地（file://）。"
        ),
    }
    js = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")
    html = HTML.replace("__DATA__", js)
    out = OUT_DIR / "index.html"
    out.write_text(html, encoding="utf-8")
    if verbose:
        print(f"报告已生成: {out}")
        print(f"  事件 {len(events)} · 人工标记 {len(marks)} · 视频 {len(videos)}")
    return out


if __name__ == "__main__":
    generate_report()
