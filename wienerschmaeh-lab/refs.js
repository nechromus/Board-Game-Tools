/* Wiener Schmäh Lab – live decision mentions on every Lab page (WienerSchmaeh D081, #855).
   Every "D012" in a page's text becomes a mention. Hover it (touch: tap it) and a card shows the decision's name,
   its state, date and version, the part the page means with André's verdict and comment on it, the author's
   "used here for" line and what was decided. Click it (touch: Open on the card) and the earlier page opens
   read-only in an overlay over the hub, scrolled to that part and outlined; mentions inside the overlay stack
   (‹ Back), ✕ / Esc / a tap beside it closes, "Open in the Lab ↗" opens the page properly in a new tab.
   Authors say which part they mean with <a data-ref="D012#point-id" data-why="one line">D012</a>; a plain D012
   gets the page-level card. data-noref on an element (or a parent) leaves its text alone; the page's own number
   is never wrapped. Data: lab/refs.json in the project repo, built by tools/build_refs.py, read once per load.
   Pages need no script of their own: the Lab calls LabRefs.attach(document, {self:'D081'}) when a page has loaded. */
(function(){
const LAB=(window.Lab&&Lab.HUB.url)||'https://nechromus.github.io/Board-Game-Tools/wienerschmaeh-lab/';
const RX=/\bD\d{3}\b/g, HAS=/\bD\d{3}\b/;
const SKIP='a,button,script,style,textarea,input,select,option,code,pre,svg,canvas,[contenteditable],[data-noref],.labref,.labrefcard,.labzoom';
const STATE={accepted:'✓ accepted',refine:'↻ being refined',declined:'✗ declined',open:'waiting for your verdict'};
const PV={accept:'✓ accepted',refine:'↻ refine',decline:'✗ declined'};
const PAGE_CSS=`
.labref{color:inherit;text-decoration:none;border-bottom:1.5px dotted #4f86b8;background:rgba(79,134,184,.14);border-radius:4px;padding:0 2px;cursor:pointer;white-space:nowrap;font-weight:inherit}
.labref.part{border-bottom-style:solid}
.labref.bad{border-bottom-color:#b04a3a;background:rgba(176,74,58,.12);cursor:help}
.labref:hover,.labref.on{background:#3f6f9a;color:#fff}
.labrefcard{position:absolute;z-index:2147482500;box-sizing:border-box;width:min(360px,calc(100vw - 24px));background:#fbf7ee;color:#2b2118;border:1.5px solid #3f6f9a;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.28);padding:10px 12px 12px;font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:left;text-transform:none;letter-spacing:normal}
.labrefcard[hidden]{display:none}
.labrefcard p{margin:0 0 8px}
.labrefcard .rt{font:400 19px/1.15 "IM Fell English SC",Georgia,serif;margin:0 0 2px}
.labrefcard .rs{color:#6b5d4c;font-size:12.5px}
.labrefcard .st-accepted{color:#2f7a3a;font-weight:600}.labrefcard .st-declined{color:#a3322b;font-weight:600}.labrefcard .st-refine,.labrefcard .st-open{color:#9a6a12;font-weight:600}
.labrefcard .rp{border-left:3px solid #3f6f9a;background:rgba(79,134,184,.12);border-radius:0 8px 8px 0;padding:6px 9px}
.labrefcard .rp b{display:block}
.labrefcard .rp i{display:block;font-style:normal;color:#6b5d4c;font-size:13px}
.labrefcard .rn{color:#6b5d4c;font-size:13px;font-style:italic}
.labrefcard .rl{display:block;font-size:11.5px;color:#6b5d4c;text-transform:uppercase;letter-spacing:.05em}
.labrefcard .ra{display:flex;gap:8px;justify-content:flex-end;margin:2px 0 0}
.labrefcard button{all:unset;box-sizing:border-box;cursor:pointer;font-size:14px;border:1px solid #d6c9b1;background:#fffdf7;color:#2b2118;border-radius:18px;padding:0 14px;height:38px;display:inline-flex;align-items:center}
.labrefcard button.go{background:#3f6f9a;border-color:#3f6f9a;color:#fff}
.labrefcard button:focus-visible{outline:2px solid #e0b25a}
[data-labref-hl]{outline:3px solid #4f86b8!important;outline-offset:6px;border-radius:6px;scroll-margin-top:24px}`;
const HOST_CSS=`
.labrefov{position:fixed;inset:0;z-index:2147482000;background:rgba(10,8,6,.6);display:flex;align-items:stretch;justify-content:center;padding:max(8px,1.5vw);padding-top:max(8px,env(safe-area-inset-top));font:15px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif}
.labrefov[hidden],.labrefov [hidden]{display:none!important}
.labrefov .pan{background:var(--bg,#efe7d6);color:var(--ink,#2b2118);border-radius:14px;width:min(1040px,100%);display:flex;flex-direction:column;overflow:hidden;border:1.5px solid #3f6f9a;box-shadow:0 12px 40px rgba(0,0,0,.35)}
.labrefov .ob{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid var(--line,#d6c9b1);background:var(--surface,#f8f3e8)}
.labrefov .ot{flex:1;min-width:0;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.labrefov .ot small{display:block;font-weight:400;font-size:12.5px;color:var(--muted,#6b5d4c);overflow:hidden;text-overflow:ellipsis}
.labrefov button,.labrefov a{all:unset;box-sizing:border-box;cursor:pointer;flex:none;font-size:14px;border:1px solid var(--line,#d6c9b1);background:var(--raise,#fffdf7);color:var(--ink,#2b2118);border-radius:20px;padding:0 14px;min-width:44px;height:40px;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap}
.labrefov button:focus-visible,.labrefov a:focus-visible{outline:2px solid #e0b25a}
.labrefov iframe{flex:1;border:0;width:100%;background:#fff}
.labrefov .msg{flex:1;display:flex;align-items:center;justify-content:center;padding:24px;color:var(--muted,#6b5d4c);text-align:center}
@media (max-width:560px){.labrefov{padding:0}.labrefov .pan{border-radius:0;border:0}.labrefov .oo span{display:none}}`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data=null,loading=null,opts={};
function load(){
 if(data)return Promise.resolve(data);
 if(!loading)loading=(window.Lab&&Lab.ghRaw?Lab.ghRaw('lab/refs.json'):Promise.reject(new Error('no Lab'))).then(t=>{data=JSON.parse(t).d||{};return data}).catch(e=>{loading=null;throw e});
 return loading}
function info(d){return data&&data[d]}

/* 1 · wrapping */
function mark(a){const [d,p]=a.dataset.ref.split('#');a.classList.add('labref');if(p)a.classList.add('part');
 const x=info(d);if(!x||(p&&!x.pts[p]))a.classList.add('bad');
 if(a.tagName==='A'){a.removeAttribute('href');a.setAttribute('role','button');a.tabIndex=0}}
function wrap(root,self){
 const doc=root.ownerDocument||root;
 (root.querySelectorAll?root:doc).querySelectorAll('[data-ref]:not(.labref)').forEach(a=>{if(/^D\d{3}/.test(a.dataset.ref||''))mark(a)});
 const w=doc.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>!HAS.test(n.data)||!n.parentElement||n.parentElement.closest(SKIP)?2:1});
 const ns=[];while(w.nextNode())ns.push(w.currentNode);
 ns.forEach(n=>{const f=doc.createDocumentFragment();let last=0;
  n.data.replace(RX,(m,i)=>{if(m===self||!info(m))return m;f.append(n.data.slice(last,i));const s=doc.createElement('span');s.className='labref';s.dataset.ref=m;s.setAttribute('role','button');s.tabIndex=0;s.textContent=m;f.append(s);last=i+m.length;return m});
  if(last){f.append(n.data.slice(last));n.replaceWith(f)}});
}
function parse(el){const [d,p]=(el.dataset.ref||'').split('#');return {d,p:p||'',why:el.dataset.why||''}}

/* 2 · the card (inside the page) */
function cardHTML(r,touch){const x=info(r.d);
 if(!x)return `<p class="rt">${esc(r.d)}</p><p class="rn">The Lab knows no decision ${esc(r.d)}.</p><div class="ra"><button type="button" class="x">Close</button></div>`;
 const pt=r.p&&x.pts[r.p];
 return `<p class="rt">${esc(r.d)} · ${esc(x.t)}</p><p class="rs"><span class="st-${esc(x.st)}">${esc(STATE[x.st]||x.st)}</span>${x.when?' '+(x.st==='open'?'':'on ')+esc(x.when):''} · version ${esc(x.ver)}</p>`+
  (pt?`<div class="rp"><b>The part meant: ${esc(pt[0])}</b><i>Your verdict: ${esc(PV[pt[1]]||'none yet')}${pt[2]?` · your comment: “${esc(pt[2])}”`:''}</i></div><p></p>`
     :r.p?`<p class="rn">The point “${esc(r.p)}” is not on ${esc(r.d)} (any more).</p>`:'')+
  (r.why?`<p><span class="rl">Used here for</span>${esc(r.why)}</p>`:'')+
  (x.sum?`<p><span class="rl">${x.st==='open'?'What it proposes':'What was decided'}</span>${esc(x.sum)}</p>`:'')+
  `<div class="ra">${touch?'<button type="button" class="x">Close</button>':''}<button type="button" class="go">Open ${esc(r.d)} ▸</button></div>`}

function hook(doc,self){
 if(doc.__labrefs)return doc.__labrefs.rewrap();
 const st=doc.createElement('style');st.textContent=PAGE_CSS;(doc.head||doc.documentElement).append(st);
 const card=doc.createElement('div');card.className='labrefcard';card.hidden=true;card.setAttribute('role','dialog');doc.body.append(card);
 const win=doc.defaultView;let on=null,hideT=0,showT=0,lastTouch=0;
 function show(el,touch){clearTimeout(hideT);if(on)on.classList.remove('on');on=el;el.classList.add('on');const r=parse(el);
  card.innerHTML=cardHTML(r,touch);card.hidden=false;
  const b=el.getBoundingClientRect(),cw=card.offsetWidth,ch=card.offsetHeight,vw=doc.documentElement.clientWidth,vh=win.innerHeight;
  let left=Math.min(Math.max(8,b.left-20),vw-cw-8),top=b.bottom+6;if(b.bottom+ch+12>vh&&b.top-ch-6>0)top=b.top-ch-6;
  card.style.left=(left+win.scrollX)+'px';card.style.top=(top+win.scrollY)+'px';
  const g=card.querySelector('.go');if(g)g.onclick=()=>{hide();openRef(r)};const c=card.querySelector('.x');if(c)c.onclick=hide;
  if(touch)(g||c).focus({preventScroll:true})}
 function hide(){card.hidden=true;if(on)on.classList.remove('on');on=null}
 doc.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse')lastTouch=Date.now()},true);
 doc.addEventListener('mouseover',e=>{if(Date.now()-lastTouch<800)return;const el=e.target.closest&&e.target.closest('.labref');
  if(el){clearTimeout(hideT);clearTimeout(showT);if(on!==el||card.hidden)showT=setTimeout(()=>show(el,false),180)}
  else if(!card.contains(e.target)){clearTimeout(showT);if(!card.hidden){clearTimeout(hideT);hideT=setTimeout(hide,250)}}});
 doc.addEventListener('click',e=>{const el=e.target.closest&&e.target.closest('.labref');
  if(el){e.preventDefault();e.stopPropagation();if(Date.now()-lastTouch<800)show(el,true);else{hide();openRef(parse(el))}return}
  if(!card.hidden&&!card.contains(e.target))hide()},true);
 doc.addEventListener('keydown',e=>{const el=e.target.closest&&e.target.closest('.labref');
  if(el&&(e.key==='Enter'||e.key===' ')){e.preventDefault();show(el,true)}
  else if(e.key==='Escape'){if(!card.hidden)hide();else if(ov&&!ov.hidden)closeOv()}});
 win.addEventListener('scroll',()=>{if(!card.hidden&&Date.now()-lastTouch>800)hide()},{passive:true});
 /* pages that draw their text later (tools): wrap what they add, a moment after they add it */
 let pend=[],t=0;
 const mo=new win.MutationObserver(ms=>{for(const m of ms)for(const n of m.addedNodes){if(n.nodeType===1&&!n.classList.contains('labref')&&!n.classList.contains('labrefcard'))pend.push(n);else if(n.nodeType===3&&HAS.test(n.data))pend.push(n.parentElement)}
  if(pend.length&&!t)t=setTimeout(()=>{const p=pend;pend=[];t=0;p.forEach(n=>{if(n&&n.isConnected&&!n.closest(SKIP))wrap(n,self)})},300)});
 mo.observe(doc.body,{childList:true,subtree:true});
 doc.__labrefs={rewrap:()=>wrap(doc.body,self),hide,stop:()=>mo.disconnect()};
 wrap(doc.body,self);
}

/* 3 · the overlay (in the hub, over everything) */
let ov=null;const stack=[];
function build(){
 if(ov)return;const st=document.createElement('style');st.textContent=HOST_CSS;document.head.append(st);
 ov=document.createElement('div');ov.className='labrefov';ov.hidden=true;ov.setAttribute('role','dialog');ov.setAttribute('aria-modal','true');
 ov.innerHTML=`<div class="pan"><div class="ob"><button type="button" class="ob-back" aria-label="Back">‹ Back</button><div class="ot"></div><a class="oo" target="_blank" rel="noopener">↗<span>&nbsp;Open in the Lab</span></a><button type="button" class="ob-x" aria-label="Close">✕</button></div><div class="msg" hidden></div><iframe title="Earlier decision page, read-only"></iframe></div>`;
 document.body.append(ov);
 ov.querySelector('.ob-back').onclick=()=>{stack.pop();draw()};ov.querySelector('.ob-x').onclick=closeOv;
 ov.addEventListener('click',e=>{if(e.target===ov)closeOv()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ov&&!ov.hidden&&!document.querySelector('.labzoom:not([hidden])'))closeOv()});
}
function openRef(r){build();stack.push(r);draw()}
function closeOv(){if(!ov)return;stack.length=0;ov.hidden=true;const f=ov.querySelector('iframe');f.onload=null;f.srcdoc='';document.documentElement.style.overflow=''}
function draw(){const r=stack[stack.length-1];if(!r)return closeOv();const x=info(r.d)||{t:'',slug:'',st:'open',pts:{}};
 ov.hidden=false;document.documentElement.style.overflow='hidden';
 ov.querySelector('.ob-back').hidden=stack.length<2;
 const pt=r.p&&x.pts[r.p];
 ov.querySelector('.ot').innerHTML=`${esc(r.d)} · ${esc(x.t)}<small>${esc(STATE[x.st]||'')}${x.when?' · '+esc(x.when):''} · read-only${pt?' · showing: '+esc(pt[0]):''}</small>`;
 const oo=ov.querySelector('.oo');oo.href=(opts.labUrl||LAB)+'#'+encodeURIComponent(x.slug);
 const f=ov.querySelector('iframe'),msg=ov.querySelector('.msg');msg.hidden=true;f.hidden=false;f.onload=null;f.srcdoc='';
 if(!x.slug){f.hidden=true;msg.hidden=false;msg.textContent=`The Lab has no page for ${r.d}.`;return}
 Lab.ghRaw(`lab/${x.slug}/index.html`).then(html=>{if(stack[stack.length-1]!==r)return;
  f.onload=()=>{if(stack[stack.length-1]!==r)return;let d;try{d=f.contentDocument}catch(e){return}
   try{if(window.LabZoom)LabZoom.attach(d,{tap:false})}catch(e){}
   try{hook(d,r.d)}catch(e){}
   const t=r.p&&d.querySelector(`[data-point="${CSS.escape(r.p)}"]`);
   if(t){t.setAttribute('data-labref-hl','');setTimeout(()=>t.scrollIntoView({block:'start'}),60)}};
  f.srcdoc=html}).catch(e=>{if(stack[stack.length-1]!==r)return;f.hidden=true;msg.hidden=false;
   msg.textContent=e&&e.code==='nokey'?'This page needs the Lab key to show the earlier page.':`Couldn't load ${r.d}: ${e&&e.message||e}`})}

/* 4 · API */
window.LabRefs={
 attach(doc,o){o=o||{};if(o.labUrl)opts.labUrl=o.labUrl;if(!doc||!doc.body)return Promise.resolve();
  return load().then(()=>{if(doc.defaultView)hook(doc,o.self||'')}).catch(()=>{})},
 open(ref){return load().then(()=>{const [d,p]=String(ref).split('#');openRef({d,p:p||'',why:''})})},
 close:closeOv,
 data:()=>data,
 reload(){data=null;loading=null;return load()}
};
})();
