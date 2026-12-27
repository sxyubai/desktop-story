(el) => {
 const r=el.getBoundingClientRect(),s=getComputedStyle(el);
 return {tag:el.tagName,rect:[r.x,r.y,r.width,r.height].map(Math.round),css:Object.fromEntries(['backgroundColor','color','fontSize','lineHeight','fontWeight','letterSpacing','borderRadius','borderTop','padding','gap'].map(k=>[k,s[k]]))}
}
