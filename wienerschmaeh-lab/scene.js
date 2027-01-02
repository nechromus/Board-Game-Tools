/* Wiener Schmäh Lab – info pages (WienerSchmaeh, André 2 January 2027): one page for every heist, social scene and
   chase, the same from every tool, as an overlay over the hub and the app shell.
   A scene's one id is its level id in the project's levels/levels.json (a level with "play"). Nothing is kept here and
   nothing is copied: the page is put together from the project's own files each time it opens:
     levels/levels.json         name, kind (play, playOpen), the playable's word (start), the workshop's map (map),
                                who it is for (players), main story or side content (story), marksOpen = only suggested
     story/places/*.json        the story card, the people, the clues (needs), the place's description
     lab/goal-map/goals.json    what is still to do (steps with "scene": a level id, or several)
     lab/map-workshop/plans/    the drawing of its map
   API (from a tool in the frame: parent.LabScene):
     LabScene.open(id)          opens the page; false when there is no Lab key
     LabScene.ofMap(key)        → the level id of a Map workshop map, or null
     LabScene.close()
   Back, a swipe back, Esc, ✕ and a tap beside it close it; scenes opened from inside it stack (‹ Back). */
(function(){
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KIND={heist:'Heist',social:'Social',chase:'Chase'},STATE={done:'done',work:'being worked on',you:'waits for you',open:'open'};
const CSS=`
.labscene{--bg:light-dark(#f6f0e3,#17140f);--card:light-dark(#fffdf7,#221d16);--ink:light-dark(#2b2118,#ece3d3);--muted:light-dark(#6b5d4c,#a99a84);--line:light-dark(#d6c9b1,#3d3428);--accent:light-dark(#8b2a1c,#d97a62);--a2:light-dark(#1f4e78,#7fb0dd);--a3:light-dark(#2f5d3a,#8cc79a);
position:fixed;inset:0;z-index:2147481000;background:rgba(10,8,6,.55);display:flex;justify-content:center;padding:max(16px,env(safe-area-inset-top)) 24px 24px;font:16px/1.4 "IBM Plex Sans Condensed",system-ui,-apple-system,sans-serif;color:var(--ink);text-align:left}
.labscene[hidden],.labscene [hidden]{display:none!important}.labscene *{box-sizing:border-box}
.labscene .pan{background:var(--bg);border-radius:14px;width:min(1180px,100%);display:flex;flex-direction:column;overflow:hidden;box-shadow:0 12px 40px rgba(0,0,0,.4);align-self:flex-start;max-height:100%}
.labscene header{all:unset;display:flex;gap:10px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--line);background:var(--card)}
.labscene header>div{flex:1;min-width:0}
.labscene h1{font:400 26px/1.1 "IM Fell English SC",Georgia,serif;margin:0;color:inherit;overflow-wrap:anywhere}
.labscene .does{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:8px}.labscene .does .c{margin:0}
.labscene header div small{display:block;color:var(--muted);font-size:14px;margin-top:2px}
.labscene h2{font:400 20px/1.2 "IM Fell English SC",Georgia,serif;margin:0 0 6px;color:var(--accent);border:0;padding:0}
.labscene .k{flex:none;border-radius:6px;padding:3px 9px;font-weight:600;font-size:14px;color:light-dark(#fff,#17140f);background:var(--accent);text-align:center}
.labscene .k.social{background:var(--a2)}.labscene .k.chase{background:var(--a3)}.labscene .k small{display:block;font-weight:400;font-size:11.5px;color:inherit;margin:0}
.labscene button,.labscene .bt a{all:unset;box-sizing:border-box;cursor:pointer;border:1px solid var(--line);background:var(--card);border-radius:22px;min-height:44px;min-width:44px;padding:0 14px;display:inline-flex;align-items:center;justify-content:center;font-size:15px;color:var(--ink)}
.labscene button:focus-visible,.labscene summary:focus-visible{outline:2px solid #e0b25a;outline-offset:1px}
.labscene .bt{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}.labscene .bt .p{background:var(--a3);border-color:var(--a3);color:light-dark(#fff,#17140f);font-weight:600}
.labscene main{overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:14px 16px calc(18px + env(safe-area-inset-bottom));max-width:none;margin:0}
.labscene .g{display:grid;grid-template-columns:1fr;gap:0 20px}.labscene .g>div{min-width:0}.labscene .mid{order:-1}
.labscene section{margin:0 0 16px}.labscene p{margin:0 0 8px;max-width:none;overflow-wrap:anywhere}.labscene b{font-weight:600}
.labscene .c{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px 11px;margin:0 0 7px;overflow-wrap:anywhere}.labscene .c.o{border-style:dashed}
.labscene .c b,.labscene .c em{display:block}.labscene em{font-style:normal;color:var(--muted);font-size:14.5px}
.labscene button.ln{display:inline;border:0;background:none;min-height:0;min-width:0;padding:6px 0;font-size:inherit;color:var(--a2);text-decoration:underline dotted;text-underline-offset:3px}
.labscene .pl{all:unset;display:block;cursor:zoom-in;width:100%}.labscene .pl img{display:block;width:100%;max-height:44vh;object-fit:contain;background:#efe2c0;border:1px solid var(--line);border-radius:8px}
.labscene .big{position:absolute;inset:0;z-index:2;background:#efe2c0;overflow:auto;-webkit-overflow-scrolling:touch}.labscene .big img{display:block;width:max(100%,900px);height:auto}.labscene .big button{position:fixed;right:20px;top:calc(20px + env(safe-area-inset-top))}
.labscene .s{display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid var(--line);padding:6px 0}.labscene .s em{flex:none;text-align:right}.labscene .s.you em{color:var(--accent);font-weight:600}
.labscene details{border:1px solid var(--line);border-radius:10px;padding:0 12px;margin:0 0 16px}.labscene summary{cursor:pointer;min-height:44px;display:flex;align-items:center;color:var(--muted);list-style:none}.labscene summary::before{content:"▸";margin-right:8px}.labscene details[open] summary::before{content:"▾"}.labscene summary::-webkit-details-marker{display:none}
.labscene .mk{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin:0 0 12px}.labscene .mk b{border:1px solid var(--ink);border-radius:6px;padding:3px 9px;font-size:14px}
.labscene .no{color:var(--muted);font-style:italic}.labscene .msg{padding:26px 8px;text-align:center}.labscene .old{background:light-dark(#f3ddd5,#3a221b);border-radius:8px;padding:8px 12px}
@media(min-width:700px){.labscene .g{grid-template-columns:1fr 1fr}.labscene .mid{grid-column:1/-1}}
@media(min-width:980px){.labscene .g{grid-template-columns:1fr 1.25fr 1fr}.labscene .mid{order:0;grid-column:auto}}
@media(max-width:600px){.labscene{padding:max(28px,env(safe-area-inset-top)) 0 0}.labscene .pan{border-radius:14px 14px 0 0;width:100%;height:100%}.labscene h1{font-size:23px}}`;

/* ---- the data: read live, kept for this visit; a file is only read again when it changed ---- */
const PLACES='story/places';
let D=null,at=0,busy=null,names=null;const kept={};
async function files(){
 if(!names)names=Lab.ghRaw('lab/refs.json').then(t=>JSON.parse(t).d||{}).catch(()=>{names=null;return {}}); // the decision pages' names
 const list=(await Lab.gh(`/repos/${Lab.APP}/contents/${PLACES}?ref=main`)).filter(f=>/\.json$/.test(f.name)&&f.name!=='threads.json');
 const [lv,goals,...places]=await Promise.all([Lab.ghRaw('levels/levels.json'),Lab.ghRaw('lab/goal-map/goals.json').catch(()=>null),
  ...list.map(async f=>{const k=kept[f.name];if(k&&k.sha===f.sha)return k.t;const t=await Lab.ghRaw(`${PLACES}/${f.name}`);kept[f.name]={sha:f.sha,t};return t})]);
 return Object.assign(model(JSON.parse(lv),places.map(t=>JSON.parse(t)).filter(p=>p.needs),goals?JSON.parse(goals):null),{names:await names||{}})}
function load(){
 if(D&&Date.now()-at<60e3)return Promise.resolve({D});
 if(!busy)busy=files().then(d=>{D=d;at=Date.now();return {D}},e=>{if(D)return {D,old:at,e};throw e}).finally(()=>{busy=null});
 return busy}

function model(lv,places,goals){
 const L={},last={},P={},clue={};
 (function w(l,par){l.forEach(x=>{L[x.id]={...x,par};(last[x.id.split('/').pop()]??=[]).push(x.id);w(x.parts||[],x)})})(lv.levels||[],null);
 places.forEach(p=>{P[p.id]=p;if(L[p.level])L[p.level].place=p;p.needs.forEach(n=>{if(n.id)clue[p.id+'.'+n.id]={p,n}})});
 const find=r=>P[r]?P[r].level:L[r]?r:(last[r]||[])[0]||null;
 const edges=[],seen=new Set();
 places.forEach(p=>p.needs.forEach((n,i)=>{const src=n.clue&&clue[n.clue],own=p.id+'.'+(n.id||i);
  const from=n.from?find(n.from):src?src.p.level:n.to?p.level:null,to=n.to?find(n.to):n.from||src?p.level:null;
  if(!from||!to)return;const e={id:n.clue||own,from,to,name:n.name||(src&&src.n.name)||'',text:(src?src.n.text:n.text)||'',when:n.when};
  const k=e.id+'>'+from+'>'+to;if(!seen.has(k)){seen.add(k);edges.push(e)}}));
 const todo=[];((goals||{}).goals||[]).forEach(g=>{if(!g.aside)g.steps.forEach(s=>{if(s.scene&&!s.aside)[].concat(s.scene).forEach(scene=>todo.push({scene,goal:g.id,goalName:g.name,name:s.name,state:s.state}))})});
 return {L,edges,todo,goals:!!goals}}

/* ---- the page ---- */
const idea=t=>/^\s*💡/.test(t||'');
const sec=(h,body)=>body?`<section><h2>${h}</h2>${body}</section>`:'';
const para=t=>t?`<p>${esc(t)}</p>`:'';
/* a scene's name inside a line: without its date, its night and what stands in brackets */
const short=t=>t.replace(/\s*\([^)]*\)$/,'').replace(/^Night \d+ · /,'').replace(/, \w+day \d.*$/,'');
function link(d,id){const x=d.L[id];return x.play?`<button type="button" class="ln" data-scene="${esc(id)}">${esc(short(x.name))}</button>`:esc(short(x.name))}
function card(d,e,dir){const name=e.name||e.text,more=e.name?e.text.replace(/^\s*💡\s*/,''):'';
 return `<div class="c${idea(e.text)?' o':''}"><b>${idea(e.text)?'💡 ':''}${esc(name)}</b>${more?`<em>${esc(more)}</em>`:''}${e.when?'<em>Only after one way the scene can end.</em>':''}${dir==='in'?'from':'to'} ${link(d,dir==='in'?e.from:e.to)}</div>`}
function decisions(x,p){const o=new Set();(JSON.stringify([(p||{}).sources||[],((x.columns||{}).story||{}).links||[]]).match(/D\d{3}/g)||[]).forEach(m=>o.add(m));return [...o]}
function described(p){const d=(p||{}).description;if(!d)return '';const a=x=>Array.isArray(x)?x:[],t=x=>typeof x==='string'?para(x):a(x).map(y=>para(typeof y==='string'?y:y.text||y.name)).join('');
 const box=(h,l)=>sec(h,l.map(([b,x])=>`<div class="c"><b>${esc(b)}</b>${x.filter(Boolean).map(y=>`<em>${esc(y)}</em>`).join('')}</div>`).join(''));
 // what the map must do comes first: what the players do there, what the map needs for it, and who asks for that
 const does=a(d.does).map(w=>`<div class="c"><b>${esc(w.player)}</b><em>${esc(w.needs)}</em>${w.from?`<em>${w.from.trim()==='💡'?'💡 Our suggestion':'Comes from: '+esc(w.from)}</em>`:''}</div>`).join('');
 return `${does?`<div style="border-top:1px solid var(--line);padding-top:14px">${sec('What the map must do',`<div class="does">${does}</div>`)}</div>`:''}<div class="g" style="border-top:1px solid var(--line);padding-top:14px"><div>${sec('The place in one look',t(d.look))}${box('The grounds and rooms',a(d.grounds).map(g=>[g.name,[g.what,g.matters]]))}</div><div>${box('Ways',a(d.ways).map(w=>[`${w.from} → ${w.to}`,[w.how,w.asks]]))}${sec('What lies where',t(d.lies))}</div><div>${box('Through the night',a(d.people).map(q=>[q.who,a(q.nights).map(n=>[n.when,n.where,n.gives].filter(Boolean).join(': '))]))}${sec('Light',t(d.light))}${sec('Sound',t(d.sound))}${sec('What the pictures must show',t(d.art))}</div></div>`}
function html(d,id){
 const x=d.L[id],p=x.place,c=(p||{}).card||{},heist=x.play==='heist';
 const ins=d.edges.filter(e=>e.to===id),outs=d.edges.filter(e=>e.from===id),todo=d.todo.filter(s=>s.scene===id),used=new Set(d.edges.map(e=>e.id));
 const isSecret=n=>(n.kind==='place'?n.is:n.kind)==='secret',mine=((p||{}).needs||[]).filter(n=>!isSecret(n)&&!n.clue&&!used.has(p.id+'.'+n.id)),secret=((p||{}).needs||[]).filter(isSecret);
 // a need of kind "place" is something the map must hold; "is" says what it is there (entrance, guard, clue, secret)
 const here=mine.filter(n=>n.kind!=='place'),stands=mine.filter(n=>n.kind==='place'),cards=ns=>ns.map(n=>`<div class="c${idea(n.text)?' o':''}"><b>${esc(n.name||'')}</b><em>${esc(n.text)}</em></div>`).join('');
 const note=((x.columns||{}).story||{}).note,no=t=>`<p class="no">${t}</p>`;
 const b=(go,t,cl)=>`<button type="button" data-go="${esc(go)}"${cl?` class="${cl}"`:''}>${t}</button>`,enc=encodeURIComponent;
 const goal=(todo[0]||{}).goal,hidden=[c.secret&&para(c.secret),...secret.map(n=>`<p><b>${esc(n.name||'')}</b><br>${esc(n.text)}</p>`),
  ...((p||{}).clues||[]).map(q=>`<p><b>${esc(q.who||'Somebody')}:</b> “${esc(q.words||'')}”<br><em>${esc({true:'True',wrong:'Wrong',old:'No longer true'}[q.truth]||q.truth||'')}${q.now?'. '+esc(q.now):''}</em></p>`)].filter(Boolean);
 const marks=x.players&&x.story?`<p class="mk"><b>${x.players==='group'?'Needs the group':'Can be played solo'}</b><b>${x.story==='main'?'Main story':'Side content'}</b>${x.marksOpen?'<em>Our suggestion. Tell us if you want it different.</em>':''}</p>`:'';
 return `${marks}<div class="bt">${x.start?b('playground-v2?at=play:'+x.start,'▶ Play it','p'):''}${x.map?b('map-workshop?at='+enc('map='+x.map),'Map workshop'):''}${b('story-explorer?at='+enc('n:L:'+id),'Story explorer')}${goal?b('goal-map?at='+enc(JSON.stringify({ver:'A',pick:[],open:[...new Set(todo.map(s=>s.goal))]})),'Goal map'):''}${b('levels?at='+enc(id),'Level browser')}${decisions(x,p).map(n=>`<button type="button" data-dec="${n}">${n}${d.names[n]?' · '+esc(d.names[n].t):''}</button>`).join('')}</div>
 <div class="g"><div>${sec('What you bring',ins.map(e=>card(d,e,'in')).join('')||no('No clue leads here yet.'))}</div>
 <div class="mid">${sec('What it is about',para(c.why)||(note?para(note):'')+no('The story card is not written yet.'))}${heist?`<section data-plan>${x.map?'':no('There is no map yet.')}</section>`:''}${sec('Who is there',para(c.who)||no('Not written yet.'))}${sec('When it plays',para(c.tonight))}${sec(heist?'The place':'Where it is',para(c.means))}${sec(heist?'What counts in there':'What counts here',cards(here))}${sec('What stands there',cards(stands))}</div>
 <div>${sec('What you take away',outs.map(e=>card(d,e,'out')).join('')||no('No clue leads on from here yet.'))}${sec('What is still to do',todo.map(s=>`<div class="s${s.state==='you'?' you':''}"><span>${esc(s.name)}</span><em>${esc(STATE[s.state]||s.state)}</em></div>`).join('')||no(d.goals?'Nothing on the goal map points here.':'The goal map could not be read.'))}${hidden.length?`<details><summary>The secret (tap to read)</summary>${hidden.join('')}</details>`:''}</div></div>${described(p)}`}

/* ---- the overlay ---- */
const H={go:b=>{location.hash=String(b).replace(/^#/,'')}};
let ov=null,after=null,was=null,turn=0;const stack=[];
const q=s=>ov.querySelector(s);
function build(){if(ov)return;const st=document.createElement('style');st.textContent=CSS;document.head.append(st);
 ov=document.createElement('div');ov.className='labscene';ov.hidden=true;ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');ov.setAttribute('aria-labelledby','labscene-h');ov.dataset.noref='';
 ov.innerHTML='<div class="pan"><header><button type="button" class="bk" aria-label="Back to the scene before">‹</button><span class="k"></span><div><h1 id="labscene-h"></h1><small></small></div><button type="button" class="x" aria-label="Close">✕</button></header><main tabindex="-1"></main></div>';
 document.body.append(ov);
 ov.addEventListener('click',e=>{const t=e.target,b=t.closest('button,[data-big]');
  if(t===ov||b&&b.classList.contains('x'))return close();if(!b)return;
  if(b.classList.contains('bk'))return leave(1);if(b.dataset.scene)return open(b.dataset.scene);if(b.dataset.retry!=null)return draw();
  if(b.dataset.go)return leave(stack.length,()=>H.go('#'+b.dataset.go));
  if(b.dataset.dec){if(window.LabRefs)LabRefs.open(b.dataset.dec).catch(()=>{});return}
  if(b.classList.contains('pl')){const g=document.createElement('div');g.className='big';g.innerHTML=`<img alt="" src="${b.querySelector('img').src}"><button type="button" class="ub" aria-label="Back to the page">✕</button>`;q('.pan').append(g);q('.pan').style.position='relative';g.querySelector('button').focus();return}
  if(b.classList.contains('ub')){b.parentElement.remove();return}});
 document.addEventListener('keydown',e=>{if(e.key!=='Escape'||ov.hidden||document.querySelector('.labrefov:not([hidden]),.labzoom:not([hidden])'))return;e.stopPropagation();const g=q('.big');if(g)g.remove();else close()},true)}
/* every scene opened is one step in the browser's history, so Back and a swipe back close the page and nothing under it */
function leave(n,then){after=then||null;const want=stack.length-n,t=++turn;history.go(-n);
 setTimeout(()=>{if(turn===t&&stack.length>want)settle(want)},500)} // a frame's own history came between: close all the same
function settle(n){turn++;stack.length=Math.max(0,n);if(stack.length)return draw();
 ov.hidden=true;q('main').innerHTML='';document.documentElement.style.overflow=was||'';const f=after;after=null;if(f)f();else if(back&&back.focus)try{back.focus({preventScroll:true})}catch(e){}back=null}
let back=null;
addEventListener('popstate',e=>{if(!stack.length)return;const n=(e.state&&e.state.labScene)||0;if(n<stack.length)settle(n)});
if(history.state&&history.state.labScene)try{history.replaceState(null,'')}catch(e){} // reloaded with a page open
function open(id){if(!window.Lab||!Lab.key())return false;build();
 if(!stack.length){was=document.documentElement.style.overflow;back=document.activeElement}
 stack.push(id);history.pushState({labScene:stack.length},'');draw();return true}
function close(){if(stack.length)leave(stack.length)}
function head(x){const k=q('.k');k.hidden=!x;k.className='k '+(x?x.play:'');k.innerHTML=x?KIND[x.play]+(x.playOpen?'<small>suggested</small>':''):'';
 q('h1').textContent=x?x.name:'';const p=x&&x.place;q('header div small').textContent=x?(p&&p.mission)||(x.par?x.par.name:''):'';q('.bk').hidden=stack.length<2}
function draw(){const id=stack[stack.length-1],m=q('main'),now=()=>stack[stack.length-1]===id&&!ov.hidden;
 document.querySelectorAll('.labscene .big').forEach(g=>g.remove());
 ov.hidden=false;document.documentElement.style.overflow='hidden';head(D&&D.L[id]&&D.L[id].play?D.L[id]:null);m.innerHTML='<p class="msg">Loading…</p>';m.scrollTop=0;q('.x').focus({preventScroll:true});
 load().then(r=>{if(!now())return;const x=r.D.L[id];
  if(!x||!x.play){head(null);q('h1').textContent=x?x.name:'No such scene';m.innerHTML=`<p class="msg">${x?'This is not one scene you play, so it has no info page.':`The project has no scene “${esc(id)}”.`}</p>`;return}
  head(x);m.innerHTML=(r.old?`<p class="old">The newest version could not be loaded (${esc(r.e.message)}). This is what it said at ${new Date(r.old).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}.</p>`:'')+html(r.D,id);
  const s=m.querySelector('[data-plan]');if(s&&x.map)Lab.ghRaw(`lab/map-workshop/plans/${x.map}.svg`).then(t=>{if(!s.isConnected)return;s.innerHTML='<button type="button" class="pl" aria-label="The map, tap to enlarge"><img alt="The plan of the place"></button>';s.querySelector('img').src='data:image/svg+xml,'+encodeURIComponent(t)})
   .catch(()=>{if(s.isConnected)s.innerHTML='<p class="no">The drawing of its map could not be loaded. The Map workshop has it.</p>'})})
 .catch(e=>{if(!now())return;m.innerHTML=`<div class="msg"><p>The info page could not be loaded: ${esc(e&&e.message||e)}</p><button type="button" data-retry>Try again</button></div>`})}
window.LabScene={init:o=>{Object.assign(H,o||{})},open,close,model,
 ofMap:key=>load().then(({D})=>{const x=Object.values(D.L).find(l=>l.play&&l.map===key);return x?x.id:null}).catch(()=>null)};
})();
