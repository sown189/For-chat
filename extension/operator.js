function pageOperator(req){
 const norm=s=>String(s||'').replace(/\s+/g,' ').trim().slice(0,150);
 const risk=/\b(?:submit|purchase|buy|pay|checkout|delete|remove|destroy|transfer|send|publish|sign\s*(?:in|out|up)|log\s*(?:in|out)|password|register|confirm|finish attempt|turn in|complete quiz|start quiz|grade|enroll|authorize|approve|accept|unsubscribe)\b/i;
 const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return e.isConnected&&!e.closest('[hidden],[inert],[aria-hidden="true"],[aria-disabled="true"]')&&r.width>0&&r.height>0&&s.visibility==='visible'&&s.display!=='none'&&s.pointerEvents!=='none'&&Number(s.opacity)>0&&!e.matches(':disabled')};
 function describe(e){
 if(!visible(e))return null;const label=norm(e.getAttribute('aria-label')||e.innerText||e.getAttribute('placeholder')||e.title||(e.type==='search'?'Search':''));
 if(!label||risk.test(label))return null;let kind='click',href='';
 if(e.matches('input[type="search"],input[role="searchbox"]')){if(!['search','text'].includes(e.type)||e.readOnly||risk.test([e.name,e.id,e.autocomplete,e.getAttribute('aria-label')].join(' '))||/^(?:email|username|tel|cc-|current-password|new-password|one-time-code)/i.test(e.autocomplete||''))return null;kind='search';}
 else if(e.tagName==='A'){try{const u=new URL(e.href);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||e.hasAttribute('download')||risk.test(decodeURIComponent(u.pathname+' '+u.search)))return null;href=u.href}catch{return null}}
 else if(e.closest('form')||e.matches('button[type="submit"],button[type="reset"]')||e.form||typeof e.click!=='function')return null;
 return {label,kind,href};}
 const slot='__finessersOperatorV5';
 if(req.action==='scan'){
 const token=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,"0")).join(""),items=[];for(const e of document.querySelectorAll('a[href],button,[role="button"],input[type="search"],input[role="searchbox"]')){const d=describe(e);if(d)items.push({e,...d});if(items.length===100)break}
 globalThis[slot]={token,url:location.href,items};
 return {title:norm(document.title),origin:location.origin,url:location.href,token,targets:items.map(({label,kind,href},id)=>({id,label,kind,href}))};}
 const scan=globalThis[slot];if(!scan||req.token!==scan.token||req.url!==location.href||scan.url!==location.href)return {error:'Page or scan changed. Rescan.'};
 globalThis[slot]=null; // single-use, even on failure
 if(req.action==='scroll'){if(!['up','down'].includes(req.direction))return {error:'Invalid direction'};window.scrollBy({top:(req.direction==='up'?-1:1)*Math.round(innerHeight*.8),behavior:'instant'});return {message:'Scrolled '+req.direction}}
 const original=scan.items[req.target?.id],t=original&&describe(original.e);if(!t||!['label','kind','href'].every(k=>t[k]===original[k]&&t[k]===req.target[k]))return {error:'Control changed. Rescan.'};
 const e=original.e;e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
 const fresh=describe(e);if(!fresh||!['label','kind','href'].every(k=>fresh[k]===t[k]))return {error:'Control changed. Rescan.'};
 const r=e.getBoundingClientRect(),x=Math.min(innerWidth-1,Math.max(0,r.left+r.width/2)),y=Math.min(innerHeight-1,Math.max(0,r.top+r.height/2)),hit=document.elementFromPoint(x,y);if(!hit||!(hit===e||e.contains(hit)))return {error:'Control is covered or outside the viewport. Rescan.'};
 if(req.action==='click'&&t.kind==='click'){e.click();return {message:'Clicked '+t.label}}
 if(req.action==='search'&&t.kind==='search'&&typeof req.text==='string'&&req.text.length<=250){e.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,req.text);e.dispatchEvent(new Event('input',{bubbles:true}));return {message:'Search text entered; submit manually.'}}
 return {error:'Action not permitted.'}
}
function commandPlan(command,targets){
 const c=command.trim(),s=c.match(/^scroll\s+(up|down)$/i);if(s)return {action:'scroll',direction:s[1].toLowerCase()};
 const q=c.match(/^search\s+(?:for\s+)?(.+)$/i);if(q){const f=targets.filter(t=>t.kind==='search');return f.length===1?{action:'search',target:f[0],text:q[1]}:{error:'Exactly one search field is needed.'}}
 const m=c.match(/^(?:click|open)\s+(.+)$/i);if(m){const n=m[1].trim().toLowerCase(),exact=targets.filter(t=>t.kind==='click'&&t.label.toLowerCase()===n),matches=exact.length?exact:targets.filter(t=>t.kind==='click'&&t.label.toLowerCase().includes(n));return matches.length===1?{action:'click',target:matches[0]}:{error:matches.length?'Several matches; select a control.':'No matching control.'}}
 return {error:'Try click Courses, scroll down, or search for biology.'}
}
