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
   for the role threads to parse. Format: see WienerSchmaeh team/decision-comments.md. */
(function(){
const VERD={accept:{sym:'✓',word:'Accept'},refine:{sym:'↻',word:'Refine'},decline:{sym:'✗',word:'Decline'}};
const ORDER=['accept','refine','decline'];
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* JSON that is safe inside an HTML comment: < and > only occur inside strings, so escaping them rules out "-->" */
const hidden=o=>JSON.stringify(o).replace(/</g,'\\u003c').replace(/>/g,'\\u003e');
const DRAFT=/<!-- lab-draft ([\s\S]*?) -->/;

let item=null,S=null,doc=null,pts=[],hooks={},msgT=null;

function key(i){return 'wienerschmaeh-draft:'+i.issue}
function blank(i){return {v:1,page:i.id,issue:i.issue,updated:null,points:{},picks:{},overall:{v:null,c:''}}}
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
.labpt{margin:14px 0 8px;padding:10px 12px 12px;border:1.5px dashed var(--line,#d6c9b1);border-radius:12px;background:var(--card,#fffdf7);display:grid;gap:8px;scroll-margin-top:12px}
.labpt[data-v]{border-style:solid}
.labpt[data-v=accept]{border-color:var(--ok,#2f7a3a)}.labpt[data-v=refine]{border-color:var(--lab-refine)}.labpt[data-v=decline]{border-color:var(--lab-decline)}
.labpt-h{font-size:13px;color:var(--muted,#6b5d4c);line-height:1.3}
.labpt-h b{color:var(--ink,#2b2118);font-weight:600}
.labv{display:flex;flex-wrap:wrap;gap:6px}
.labv button{flex:1 1 0;min-width:6.5em;max-width:12em;min-height:44px;padding:0 10px;border-radius:999px;border:1px solid var(--line,#d6c9b1);background:var(--bg,#f6f0e3);color:var(--ink,#2b2118);font:600 15px "IBM Plex Sans Condensed",system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.labv button[aria-pressed=true]{color:#fff;border-color:transparent}
.labv button[data-v=accept][aria-pressed=true]{background:var(--ok,#2f7a3a)}
.labv button[data-v=refine][aria-pressed=true]{background:var(--lab-refine)}
.labv button[data-v=decline][aria-pressed=true]{background:var(--lab-decline)}
.labpt textarea,.labfinal textarea{display:block;width:100%;min-height:46px;resize:vertical;border:1px solid var(--line,#d6c9b1);border-radius:8px;padding:8px 10px;background:var(--bg,#f6f0e3);color:var(--ink,#2b2118);font:16px/1.4 "IBM Plex Sans Condensed",system-ui,sans-serif}
.labfinal{margin:22px 0 8px;padding:14px 16px 16px;border:2px solid var(--accent,#8b2a1c);border-radius:14px;background:var(--card,#fffdf7);display:grid;gap:10px;scroll-margin-top:12px}
.labfinal h2{margin:0}
.labsum{list-style:none;margin:0;padding:0;display:grid;gap:4px;font-size:15px}
.labsum li{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:baseline;padding:5px 0;border-bottom:1px solid var(--line,#d6c9b1)}
.labsum a{color:inherit;text-decoration:underline;text-decoration-color:var(--line,#d6c9b1);cursor:pointer;flex:1 1 12em}
.labsum q{flex:1 1 100%;color:var(--muted,#6b5d4c);font-size:14px;quotes:"“" "”"}
.labchip{font-size:13px;font-weight:600;border-radius:999px;padding:1px 9px;border:1px solid var(--line,#d6c9b1);color:var(--muted,#6b5d4c);white-space:nowrap}
.labchip.accept{background:var(--ok,#2f7a3a);border-color:transparent;color:#fff}
.labchip.refine{background:var(--lab-refine);border-color:transparent;color:#fff}
.labchip.decline{background:var(--lab-decline);border-color:transparent;color:#fff}
.labh{font-size:13px;color:var(--muted,#6b5d4c);margin:0}
.labh b{color:var(--ink,#2b2118);font-size:15px}
.labrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.labrow button{min-height:48px;padding:0 18px;border-radius:10px;border:1px solid var(--line,#d6c9b1);background:var(--bg,#f6f0e3);color:var(--ink,#2b2118);font:600 16px "IBM Plex Sans Condensed",system-ui,sans-serif;cursor:pointer;touch-action:manipulation}
.labrow button.labsend{background:var(--accent,#8b2a1c);border-color:var(--accent,#8b2a1c);color:#fff;flex:1 1 14em}
.labrow button[disabled]{opacity:.5;cursor:not-allowed}
.labmsg{font-size:14px;margin:0;min-height:1.3em}
.labmsg.ok{color:var(--ok,#2f7a3a)}.labmsg.bad{color:var(--lab-decline)}
.opts[data-pick] .opt{cursor:pointer;position:relative;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.opts[data-pick] .opt[aria-pressed=true]::after{content:"✓ your pick";position:absolute;top:10px;right:12px;font:600 13px "IBM Plex Sans Condensed",system-ui,sans-serif;color:var(--accent,#8b2a1c)}
.opts[data-pick] .opt[aria-pressed=true] b{padding-right:6.5em}
.opts[data-pick] .opt[aria-pressed=true]{background:var(--accent-bg,#f3ddd5);border:2px solid var(--accent,#8b2a1c)}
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
  w.innerHTML=`<div class="labpt-h">Your verdict on <b>${esc(p.title)}</b></div><div class="labv" role="group" aria-label="Verdict on ${esc(p.title)}">${vButtons()}</div><textarea rows="2" aria-label="Comment on ${esc(p.title)}" placeholder="Comment on this point (optional)"></textarea>`;
  const at=placeFor(p.el);at.parent.insertBefore(w,at.before);
  w.querySelectorAll('[data-v]').forEach(b=>b.addEventListener('click',()=>{const e=S.points[p.id]||(S.points[p.id]={v:null,c:''});e.t=p.title;e.v=e.v===b.dataset.v?null:b.dataset.v;paintPoint(p);persist()}));
  const ta=w.querySelector('textarea');ta.addEventListener('input',()=>{const e=S.points[p.id]||(S.points[p.id]={v:null,c:''});e.t=p.title;e.c=ta.value;grow(ta);persist()});
 }
 const f=d.createElement('section');f.className='labfinal';f.id='lab-final';f.setAttribute('aria-label','Your decision');
 f.innerHTML=`<h2>Your decision</h2>
 ${pts.length?'<ol class="labsum"></ol>':''}
 <p class="labh labpicks" hidden></p>
 <div><p class="labh"><b>Whole page</b> <span class="labsug"></span></p><div class="labv labovr" role="group" aria-label="Verdict on the whole page" style="margin-top:6px">${vButtons()}</div></div>
 <textarea class="labc" rows="3" aria-label="Overall comment" placeholder="Overall comment (optional): read in the context of this page"></textarea>
 <div class="labrow"><button type="button" class="labsave">Save draft</button><button type="button" class="labsend" disabled>Decision made</button></div>
 <p class="labmsg" role="status"></p>
 <p class="labh">Your choices are kept in this browser as you go. <b style="font-size:13px">Save draft</b> also keeps a copy on issue #${esc(item.issue)}, so you can carry on later or on another device. Nothing reaches the team until you press <b style="font-size:13px">Decision made</b>.</p>`;
 const asks=d.querySelectorAll('.ask');const last=asks[asks.length-1];
 if(last&&!last.closest('.labfinal')&&last.parentNode)last.parentNode.insertBefore(f,last.nextSibling);
 else (d.querySelector('.wrap')||d.body).appendChild(f);
 f.querySelectorAll('.labovr [data-v]').forEach(b=>b.addEventListener('click',()=>{S.overall.v=S.overall.v===b.dataset.v?null:b.dataset.v;persist()}));
 const oc=f.querySelector('.labc');oc.addEventListener('input',()=>{S.overall.c=oc.value;grow(oc);persist()});
 f.querySelector('.labsave').addEventListener('click',saveToIssue);
 f.querySelector('.labsend').addEventListener('click',send);
 f.addEventListener('click',e=>{const a=e.target.closest('a[data-go]');if(a){e.preventDefault();const t=d.getElementById('lab-pt-'+a.dataset.go);if(t)t.scrollIntoView({behavior:'smooth',block:'center'})}});
 /* tappable options: one pick per question (data-pick), like radio buttons; a second tap clears it */
 d.addEventListener('click',e=>{const o=e.target.closest('.opts[data-pick] .opt');if(!o||!S)return;const g=o.closest('.opts[data-pick]');
  const grp=(g.getAttribute('data-pick')||'Option').trim().slice(0,80),val=optValue(o);
  if(S.picks[grp]===val){delete S.picks[grp]}else S.picks[grp]=val;paintPicks();persist()});
 paintAll();
}
function optValue(o){return (o.getAttribute('data-value')||(o.querySelector('b')||o).textContent).replace(/\s+/g,' ').trim().slice(0,200)}

/* ---------- painting from state ---------- */
function paintPoint(p){if(!doc)return;const w=doc.getElementById('lab-pt-'+p.id);if(!w)return;const e=S.points[p.id]||{};
 if(e.v)w.dataset.v=e.v;else delete w.dataset.v;
 w.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===e.v)));
 const ta=w.querySelector('textarea');if(ta.value!==(e.c||'')){ta.value=e.c||'';grow(ta)}}
function paintPicks(){if(!doc)return;
 doc.querySelectorAll('.opts[data-pick]').forEach(g=>{const grp=(g.getAttribute('data-pick')||'Option').trim().slice(0,80);g.querySelectorAll('.opt').forEach(o=>o.setAttribute('aria-pressed',String(S.picks[grp]===optValue(o))))});
 const pp=doc.querySelector('.labfinal .labpicks');if(!pp)return;const e=Object.entries(S.picks);pp.hidden=!e.length;
 pp.innerHTML=e.map(([g,v])=>`Your pick · ${esc(g)}: <b>${esc(v)}</b>`).join('<br>')}
function orphans(){const on=new Set(pts.map(p=>p.id));return Object.entries(S.points).filter(([id,e])=>!on.has(id)&&(e.v||(e.c||'').trim()))}
function suggestion(){
 if(!pts.length)return null;const vs=pts.map(p=>(S.points[p.id]||{}).v).filter(Boolean);
 if(!vs.length)return null;
 if(vs.length===pts.length&&vs.every(v=>v==='decline'))return 'decline';
 if(vs.some(v=>v!=='accept'))return 'refine';
 return 'accept';
}
const overall=()=>S.overall.v||suggestion();
function paintSummary(){if(!doc)return;const f=doc.querySelector('.labfinal');if(!f)return;
 const ol=f.querySelector('.labsum');
 if(ol){const row=(id,e,title,go)=>`<li>${go?`<a data-go="${esc(id)}" href="#">${esc(title)}</a>`:`<span style="flex:1 1 12em">${esc(title)} <i class="labh">(earlier version of the page)</i></span>`}<span class="labchip ${e.v||''}">${e.v?VERD[e.v].sym+' '+VERD[e.v].word:'no verdict yet'}</span>${(e.c||'').trim()?`<q>${esc(e.c.trim().slice(0,160))}${e.c.trim().length>160?'…':''}</q>`:''}</li>`;
  ol.innerHTML=pts.map(p=>row(p.id,S.points[p.id]||{},p.title,true)).join('')+orphans().map(([id,e])=>row(id,e,e.t||id,false)).join('')}
 const sug=suggestion(),ov=overall();
 f.querySelectorAll('.labovr [data-v]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===ov)));
 const open=pts.filter(p=>!(S.points[p.id]||{}).v).length;
 f.querySelector('.labsug').textContent=S.overall.v?(sug&&sug!==S.overall.v?`· your choice (your points suggest ${VERD[sug].word})`:'· your choice')
  :sug?`· suggested from your points${open?`, ${open} still without a verdict`:''}; tap to change`:pts.length?'· give each point a verdict, or choose here':'· choose one';
 const oc=f.querySelector('.labc');if(oc.value!==(S.overall.c||'')){oc.value=S.overall.c||'';grow(oc)}
 const send=f.querySelector('.labsend');send.disabled=!ov;
 send.textContent=ov?`Decision made: ${VERD[ov].word}`+(open?` (${open} point${open>1?'s':''} without a verdict)`:''):'Decision made';
}
function paintAll(){pts.forEach(paintPoint);paintPicks();paintSummary();status()}
function status(t){if(!hooks.status||!item)return;
 const done=pts.filter(p=>(S.points[p.id]||{}).v).length;
 hooks.status(t||[pts.length?`${done} of ${pts.length} points`:'',S.updated?`saved ${hhmm(S.updated)}`:''].filter(Boolean).join(' · '))}
function msg(t,cls){if(!doc)return;const m=doc.querySelector('.labfinal .labmsg');if(!m)return;m.textContent=t;m.className='labmsg'+(cls?' '+cls:'')}

/* ---------- draft on the issue ---------- */
async function issueDraft(issue){
 const cs=await Lab.gh(`/repos/${Lab.APP}/issues/${issue}/comments?per_page=100`)||[];
 const c=cs.filter(c=>DRAFT.test(c.body||'')).pop();if(!c)return null;
 try{const s=JSON.parse(DRAFT.exec(c.body)[1]);return valid(s)?{id:c.id,state:s}:{id:c.id,state:null}}catch(e){return {id:c.id,state:null}}
}
async function saveToIssue(){
 const it=item;if(!it)return;persist();msg('Saving the draft to the issue…');
 const done=pts.filter(p=>(S.points[p.id]||{}).v).length;
 const body=`📝 **Draft, not a decision yet.** André is still working through this page; nothing to act on until a "**Decision: …**" comment follows.\n\n${pts.length?`${done} of ${pts.length} points have a verdict so far. `:''}Saved ${new Date().toISOString().slice(0,16).replace('T',' ')} UTC.\n\n<!-- lab-draft ${hidden(S)} -->\n<sub>Saved from the Wiener Schmäh Lab · this comment is replaced on the next save and removed when the decision is sent</sub>`;
 try{const ex=await issueDraft(it.issue);
  if(ex)await Lab.gh(`/repos/${Lab.APP}/issues/comments/${ex.id}`,{method:'PATCH',body:JSON.stringify({body})});
  else await Lab.gh(`/repos/${Lab.APP}/issues/${it.issue}/comments`,{method:'POST',body:JSON.stringify({body})});
  if(item===it){msg(`Draft saved here and on issue #${it.issue} (${hhmm(new Date().toISOString())}).`,'ok');status()}}
 catch(e){if(item===it)msg(`Kept in this browser, but not on the issue (${e.message}).`+(e.code===403||e.code===404?' Your key needs Issues: read and write.':''),'bad')}
}

/* ---------- sending ---------- */
function quoteLines(t){return t.trim().split(/\r?\n/).map(l=>'  > '+l).join('\n')}
function compose(v){
 const lines=[];const oc=(S.overall.c||'').trim();
 lines.push(oc||'_(no overall comment)_');
 const rows=pts.map(p=>({id:p.id,title:p.title,...(S.points[p.id]||{})})).concat(orphans().map(([id,e])=>({id,title:(e.t||id)+' (earlier version of the page)',...e})));
 if(rows.length){lines.push('','**Per point**');
  for(const r of rows){const c=(r.c||'').trim();
   lines.push(`- ${r.v?VERD[r.v].sym+' **'+VERD[r.v].word+'**':'– _no verdict_'} · ${r.title}`+(c?':':''));
   if(c)lines.push(quoteLines(c))}}
 const pk=Object.entries(S.picks);if(pk.length){lines.push('');pk.forEach(([g,val])=>lines.push(`**Pick (${g}):** ${val}`))}
 const data={v:1,page:item.id,issue:item.issue,verdict:v,suggested:suggestion(),comment:oc,
  points:rows.map(r=>({id:r.id,title:r.title,verdict:r.v||null,comment:(r.c||'').trim()})),picks:S.picks};
 lines.push('',`<!-- lab-decision ${hidden(data)} -->`);
 return lines.join('\n');
}
async function send(){
 const it=item;const v=overall();if(!it||!v){msg('Choose Accept, Refine or Decline for the whole page first.','bad');return}
 const b=doc.querySelector('.labfinal .labsend');b.disabled=true;msg('Sending…');
 let res;
 try{res=await Lab.decide(it.issue,v,compose(v))}
 catch(e){if(item===it){msg('Could not send ('+e.message+').'+(e.code===403||e.code===404?' Your key needs Issues: read and write.':'')+' Your draft is still here.','bad');b.disabled=false}return}
 try{const ex=await issueDraft(it.issue);if(ex)await Lab.gh(`/repos/${Lab.APP}/issues/comments/${ex.id}`,{method:'DELETE'})}catch(e){}
 ls.set(key(it),null);
 if(item!==it)return;
 S=blank(it);paintAll();msg(`Sent: ${res.word}. Posted to issue #${it.issue}; the team picks it up from there.`,'ok');
 if(hooks.sent)hooks.sent(res);
}

/* ---------- the Lab calls these ---------- */
window.LabDecide={
 /* a decision page was opened: load the browser draft, then check the issue for a newer one */
 open(i,h){item=i;hooks=h||{};S=loadLocal(i);doc=null;pts=[];status();
  issueDraft(i.issue).then(r=>{if(item!==i||!r||!r.state)return;if((r.state.updated||'')>(S.updated||'')){S=r.state;ls.set(key(i),JSON.stringify(S));paintAll();status('draft loaded from the issue')}}).catch(()=>{})},
 /* the page finished loading in the frame (again after a new version): add the controls */
 attach(d){if(!item||!d||!d.body)return;try{inject(d)}catch(e){console.error('LabDecide',e)}},
 close(){item=null;doc=null;pts=[];S=null},
 /* a page script may still post lab:pick (older pages); treat it like a tap */
 pick(g,v){if(!S)return;S.picks[String(g).trim().slice(0,80)||'Option']=String(v).trim().slice(0,200);paintPicks();persist()},
 jump(){if(!doc)return;const f=doc.getElementById('lab-final');if(f)f.scrollIntoView({behavior:'smooth',block:'start'})},
 save:()=>saveToIssue(),
};
})();
