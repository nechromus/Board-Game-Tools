/* Wiener Schmäh Lab hub – "Review finished work" (WienerSchmaeh D069, #708, #714).
   One card per finished ticket: every ticket closed as done with size M or L that built something (not a decision,
   not area: process, not an idea or brainstorm), plus every ticket a package lead labelled `review: wanted`.
   The card is built from the newest "## What was done" report on the ticket (<!-- lab-done {json} -->, posted with
   tools/done.py): what André asked for, what was built, try-it links and pictures (repo paths, loaded with the key and
   shown full width; a tap opens them full size in the zoom view). Estimate vs. actual come from the ticket's table.
   Buttons: 👍 Good / ✏️ Change something / ✗ Not what I wanted + comment. They post "**Review: …**" with
   <!-- lab-review {json} --> on the ticket (Undo for 10 s deletes it). The verdict watcher forwards it; the role links
   its answer with <!-- lab-review-followup {json} -->, and the card shows "being changed in #N" until that closes.
   Format: team/decision-comments.md in the private repo. The hub hands in its helpers with LabReview.init({esc,when,toast,pkgOfLabels}) (its own script is a block). */
(function(){
const CUTOFF='2026-12-07T00:00:00Z';        // the day D069 was decided: older tickets have no report
const DONE_DAYS=7;                            // reviewed cards stay listed this long
const KIND={good:['👍','Good'],change:['✏️','Change something'],rethink:['✗','Not what I wanted']};
const $=id=>document.getElementById(id);
let H=null;const esc=s=>H.esc(s),when=s=>H.when(s),toast=(t,u)=>H.toast(t,u),pkgOfLabels=l=>H.pkgOfLabels(l);
let cards=[],openSet=new Set(),showDone=false,showWait=false,busy=false,loaded=false;
const pics=new Map();   // repo path -> object URL (pictures are in the private repo, so they load with the key)
const tag=(s,re)=>{let best=null;for(const m of String(s||'').matchAll(re)){try{best=JSON.parse(m[1])}catch(e){}}return best};
const names=i=>(i.labels||[]).map(l=>l.name||l);
function eligible(i){
 if(i.pull_request||i.state_reason==='not_planned'||!i.closed_at||i.closed_at<CUTOFF)return false;
 const l=names(i);if(l.includes('review: wanted'))return true;
 if(!l.some(n=>n==='size: M'||n==='size: L'))return false;
 return !l.some(n=>n==='decision'||n==='area: process'||n==='idea'||n.startsWith('brainstorm'));
}
function estimate(body){
 const row=w=>{const m=String(body||'').match(new RegExp('^\\|\\s*\\**'+w+'\\**\\s*\\|([^|\\n]*)\\|([^|\\n]*)\\|([^|\\n]*)\\|','mi'));return m?m.slice(1).map(x=>x.trim()).filter(x=>x&&x!=='–'&&x!=='-'&&!/^\?/.test(x)):null};
 const e=row('Estimate'),a=row('Actual');return {e:e&&e[0]||'',a:a&&a[0]||'',you:a&&a[1]||''};
}
async function pic(path){
 if(pics.has(path))return pics.get(path);
 const p=(async()=>{const r=await fetch(`https://api.github.com/repos/${Lab.APP}/contents/${path.split('/').map(encodeURIComponent).join('/')}`,
  {headers:{Accept:'application/vnd.github.raw+json',Authorization:'Bearer '+Lab.key(),'X-GitHub-Api-Version':'2022-11-28'}});
  if(!r.ok)throw new Error('HTTP '+r.status);return URL.createObjectURL(await r.blob())})();
 pics.set(path,p);p.catch(()=>pics.delete(path));return p;
}
async function load(){
 if(!H||!Lab.key())return;
 let list=[];
 for(let page=1;page<=3;page++){
  const r=await Lab.gh(`/repos/${Lab.APP}/issues?state=closed&since=${CUTOFF}&per_page=100&page=${page}&sort=updated`);
  list=list.concat(r||[]);if(!r||r.length<100)break;
 }
 const el=list.filter(eligible);
 const out=await Promise.all(el.map(async i=>{
  let cs=[];try{cs=await Lab.gh(`/repos/${Lab.APP}/issues/${i.number}/comments?per_page=100`)||[]}catch(e){}
  let done=null,rev=null,fol=null;
  for(const c of cs){const b=String(c.body||'');
   const d=tag(b,/<!--\s*lab-done\s*(\{[\s\S]*?\})\s*-->/g);if(d)done={...d,at:c.created_at};
   const v=tag(b,/<!--\s*lab-review\s*(\{[\s\S]*?\})\s*-->/g);if(v)rev={...v,at:c.created_at,id:c.id};
   const f=tag(b,/<!--\s*lab-review-followup\s*(\{[\s\S]*?\})\s*-->/g);if(f)fol={...f,at:c.created_at}}
  if(fol&&rev&&fol.at<rev.at)fol=null;   // an answer to an older review
  if(fol&&fol.followup){try{const f=await Lab.gh(`/repos/${Lab.APP}/issues/${fol.followup}`);fol.state=f.state;fol.title=f.title}catch(e){}}
  return {i,done,rev,fol,est:estimate(i.body)};
 }));
 cards=out.sort((a,b)=>a.i.closed_at<b.i.closed_at?1:-1);loaded=true;draw();
}
const isNew=c=>!c.rev&&!!c.done;            // ready for you: the report is in
const isWait=c=>!c.rev&&!c.done;            // not ready yet: the role hasn't posted its report
function stateTxt(c){
 if(!c.rev)return '';const [e,w]=KIND[c.rev.kind]||['',''];
 if(c.fol&&c.fol.followup){const n=c.fol.followup,open=c.fol.state!=='closed';
  return `${e} ${w} · ${c.rev.kind==='rethink'?(open?'being rethought on':'rethought on'):(open?'being changed in':'changed in')} #${n}${open?'':' ✓'}`}
 return `${e} ${w}${c.rev.kind==='good'?'':' · sent, the role picks it up'}`;
}
function pkg(c){const p=pkgOfLabels(c.i.labels);return p||['','Other',[]]}
function cardHTML(c){
 const i=c.i,d=c.done,ls=names(i),size=(ls.find(n=>n.startsWith('size: '))||'').slice(6);
 const roles=ls.filter(n=>n.startsWith('role: ')).map(n=>n.slice(6)).join(' + ');
 const shots=d&&d.pics&&d.pics.length?`<div class="rvshots"><img class="rvmain" alt="${esc(d.pics[0].label||i.title)}" data-caption="${esc('#'+i.number+' · '+(d.pics[0].label||''))}" data-path="${esc(d.pics[0].path)}">`+
  (d.pics.length>1?`<div class="rvthumbs" data-nozoom>${d.pics.map((p,k)=>`<button type="button" data-pic="${k}"${k?'':' aria-current="true"'}><img alt="" data-path="${esc(p.path)}"><span>${esc(p.label||'shot '+(k+1))}</span></button>`).join('')}</div>`:'')+
  `<span class="note">Tap the picture to see it full size.</span></div>`:'';
 const body=d?`<h4>You asked for</h4><p>${esc(d.asked)}</p><h4>What was built</h4><ul>${(d.built||[]).map(b=>`<li>${esc(b)}</li>`).join('')}</ul>`+
   ((d.try||[]).length?`<div class="rvtry">${d.try.filter(t=>/^https:\/\//.test(t.url||'')).map(t=>`<a href="${esc(t.url)}" target="_blank" rel="noopener">${esc(t.label)}</a>`).join('')}</div>`:'')
  :`<p class="rvmiss">Not ready for your review yet: ${esc(roles||'the role')} still has to post what was done, with pictures. It moves up to your list by itself once that's in. You can give feedback now if you want to.</p>`;
 const ev=[c.est.e&&'estimate '+c.est.e,c.est.a&&'actual '+c.est.a+' AI',c.est.you&&'your time '+c.est.you].filter(Boolean).join(' · ');
 const by=[d&&d.role||roles,d&&d.reviewed&&'reviewed by '+d.reviewed].filter(Boolean).join(' · ');
 const st=stateTxt(c);
 const fb=c.rev?`<div class="rvfb sent"><span>${esc(st)}</span>${c.rev.note?`<q>${esc(c.rev.note)}</q>`:''}<button type="button" class="more" data-rv="again">Change my feedback</button></div>`:'';
 const form=`<div class="rvfb"${c.rev?' hidden':''}><textarea placeholder="Your comment (needed for Change something and Not what I wanted)" aria-label="Your comment"></textarea>`+
  `<span class="rvb">${Object.entries(KIND).map(([k,[e,w]])=>`<button type="button" data-rv="${k}"${k==='good'?' class="yes"':''}>${e} ${esc(w)}</button>`).join('')}</span><div class="okm"></div></div>`;
 return `<div class="rvcard">${shots}<div class="rvtext">${body}<p class="note">${esc(by)}${by&&ev?' · ':''}${esc(ev)} · <a href="${esc(i.html_url)}" target="_blank" rel="noopener">Ticket ›</a></p></div>${fb}${form}</div>`;
}
function rowHTML(c){
 const i=c.i,o=openSet.has(i.number),st=stateTxt(c);
 return `<div class="rvrow${isNew(c)?' new':''}${isWait(c)?' wait':''}${o?' open':''}" data-n="${i.number}"><button type="button" class="rvhead" aria-expanded="${o}">`+
  `<span class="tt"><b>#${i.number} · ${esc(i.title.replace(/^🔜\s*/,''))}</b><small>closed ${esc(when(i.closed_at))}${c.done?'':' · waiting for the report'}</small></span>`+
  `<span class="rvst">${isNew(c)?'<span class="fl new">new</span>':isWait(c)?'<span class="fl wait">not ready yet</span>':esc(st)}</span><span class="plus" aria-hidden="true">${o?'−':'+'}</span></button>${o?cardHTML(c):''}</div>`;
}
function draw(){
 const sec=$('revSec');if(!sec)return;
 const cut=Date.now()-DONE_DAYS*864e5;
 const nw=cards.filter(isNew),wt=cards.filter(isWait),old=cards.filter(c=>c.rev&&new Date(c.rev.at).getTime()>cut);
 sec.hidden=!loaded||!(nw.length||wt.length||old.length);
 $('revN').hidden=!nw.length;$('revN').textContent=nw.length;
 const groups=new Map();nw.forEach(c=>{const p=pkg(c);if(!groups.has(p[1]))groups.set(p[1],[]);groups.get(p[1]).push(c)});
 const more=(id,on,label,list)=>list.length?`<button type="button" class="more" id="${id}"><span class="plus">${on?'−':'+'}</span>${label} (${list.length})</button>`+(on?list.map(rowHTML).join(''):''):'';
 $('rev').innerHTML=(nw.length?[...groups].map(([n,cs])=>`<div class="rvpk">${esc(n)}</div>`+cs.map(rowHTML).join('')).join(''):'<div class="none">Nothing new to review. Thanks!</div>')+
  more('revWait',showWait,'Not ready yet: waiting for the report',wt)+
  more('revOld',showDone,(showDone?'Hide':'Show')+' what you reviewed',old);
 fill();
}
async function fill(){
 for(const im of document.querySelectorAll('#rev img[data-path]:not([src])')){
  const p=im.dataset.path;pic(p).then(u=>{im.src=u}).catch(()=>{im.alt='Picture not found: '+p;im.classList.add('bad')})}
}
async function send(c,kind,note,row){
 const i=c.i,[e,w]=KIND[kind];
 const j={v:1,kind,ticket:i.number,note,role:(c.done&&c.done.role)||names(i).filter(n=>n.startsWith('role: ')).map(n=>n.slice(6)).join(' + ')};
 const body=`${e} **Review: ${w}** · #${i.number} · ${i.title}\n\n${note?note.split('\n').map(l=>'> '+l).join('\n'):'_(no comment)_'}\n\nFor: ${j.role||'the role'}\n\n<!-- lab-review ${JSON.stringify(j).replace(/</g,'\\u003c').replace(/>/g,'\\u003e')} -->\n\n<sub>Sent from the Wiener Schmäh Lab</sub>`;
 busy=true;row.querySelectorAll('button,textarea').forEach(x=>x.disabled=true);
 try{const r=await Lab.gh(`/repos/${Lab.APP}/issues/${i.number}/comments`,{method:'POST',body:JSON.stringify({body})});
  const prev={rev:c.rev,fol:c.fol};c.rev={...j,at:r&&r.created_at||new Date().toISOString(),id:r&&r.id};c.fol=null;openSet.delete(i.number);draw();
  const undo=r&&r.id?async()=>{await Lab.gh(`/repos/${Lab.APP}/issues/comments/${r.id}`,{method:'DELETE'});c.rev=prev.rev;c.fol=prev.fol;openSet.add(i.number);draw()}:null;
  toast(kind==='good'?`Thanks. #${i.number} is marked good.`:`Sent. ${j.role||'The role'} picks up #${i.number}.`,undo)}
 catch(err){row.querySelectorAll('button,textarea').forEach(x=>x.disabled=false);const m=row.querySelector('.rvfb:not(.sent) .okm');if(m)m.textContent='Could not save to GitHub ('+err.message+'). Try again.'}
 finally{busy=false}
}
document.addEventListener('click',e=>{
 if(!e.target.closest||!e.target.closest('#revSec'))return;
 if(e.target.closest('#revOld')){showDone=!showDone;draw();return}
 if(e.target.closest('#revWait')){showWait=!showWait;draw();return}
 const row=e.target.closest('.rvrow');if(!row)return;const n=+row.dataset.n,c=cards.find(x=>x.i.number===n);if(!c)return;
 if(e.target.closest('.rvhead')){openSet.has(n)?openSet.delete(n):openSet.add(n);draw();return}
 const t=e.target.closest('[data-pic]');if(t){const k=+t.dataset.pic,p=c.done.pics[k],m=row.querySelector('.rvmain');
  m.removeAttribute('src');m.dataset.path=p.path;m.alt=p.label||'';m.dataset.caption='#'+n+' · '+(p.label||'');
  row.querySelectorAll('[data-pic]').forEach(x=>x.removeAttribute('aria-current'));t.setAttribute('aria-current','true');fill();return}
 const b=e.target.closest('button[data-rv]');if(!b||busy)return;
 if(b.dataset.rv==='again'){row.querySelector('.rvfb.sent').hidden=true;row.querySelector('.rvfb:not(.sent)').hidden=false;return}
 const note=(row.querySelector('.rvfb:not(.sent) textarea').value||'').trim(),msg=row.querySelector('.rvfb:not(.sent) .okm');
 if(b.dataset.rv!=='good'&&!note){msg.textContent='Say in a few words what should change.';row.querySelector('.rvfb:not(.sent) textarea').focus();return}
 send(c,b.dataset.rv,note,row);
});
window.LabReview={init:h=>{H=h},load:()=>load().catch(e=>console.error('LabReview',e)),draw};
setInterval(()=>{if(H&&!document.hidden&&Lab.key()&&!$('lab').hidden&&!busy&&![...document.querySelectorAll('#rev textarea')].some(t=>t.value.trim()||t===document.activeElement))window.LabReview.load()},3*60000);
})();
