/* Wiener Schmäh Lab – deciding on a page, point by point.
   A decision page marks its major points with data-point="short-id" (on a heading, or on a wrapping element;
   optional data-point-title="…"). The Lab adds Accept / Refine / Decline and a comment field under every point,
   tappable options (.opts[data-pick] .opt), and one "Your decision" block at the end of the page with the
   whole-page verdict, an overall comment, Save draft and "Decision made".
   Pages need no script of their own. A page without data-point gets only the end block.

   Saving: every change is kept in this browser (localStorage) at once. "Save draft" also keeps one draft comment
   on the decision issue (marked <!-- lab-draft … -->), so the state survives a cleared browser or another device.
   "Decision made" posts one comment "**Decision: <word>**" with the points, sets one decision: label (Lab.decide),
   removes the draft comment and clears the browser draft. The comment ends with <!-- lab-decision {json} -->
   for the role threads to parse. Format: see WienerSchmaeh team/decision-comments.md.

   Discuss: every point also has "💬 Discuss". It copies a start prompt (the point, André's comment, everything
   already judged on the page, the owning role from the issue's role: labels or data-owner) for the project chat,
   where a role thread talks it through live. That thread ends with an agreed result and posts it on the issue as
   a comment holding <!-- lab-discussion {json} -->. The page shows the newest one per point in place of the
   comment field ("Interactive discussion held"), and it goes into "Decision made" with the rest. */
(function(){
const VERD={accept:{sym:'✓',word:'Accept'},refine:{sym:'↻',word:'Refine'},decline:{sym:'✗',word:'Decline'}};
const ORDER=['accept','refine','decline'];
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* JSON that is safe inside an HTML comment: < and > only occur inside strings, so escaping them rules out "-->" */
const hidden=o=>JSON.stringify(o).replace(/</g,'\\u003c').replace(/>/g,'\\u003e');
const DRAFT=/<!-- lab-draft ([\s\S]*?) -->/;
const DISC=/<!-- lab-discussion ([\s\S]*?) -->/;
const KIND={decided:{word:'Decided in the discussion',short:'Decided',v:'accept'},iteration:{word:'Basis for the next iteration',short:'Next iteration',v:'refine'}};
const ROLE={systems:'Systems designer',balancing:'Balancing analyst',level:'Level & scenario designer',narrative:'Narrative & world designer','ux-art':'UX/UI & art director',developer:'Developer/tech lead',playtester:'Critical playtester',producer:'Producer'};

let item=null,S=null,doc=null,pts=[],hooks={};
/* discussion results on the issue since the last decision, newest per point id; roles from the issue's role: labels */
let disc={},roles=[];
/* what the issue says: ready = checked once since the page opened; base = id of the newest "**Decision:" comment
   when this draft started (0 = none); decided = that comment; locked = issue accepted/declined and not reopened here */
let sync={ready:false,decided:null,locked:false,unlocked:false};

function key(i){return 'wienerschmaeh-draft:'+i.issue}
function blank(i,base){return {v:1,page:i.id,issue:i.issue,base:base??null,updated:null,points:{},picks:{},overall:{v:null,c:''}}}
function hasContent(s){return Object.values(s.points).some(e=>e.v||(e.c||'').trim())||Object.keys(s.picks).length||s.overall.v||(s.overall.c||'').trim()}
function valid(s){return s&&s.v===1&&typeof s.points==='object'&&s.points&&typeof s.picks==='object'&&s.picks&&s.overall}
function loadLocal(i){try{const s=JSON.parse(ls.get(key(i))||'null');if(valid(s))return s}catch(e){}return blank(i)}
function persist(){if(!item)return;S.updated=new Date().toISOString();ls.set(key(item),JSON.stringify(S));paintSummary();status()}
const hhmm=iso=>{try{return new Date(iso).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}catch(e){return ''}};

/* ---------- reading the page ---------- */
function findPoints(d){
 const out=[],seen=new Set();
 d.querySelectorAll('[data-point]').forEach((el,n)=>{
  let id=(el.getAttribute('data-point')||'').trim().slice(0,60)||('p'+(n+1));
  while(seen.has(id))id+='-'+(n+1);seen.add(id);
  const title=(el.getAttribute('data-point-title')||el.textContent||id).replace(/\s+/g,' ').trim().slice(0,120);
  out.push({id,title,el});
 });
 return out;
}
/* Where the controls for a point go: under a heading → before the next heading of the same or a higher level,
   the next point or the "Please decide" box; on any other element → at its end. */
function placeFor(el){
 const m=/^H([1-6])$/.exec(el.tagName);
 if(!m)return {parent:el,before:null};
 const lvl=+m[1];let n=el.nextElementSibling;
 while(n){const h=/^H([1-6])$/.exec(n.tagName);
  if((h&&+h[1]<=lvl)||n.matches('[data-point],.ask,.labfinal,script'))break;n=n.nextElementSibling}
 return {parent:el.parentNode,before:n};
}

/* ---------- building the controls ---------- */
const CSS=`
.labpt button,.labfinal button{-webkit-tap-highlight-color:transparent}
.labpt{margin:14px 0 8px;padding:10px 12px 12px;border:1.5px dashed var(--line,light-dark(#d6c9b1,#3d3428));border-radius:12px;background:var(--card,light-dark(#fffdf7,#221d16));display:grid;gap:8px;scroll-margin-top:12px}
.labpt[data-v]{border-style:solid}
.labpt[data-v=accept]{border-color:var(--ok,light-dark(#2f7a3a,#6cc47a))}.labpt[data-v=refine]{border-color:var(--lab-refine)}.labpt[data-v=decline]{border-color:var(--lab-decline)}
.labpt-h{font-size:13px;color:var(--muted,light-dark(#6b5d4c,#a99a84));line-height:1.3}
.labpt-h b{color:var(--ink,light-dark(#2b2118,#ece3d3));font-weight:600}
.labv{display:flex;flex-wrap:wrap;gap:6px}
.labv button{flex:1 1 0;min-width:6.5em;max-width:12em;min-height:44px;padding:0 10px;border-radius:999px;border:1px solid var(--line,light-dark(#d6c9b1,#3d3428));background:var(--bg,light-dark(#f6f0e3,#17140f));color:var(--ink,light-dark(#2b2118,#ece3d3));font:600 15px "IBM Plex Sans Condensed",system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.labv button[aria-pressed=true]{color:light-dark(#fff,#17140f);border-color:transparent}
.labv button[data-v=accept][aria-pressed=true]{background:var(--ok,light-dark(#2f7a3a,#6cc47a))}
.labv button[data-v=refine][aria-pressed=true]{background:var(--lab-refine)}
.labv button[data-v=decline][aria-pressed=true]{background:var(--lab-decline);color:#fff}
.labpt textarea,.labfinal textarea{display:block;width:100%;min-height:46px;resize:vertical;border:1px solid var(--line,light-dark(#d6c9b1,#3d3428));border-radius:8px;padding:8px 10px;background:var(--bg,light-dark(#f6f0e3,#17140f));color:var(--ink,light-dark(#2b2118,#ece3d3));font:16px/1.4 "IBM Plex Sans Condensed",system-ui,sans-serif}
.labfinal{margin:22px 0 8px;padding:14px 16px 16px;border:2px solid var(--accent,light-dark(#8b2a1c,#d97a62));border-radius:14px;background:var(--card,light-dark(#fffdf7,#221d16));display:grid;gap:10px;scroll-margin-top:12px}
.labfinal h2{margin:0}
.labsum{list-style:none;margin:0;padding:0;display:grid;gap:4px;font-size:15px}
.labsum li{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:baseline;padding:5px 0;border-bottom:1px solid var(--line,light-dark(#d6c9b1,#3d3428))}
.labsum a{color:inherit;text-decoration:underline;text-decoration-color:var(--line,light-dark(#d6c9b1,#3d3428));cursor:pointer;flex:1 1 12em}
.labsum q{flex:1 1 100%;color:var(--muted,light-dark(#6b5d4c,#a99a84));font-size:14px;quotes:"“" "”"}
.labchip{font-size:13px;font-weight:600;border-radius:999px;padding:1px 9px;border:1px solid var(--line,light-dark(#d6c9b1,#3d3428));color:var(--muted,light-dark(#6b5d4c,#a99a84));white-space:nowrap}
.labchip.accept{background:var(--ok,light-dark(#2f7a3a,#6cc47a));border-color:transparent;color:light-dark(#fff,#17140f)}
.labchip.refine{background:var(--lab-refine);border-color:transparent;color:light-dark(#fff,#17140f)}
.labchip.decline{background:var(--lab-decline);border-color:transparent;color:#fff}
.labh{font-size:13px;color:var(--muted,light-dark(#6b5d4c,#a99a84));margin:0}
.labh b{color:var(--ink,light-dark(#2b2118,#ece3d3));font-size:15px}
.labrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.labrow button{min-height:48px;padding:0 18px;border-radius:10px;border:1px solid var(--line,light-dark(#d6c9b1,#3d3428));background:var(--bg,light-dark(#f6f0e3,#17140f));color:var(--ink,light-dark(#2b2118,#ece3d3));font:600 16px "IBM Plex Sans Condensed",system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.labrow button.labsend{background:var(--accent,light-dark(#8b2a1c,#d97a62));border-color:var(--accent,light-dark(#8b2a1c,#d97a62));color:light-dark(#fff,#17140f);flex:1 1 14em}
.labrow button[disabled]{opacity:.5;cursor:not-allowed}
.lablock{background:var(--accent-bg,color-mix(in srgb,var(--accent,light-dark(#8b2a1c,#d97a62)) 16%,var(--card,light-dark(#fffdf7,#221d16))));border-radius:8px;padding:8px 10px}
.lablock button{margin-left:6px;min-height:36px;padding:0 10px;border-radius:8px;border:1px solid var(--accent,light-dark(#8b2a1c,#d97a62));background:var(--card,light-dark(#fffdf7,#221d16));color:var(--ink,light-dark(#2b2118,#ece3d3));font:600 14px "IBM Plex Sans Condensed",system-ui,sans-serif}
.labpt :disabled,.labfinal .labv :disabled,.labfinal textarea:disabled{opacity:.55;cursor:not-allowed}
.labmsg{font-size:14px;margin:0;min-height:1.3em}
.labmsg.ok{color:var(--ok,light-dark(#2f7a3a,#6cc47a))}.labmsg.bad{color:var(--lab-decline)}
.opts[data-pick] .opt{cursor:pointer;position:relative;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.opts[data-pick] .opt[aria-pressed=true]::after{content:"✓ your pick";position:absolute;top:10px;right:12px;font:600 13px "IBM Plex Sans Condensed",system-ui,sans-serif;color:var(--accent,light-dark(#8b2a1c,#d97a62))}
.opts[data-pick] .opt[aria-pressed=true] b{padding-right:6.5em}
.opts[data-pick] .opt[aria-pressed=true]{background:var(--accent-bg,color-mix(in srgb,var(--accent,light-dark(#8b2a1c,#d97a62)) 16%,var(--card,light-dark(#fffdf7,#221d16))));border:2px solid var(--accent,light-dark(#8b2a1c,#d97a62))}
.labpt [hidden]{display:none!important}
.labv button.labdbtn{flex:0 1 auto;min-width:0;border-style:dashed;color:var(--accent,light-dark(#8b2a1c,#d97a62));background:var(--card,light-dark(#fffdf7,#221d16))}
.labdisc{border-left:4px solid var(--accent,light-dark(#8b2a1c,#d97a62));background:var(--accent-bg,color-mix(in srgb,var(--accent,light-dark(#8b2a1c,#d97a62)) 16%,var(--card,light-dark(#fffdf7,#221d16))));border-radius:8px;padding:8px 10px;font-size:15px;line-height:1.45}
.labdisc .labdk{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:baseline;font-size:13px;color:var(--muted,light-dark(#6b5d4c,#a99a84));margin-bottom:3px}
.labdisc .labdk b{color:var(--ink,light-dark(#2b2118,#ece3d3));font-size:14px}
.labdisc{color:var(--ink,light-dark(#2b2118,#ece3d3))}
.labdisc .labdr{white-space:pre-wrap}
.labdisc details{margin-top:4px;font-size:13px;color:var(--muted,light-dark(#6b5d4c,#a99a84))}
.labask{font-size:14px;border:1px dashed var(--accent,light-dark(#8b2a1c,#d97a62));border-radius:8px;padding:8px 10px;display:grid;gap:6px}
.labask textarea{font-size:13px;min-height:120px}
.labask .labrow button{min-height:40px;font-size:14px;padding:0 12px}
:root{--lab-refine:light-dark(#9a6a12,#b8862a);--lab-decline:light-dark(#a3322b,#c0504a)}
`;
function vButtons(){return ORDER.map(v=>`<button type="button" data-v="${v}" aria-pressed="false">${VERD[v].sym} ${VERD[v].word}</button>`).join('')}
function grow(t){t.style.height='auto';t.style.height=Math.min(t.scrollHeight+2,420)+'px'}

function inject(d){
 doc=d;pts=findPoints(d);
 if(!d.getElementById('lab-decide-css')){const st=d.createElement('style');st.id='lab-decide-css';st.textContent=CSS;d.head.appendChild(st)}
 d.querySelectorAll('.labpt,.labfinal').forEach(x=>x.remove());
 for(const p of pts){
  const w=d.createElement('div');w.className='labpt';w.id='lab-pt-'+p.id;w.dataset.for=p.id;
  w.innerHTML=`<div class="labpt-h">Your verdict on <b>${esc(p.title)}</b></div><div class="labv" role="group" aria-label="Verdict on ${esc(p.title)}">${vButtons()}<button type="button" class="labdbtn" title="Talk this point through live with the role that owns it">💬 Discuss</button></div><div class="labdisc" hidden></div><textarea rows="2" aria-label="Comment on ${esc(p.title)}" placeholder="Comment on this point (optional)"></textarea><div class="labask" hidden></div>`;
  const at=placeFor(p.el);at.parent.insertBefore(w,at.before);
  w.querySelectorAll('[data-v]').forEach(b=>b.addEventListener('click',()=>{const e=S.points[p.id]||(S.points[p.id]={v:null,c:''});e.t=p.title;e.v=e.v===b.dataset.v?null:b.dataset.v;paintPoint(p);persist()}));
  const ta=w.querySelector('textarea');ta.addEventListener('input',()=>{const e=S.points[p.id]||(S.points[p.id]={v:null,c:''});e.t=p.title;e.c=ta.value;grow(ta);persist()});
  w.querySelector('.labdbtn').addEventListener('click',()=>discuss(p));
 }
 const f=d.createElement('section');f.className='labfinal';f.id='lab-final';f.setAttribute('aria-label','Your decision');
 f.innerHTML=`<h2>Your decision</h2>
 ${pts.length?'<ol class="labsum"></ol>':''}
 <p class="labh labpicks" hidden></p>
 <div><p class="labh"><b>Whole page</b> <span class="labsug"></span></p><div class="labv labovr" role="group" aria-label="Verdict on the whole page" style="margin-top:6px">${vButtons()}</div></div>
 <p class="labh lablock" hidden></p>
 <textarea class="labc" rows="3" aria-label="Overall comment" placeholder="Overall comment (optional): read in the context of this page"></textarea>
 <div class="labrow"><button type="button" class="labrest" hidden></button><button type="button" class="labsave">Save draft</button><button type="button" class="labsend" disabled>Decision made</button></div>
 <p class="labmsg" role="status"></p>
 <p class="labh">Your choices are kept in this browser as you go. <b style="font-size:13px">Save draft</b> also keeps a copy on issue #${esc(item.issue)}, so you can carry on later or on another device. Nothing reaches the team until you press <b style="font-size:13px">Decision made</b>.</p>`;
 const asks=d.querySelectorAll('.ask');const last=asks[asks.length-1];
 if(last&&!last.closest('.labfinal')&&last.parentNode)last.parentNode.insertBefore(f,last.nextSibling);
 else (d.querySelector('.wrap')||d.body).appendChild(f);
 f.querySelectorAll('.labovr [data-v]').forEach(b=>b.addEventListener('click',()=>{S.overall.v=S.overall.v===b.dataset.v?null:b.dataset.v;persist()}));
 const oc=f.querySelector('.labc');oc.addEventListener('input',()=>{S.overall.c=oc.value;grow(oc);persist()});
 f.querySelector('.labsave').addEventListener('click',saveToIssue);
 f.querySelector('.labrest').addEventListener('click',()=>{openPoints().forEach(p=>{const e=S.points[p.id]||(S.points[p.id]={v:null,c:''});e.t=p.title;e.v='accept';paintPoint(p)});persist()});
 f.querySelector('.labsend').addEventListener('click',send);
 f.addEventListener('click',e=>{const a=e.target.closest('a[data-go]');if(a){e.preventDefault();const t=d.getElementById('lab-pt-'+a.dataset.go);if(t)t.scrollIntoView({behavior:'smooth',block:'center'})}});
 /* tappable options: one pick per question (data-pick), like radio buttons; a second tap clears it */
 d.addEventListener('click',e=>{const o=e.target.closest('.opts[data-pick] .opt');if(!o||!S||!sync.ready||sync.locked)return;const g=o.closest('.opts[data-pick]');
  const grp=(g.getAttribute('data-pick')||'Option').trim().slice(0,80),val=optValue(o);
  if(S.picks[grp]===val){delete S.picks[grp]}else S.picks[grp]=val;paintPicks();persist()});
 paintAll();
}
function optValue(o){return (o.getAttribute('data-value')||(o.querySelector('b')||o).textContent).replace(/\s+/g,' ').trim().slice(0,200)}

/* ---------- painting from state ---------- */
function paintPoint(p){if(!doc)return;const w=doc.getElementById('lab-pt-'+p.id);if(!w)return;const e=S.points[p.id]||{};
 if(e.v)w.dataset.v=e.v;else delete w.dataset.v;
 w.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===e.v)));
 const ta=w.querySelector('textarea');if(ta.value!==(e.c||'')){ta.value=e.c||'';grow(ta)}
 /* a discussion result replaces the comment field; the comment André wrote before it stays in the draft */
 const r=disc[p.id],box=w.querySelector('.labdisc');ta.hidden=!!r;box.hidden=!r;
 w.querySelector('.labdbtn').textContent=r?'💬 Discuss again':'💬 Discuss';
 if(r){const k=KIND[r.kind]||KIND.iteration;
  box.innerHTML=`<div class="labdk"><b>💬 Interactive discussion held</b><span>${esc(when(r.at))}${r.role?' · with '+esc(r.role):''}</span><span class="labchip ${k.v}">${esc(k.word)}</span></div><div class="labdr"><b>Agreed:</b> ${esc(r.result)}</div>`+
   (e.v&&e.v!==k.v?`<div class="labdk" style="margin-top:4px">⚠ Your verdict says ${esc(VERD[e.v].word)}; the discussion points to ${esc(VERD[k.v].word)}. Check which you mean.</div>`:'')+
   (r.thread?`<details><summary>The discussion</summary><a href="${esc(r.thread)}" target="_blank" rel="noopener">open the discussion thread</a></details>`:'')+
   ((e.c||'').trim()?`<details><summary>Your comment before the discussion</summary>${esc(e.c.trim())}</details>`:'')+
   (r.url?`<details><summary>Where it was posted</summary><a href="${esc(r.url)}" target="_blank" rel="noopener">comment on issue #${esc(item.issue)}</a></details>`:'')}
 const ask=w.querySelector('.labask');if(!e.ask||r&&r.at>e.ask){ask.hidden=true;ask.innerHTML=''}
 else if(ask.hidden){ask.hidden=false;ask.innerHTML=`<div>💬 <b>Discussion asked for</b> ${esc(when(e.ask))}. Paste the start prompt into the project chat; the agreed result appears here.</div><div class="labrow"><button type="button" class="labcopy">Copy the prompt again</button><button type="button" class="labshow">Show it</button><button type="button" class="labforget">Cancel</button></div><textarea readonly hidden aria-label="Start prompt"></textarea>`;
  ask.querySelector('.labcopy').onclick=()=>discuss(p);
  ask.querySelector('.labshow').onclick=()=>showPrompt(p);
  ask.querySelector('.labforget').onclick=()=>{delete e.ask;paintPoint(p);persist()}}}
function paintPicks(){if(!doc)return;
 doc.querySelectorAll('.opts[data-pick]').forEach(g=>{const grp=(g.getAttribute('data-pick')||'Option').trim().slice(0,80);g.querySelectorAll('.opt').forEach(o=>o.setAttribute('aria-pressed',String(S.picks[grp]===optValue(o))))});
 const pp=doc.querySelector('.labfinal .labpicks');if(!pp)return;const e=Object.entries(S.picks);pp.hidden=!e.length;
 pp.innerHTML=e.map(([g,v])=>`Your pick · ${esc(g)}: <b>${esc(v)}</b>`).join('<br>')}
function orphans(){const on=new Set(pts.map(p=>p.id));return Object.entries(S.points).filter(([id,e])=>!on.has(id)&&(e.v||(e.c||'').trim()))}
/* Accept and Decline close the issue, so they are only suggested when EVERY point says so;
   any Refine or Decline among the answered points suggests Refine; otherwise no suggestion yet. */
function suggestion(){
 if(!pts.length)return null;const vs=pts.map(p=>(S.points[p.id]||{}).v).filter(Boolean);
 if(!vs.length)return null;
 if(vs.length===pts.length&&vs.every(v=>v==='decline'))return 'decline';
 if(vs.some(v=>v!=='accept'))return 'refine';
 return vs.length===pts.length?'accept':null;
}
const openPoints=()=>pts.filter(p=>!(S.points[p.id]||{}).v);
const overall=()=>S.overall.v||suggestion();
function paintSummary(){if(!doc)return;const f=doc.querySelector('.labfinal');if(!f)return;
 const ol=f.querySelector('.labsum');
 if(ol){const row=(id,e,title,go)=>`<li>${go?`<a data-go="${esc(id)}" href="#">${esc(title)}</a>`:`<span style="flex:1 1 12em">${esc(title)} <i class="labh">(earlier version of the page)</i></span>`}<span class="labchip ${e.v||''}">${e.v?VERD[e.v].sym+' '+VERD[e.v].word:'no verdict yet'}</span>${disc[id]?`<q>💬 ${esc((KIND[disc[id].kind]||KIND.iteration).short)}: ${esc(disc[id].result.slice(0,160))}${disc[id].result.length>160?'…':''}</q>`:(e.c||'').trim()?`<q>${esc(e.c.trim().slice(0,160))}${e.c.trim().length>160?'…':''}</q>`:''}</li>`;
  ol.innerHTML=pts.map(p=>row(p.id,S.points[p.id]||{},p.title,true)).join('')+orphans().map(([id,e])=>row(id,e,e.t||id,false)).join('')}
 const sug=suggestion(),ov=overall();
 f.querySelectorAll('.labovr [data-v]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===ov)));
 const open=openPoints().length,pl=n=>n+' point'+(n>1?'s':'');
 f.querySelector('.labsug').textContent=S.overall.v?(sug&&sug!==S.overall.v?`· your choice (your points suggest ${VERD[sug].word})`:'· your choice')
  :sug?`· suggested from your points${open?`, ${open} still without a verdict`:''}; tap to change`:pts.length?(open<pts.length?`· ${pl(open)} still without a verdict`:'· give each point a verdict, or choose here'):'· choose one';
 const oc=f.querySelector('.labc');if(oc.value!==(S.overall.c||'')){oc.value=S.overall.c||'';grow(oc)}
 /* Accept closes the issue: every point needs a verdict first */
 const blockAccept=ov==='accept'&&open>0;
 const rest=f.querySelector('.labrest');rest.hidden=!(open>0&&open<pts.length&&pts.length);rest.textContent=`✓ Accept the other ${pl(open)}`;
 const send=f.querySelector('.labsend');send.disabled=!ov||blockAccept||!sync.ready||sync.locked;
 send.textContent=!ov?'Decision made':blockAccept?`Accept needs a verdict on every point (${open} left)`:`Decision made: ${VERD[ov].word}`+(open?` (${pl(open)} without a verdict)`:'');
 const lk=f.querySelector('.lablock');const d=sync.decided;
 lk.hidden=!(sync.locked||!sync.ready);
 lk.innerHTML=!sync.ready?'Checking the issue for your saved draft…':`<b>Already decided${d?`: ${esc(d.word)} (${esc(when(d.at))})`:''}.</b> This page is locked so nothing is sent twice. <button type="button" class="labunlock">Change the decision</button>`;
 const u=lk.querySelector('.labunlock');if(u)u.onclick=()=>{sync.unlocked=true;sync.locked=false;paintAll()};
 const off=!sync.ready||sync.locked;
 doc.querySelectorAll('.labpt button,.labpt textarea,.labfinal .labovr button,.labfinal textarea,.labfinal .labsave,.labfinal .labrest').forEach(x=>{x.disabled=off});
}
const when=iso=>{try{return new Date(iso).toLocaleString([],{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}catch(e){return ''}};
function paintAll(){pts.forEach(paintPoint);paintPicks();paintSummary();status()}
function status(t){if(!hooks.status||!item)return;
 const done=pts.filter(p=>(S.points[p.id]||{}).v).length;
 hooks.status(t||[pts.length?`${done} of ${pts.length} points`:'',S.updated?`saved ${hhmm(S.updated)}`:''].filter(Boolean).join(' · '))}
function msg(t,cls){if(!doc)return;const m=doc.querySelector('.labfinal .labmsg');if(!m)return;m.textContent=t;m.className='labmsg'+(cls?' '+cls:'')}

/* ---------- draft on the issue ---------- */
/* reads the issue: its newest decision comment, the draft comment and whether it is accepted/declined */
async function readIssue(issue){
 let cs=[];for(let pg=1;pg<=10;pg++){const p=await Lab.gh(`/repos/${Lab.APP}/issues/${issue}/comments?per_page=100&page=${pg}`)||[];cs=cs.concat(p);if(p.length<100)break}
 const dc=cs.filter(c=>/^\*\*Decision: /.test(c.body||'')).pop();
 const decided=dc?{id:dc.id,at:dc.created_at,word:(/^\*\*Decision: ([^*]+)\*\*/.exec(dc.body)||[])[1]||''}:null;
 const c=cs.filter(c=>DRAFT.test(c.body||'')).pop();let draft=null;
 if(c){draft={id:c.id,state:null};try{const s=JSON.parse(DRAFT.exec(c.body)[1]);if(valid(s))draft.state=s}catch(e){}}
 let closedBy=null,rl=[];try{const is=await Lab.gh(`/repos/${Lab.APP}/issues/${issue}`);const l=(is.labels||[]).map(x=>x.name);closedBy=l.includes('decision: accepted')?'accepted':l.includes('decision: declined')?'declined':null;
  rl=l.filter(n=>n.startsWith('role: ')).map(n=>ROLE[n.slice(6)]||n.slice(6))}catch(e){}
 const base=decided?decided.id:0;
 /* discussion results posted after the newest decision: the newest per point counts */
 const ds={};for(const c of cs){if(c.id<=base)continue;const m=DISC.exec(c.body||'');if(!m)continue;
  try{const o=JSON.parse(m[1]);const pt=String(o.point||'').trim();if(!pt||typeof o.result!=='string'||!o.result.trim())continue;
   ds[pt]={kind:o.kind==='decided'?'decided':'iteration',result:o.result.trim().slice(0,2000),role:String(o.role||'').slice(0,60),thread:/^https:\/\//.test(o.thread||'')?String(o.thread).slice(0,300):'',at:c.created_at,id:c.id,url:c.html_url}}catch(e){}}
 return {decided,base,draft,closedBy,disc:ds,roles:rl};
}
/* Before writing to the issue: has a decision been sent since this draft started (e.g. from another device)?
   Then nothing is posted, the stale draft is dropped and the page locks. */
async function stillCurrent(it){
 const r=await readIssue(it.issue);if(item!==it)return false;
 if(S.base==null)S.base=r.base;
 if(r.base!==S.base){sync.decided=r.decided;sync.locked=!!r.closedBy;sync.unlocked=false;
  ls.set(key(it),null);S=blank(it,r.base);disc=r.disc;
  if(r.draft)try{await Lab.gh(`/repos/${Lab.APP}/issues/comments/${r.draft.id}`,{method:'DELETE'})}catch(e){}
  paintAll();msg(`Nothing sent: a decision (${r.decided?r.decided.word+', '+when(r.decided.at):'?'}) was already made, probably on another device. Your old draft was cleared.`,'bad');return false}
 return r;
}
async function saveToIssue(){
 const it=item;if(!it||!sync.ready||sync.locked)return;persist();msg('Saving the draft to the issue…');
 let r;try{r=await stillCurrent(it)}catch(e){r=null;msg(`Kept in this browser, but could not reach the issue (${e.message}).`,'bad');return}
 if(!r)return;persist();
 const done=pts.filter(p=>(S.points[p.id]||{}).v).length;
 const body=`📝 **Draft, not a decision yet.** André is still working through this page; nothing to act on until a "**Decision: …**" comment follows.\n\n${pts.length?`${done} of ${pts.length} points have a verdict so far. `:''}Saved ${new Date().toISOString().slice(0,16).replace('T',' ')} UTC.\n\n<!-- lab-draft ${hidden(S)} -->\n<sub>Saved from the Wiener Schmäh Lab · this comment is replaced on the next save and removed when the decision is sent</sub>`;
 try{const ex=r.draft;
  if(ex)await Lab.gh(`/repos/${Lab.APP}/issues/comments/${ex.id}`,{method:'PATCH',body:JSON.stringify({body})});
  else await Lab.gh(`/repos/${Lab.APP}/issues/${it.issue}/comments`,{method:'POST',body:JSON.stringify({body})});
  if(item===it){msg(`Draft saved here and on issue #${it.issue} (${hhmm(new Date().toISOString())}).`,'ok');status()}}
 catch(e){if(item===it)msg(`Kept in this browser, but not on the issue (${e.message}).`+(e.code===403||e.code===404?' Your key needs Issues: read and write.':''),'bad')}
}

/* ---------- sending ---------- */
/* visible text: escape < so a typed "<!--" cannot hide the rest of the comment on GitHub */
const md=t=>String(t??'').replace(/</g,'&lt;');
function quoteLines(t){return md(t.trim()).split(/\r?\n/).map(l=>'  > '+l).join('\n')}
function compose(v){
 const lines=[];const oc=(S.overall.c||'').trim();
 lines.push(oc?md(oc):'_(no overall comment)_');
 const rows=pts.map(p=>({id:p.id,title:p.title,...(S.points[p.id]||{})})).concat(orphans().map(([id,e])=>({id,title:(e.t||id)+' (earlier version of the page)',...e})));
 if(rows.length){lines.push('','**Per point**');
  for(const r of rows){const c=(r.c||'').trim();
   const dr=disc[r.id];
   lines.push(`- ${r.v?VERD[r.v].sym+' **'+VERD[r.v].word+'**':'– _no verdict_'} · ${md(r.title)}`+(c||dr?':':''));
   if(dr)lines.push(`  💬 _Interactive discussion held_ · ${(KIND[dr.kind]||KIND.iteration).word}:`,quoteLines(dr.result));
   if(c){if(dr)lines.push('  _Comment before the discussion:_');lines.push(quoteLines(c))}}}
 const pk=Object.entries(S.picks);if(pk.length){lines.push('');pk.forEach(([g,val])=>lines.push(`**Pick (${md(g)}):** ${md(val)}`))}
 const data={v:1,page:item.id,issue:item.issue,verdict:v,suggested:suggestion(),comment:oc,
  points:rows.map(r=>{const o={id:r.id,title:r.title,verdict:r.v||null,comment:(r.c||'').trim()};const dr=disc[r.id];
   if(dr)o.discussion={kind:dr.kind,result:dr.result,comment:dr.id};return o}),picks:S.picks};
 lines.push('',`<!-- lab-decision ${hidden(data)} -->`);
 return lines.join('\n');
}
let sending=false;
async function send(){
 const it=item;const v=overall();if(!it||!v||sending||!sync.ready||sync.locked){if(it&&!v)msg('Choose Accept, Refine or Decline for the whole page first.','bad');return}
 if(v==='accept'&&openPoints().length){msg('Accept closes the issue: give every point a verdict first.','bad');return}
 const b=doc.querySelector('.labfinal .labsend');b.disabled=true;sending=true;msg('Sending…');
 let res,r;
 try{r=await stillCurrent(it);if(!r){sending=false;return}res=await Lab.decide(it.issue,v,compose(v))}
 catch(e){sending=false;if(item===it){msg('Could not send ('+e.message+').'+(e.code===403||e.code===404?' Your key needs Issues: read and write.':'')+' Your draft is still here.','bad');paintSummary()}return}
 if(r.draft)try{await Lab.gh(`/repos/${Lab.APP}/issues/comments/${r.draft.id}`,{method:'DELETE'})}catch(e){}
 ls.set(key(it),null);
 let after=null;try{after=await readIssue(it.issue)}catch(e){}
 sending=false;if(item!==it)return;
 S=blank(it,after?after.base:null);disc=after?after.disc:{};sync.decided=after&&after.decided;sync.locked=!!(after&&after.closedBy);sync.unlocked=false;paintAll();msg(`Sent: ${res.word}. Posted to issue #${it.issue}; the team picks it up from there.`,'ok');
 if(hooks.sent)hooks.sent(res);
}

/* ---------- discussing a point ---------- */
/* keeps the newest discussion results; a point without a verdict takes the one the result implies
   (decided → Accept, next iteration → Refine) once per result, so André can still change it */
function takeDisc(r){disc=r.disc||{};roles=r.roles||[];let ch=false;
 for(const p of pts.length?pts:Object.keys(disc).map(id=>({id}))){const d=disc[p.id];if(!d)continue;const e=S.points[p.id]||(S.points[p.id]={v:null,c:''});
  if(p.title)e.t=p.title;if(e.dv!==d.id){e.dv=d.id;if(!e.v)e.v=(KIND[d.kind]||KIND.iteration).v;ch=true}}
 if(ch){S.updated=new Date().toISOString();ls.set(key(item),JSON.stringify(S))}}
function pointText(p){const at=placeFor(p.el);let out=[];
 if(at.parent===p.el){out.push(p.el.innerText||p.el.textContent)}
 else{let n=p.el.nextElementSibling;while(n&&n!==at.before){if(!n.matches('.labpt,.labfinal,script,style'))out.push(n.innerText||n.textContent);n=n.nextElementSibling}}
 const t=out.join('\n').replace(/[ \t]+/g,' ').replace(/\n\s*\n+/g,'\n').trim();return t.length>3000?t.slice(0,3000)+' …':t}
function ownerOf(p){const o=(p.el.closest('[data-owner]')||doc.querySelector('[data-owner]')||{getAttribute:()=>''}).getAttribute('data-owner');return o?[o.trim()]:roles}
function prompt(p){const e=S.points[p.id]||{},own=ownerOf(p),L=[];
 const head=(doc.querySelector('h1')||{}).textContent||item.title||item.id,lede=(doc.querySelector('.lede')||{}).textContent||'';
 L.push(`💬 Discuss a point of ${item.id} (decision issue nechromus/WienerSchmaeh#${item.issue}) live with ${own.length?'the '+own[0]:'the role that owns it'}.`,'');
 L.push(`Page: ${head.replace(/\s+/g,' ').trim()}`,lede?`What it is about: ${lede.replace(/\s+/g,' ').trim()}`:'',`Page file: lab/${item.id}/index.html`,`Point: "${p.title}" (data-point="${p.id}")`,`Owner: ${own.join(', ')||'unknown, please pick the fitting role'}`,'');
 L.push('## The point on the page',pointText(p),'');
 L.push('## My comment on it so far',(e.c||'').trim()||'(none yet)','');
 const d=disc[p.id];if(d)L.push('## An earlier discussion on this point agreed',`${(KIND[d.kind]||KIND.iteration).word}: ${d.result}`,'');
 const other=pts.filter(q=>q!==p).map(q=>{const x=S.points[q.id]||{},dq=disc[q.id];
  return `- ${q.title}: ${x.v?VERD[x.v].word:'no verdict yet'}${dq?` · discussion agreed (${(KIND[dq.kind]||KIND.iteration).short}): ${dq.result}`:''}${(x.c||'').trim()?` · my comment: ${x.c.trim()}`:''}`});
 const pk=Object.entries(S.picks).map(([g,v])=>`- Pick (${g}): ${v}`);
 L.push('## Already judged on this page (my draft so far)',...(other.length?other:['- (no other points)']),...pk);
 if((S.overall.c||'').trim())L.push(`- Overall comment so far: ${S.overall.c.trim()}`);
 L.push('','## How this ends',
  'Talk it through with me, back and forth, until we agree. Then state one **Agreed result** in a sentence or two and say which kind it is:',
  '- **Decided**: this point is settled. It goes into my "Decision made" with the rest of the page and is logged then.',
  '- **Next iteration**: an agreed basis for the next version of this page.',
  `Read it back to me, then post it on nechromus/WienerSchmaeh#${item.issue} with tools/discussion.py (team/decision-comments.md → "Discuss a point live") for point "${p.id}", so it shows on the decision page under this point. Don't log it or change the page before my "Decision made".`);
 return L.filter((x,i,a)=>!(x===''&&a[i-1]==='')).join('\n')}
async function copyText(t){
 const tries=[()=>doc.defaultView.navigator.clipboard.writeText(t),()=>navigator.clipboard.writeText(t)];
 for(const f of tries){try{await f();return true}catch(e){}}
 try{const x=doc.createElement('textarea');x.value=t;x.setAttribute('readonly','');x.style.cssText='position:fixed;top:0;left:0;opacity:0';doc.body.appendChild(x);x.select();x.setSelectionRange(0,t.length);const ok=doc.execCommand('copy');x.remove();if(ok)return true}catch(e){}
 return false}
function showPrompt(p){const w=doc.getElementById('lab-pt-'+p.id);if(!w)return;const t=w.querySelector('.labask textarea');if(!t)return;t.hidden=false;t.value=prompt(p);grow(t);t.focus();t.select()}
async function discuss(p){if(!S||!sync.ready||sync.locked)return;const text=prompt(p);
 const e=S.points[p.id]||(S.points[p.id]={v:null,c:''});e.t=p.title;e.ask=new Date().toISOString();paintPoint(p);persist();
 const ok=await copyText(text);const w=doc&&doc.getElementById('lab-pt-'+p.id);if(!w)return;
 const ask=w.querySelector('.labask');let m=ask.querySelector('.labok');if(!m){m=doc.createElement('div');m.className='labok labmsg';ask.insertBefore(m,ask.querySelector('textarea'))}
 if(ok){m.className='labok labmsg ok';m.textContent='✓ Start prompt copied. Paste it into the project chat.'}
 else{m.className='labok labmsg bad';m.textContent='Could not copy by itself: select the text below and copy it.';showPrompt(p)}}
/* when André comes back to the Lab (e.g. from the chat), look for new discussion results; at most every 20 s */
let lastPoll=0;
async function refreshDisc(){const it=item;if(!it||!sync.ready||sending||Date.now()-lastPoll<20000)return;lastPoll=Date.now();
 try{const r=await readIssue(it.issue);if(item!==it||r.base!==S.base)return;
  const before=JSON.stringify(disc);takeDisc(r);if(JSON.stringify(disc)!==before){paintAll();msg('New discussion result on the page.','ok')}}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshDisc()});

/* ---------- the Lab calls these ---------- */
window.LabDecide={
 /* a decision page was opened: load the browser draft, then check the issue for a newer one */
 open(i,h){item=i;hooks=h||{};S=loadLocal(i);doc=null;pts=[];disc={};roles=[];sync={ready:false,decided:null,locked:false,unlocked:false};status();
  readIssue(i.issue).then(async r=>{if(item!==i)return;let note='';
   if(S.base==null&&!S.updated)S.base=r.base;
   if(S.base!=null&&S.base!==r.base){if(hasContent(S))note=`a decision was sent on ${when(r.decided&&r.decided.at)}, so your older draft in this browser was cleared`;S=blank(i,r.base);ls.set(key(i),null)}
   if(S.base==null)S.base=r.base;
   const ds=r.draft&&r.draft.state;
   if(ds&&(ds.base==null||ds.base===r.base)){if((ds.updated||'')>(S.updated||'')){S={...ds,base:r.base};ls.set(key(i),JSON.stringify(S));note=note||'draft loaded from the issue'}}
   else if(r.draft){try{await Lab.gh(`/repos/${Lab.APP}/issues/comments/${r.draft.id}`,{method:'DELETE'})}catch(e){}}
   takeDisc(r);
   sync={ready:true,decided:r.decided,locked:!!r.closedBy&&!hasContent(S),unlocked:false};
   if(item!==i)return;paintAll();if(note){status(note);msg(note[0].toUpperCase()+note.slice(1)+'.')}})
  .catch(e=>{if(item!==i)return;sync.ready=true;paintAll();msg(`Could not check the issue (${e.message}); working from this browser only.`,'bad')})},
 /* the page finished loading in the frame (again after a new version): add the controls */
 attach(d){if(!item||!d||!d.body)return;try{inject(d)}catch(e){console.error('LabDecide',e)}},
 close(){item=null;doc=null;pts=[];S=null;disc={};roles=[]},
 /* a page script may still post lab:pick (older pages); treat it like a tap */
 pick(g,v){if(!S)return;S.picks[String(g).trim().slice(0,80)||'Option']=String(v).trim().slice(0,200);paintPicks();persist()},
 jump(){if(!doc)return;const f=doc.getElementById('lab-final');if(f)f.scrollIntoView({behavior:'smooth',block:'start'})},
 save:()=>saveToIssue(),
 refresh:()=>{lastPoll=0;return refreshDisc()},
};
})();
