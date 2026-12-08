/* Wiener Schmäh Lab – ? help in every tool (WienerSchmaeh D088, #960; built in #971 and #972).
   Three layers from one file per tool, lab/<tool>/help.md in the private repo (read with the key, like the pages):
     tips      – one line per control: hover on the desktop, long-press or "? Explain" on touch (iPad shows no hover tips)
     sheet     – ? beside 💬 (viewer bar, or the ☰ corner pills of home-screen apps), or the ? key: opens at the part the
                 tool says you are in. ⤢ Expand to an overlay, ⤡ back to the side sheet, at the same place in the text;
                 each tool remembers the size on this device. On a phone: a bottom sheet with a grab handle.
     manual    – the whole file, from 📖 Full manual or the Tool manuals shelf in Docs (#help=<tool>)
   A welcome card shows on first open and again when the file's welcome line changes; never again once closed.
   Only tools with "help": true in lab.json get a ? (so no tool pays for a 404).

   help.md, line by line (anything else is plain Markdown: paragraphs, - lists, **bold**, `code`, [links](…), ![alt](help/x.svg)):
     # Tool name
     welcome: Two short lines on what the tool is for.        (the welcome card; change it to show the card again)
     shaped-by: D071 D080                                       (manual: the decisions behind the tool)
     ## Inspect {#inspect}                                      (a part; the id defaults to the heading in lower case)
     purpose: What this part is for.
     steps: Pick a map · Press ▶ Play · Tap a person            (Quick start)
     #play  Plays the next round as a film · key Space          (a control: the tip of the element with id="play")
     #ghost [👻 Ghost crew]  Replays one bot run…              (a name in [ ] for a control that is not always on screen)
     gestures: Pinch to zoom · Drag to pan
     keys: Space play · ← → rounds
     new: Panning no longer selects (8 Dec)                     (What's new in this part)
     shot inspect-film · map villa · round 3 · dark · 1200×700  (shows help/inspect-film.webp; the recipe is for tools/help_shots.ts)
     clip pan-and-select · drag the board                       (shows help/pan-and-select.webm)
   Pages can help through the D080 hook (comments.js), all optional:
     Lab.hooks({context(){return {part:'inspect',…}}, showMe(id){…unfold the panel that holds #id…}})
   Show me scrolls the tool to the control and makes it glow for 2 s. Nothing here names project content. */
(function(){
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const SKEY='ws-help-size:',WKEY='ws-help-welcome:';
const hash=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))|0;return (h>>>0).toString(36)};
const slug=s=>String(s||'').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g,'').trim().replace(/\s+/g,'-');

/* ---- help.md ---- */
function parse(md){
 const doc={title:'',welcome:'',shaped:[],intro:[],parts:[]};let cur=null;
 for(const raw of String(md||'').replace(/\r/g,'').split('\n')){
  const line=raw.replace(/\s+$/,'');let m;
  if(!cur&&(m=line.match(/^#\s+(.+)$/))){doc.title=m[1].trim();continue}
  if((m=line.match(/^##\s+(.+?)(?:\s*\{#([\w-]+)\})?\s*$/))){cur={id:m[2]||slug(m[1]),title:m[1].trim(),purpose:'',steps:[],controls:[],gestures:[],keys:[],news:[],pics:[],body:[]};doc.parts.push(cur);continue}
  if(!cur){if((m=line.match(/^welcome:\s*(.+)$/i)))doc.welcome=(doc.welcome?doc.welcome+' ':'')+m[1].trim();
   else if((m=line.match(/^shaped-by:\s*(.+)$/i)))doc.shaped.push(...m[1].split(/[\s,·]+/).filter(Boolean));
   else doc.intro.push(line);continue}
  const list=s=>s.split(/\s+·\s+/).map(x=>x.trim()).filter(Boolean);
  if((m=line.match(/^purpose:\s*(.+)$/i)))cur.purpose=(cur.purpose?cur.purpose+' ':'')+m[1].trim();
  else if((m=line.match(/^steps:\s*(.+)$/i)))cur.steps.push(...list(m[1]));
  else if((m=line.match(/^gestures:\s*(.+)$/i)))cur.gestures.push(...list(m[1]));
  else if((m=line.match(/^keys:\s*(.+)$/i)))cur.keys.push(...list(m[1]));
  else if((m=line.match(/^new:\s*(.+)$/i)))cur.news.push(m[1].trim());
  else if((m=line.match(/^(shot|clip)\s+([\w-]+)\s*(?:·\s*(.*))?$/)))cur.pics.push({kind:m[1],name:m[2],recipe:m[3]||''});
  else if((m=line.match(/^#([\w-]+)\s+(?:\[([^\]]+)\]\s+)?(.+)$/))){const [text,...rest]=m[3].split(/\s+·\s+/);const key=rest.map(r=>r.replace(/^keys?\s+/i,'')).join(' · ');
   cur.controls.push({id:m[1],text:text.trim(),key:/·\s*keys?\s/i.test(m[3])?key:'',name:m[2]||'',part:cur.id})}
  else cur.body.push(line);
 }
 doc.controls=new Map();doc.parts.forEach(p=>p.controls.forEach(c=>{if(!doc.controls.has(c.id))doc.controls.set(c.id,c)}));
 return doc;
}
function inline(s,img){
 return esc(s).replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g,(m,a,u)=>img(u,a))
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(m,t,u)=>/^(https?:|#)/.test(u.replace(/&amp;/g,'&'))?`<a href="${u}"${/^https?:/.test(u)?' target="_blank" rel="noopener"':''}>${t}</a>`:t)
  .replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g,'$1<i>$2</i>').replace(/`([^`]+)`/g,'<code>$1</code>');
}
function md(lines,img){
 const out=[];let para=[],list=null;
 const flush=()=>{if(para.length){out.push(`<p>${inline(para.join(' '),img)}</p>`);para=[]}if(list){out.push(`<${list.t}>${list.items.map(x=>`<li>${inline(x,img)}</li>`).join('')}</${list.t}>`);list=null}};
 for(const l of lines){let m;
  if(!l.trim()){flush();continue}
  if((m=l.match(/^(#{3,4})\s+(.+)$/))){flush();out.push(`<h4>${inline(m[2],img)}</h4>`);continue}
  if((m=l.match(/^\s*(?:[-*]|(\d+)\.)\s+(.+)$/))){const t=m[1]?'ol':'ul';if(para.length||list&&list.t!==t)flush();if(!list)list={t,items:[]};list.items.push(m[2]);continue}
  if(list&&/^\s{2,}\S/.test(l)){list.items[list.items.length-1]+=' '+l.trim();continue}
  if(list)flush();para.push(l.trim())}
 flush();return out.join('');
}

/* ---- state ---- */
let H={toast:()=>{},items:()=>[],go:b=>{location.hash=b},top:58,topOf:null};
const setTop=t=>{H.cur=t==null?(H.topOf?H.topOf():H.top):t;const r=document.documentElement.style;r.setProperty('--lh-top',(H.cur|0)+'px');
 /* the ? Explain bar sits in the Lab's own bar (hub viewer header), or near the pills in the app shell, off the tool's controls */
 if(H.barTop!=null)r.setProperty('--lh-bar',H.barTop+'px')};
let page=null,frame=null,help=null,helpFor='',loading=null,ui=null,size='side',mode='part',partId='',explaining=false,obs=null,fdocDone=null;
const fdoc=()=>{try{return frame&&frame.contentDocument}catch(e){return null}};
const hooks=()=>{try{return window.LabComments&&LabComments.pageHooks&&LabComments.pageHooks()}catch(e){return null}};
const phone=()=>innerWidth<700;
const folder=()=>page?`lab/${page.id}/`:'';
/* pictures: the private repo through the key, as blob URLs */
const picCache={};
function picUrl(path){
 if(!picCache[path])picCache[path]=fetch(`https://api.github.com/repos/${Lab.APP}/contents/${path}`,{cache:'no-store',headers:{Accept:'application/vnd.github.raw+json',Authorization:'Bearer '+Lab.key()}})
  .then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer()}).then(b=>URL.createObjectURL(new Blob([b],{type:/\.svg$/i.test(path)?'image/svg+xml':/\.webm$/i.test(path)?'video/webm':/\.webp$/i.test(path)?'image/webp':/\.png$/i.test(path)?'image/png':'image/jpeg'})))
  .catch(e=>{delete picCache[path];throw e});
 return picCache[path]}
const imgTag=(u,a)=>{const raw=u.replace(/&amp;/g,'&');if(/^https?:/.test(raw))return `<img src="${u}" alt="${a}">`;return `<img data-hp="${esc(folder()+raw.replace(/^\.\//,''))}" alt="${a}">`};
function fillPics(root){
 root.querySelectorAll('[data-hp]:not([data-done])').forEach(el=>{el.dataset.done=1;picUrl(el.dataset.hp).then(u=>{el.src=u}).catch(()=>{el.closest('figure')?el.closest('figure').remove():el.remove()})})}

async function load(item,force){
 if(!item||!item.help)return null;const f=`lab/${item.id}/help.md`;
 if(!force&&help&&helpFor===item.id)return help;
 const md=await Lab.ghRaw(f);help=parse(md);helpFor=item.id;return help}

/* ---- the sheet ---- */
const STYLE=`
#lhq{min-width:44px;font-size:17px;font-weight:700}
.lhp{position:fixed;z-index:21;background:var(--raise);color:var(--ink);border:1px solid var(--line);box-shadow:0 8px 32px rgba(0,0,0,.35);display:flex;flex-direction:column;
 right:12px;top:var(--lh-top,58px);bottom:12px;width:min(400px,calc(100vw - 24px));border-radius:12px;font:16px/1.45 "IBM Plex Sans Condensed",system-ui,sans-serif}
.lhp.big{left:12px;width:auto}
.lhp.big .lhb{padding:18px max(18px,calc((100% - 760px)/2))}
.lhgrab{display:none}
@media(max-width:699px){.lhp{left:0;right:0;bottom:0;top:auto;width:auto;height:52vh;border-radius:14px 14px 0 0;padding-bottom:env(safe-area-inset-bottom);transition:height .18s}
 .lhp.big{height:calc(100vh - var(--lh-top,58px));height:calc(100dvh - var(--lh-top,58px));left:0}.lhp.drag{transition:none}
 .lhgrab{display:block;align-self:center;width:44px;height:5px;border-radius:3px;background:var(--line);margin:7px 0 0;touch-action:none}
 .lhf{flex-wrap:nowrap;gap:4px;padding:6px}.lhf button{flex:1 1 0;min-width:0;padding:0 4px;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .lhgrabz{display:flex;justify-content:center;height:20px;margin-bottom:-14px;touch-action:none;cursor:grab}}
.lhh{display:flex;gap:6px;align-items:center;padding:6px 6px 6px 14px;border-bottom:1px solid var(--line)}.lhh b{flex:1;overflow-wrap:anywhere;font-size:16px}
.lhh button{min-height:40px;min-width:44px;padding:0 10px}
.lhparts{display:flex;gap:6px;overflow-x:auto;padding:8px 12px;border-bottom:1px solid var(--line);scrollbar-width:none}
.lhparts button{min-height:36px;padding:0 12px;border-radius:999px;font-weight:500;flex:none}.lhparts button[aria-current=true]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}
.lhb{overflow:auto;padding:10px 16px 16px;flex:1;-webkit-overflow-scrolling:touch}
.lhb h3{font:600 17px "IBM Plex Sans Condensed",system-ui,sans-serif;margin:16px 0 4px;color:var(--accent)}.lhb h3:first-child{margin-top:4px}
.lhb h2{text-transform:none;letter-spacing:0;color:var(--ink);font:600 21px "IBM Plex Sans Condensed",system-ui,sans-serif;margin:22px 0 6px;padding-top:8px;border-top:1px solid var(--line)}.lhb h2:first-child{border:0;margin-top:0}
.lhb h4{margin:12px 0 4px;font-size:15px;text-transform:none;letter-spacing:0}.lhb li{font-size:inherit;margin:2px 0}.lhb p{margin:4px 0 8px}.lhb ol,.lhb ul{margin:4px 0 8px;padding-left:22px}.lhb code{font-size:.92em;background:var(--surface);border:1px solid var(--line);border-radius:4px;padding:0 4px}
.lhb a{color:var(--accent)}.lhb img,.lhb video{max-width:100%;border-radius:6px;border:1px solid var(--line);background:var(--surface)}.lhb figure{margin:8px 0}.lhb figcaption{font-size:13px;color:var(--muted)}
.lhc{display:grid;grid-template-columns:minmax(0,30%) 1fr auto;gap:4px 10px;align-items:center;margin:4px 0 8px}
.lhc .nm{font-weight:600;overflow-wrap:anywhere}
@media(max-width:420px){.lhc{grid-template-columns:1fr auto;row-gap:0}.lhc .nm{grid-column:1/-1;margin-top:6px}}.lhc .tx small{display:block;color:var(--muted);font-size:13px}
.lhc button{min-height:36px;padding:0 10px;font-size:13.5px;font-weight:500}.lhc .flash{background:color-mix(in srgb,var(--accent) 16%,transparent);border-radius:6px}
.lhk{display:flex;flex-wrap:wrap;gap:6px}.lhk span{border:1px solid var(--line);border-radius:999px;padding:1px 10px;font-size:14px;background:var(--surface)}
.lhnew{font-size:14px;color:var(--muted);border-left:3px solid var(--accent);padding:2px 0 2px 10px;margin:12px 0 4px}
.lhf{display:flex;gap:6px;flex-wrap:wrap;padding:8px 10px;border-top:1px solid var(--line)}.lhf button{min-height:40px;padding:0 10px;font-size:14px;font-weight:500;flex:1 1 auto}
.lhwel{position:fixed;z-index:33;max-width:min(320px,calc(100vw - 24px));background:var(--raise);color:var(--ink);border:2px solid var(--accent);border-radius:12px;padding:10px 12px;box-shadow:0 8px 28px rgba(0,0,0,.4);font:15px/1.4 "IBM Plex Sans Condensed",system-ui,sans-serif}
.lhwel b{display:block;margin-bottom:2px}.lhwel .r{display:flex;gap:8px;justify-content:flex-end;margin-top:8px}.lhwel button{min-height:40px}
.lhwel::after{content:"";position:absolute;width:12px;height:12px;background:var(--raise);border:2px solid var(--accent);border-width:2px 0 0 2px;transform:rotate(45deg);left:var(--ax,20px);top:-8px}
.lhwel.up::after{top:auto;bottom:-8px;transform:rotate(225deg)}
.lhtip{position:fixed;z-index:34;max-width:min(300px,calc(100vw - 24px));background:var(--ink);color:var(--bg);border-radius:10px;padding:8px 12px;box-shadow:0 6px 22px rgba(0,0,0,.4);font:15px/1.4 "IBM Plex Sans Condensed",system-ui,sans-serif}
.lhtip b{display:block}.lhtip small{display:block;opacity:.8;font-size:13px}.lhtip a{color:inherit;font-weight:600;font-size:13px;cursor:pointer;text-decoration:underline}
.lhtip.show{font-size:13px;padding:5px 10px;background:#e0a030;color:#1c140a;font-weight:600}
.lhbar{position:fixed;z-index:34;left:50%;transform:translateX(-50%);top:var(--lh-bar,6px);display:flex;gap:10px;align-items:center;background:var(--ink);color:var(--bg);border-radius:999px;padding:6px 6px 6px 16px;box-shadow:0 6px 22px rgba(0,0,0,.4);font:600 15px "IBM Plex Sans Condensed",system-ui,sans-serif;max-width:calc(100vw - 24px)}
.lhbar button{min-height:38px;border-radius:999px;white-space:nowrap}.lhbar span{white-space:nowrap}`;
const FCSS=`.lab-help-glow{outline:3px solid #e0a030!important;outline-offset:3px!important;box-shadow:0 0 0 6px rgba(224,160,48,.35),0 0 20px 6px rgba(224,160,48,.6)!important;animation:labHelpPulse .5s ease-in-out 4 alternate}
@keyframes labHelpPulse{from{outline-color:#e0a030}to{outline-color:#fff3c4}}
.lab-help-explain *{cursor:help!important}`;

function mount(header,host,opts){
 if(ui)return ui;Object.assign(H,opts||{});
 const st=document.createElement('style');st.textContent=STYLE;document.head.append(st);
 setTop();
 const q=document.createElement('button');q.type='button';q.id='lhq';q.textContent='?';q.hidden=true;q.setAttribute('aria-label','Help for this tool (key ?)');q.title='Help (?)';
 const bar=header.querySelector('#lcbar');bar?bar.append(q):header.append(q);
 const p=document.createElement('aside');p.className='lhp';p.hidden=true;p.setAttribute('role','dialog');p.setAttribute('aria-label','Help');
 p.innerHTML=`<span class="lhgrabz" id="lhG"><span class="lhgrab"></span></span><div class="lhh"><b id="lhT"></b><button type="button" id="lhS" aria-label="Expand">⤢</button><button type="button" id="lhX" aria-label="Close">✕</button></div>
  <div class="lhparts" id="lhP" role="tablist" aria-label="Parts"></div><div class="lhb" id="lhB"></div>
  <div class="lhf"><button type="button" id="lhE">☝ ? Explain</button><button type="button" id="lhM">📖 Full manual</button><button type="button" id="lhA">💬 Ask about this</button></div>`;
 (host||document.body).append(p);
 ui={q,p,B:p.querySelector('#lhB'),host:host||document.body};
 /* the manual's part tab follows the section you are reading (UX review) */
 let sf=0;ui.B.addEventListener('scroll',()=>{if(mode!=='manual'||sf)return;sf=requestAnimationFrame(()=>{sf=0;let cur='';
  for(const h of ui.B.querySelectorAll('h2[data-part]')){if(h.offsetTop-ui.B.offsetTop<=ui.B.scrollTop+40)cur=h.dataset.part;else break}
  if(cur&&cur!==partId){partId=cur;ui.p.querySelectorAll('#lhP button').forEach(b=>b.setAttribute('aria-current',b.dataset.p===cur))}})},{passive:true});
 q.onclick=()=>p.hidden?open():close();
 p.querySelector('#lhX').onclick=close;
 p.querySelector('#lhS').onclick=()=>setSize(size==='big'?'side':'big',true);
 p.querySelector('#lhM').onclick=()=>{mode==='manual'?(mode='part',setSize(ls.get(SKEY+page.id,'side')),draw()):openManual()};
 p.querySelector('#lhE').onclick=()=>startExplain();
 p.querySelector('#lhA').onclick=askAbout;
 p.querySelector('#lhP').onclick=e=>{const b=e.target.closest('button[data-p]');if(!b)return;partId=b.dataset.p;if(mode==='manual'){const h=ui.B.querySelector(`[data-part="${CSS.escape(partId)}"]`);h&&h.scrollIntoView({block:'start'});drawParts()}else draw()};
 /* 💬 and ? share the right side: one closes the other */
 bar&&bar.addEventListener('click',e=>{if(e.target.closest('button')&&e.target!==q&&!q.contains(e.target))close()});
 grab(p.querySelector('#lhG'));
 document.addEventListener('keydown',keys);
 addEventListener('resize',()=>{hideTip()});
 return ui;
}
function keys(e){
 const t=e.target,typing=t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
 if(e.key==='Escape'){if(explaining){stopExplain();e.preventDefault();return}if(tipEl){hideTip();return}if(ui&&!ui.p.hidden){close();e.preventDefault()}return}
 if(e.key==='?'&&!typing&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&page&&help){e.preventDefault();ui.p.hidden?open():close()}
}
/* phone: drag the handle up for the overlay, down for half, further down to close */
function grab(h){
 let y0=0,h0=0,on=false;
 h.addEventListener('pointerdown',e=>{if(!phone())return;on=true;y0=e.clientY;h0=ui.p.getBoundingClientRect().height;ui.p.classList.add('drag');h.setPointerCapture(e.pointerId)});
 h.addEventListener('pointermove',e=>{if(!on)return;ui.p.style.height=Math.max(80,Math.min(innerHeight-(H.cur|0),h0-(e.clientY-y0)))+'px'});
 const end=e=>{if(!on)return;on=false;ui.p.classList.remove('drag');const d=e.clientY-y0;ui.p.style.height='';
  if(d<-60)setSize('big',true);else if(d>60)size==='big'?setSize('side',true):close();};
 h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);
}
/* keep the place in the text when the sheet changes size */
function anchor(){const B=ui.B,top=B.scrollTop;for(const el of B.querySelectorAll('h2,h3,h4,p,li,.lhc>*,figure')){if(el.offsetTop+el.offsetHeight>top+4)return [el,el.offsetTop-top]}return null}
function setSize(s,remember){
 const a=ui&&!ui.p.hidden?anchor():null;size=s;ui.p.classList.toggle('big',s==='big');
 const S=ui.p.querySelector('#lhS');S.textContent=s==='big'?'⤡':'⤢';S.setAttribute('aria-label',s==='big'?'Side sheet':'Expand');S.title=s==='big'?'Side sheet':'Expand';
 if(remember&&page&&mode!=='manual')ls.set(SKEY+page.id,s);
 if(a)requestAnimationFrame(()=>{ui.B.scrollTop=a[0].offsetTop-a[1]});
}
async function currentPart(){
 const h=hooks();let p='';
 if(h&&typeof h.context==='function'){try{const c=await Promise.race([Promise.resolve().then(()=>h.context()),new Promise(r=>setTimeout(()=>r(null),300))]);p=c?String(c.part||c.mode||''):''}catch(e){}}
 const ps=help?help.parts:[];const hit=ps.find(x=>x.id===p||slug(x.title)===slug(p));return hit?hit.id:(ps[0]&&ps[0].id)||''}
async function open(o={}){
 if(!page||!ui)return;
 try{await (loading||load(page))}catch(e){H.toast('Could not load this tool\'s help ('+e.message+').');return}
 if(!help)return;
 const lc=document.querySelector('.lcp');if(lc&&!lc.hidden){const x=lc.querySelector('#lcX');x&&x.click()}
 hideWelcome();hideTip();
 partId=o.part||await currentPart();mode='part';setTop();
 ui.p.hidden=false;setSize(o.size||ls.get(SKEY+page.id,'side'));draw();
 if(o.control)flashRow(o.control);
}
function close(){if(!ui)return;ui.p.hidden=true;if(mode==='manual'){mode='part'}}
function openManual(){mode='manual';ui.p.hidden=false;setSize('big');draw();const h=ui.B.querySelector(`[data-part="${CSS.escape(partId)}"]`);if(h)h.scrollIntoView({block:'start'})}
function drawParts(){
 const P=ui.p.querySelector('#lhP');
 P.innerHTML=help.parts.map(x=>`<button type="button" role="tab" data-p="${esc(x.id)}" aria-current="${x.id===partId}">${esc(x.title)}</button>`).join('');
 P.hidden=help.parts.length<2;
}
function label(c){
 if(c.name)return c.name;
 const d=fdoc(),el=d&&d.getElementById(c.id);let t='';
 if(el){t=(el.getAttribute('aria-label')||'').trim();const v=(el.textContent||'').trim().replace(/\s+/g,' ');if(v&&v.length<=18)t=v;else if(!t&&v)t=v.slice(0,16)+'…'}
 return t||c.id.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,x=>x.toUpperCase())}
function partHtml(x,manual){
 let h='';
 if(manual)h+=`<h2 data-part="${esc(x.id)}">${esc(x.title)}</h2>`;
 if(x.purpose)h+=`<h3>What it is for</h3><p>${inline(x.purpose,imgTag)}</p>`;
 if(x.steps.length)h+=`<h3>Quick start</h3><ol>${x.steps.map(s=>`<li>${inline(s,imgTag)}</li>`).join('')}</ol>`;
 const body=md(x.body,imgTag);if(body.trim())h+=body;
 if(x.pics.length)h+=x.pics.map(p=>p.kind==='clip'?`<figure><video data-hp="${esc(folder()+'help/'+p.name+'.webm')}" muted loop playsinline autoplay controls></video></figure>`:`<figure><img data-hp="${esc(folder()+'help/'+p.name+'.webp')}" alt="${esc(p.recipe||p.name)}"></figure>`).join('');
 if(x.controls.length)h+=`<h3>Controls</h3><div class="lhc">${x.controls.map(c=>`<span class="nm" data-c="${esc(c.id)}">${esc(label(c))}</span><span class="tx" data-c="${esc(c.id)}">${inline(c.text,imgTag)}${c.key?`<small>Key ${esc(c.key)}</small>`:''}</span><button type="button" data-show="${esc(c.id)}">Show me</button>`).join('')}</div>`;
 if(x.gestures.length||x.keys.length)h+=`<h3>Gestures and keys</h3><div class="lhk">${[...x.gestures,...x.keys].map(k=>`<span>${esc(k)}</span>`).join('')}</div>`;
 if(x.news.length)h+=`<div class="lhnew"><b>New${manual?'':' in this part'}:</b> ${x.news.map(n=>inline(n,imgTag)).join(' · ')}</div>`;
 return h;
}
function draw(){
 if(!help||!ui)return;const x=help.parts.find(p=>p.id===partId)||help.parts[0];
 const T=ui.p.querySelector('#lhT'),name=help.title||page.title||page.id;
 drawParts();
 if(mode==='manual'){
  T.textContent='📖 '+name+' manual';
  const refs=help.shaped.map(d=>{const it=H.items().find(i=>String(i.id).startsWith(d+'-')||i.id===d);return it?`<a href="#${esc(it.id)}">${esc(d)} ${esc(String(it.title||'').replace(/^D\d{3}\s*[:·-]?\s*/,'').split(':')[0])}</a>`:esc(d)}).join(' · ');
  const intro=md(help.intro,imgTag);
  const news=help.parts.flatMap(p=>p.news.map(n=>`<li><b>${esc(p.title)}:</b> ${inline(n,imgTag)}</li>`));
  ui.B.innerHTML=(intro.trim()?intro:'')+(refs?`<p class="lhnew"><b>Shaped by</b> ${refs}</p>`:'')+help.parts.map(p=>partHtml(p,true)).join('')+(news.length?`<h2>What's new</h2><ul>${news.join('')}</ul>`:'');
  ui.p.querySelector('#lhM').textContent='↩ This part';
 }else{
  T.textContent='? '+name+(x&&help.parts.length>1?' · '+x.title:'');
  ui.B.innerHTML=x?partHtml(x,false):md(help.intro,imgTag);ui.B.scrollTop=0;
  ui.p.querySelector('#lhM').textContent='📖 Full manual';
 }
 ui.B.querySelectorAll('[data-show]').forEach(b=>b.onclick=()=>showMe(b.dataset.show));
 ui.B.querySelectorAll('a[href^="#"]').forEach(a=>a.onclick=e=>{e.preventDefault();close();H.go(a.getAttribute('href'))});
 fillPics(ui.B);
}
function flashRow(id){const els=ui.B.querySelectorAll(`[data-c="${CSS.escape(id)}"]`);if(!els.length)return;els[0].scrollIntoView({block:'center'});els.forEach(e=>e.classList.add('flash'));setTimeout(()=>els.forEach(e=>e.classList.remove('flash')),2500)}
function askAbout(){
 const x=help&&help.parts.find(p=>p.id===partId);close();
 if(window.LabComments&&LabComments.openCompose)LabComments.openCompose({kind:'question',ctx:{help:(help&&help.title||page.title)+(x?' · '+x.title:'')}});
}

/* ---- in the tool: tips, long-press, ? Explain, Show me ---- */
function frameRect(el){const r=el.getBoundingClientRect(),f=frame.getBoundingClientRect();return {left:r.left+f.left,top:r.top+f.top,right:r.right+f.left,bottom:r.bottom+f.top,width:r.width,height:r.height}}
let tipEl=null,tipT=0;
/* a card beside a control, never on it: above when there is room, else below (Art director, D088 review) */
function place(card,r){
 const cw=card.offsetWidth,ch=card.offsetHeight,g=12;let top=r.top-ch-g;if(top<8)top=r.bottom+g;if(top+ch>innerHeight-8)top=Math.max(8,r.top-ch-g);
 let left=Math.min(Math.max(8,r.left+r.width/2-cw/2),innerWidth-cw-8);card.style.left=left+'px';card.style.top=top+'px'}
function showTip(c,el){
 hideTip();const r=frameRect(el),t=document.createElement('div');t.className='lhtip';t.setAttribute('role','tooltip');
 t.innerHTML=`<b>${esc(label(c))}</b>${inline(c.text,imgTag)}${c.key?`<small>Key ${esc(c.key)}</small>`:''}<a data-more>More in ?</a>`;
 document.body.append(t);place(t,r);tipEl=t;
 t.querySelector('[data-more]').onclick=e=>{e.stopPropagation();hideTip();open({part:c.part,control:c.id})};
 clearTimeout(tipT);tipT=setTimeout(hideTip,6000);
}
function hideTip(){if(tipEl){tipEl.remove();tipEl=null}}
/* the control a touch is on: the nearest element up the tree whose id help.md lists; never a canvas (the map stage) */
function controlAt(t){
 if(!help)return null;for(let e=t;e&&e.nodeType===1;e=e.parentElement){if(e.tagName==='CANVAS'||e.hasAttribute('data-no-tip'))return null;if(e.id&&help.controls.has(e.id))return [help.controls.get(e.id),e]}return null}
function tipsOn(d){
 if(!d||!help)return;
 help.controls.forEach((c,id)=>{const el=d.getElementById(id);if(el&&el.tagName!=='CANVAS'){const t=c.text.replace(/\*\*|`/g,'')+(c.key?' · Key '+c.key:'');if(el.title!==t)el.title=t}});
}
function wire(d){
 if(!d||fdocDone===d)return;fdocDone=d;
 if(!d.getElementById('lab-help-css')){const s=d.createElement('style');s.id='lab-help-css';s.textContent=FCSS;(d.head||d.documentElement).append(s)}
 d.addEventListener('keydown',keys);
 /* long-press on touch: 500 ms still on a listed control shows its tip and swallows the tap that follows */
 let lp=null,swallow=0;
 d.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'||explaining)return;const hit=controlAt(e.target);if(!hit)return;
  lp={x:e.clientX,y:e.clientY,t:setTimeout(()=>{lp=null;swallow=Date.now();showTip(...hit)},500)}},true);
 const cancel=()=>{if(lp){clearTimeout(lp.t);lp=null}};
 d.addEventListener('pointermove',e=>{if(lp&&Math.hypot(e.clientX-lp.x,e.clientY-lp.y)>10)cancel()},true);
 d.addEventListener('pointerup',cancel,true);d.addEventListener('pointercancel',cancel,true);d.addEventListener('scroll',()=>{cancel();hideTip()},true);
 d.addEventListener('contextmenu',e=>{if(controlAt(e.target)&&(swallow||lp))e.preventDefault()},true);
 /* the rest of a press that showed a tip (long-press, or the ? Explain tap) never reaches the tool */
 const eat=e=>{if(swallow&&Date.now()-swallow<900){e.preventDefault();e.stopPropagation();if(e.type==='click')swallow=0}};
 ['mousedown','pointerup','mouseup','touchend','click'].forEach(k=>d.addEventListener(k,eat,{capture:true,passive:false}));
 /* ? Explain: the next tap explains instead of doing */
 const ex=e=>{if(!explaining)return;e.preventDefault();e.stopPropagation();
  if(e.type!=='pointerdown')return;const hit=controlAt(e.target);stopExplain();swallow=Date.now();
  if(hit)showTip(...hit);else H.toast('No help line for that spot. Try a button, or open ? for the whole part.')};
 ['pointerdown','mousedown','touchstart','pointerup','mouseup','touchend','click'].forEach(k=>d.addEventListener(k,ex,{capture:true,passive:false}));
 d.addEventListener('click',()=>hideTip());
 /* tools redraw their buttons: put the tips back */
 try{obs&&obs.disconnect();let q=0;obs=new MutationObserver(()=>{if(!q)q=setTimeout(()=>{q=0;tipsOn(d)},300)});obs.observe(d.body,{childList:true,subtree:true})}catch(e){}
 /* iOS: no callout or text selection on a long-pressed control */
 const s=d.getElementById('lab-help-ids')||d.createElement('style');s.id='lab-help-ids';
 s.textContent=[...help.controls.keys()].map(id=>'#'+CSS.escape(id)).join(',')+'{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}';(d.head||d.documentElement).append(s);
 tipsOn(d);
}
let barEl=null;
function startExplain(){
 explaining=true;close();setTop();const d=fdoc();d&&d.documentElement.classList.add('lab-help-explain');
 barEl&&barEl.remove();barEl=document.createElement('div');barEl.className='lhbar';barEl.setAttribute('role','status');
 if(H.barBottom){barEl.style.top='auto';barEl.style.bottom=H.barBottom}
 barEl.innerHTML=`<span>☝ Tap a control to see what it does</span><button type="button">Cancel</button>`;document.body.append(barEl);
 barEl.querySelector('button').onclick=stopExplain;
}
function stopExplain(){explaining=false;const d=fdoc();d&&d.documentElement.classList.remove('lab-help-explain');barEl&&barEl.remove();barEl=null}
let lastShow='',glowEl=null,glowT=0;
async function showMe(id){
 lastShow=id;
 const d=fdoc();if(!d)return;let el=d.getElementById(id);
 const hidden=e=>!e||!e.getClientRects().length;
 if(hidden(el)){const h=hooks();if(h&&typeof h.showMe==='function'){try{await h.showMe(id)}catch(e){}await new Promise(r=>setTimeout(r,250));el=d.getElementById(id)}}
 if(hidden(el)){H.toast('That control is not on screen in this part. Switch to its part and try again.');return}
 const wasBig=size==='big';
 if(phone())close();else if(wasBig)setSize('side');   // the tool must be visible; ⤢ takes you back to where you were reading
 el.scrollIntoView({block:'center',inline:'center'});
 /* one glow at a time (UX review) */
 if(glowEl)glowEl.classList.remove('lab-help-glow');clearTimeout(glowT);glowEl=el;
 el.classList.add('lab-help-glow');glowT=setTimeout(()=>{el.classList.remove('lab-help-glow');glowEl=null},2000);
 document.querySelectorAll('.lhtip.show').forEach(x=>x.remove());
 setTimeout(()=>{const c=help.controls.get(id),t=document.createElement('div');t.className='lhtip show';t.textContent='Show me: '+(c?label(c):id);document.body.append(t);place(t,frameRect(el));setTimeout(()=>t.remove(),2000)},60);
 if(phone()){backPill()}
}
function backPill(){
 barEl&&barEl.remove();barEl=document.createElement('div');barEl.className='lhbar';barEl.style.top='auto';barEl.style.bottom=H.barBottom||'calc(12px + env(safe-area-inset-bottom))';
 barEl.innerHTML=`<span>?</span><button type="button" class="primary">Back to help</button><button type="button" aria-label="Close">✕</button>`;document.body.append(barEl);
 const [b,x]=barEl.querySelectorAll('button');b.onclick=()=>{barEl.remove();barEl=null;ui.p.hidden=false;draw();if(lastShow)flashRow(lastShow)};x.onclick=()=>{barEl.remove();barEl=null};
 setTimeout(()=>{if(barEl&&barEl.contains(b)){barEl.remove();barEl=null}},12000);
}

/* ---- welcome card: two lines and a pointer to ?, once per welcome text ---- */
let welEl=null;
function welcome(){
 if(!help||!help.welcome||!ui||ui.q.hidden)return;const k=WKEY+page.id,h=hash(help.welcome);if(ls.get(k,'')===h)return;
 hideWelcome();const w=document.createElement('div');w.className='lhwel';w.setAttribute('role','status');
 w.innerHTML=`<b>${esc(help.title||page.title)}</b>${inline(help.welcome,imgTag)}<div style="margin-top:6px;color:var(--muted);font-size:13.5px">Press <b style="display:inline">?</b> any time for help on the part you are in.</div><div class="r"><button type="button" data-o>Open help</button><button type="button" class="primary" data-x>Got it</button></div>`;
 document.body.append(w);welEl=w;
 const r=ui.q.getBoundingClientRect(),below=r.top<innerHeight/2;w.classList.toggle('up',!below);
 const left=Math.min(Math.max(8,r.left+r.width/2-w.offsetWidth+28),innerWidth-w.offsetWidth-8);
 w.style.left=left+'px';w.style.top=(below?r.bottom+12:r.top-w.offsetHeight-12)+'px';w.style.setProperty('--ax',Math.max(10,Math.min(w.offsetWidth-24,r.left+r.width/2-left-6))+'px');
 const done=()=>{ls.set(k,h);hideWelcome()};
 w.querySelector('[data-x]').onclick=done;w.querySelector('[data-o]').onclick=()=>{done();open()};
}
function hideWelcome(){if(welEl){welEl.remove();welEl=null}}

/* ---- called by the host (hub viewer or app shell) ---- */
function attach(item,fr){
 page=item;frame=fr;fdocDone=null;stopExplain();hideTip();hideWelcome();
 if(ui){ui.p.hidden=true;ui.q.hidden=true;['#lhM','#lhE','#lhA'].forEach(s=>ui.p.querySelector(s).hidden=false);ui.p.querySelector('#lhX').onclick=close}
 mode='part';if(!item||!item.help){loading=null;return}
 loading=load(item,true).then(h=>{if(page===item&&ui){ui.q.hidden=!h;welcome()}return h}).catch(()=>null);
}
async function loaded(){
 if(!page||!page.help)return;const it=page;await loading;if(page!==it||!help)return;wire(fdoc());
}
function detach(){attach(null,null)}
/* the manual on its own, from the Docs tab's Tool manuals shelf (#help=<id>) */
async function manual(item,onClose){
 if(!ui)return;page=item;frame=null;
 try{await load(item,true)}catch(e){H.toast('Could not load the manual ('+e.message+').');return}
 partId=help.parts[0]?help.parts[0].id:'';setTop(12);openManual();
 const x=ui.p.querySelector('#lhX'),m=ui.p.querySelector('#lhM'),e=ui.p.querySelector('#lhE'),a=ui.p.querySelector('#lhA');
 [m,e,a].forEach(b=>b.hidden=true);
 x.onclick=()=>{close();[m,e,a].forEach(b=>b.hidden=false);x.onclick=close;page=null;onClose&&onClose()};
}
const hasHelp=i=>!!(i&&i.help);
window.LabHelp={init(o){Object.assign(H,o||{})},mount,attach,loaded,detach,open,close,manual,parse,hasHelp,showMe,
 isOpen:()=>!!(ui&&!ui.p.hidden)};
})();
