/* Wiener Schmäh Lab – 💬 comment from any Lab page (WienerSchmaeh D080, #848, accepted as v3 on #828).
   A 💬 Comment button in the viewer header (and in the ☰ menu of home-screen apps, D078) opens a sheet: Question /
   Suggestion / Problem, the text, context chips you can tap off, and "Goes to: Producer ▾" (a role picker, only for that
   comment). The page keeps running behind it.
   Where it lands: one issue per page, "Lab comments: <page id>", labelled `lab-comments` (kept, so the hub finds it) and
   `lab: comment` (while a comment waits; the verdict watcher routes it). A page can name another issue through its context
   (the map workshop keeps its map issue). The comment is a <!-- lab-comment {json} --> block; a reply under an answer is
   a lab-comment with "re" (the first comment's id). Roles answer with <!-- lab-comment-answer {json} --> (tools/
   lab_comment_answer.py in the private repo). Read state is a 👀 reaction on the answer, so it is the same everywhere.
   Format: team/decision-comments.md in the private repo.
   Pages can help, all optional (inside a page: `const Lab=parent.Lab;`):
     Lab.hooks({context(){return {label,…,at}}, restore(at){…}, mark(comments){…}})
     context()  – what the page is showing (called with a 300 ms cap, errors ignored); `at` is what restore() gets back,
                  `issue` (a number) sends the comment to that issue instead of the page's own
     restore(at) – "Take me there": reopen that state (the hub links #<page>?at=<at>)
     mark(list)  – show the comments on the page itself (the map workshop puts 💬✓ on the thing)
     part (in context) – which part of the tool you are in, so ? help opens there (D088, help.js)
     showMe(id) – unfold the panel that holds control #id, for ? help's Show me (D088)
     unsaved()  – what an update reload would lose, in words ("the comment you are writing"), or "" (WS #910)
   Pictures: pasted or picked in the sheet (up to 4, shrunk to 1600 px), saved in the private repo on the branch
   lab-uploads, listed as "images" in the block; pages can reuse LabComments.shrink / uploadImages / imageUrl.
   Without hooks the hub uses the decision point (data-point) or the heading you are reading, and the scroll position. */
(function(){
const HUB=(window.Lab&&Lab.HUB.url)||'https://nechromus.github.io/Board-Game-Tools/wienerschmaeh-lab/';
const WAIT='lab: comment',KEEP='lab-comments',TITLE='Lab comments: ';
const ROLES=[['producer','Producer'],['systems','Systems designer'],['balancing','Balancing analyst'],['level','Level & scenario designer'],
 ['narrative','Narrative & world designer'],['art director','Art director'],['ux-ui','UX/UI designer'],['level artist','Level artist'],
 ['developer','Developer'],['playtester','Critical playtester']];
const KINDS=[['question','Question'],['suggestion','Suggestion'],['problem','Problem']];
const STATE={waiting:['waiting','·'],answered:['answered','✓'],ticket:['became a ticket','🎫'],not:['not doing','✗']};
const roleName=k=>(ROLES.find(r=>r[0]===k)||[k,k||'Producer'])[1];
const kindName=k=>(KINDS.find(r=>r[0]===k)||[k,'Comment'])[1];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
/* ---- pictures (André, 2026-12-08): pasted or picked, shrunk to 1600 px, saved in the PRIVATE repo on the branch
   lab-uploads (never on main, never in this public repo), and shown through the reader's own key ---- */
const UP='lab-uploads',MAXPX=1600,MAXN=4;
async function shrink(file){
 const bmp=await createImageBitmap(file),k=Math.min(1,MAXPX/Math.max(bmp.width,bmp.height));
 const c=document.createElement('canvas');c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
 let b=await new Promise(r=>c.toBlob(r,'image/png'));let ext='png';
 if(b.size>1.2e6){b=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));ext='jpg'}
 return {blob:b,ext,w:c.width,h:c.height,url:URL.createObjectURL(b)}}
const b64=blob=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=rej;r.readAsDataURL(blob)});
async function upBranch(){
 try{return (await Lab.gh(`/repos/${Lab.APP}/git/ref/heads/${UP}`)).object.sha}catch(e){if(e.code!==404)throw e}
 const m=await Lab.gh(`/repos/${Lab.APP}/git/ref/heads/main`);
 await Lab.gh(`/repos/${Lab.APP}/git/refs`,{method:'POST',body:JSON.stringify({ref:'refs/heads/'+UP,sha:m.object.sha})});return null}
/* can this key save pictures? A no-op write (the upload branch moved to where it already is) answers it without
   changing anything; the answer is kept for this key until the page reloads */
let canPics=null;
function picsAllowed(){
 const k=Lab.key();if(!k)return Promise.resolve(false);if(canPics&&canPics.k===k)return canPics.p;
 const p=(async()=>{try{const sha=await upBranch();if(sha)await Lab.gh(`/repos/${Lab.APP}/git/refs/heads/${UP}`,{method:'PATCH',body:JSON.stringify({sha,force:false})});return true}
  catch(e){return false}})();
 canPics={k,p};return p}
async function uploadImages(pics,pageId,id){
 if(!pics||!pics.length)return [];await upBranch();const out=[],day=new Date().toISOString().slice(0,10);
 for(let n=0;n<pics.length;n++){const x=pics[n],path=`comments/${String(pageId||'page').replace(/[^\w.-]/g,'-')}/${day}/${id||newId()}-${n+1}.${x.ext}`;
  await Lab.gh(`/repos/${Lab.APP}/contents/${path}`,{method:'PUT',body:JSON.stringify({message:`Lab comment picture: ${pageId} (${id})`,content:await b64(x.blob),branch:UP})});
  out.push(path)}
 return out}
const picCache={};
function imageUrl(path){
 if(!picCache[path])picCache[path]=fetch(`https://api.github.com/repos/${Lab.APP}/contents/${path}?ref=${UP}`,{headers:{Accept:'application/vnd.github.raw+json',Authorization:'Bearer '+Lab.key()}})
  .then(r=>{if(!r.ok)throw new Error(r.status);return r.blob()}).then(b=>URL.createObjectURL(b)).catch(e=>{delete picCache[path];throw e});
 return picCache[path]}
function bigPic(src){const o=document.createElement('div');o.className='lcbig';o.setAttribute('role','dialog');o.setAttribute('aria-label','Picture');
 o.innerHTML=`<img alt="Picture with the comment"><button type="button" aria-label="Close">✕</button>`;o.querySelector('img').src=src;
 const close=()=>{o.remove();removeEventListener('keydown',k)},k=e=>{if(e.key==='Escape')close()};o.onclick=close;addEventListener('keydown',k);document.body.append(o)}
const picsHtml=j=>(j.images||[]).length?`<div class="lcpics">${j.images.map(p=>`<img data-pic="${esc(p)}" alt="Picture with the comment">`).join('')}</div>`:'';
function fillPics(root){root.querySelectorAll('img[data-pic]:not([src])').forEach(im=>imageUrl(im.dataset.pic).then(u=>{im.src=u}).catch(()=>{im.alt='Picture (needs a key with access)'}))}
const block=v=>JSON.stringify(v).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/--/g,'-\\u002d');
const tags=(body,kind)=>{const out=[];for(const m of String(body||'').matchAll(new RegExp('<!--\\s*'+kind+'\\s*(\\{[\\s\\S]*?\\})\\s*-->','g'))){try{out.push(JSON.parse(m[1]))}catch(e){}}return out};
const ago=iso=>{const m=Math.max(1,Math.round((Date.now()-new Date(iso))/6e4));return m<60?m+' min ago':m<48*60?Math.round(m/60)+' h ago':Math.round(m/1440)+' days ago'};
const newId=()=>'c-'+Date.now().toString(36).slice(-5)+Math.random().toString(36).slice(2,5);

let H={toast:t=>{},go:b=>{location.hash=b},versionOf:()=>({})};
let page=null,frame=null,hooks=null,pending=null,poll=0,seenAns=null,panelMode=null,focusId=null,busy=false;
let issueList=null,issueAt=0,lastAll=[];
const byIssue=new Map();          // issue number -> comments (raw)

/* ---- reading ---- */
async function issues(force){
 if(issueList&&!force&&Date.now()-issueAt<120e3)return issueList;
 const out=[];for(let pg=1;pg<=5;pg++){const r=await Lab.gh(`/repos/${Lab.APP}/issues?labels=${encodeURIComponent(KEEP)}&state=all&per_page=100&page=${pg}`);out.push(...r.filter(i=>!i.pull_request));if(r.length<100)break}
 issueList=out;issueAt=Date.now();return out;
}
const pageOfIssue=i=>{const t=String(i.title||'');return t.startsWith(TITLE)?t.slice(TITLE.length).trim():/^Map workshop comments:/.test(t)?'map-workshop':''};
async function comments(n){
 const out=[];for(let pg=1;pg<=20;pg++){const r=await Lab.gh(`/repos/${Lab.APP}/issues/${n}/comments?per_page=100&page=${pg}`);out.push(...r);if(r.length<100)break}
 byIssue.set(n,out);return out;
}
/* threads: one per first comment; replies and answers hang under it by "re" */
function threads(list,issue){
 const roots=new Map(),late=[];
 list.forEach(c=>{
  tags(c.body,'lab-comment').forEach(j=>{if(j.withdrawn)return;const x={j,at:c.created_at,cid:c.id,url:c.html_url};if(j.re)late.push(['reply',x]);else roots.set(j.id,{...x,id:j.id,issue,replies:[],answers:[]})});
  tags(c.body,'lab-comment-answer').forEach(j=>late.push(['answer',{j,at:c.created_at,cid:c.id,url:c.html_url,read:!!(c.reactions&&c.reactions.eyes>0)}]));
 });
 late.forEach(([k,x])=>{const r=roots.get(x.j.re);if(r)(k==='reply'?r.replies:r.answers).push(x)});
 return [...roots.values()].map(r=>{
  const lastYou=[r.at,...r.replies.map(x=>x.at)].sort().pop(),ans=r.answers.slice().sort((a,b)=>a.at<b.at?-1:1),last=ans[ans.length-1];
  r.state=!last||last.at<lastYou?'waiting':(STATE[last.j.state]?last.j.state:'answered');
  r.unread=ans.filter(a=>!a.read);r.page=r.j.page;r.last=[lastYou,last&&last.at].filter(Boolean).sort().pop();return r});
}
async function pageThreads(id){
 const list=await issues(),out=[];
 await Promise.all(list.filter(i=>pageOfIssue(i)===id).map(async i=>{out.push(...threads(await comments(i.number),i.number).filter(t=>t.page===id))}));
 return out.sort((a,b)=>a.at<b.at?1:-1);
}
/* every comment from every page (the Comments app, Since your last visit) */
async function all(force){
 const list=await issues(force),out=[];
 await Promise.all(list.map(async i=>{try{out.push(...threads(await comments(i.number),i.number).map(t=>({...t,issueTitle:i.title})))}catch(e){}}));
 lastAll=out.sort((a,b)=>a.at<b.at?1:-1);return lastAll;
}

/* ---- context ---- */
function device(){
 const w=innerWidth,h=innerHeight,ua=navigator.userAgent;
 const ipad=/iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),phone=/iPhone|Android.*Mobile/.test(ua)||Math.min(w,h)<600;
 return `${ipad?'iPad':phone?'phone':'desktop'} ${w>=h?'landscape':'portrait'} ${w}×${h}`;
}
function fdoc(){try{return frame&&frame.contentDocument}catch(e){return null}}
const textOf=el=>{const c=el.cloneNode(true);c.querySelectorAll('.lab-cmark').forEach(x=>x.remove());return (c.textContent||'').trim().replace(/\s+/g,' ').slice(0,80)};
function reading(){
 const d=fdoc();if(!d)return {};const vh=(frame.clientHeight||innerHeight)*.4,out={};
 const pick=list=>{let best=null;for(const el of list){const t=el.getBoundingClientRect().top;if(t<=vh)best=el;else{if(!best)best=el;break}}return best};
 const pts=[...d.querySelectorAll('[data-point]')];
 if(pts.length){const p=pick(pts);if(p){out.point=p.dataset.point;out.pointTitle=textOf(p)}}
 else{const hs=[...d.querySelectorAll('h1[id],h2[id],h3[id],h4[id],section[id]')];const s=pick(hs);if(s){out.section=s.id;out.sectionTitle=textOf(s.querySelector('h1,h2,h3,h4')||s)}}
 const se=d.scrollingElement;if(se&&se.scrollHeight>se.clientHeight+20)out.y=Math.round(se.scrollTop/(se.scrollHeight-se.clientHeight)*1000)/1000;
 return out;
}
function myHooks(){if(hooks)return hooks;try{const w=frame&&frame.contentWindow;return w&&w.LabHooks||null}catch(e){return null}}
async function pageCtx(){
 const h=myHooks();if(!h||typeof h.context!=='function')return null;
 try{return await Promise.race([Promise.resolve().then(()=>h.context()),new Promise(r=>setTimeout(()=>r(null),300))])}catch(e){return null}
}
async function gather(){
 const v=H.versionOf(page)||{},r=reading(),ctx=await pageCtx();
 if(ctx&&typeof ctx==='object'){delete r.section;delete r.sectionTitle;delete r.y}   // the page says where it is
 const base={page:page.id,title:page.title||page.id,kind:page.kind||'',version:(v.sha||'').slice(0,7),pageVersion:v.v||null,when:new Date().toISOString(),device:device()};
 const at=ctx&&ctx.at!=null?String(ctx.at):r.point?'point:'+r.point:r.section?'sec:'+r.section:r.y!=null?'y:'+r.y:'';
 const chips=[];
 if(base.version||base.pageVersion)chips.push({k:'version',l:(base.pageVersion?'v'+base.pageVersion+' · ':'')+(base.version||'')});
 if(r.point)chips.push({k:'point',l:'Point: '+(r.pointTitle||r.point)});
 if(r.section)chips.push({k:'section',l:'Section: '+(r.sectionTitle||r.section)});
 const c=ctx&&typeof ctx==='object'?ctx:{};
 Object.entries(c).forEach(([k,x])=>{if(['label','at','issue','chips'].includes(k)||x==null||x==='')return;
  const l=k==='anchor'&&x&&x.label?'Selected: '+x.label:typeof x==='object'?null:`${k}: ${x}`;if(l)chips.push({k:'ctx.'+k,l})});
 chips.push({k:'device',l:base.device});
 return {base,r,ctx:c,at,chips};
}
function compose(g,off,kind,text,to){
 const j={v:1,id:newId(),kind,page:g.base.page,title:g.base.title,pkind:g.base.kind,when:g.base.when,text,to};
 if(!off.has('version')){j.version=g.base.version;if(g.base.pageVersion)j.pageVersion=g.base.pageVersion}
 if(!off.has('device'))j.device=g.base.device;
 const ctx={};Object.entries(g.ctx).forEach(([k,x])=>{if(!['at','issue','chips','label'].includes(k)&&!off.has('ctx.'+k))ctx[k]=x});
 if(g.ctx.label&&![...off].some(k=>k.startsWith('ctx.')))ctx.label=String(g.ctx.label);
 if(g.r.point&&!off.has('point')){ctx.point=g.r.point;ctx.pointTitle=g.r.pointTitle}
 if(g.r.section&&!off.has('section')){ctx.section=g.r.section;ctx.sectionTitle=g.r.sectionTitle}
 if(Object.keys(ctx).length)j.ctx=ctx;
 if(g.at)j.back=`#${g.base.page}?at=${encodeURIComponent(g.at)}`;
 return j;
}
const ctxLine=j=>{const c=j.ctx||{};return c.label||[c.pointTitle,c.sectionTitle,c.anchor&&c.anchor.label].filter(Boolean).join(' · ')};

/* ---- writing ---- */
async function issueFor(j,forced){
 if(forced)return forced;
 const list=await issues(),hit=list.find(i=>i.title===TITLE+j.page);if(hit)return hit.number;
 const r=await Lab.gh(`/repos/${Lab.APP}/issues`,{method:'POST',body:JSON.stringify({title:TITLE+j.page,labels:[KEEP],
  body:`Comments from the Lab page **${j.title}** (\`lab/${j.page}/\`), written with the 💬 button (D080 #828). One comment block per comment; roles answer with \`tools/lab_comment_answer.py\`. Format: \`team/decision-comments.md\`.\n\n<sub>Made by the ${Lab.HUB.name}</sub>`})});
 issueList=null;return r.number;
}
function bodyOf(j){
 const head=j.re?`↩ **Reply** on **${j.title}** → ${roleName(j.to)}`:`💬 **${kindName(j.kind)}** on **${j.title}** → ${roleName(j.to)}`;
 const ctx=[ctxLine(j),j.pageVersion?'v'+j.pageVersion:'',j.version?'`'+j.version+'`':'',j.device].filter(Boolean).join(' · ');
 const pics=(j.images||[]).map((p,i)=>`[🖼 ${i+1}](https://github.com/${Lab.APP}/blob/${UP}/${p.split('/').map(encodeURIComponent).join('/')})`).join(' ');
 return `${head}\n\n${String(j.text).split('\n').map(l=>'> '+l).join('\n')}\n\n${pics?pics+'\n\n':''}${ctx?`<sub>${ctx}</sub>\n\n`:''}${j.back?`↪ [Take me there](${HUB}${j.back})\n\n`:''}<!-- lab-comment ${block(j)} -->\n\n<sub>Sent from the ${Lab.HUB.name}</sub>`;
}
async function send(j,forced){
 const n=await issueFor(j,forced);
 const c=await Lab.gh(`/repos/${Lab.APP}/issues/${n}/comments`,{method:'POST',body:JSON.stringify({body:bodyOf(j)})});
 await Lab.gh(`/repos/${Lab.APP}/issues/${n}/labels`,{method:'POST',body:JSON.stringify({labels:[WAIT,KEEP]})});
 Lab.ring(`Comment sent on ${j.title||j.page} · ${c.html_url}`);
 issueList=null;return {n,c};
}
/* no key (a locked home-screen app): the comment stays in this browser and goes out with the next key */
const QKEY='ws-lab-comments-pending';
async function flush(){const q=ls.get(QKEY,[]);if(!q.length||!Lab.key())return;const left=[];
 for(const x of q){try{await send(x.j,x.issue)}catch(e){left.push(x)}}ls.set(QKEY,left.length?left:null);if(left.length<q.length)H.toast(`${q.length-left.length} saved comment${q.length-left.length>1?'s':''} sent.`)}
async function reply(root,text){
 const j={v:1,id:newId(),kind:'reply',re:root.id,page:root.page,title:root.j.title,when:new Date().toISOString(),text,to:root.j.to||'producer',back:root.j.back};
 return send(j,root.issue);
}
/* ✎ Edit and ✕ Withdraw (#1100): a comment nobody has answered or replied to yet can still change. The GitHub
   comment is edited in place with a note; a withdrawn one stays there struck through, its block marked "withdrawn",
   so it leaves every list (nothing is deleted, D061). */
const open1=t=>t&&t.state==='waiting'&&!t.answers.length&&!t.replies.length&&t.cid;
const stamp=()=>new Date().toISOString().slice(0,16).replace('T',' ')+' UTC';
/* an answer or reply can land while the list is open: check again just before changing anything */
async function stillOpen(t){const now=threads(await comments(t.issue),t.issue).find(x=>x.id===t.id);
 if(!open1(now))throw Object.assign(new Error('Someone answered meanwhile'),{code:'answered'})}
async function editSent(t,text){
 await stillOpen(t);
 const j={...t.j,text,edited:new Date().toISOString()};
 await Lab.gh(`/repos/${Lab.APP}/issues/comments/${t.cid}`,{method:'PATCH',body:JSON.stringify({body:bodyOf(j)+`\n\n<sub>✎ Edited before anyone answered, ${stamp()}</sub>`})});
 t.j=j;
}
async function withdraw(t){
 await stillOpen(t);
 const j={...t.j,withdrawn:new Date().toISOString()};
 await Lab.gh(`/repos/${Lab.APP}/issues/comments/${t.cid}`,{method:'PATCH',body:JSON.stringify({body:`<del>💬 ${esc(String(t.j.text).split('\n').join(' '))}</del>\n\n**Withdrawn before anyone answered** (${stamp()}). Nothing to do.\n\n<!-- lab-comment ${block(j)} -->`})});
 // the page's issue waits for nobody once no comment on it is waiting any more
 try{const left=threads(await comments(t.issue),t.issue).filter(x=>x.state==='waiting'&&x.id!==t.id);
  if(!left.length)await Lab.gh(`/repos/${Lab.APP}/issues/${t.issue}/labels/${encodeURIComponent(WAIT)}`,{method:'DELETE'}).catch(()=>{})}catch(e){}
}
/* comments saved without a key (QKEY): still in this browser, so they can change or go */
const queued=id=>(ls.get(QKEY,[])||[]).map((x,n)=>({...x,n})).filter(x=>x.j&&x.j.page===id);
function setQueued(n,fn){const q=ls.get(QKEY,[])||[];if(!q[n])return;const r=fn(q[n]);if(r===null)q.splice(n,1);ls.set(QKEY,q.length?q:null)}
async function markRead(ans){
 const todo=(ans||[]).filter(a=>!a.read);
 await Promise.all(todo.map(async a=>{try{await Lab.gh(`/repos/${Lab.APP}/issues/comments/${a.cid}/reactions`,{method:'POST',body:JSON.stringify({content:'eyes'})});a.read=true}catch(e){}}));
 return todo.length;
}

/* ---- the viewer: header buttons, the sheet, the page's list, notes and markers ---- */
const STYLE=`
.lcpics{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.lcpics img{max-width:120px;max-height:90px;border-radius:6px;border:1px solid var(--line);object-fit:cover;background:var(--surface);cursor:zoom-in}
.lcpics.edit:empty{display:none}.lcpics.edit span{position:relative}.lcpics.edit button{position:absolute;top:2px;right:2px;min-height:26px;width:26px;padding:0;border-radius:50%;font-size:12px}
.lcbig{position:fixed;inset:0;z-index:2147483100;background:rgba(10,8,6,.88);display:flex;align-items:center;justify-content:center;padding:max(12px,env(safe-area-inset-top)) 12px 12px;cursor:zoom-out}.lcbig img{max-width:100%;max-height:100%;object-fit:contain;border-radius:6px}.lcbig button{position:absolute;top:max(12px,env(safe-area-inset-top));right:12px;width:44px;height:44px;border-radius:50%;font-size:18px}
.lcpadd{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
#lcbar{display:flex;gap:6px;align-items:center;margin-left:auto}#lcbar~#dbar{margin-left:0}#dbar>#lcbar{margin-left:0}
#lcbar button{min-height:40px;padding:0 12px;position:relative;gap:4px}
/* phone: one 💬 button (count + dot); it opens the list, which has New comment (UX review of #848) */
@media(max-width:599px){#lcNew{display:none!important}#lcN{display:inline-flex!important}}
#lcN b{font-weight:600;margin-left:4px}#lcN b:empty{display:none}#lcN{padding-right:16px}#lcN i{position:absolute;top:5px;right:4px;width:9px;height:9px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 2px var(--surface)}
.lcp{position:fixed;z-index:20;background:var(--raise);border:1px solid var(--line);box-shadow:0 8px 32px rgba(0,0,0,.35);display:flex;flex-direction:column;
 right:12px;top:58px;bottom:12px;width:min(400px,calc(100vw - 24px));border-radius:12px}
@media(max-width:699px){.lcp{left:0;right:0;bottom:0;top:auto;width:auto;max-height:82vh;border-radius:14px 14px 0 0;padding-bottom:env(safe-area-inset-bottom)}}
.lch{display:flex;gap:8px;align-items:center;padding:8px 8px 8px 14px;border-bottom:1px solid var(--line)}.lch b{flex:1;overflow-wrap:anywhere}
.lch button{min-height:40px;min-width:44px;padding:0 10px}
.lcb{overflow:auto;padding:12px 14px;display:grid;gap:10px;align-content:start}
.lcseg{display:flex;gap:6px;flex-wrap:wrap}.lcseg button{min-height:40px;border-radius:999px;font-weight:500}.lcseg button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink);font-weight:600}
.lcb textarea{flex:none;width:100%;min-height:110px;resize:vertical;line-height:1.4}
.lcchips{display:flex;flex-wrap:wrap;gap:6px}.lcchips button{min-height:34px;padding:0 10px;border-radius:999px;font:500 13px "IBM Plex Sans Condensed",system-ui,sans-serif;color:var(--ink)}
.lcchips button[aria-pressed=false]{text-decoration:line-through;color:var(--muted);border-style:dashed}
.lcchips .fix{display:inline-flex;align-items:center;min-height:34px;padding:0 10px;border-radius:999px;font-size:13px;background:var(--surface);border:1px solid var(--line)}
.lcto{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.lcto label{font-size:14px;color:var(--muted)}
.lcto select{min-height:44px;border:1px solid var(--line);border-radius:8px;background:var(--raise);color:var(--ink);font:600 15px "IBM Plex Sans Condensed",system-ui,sans-serif;padding:0 8px;flex:1 1 160px}
.lcto .primary{flex:0 0 auto}
.lchint{font-size:12.5px;color:var(--muted)}.lcerr{font-size:13px;color:var(--bad)}
.lctop{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}.lctop a{color:var(--accent);font-size:14px;font-weight:600;text-decoration:none;cursor:pointer}
.lct{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--bg)}.lct.focus{border-color:var(--accent);box-shadow:0 0 0 2px color-mix(in srgb,var(--accent) 30%,transparent)}
.lct .mt{font-size:12.5px;color:var(--muted)}.lct .tx{white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0}
.lcst{display:inline-block;font-size:11.5px;font-weight:600;border:1px solid var(--line);border-radius:9px;padding:0 7px;margin-left:4px}
.lcst.waiting{color:var(--warn);border-color:var(--warn)}.lcst.answered{color:var(--ok);border-color:var(--ok)}.lcst.ticket{color:var(--blue,var(--ink));border-color:var(--blue,var(--ink))}.lcst.not{color:var(--muted)}
.lcan{border-left:3px solid var(--ok);padding:4px 0 4px 10px;margin:6px 0}.lcan.not{border-color:var(--muted)}.lcan.ticket{border-color:var(--blue,var(--ink))}.lcan.unread{background:color-mix(in srgb,var(--accent) 10%,transparent)}
.lcan b{font-size:13px}.lcan .tx{margin:2px 0}.lcre{border-left:3px solid var(--line);padding:2px 0 2px 10px;margin:6px 0;font-size:14px}
.lcacts{display:flex;gap:8px;flex-wrap:wrap;margin-top:4px}.lcacts button{min-height:38px;padding:0 12px;font-size:14px}
.lcrep{display:grid;gap:6px;margin-top:6px}.lcrep textarea{min-height:64px}
#lcnote{position:fixed;right:12px;top:62px;z-index:32;display:flex;gap:10px;align-items:center;max-width:calc(100vw - 32px);background:var(--raise);border:2px solid var(--ok);border-radius:12px;padding:8px 10px 8px 14px;box-shadow:0 6px 24px rgba(0,0,0,.35);font-size:15px}
#lcnote button{min-height:38px}`;
const FCSS=`.lab-cmark{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:3px;margin-left:8px;padding:1px 8px;border-radius:999px;font:600 13px system-ui,sans-serif;vertical-align:middle;border:1px solid #9a6a12;color:#9a6a12;background:rgba(255,255,255,.6)}
.lab-cmark.ok{border-color:#2f7a3a;color:#2f7a3a}.lab-cmark.un{box-shadow:0 0 0 2px #d97a62}.lab-flash{outline:3px solid #d97a62!important;outline-offset:4px;transition:outline-color 1.2s}`;
let ui=null;
function mount(header,host){
 if(ui)return ui;
 const st=document.createElement('style');st.textContent=STYLE;document.head.append(st);
 const bar=document.createElement('span');bar.id='lcbar';bar.hidden=true;
 bar.innerHTML=`<button type="button" id="lcN" hidden aria-label="Comments on this page">💬<b></b><i hidden></i></button><button type="button" id="lcNew" aria-label="Comment on this page">💬<span class="w"> Comment</span></button>`;
 const db=header.querySelector('#dbar');db?header.insertBefore(bar,db):header.append(bar);
 const p=document.createElement('aside');p.className='lcp';p.hidden=true;p.setAttribute('role','dialog');p.setAttribute('aria-label','Comments');
 p.innerHTML=`<div class="lch"><b id="lcH"></b><button type="button" id="lcX" aria-label="Close">✕</button></div><div class="lcb" id="lcB"></div>`;
 (host||document.body).append(p);
 const note=document.createElement('div');note.id='lcnote';note.hidden=true;note.setAttribute('role','status');document.body.append(note);
 ui={bar,p,note,header,n:bar.querySelector('#lcN'),add:bar.querySelector('#lcNew')};
 ui.add.onclick=()=>openCompose();ui.n.onclick=()=>panelMode?closePanel():(!mine.length&&!(page&&queued(page.id).length)&&innerWidth<600?openCompose():openList());
 p.querySelector('#lcX').onclick=closePanel;
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!p.hidden)closePanel()});
 return ui;
}
/* on a phone the 💬 sits in the decision bar's row, so the page bar stays as tall as before */
function place(){const db=ui.header.querySelector('#dbar');if(!db)return;const inBar=!db.hidden&&innerWidth<600;
 if(inBar&&ui.bar.parentNode!==db)db.prepend(ui.bar);else if(!inBar&&ui.bar.parentNode!==ui.header)ui.header.insertBefore(ui.bar,db)}
addEventListener('resize',()=>{if(ui&&page)place()});
function closePanel(){if(!ui)return;ui.p.hidden=true;panelMode=null;focusId=null}
/* the sheet */
let sheet=null;
/* o (optional, from ? help's "Ask about this", D088): {kind, ctx:{help:'Tool · Part'}} – a preset kind and extra context */
async function openCompose(o){
 if(!page||!ui)return;
 const g=await gather();const dkey='ws-lc-draft:'+page.id;
 if(o&&o.ctx&&typeof o.ctx==='object')Object.entries(o.ctx).forEach(([k,v])=>{if(v==null||v==='')return;g.ctx[k]=v;g.chips.unshift({k:'ctx.'+k,l:k==='help'?'Help: '+v:`${k}: ${v}`})});
 const kind0=o&&KINDS.some(k=>k[0]===o.kind)?o.kind:'question';
 sheet={g,off:new Set(),kind:kind0,to:'producer'};
 panelMode='new';ui.p.hidden=false;ui.p.querySelector('#lcH').textContent='💬 Comment on '+(page.title||page.id);
 const B=ui.p.querySelector('#lcB');
 B.innerHTML=`<div class="lcseg" role="group" aria-label="Kind">${KINDS.map(([k,l])=>`<button type="button" data-k="${k}" aria-pressed="${k===kind0}">${l}</button>`).join('')}</div>
  <textarea id="lcT" placeholder="What did you notice? (the keyboard's mic works)" aria-label="Your comment"></textarea>
  <div class="lcpics edit" id="lcP"></div><div class="lcpadd" id="lcPA" hidden><button type="button" id="lcA">🖼 Add picture</button><span class="lchint">or paste one into the text</span><input type="file" id="lcF" accept="image/*" multiple hidden></div><div class="lchint" id="lcPN" hidden>Pictures need a key with <b>Contents: write</b> on the project repo; this one can only read. Text comments work as before.</div>
  <div><div class="lchint">Goes along (tap to leave out):</div><div class="lcchips" id="lcC"><span class="fix">${esc(page.title||page.id)}</span>${g.chips.map(c=>`<button type="button" data-c="${esc(c.k)}" aria-pressed="true">${esc(c.l)}</button>`).join('')}</div></div>
  <div class="lcto"><label for="lcTo">Goes to:</label><select id="lcTo">${ROLES.map(([k,l])=>`<option value="${esc(k)}"${k==='producer'?' selected':''}>${esc(l)}${k==='producer'?' (default)':''}</option>`).join('')}</select><button type="button" class="primary" id="lcS">Send</button></div>
  <div class="lchint">The producer reads it and passes it on, unless you pick the role. ${g.at?'The comment keeps a ↪ Take me there to this spot.':''}</div><div class="lcerr" id="lcE"></div>`;
 const T=B.querySelector('#lcT');T.value=ls.get(dkey,'')||'';sheet.pics=[];
 const P=B.querySelector('#lcP'),drawP=()=>{P.innerHTML=sheet.pics.map((x,n)=>`<span><img src="${x.url}" alt="Picture ${n+1}"><button type="button" data-x="${n}" aria-label="Remove picture ${n+1}">✕</button></span>`).join('');B.querySelector('#lcA').disabled=sheet.pics.length>=MAXN};
 const addFiles=async fs=>{for(const f of fs){if(!/^image\//.test(f.type)||sheet.pics.length>=MAXN)continue;try{sheet.pics.push(await shrink(f))}catch(e){}}drawP()};
 P.onclick=e=>{const b=e.target.closest('button[data-x]');if(!b)return;sheet.pics.splice(+b.dataset.x,1);drawP()};
 B.querySelector('#lcA').onclick=()=>B.querySelector('#lcF').click();B.querySelector('#lcF').onchange=e=>{addFiles([...e.target.files]);e.target.value=''};
 let picsOk=false;picsAllowed().then(ok=>{picsOk=ok;if(sheet&&B.isConnected){B.querySelector('#lcPA').hidden=!ok;B.querySelector('#lcPN').hidden=ok||!Lab.key()}});
 B.onpaste=e=>{if(!picsOk)return;const fs=[...(e.clipboardData&&e.clipboardData.items||[])].filter(i=>i.kind==='file'&&/^image\//.test(i.type)).map(i=>i.getAsFile()).filter(Boolean);if(fs.length){e.preventDefault();addFiles(fs)}};
 B.ondragover=e=>e.preventDefault();B.ondrop=e=>{if(!picsOk)return;const fs=[...(e.dataTransfer&&e.dataTransfer.files||[])];if(fs.length){e.preventDefault();addFiles(fs)}};T.oninput=()=>ls.set(dkey,T.value||null);setTimeout(()=>T.focus(),50);
 B.querySelector('.lcseg').onclick=e=>{const b=e.target.closest('button[data-k]');if(!b)return;sheet.kind=b.dataset.k;B.querySelectorAll('.lcseg button').forEach(x=>x.setAttribute('aria-pressed',x===b))};
 B.querySelector('#lcC').onclick=e=>{const b=e.target.closest('button[data-c]');if(!b)return;const k=b.dataset.c,on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);on?sheet.off.delete(k):sheet.off.add(k)};
 T.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();B.querySelector('#lcS').click()}});
 B.querySelector('#lcS').onclick=async()=>{
  const text=T.value.trim();if(!text||busy)return;busy=true;const S=B.querySelector('#lcS');S.disabled=true;B.querySelector('#lcE').textContent='';
  const j=compose(sheet.g,sheet.off,sheet.kind,text,B.querySelector('#lcTo').value);const forced=+sheet.g.ctx.issue||null;
  try{
   if(!Lab.key()){const q=ls.get(QKEY,[]);q.push({j,issue:forced});ls.set(QKEY,q);ls.set(dkey,null);closePanel();H.toast('No key here: the comment is saved in this browser and goes out once the Lab has a key'+(sheet.pics.length?' (without its pictures).':'.'));return}
   if(sheet.pics.length){S.textContent='Saving pictures…';try{j.images=await uploadImages(sheet.pics,j.page,j.id)}catch(e){S.textContent='Send';throw new Error((e.code===403||e.code===404?'this key can\'t save pictures: it needs Contents: write on the project repo':e.message)+'. Remove the pictures to send the text alone')}}
   await send(j,forced);ls.set(dkey,null);closePanel();
   H.toast(`Comment sent to the ${roleName(j.to)}. The answer comes back here and in the Comments app.`);refresh(true);
  }catch(e){B.querySelector('#lcE').textContent='Could not send ('+e.message+'). Your text is kept: try again.';S.disabled=false}
  finally{busy=false}};
}
/* this page's comments and answers */
let mine=[];
function threadHtml(t){
 const j=t.j,st=STATE[t.state]||STATE.waiting,old=j.version&&H.versionOf(page).sha&&!H.versionOf(page).sha.startsWith(j.version);
 const meta=['You',kindName(j.kind),ctxLine(j),j.pageVersion?'v'+j.pageVersion+(old?' (older)':''):old?'older version':'','→ '+roleName(j.to),ago(t.at)].filter(Boolean).map(esc).join(' · ');
 const ev=[...t.replies.map(x=>['r',x]),...t.answers.map(x=>['a',x])].sort((a,b)=>a[1].at<b[1].at?-1:1);
 const evh=ev.map(([k,x])=>k==='r'?`<div class="lcre"><span class="mt">You · ${esc(ago(x.at))}</span><div class="tx">${esc(x.j.text)}</div></div>`
  :`<div class="lcan ${esc(x.j.state||'answered')}${x.read?'':' unread'}"><b>${esc((STATE[x.j.state]||STATE.answered)[1])} ${esc(x.j.role||'The team')}${x.j.state==='ticket'&&x.j.ticket?` · 🎫 <a href="https://github.com/${Lab.APP}/issues/${+x.j.ticket}" target="_blank" rel="noopener">#${+x.j.ticket}</a>`:x.j.state==='not'?' · not doing':''}</b> <span class="mt">${esc(ago(x.at))}</span><div class="tx">${esc(x.j.text||'')}</div></div>`).join('');
 return `<div class="lct${focusId===t.id?' focus':''}" data-t="${esc(t.id)}"><div class="mt">${meta}<span class="lcst ${t.state}">${esc(st[0])}</span></div><div class="tx">${esc(j.text)}</div>${j.edited?'<div class="lchint">✎ edited</div>':''}${picsHtml(j)}${evh}
  <div class="lcacts">${j.back?'<button type="button" data-a="go">↪ Take me there</button>':''}${t.answers.length?'<button type="button" data-a="reply">Reply</button>':''}${open1(t)?'<button type="button" data-a="edit">✎ Edit</button><button type="button" data-a="wd">✕ Withdraw</button>':''}<a href="${esc(t.url)}" target="_blank" rel="noopener" class="lchint" style="align-self:center">on GitHub</a></div></div>`;
}
async function openList(id){
 if(!page||!ui)return;panelMode='list';ui.note.hidden=true;focusId=id||null;ui.p.hidden=false;
 ui.p.querySelector('#lcH').textContent='💬 Comments on this page';drawList();
 const un=mine.flatMap(t=>t.unread);if(un.length)setTimeout(async()=>{if(panelMode!=='list')return;await markRead(un);mine.forEach(t=>t.unread=t.unread.filter(a=>!a.read));drawCount()},1500);
}
function drawList(){
 if(panelMode!=='list'||!ui)return;const B=ui.p.querySelector('#lcB');
 const app=!!(H.hasApp&&H.hasApp('comments'));
 B.innerHTML=`<div class="lctop"><button type="button" class="primary" data-a="new">💬 New comment</button>${app?'<a data-a="app">All in the Comments app ›</a>':''}</div>`+
  queued(page.id).map(x=>`<div class="lct" data-q="${x.n}"><div class="mt">You · ${esc(kindName(x.j.kind))} · → ${esc(roleName(x.j.to))}<span class="lcst waiting">not sent yet</span></div><div class="tx">${esc(x.j.text)}</div><div class="lchint">Saved in this browser without a key; it goes out once the Lab has one.</div><div class="lcacts"><button type="button" data-a="edit">✎ Edit</button><button type="button" data-a="wd">✕ Delete</button></div></div>`).join('')+
  (mine.length?mine.map(threadHtml).join(''):queued(page.id).length?'':'<div class="lchint">No comments on this page yet.</div>');
 fillPics(B);
 const f=focusId&&B.querySelector(`[data-t="${CSS.escape(focusId)}"]`);f&&f.scrollIntoView({block:'nearest'});
 B.onclick=async e=>{const im=e.target.closest('img[data-pic]');if(im&&im.src){bigPic(im.src);return}const a=e.target.closest('[data-a]');if(!a)return;const box=a.closest('[data-t]'),t=box&&mine.find(x=>x.id===box.dataset.t);
  if(a.dataset.a==='new')return openCompose();
  if(a.dataset.a==='app'){closePanel();return H.go('#comments')}
  if(a.dataset.a==='go'&&t){closePanel();return H.go(t.j.back)}
  if(a.dataset.a==='reply'&&t){if(box.querySelector('.lcrep'))return;const d=document.createElement('div');d.className='lcrep';
   d.innerHTML=`<textarea placeholder="Not quite, I meant…" aria-label="Your reply"></textarea><div class="lcacts"><button type="button" class="primary" data-a="rsend">Send reply</button><button type="button" data-a="rx">Cancel</button></div><div class="lcerr"></div>`;box.append(d);d.querySelector('textarea').focus();return}
  if(a.dataset.a==='rx'){a.closest('.lcrep').remove();return}
  const qb=a.closest('[data-q]'),qn=qb?+qb.dataset.q:-1;
  if(a.dataset.a==='edit'&&(t||qb)){const host=box||qb;if(host.querySelector('.lcrep'))return;const d=document.createElement('div');d.className='lcrep';
   d.innerHTML=`<textarea aria-label="Your comment"></textarea><div class="lcacts"><button type="button" class="primary" data-a="esave">Save</button><button type="button" data-a="rx">Cancel</button></div><div class="lcerr"></div>`;
   d.querySelector('textarea').value=t?t.j.text:(queued(page.id).find(x=>x.n===qn)||{j:{}}).j.text||'';host.append(d);d.querySelector('textarea').focus();return}
  if(a.dataset.a==='esave'){const d=a.closest('.lcrep'),tx=d.querySelector('textarea').value.trim();if(!tx||busy)return;
   if(qb){setQueued(qn,x=>{x.j.text=tx;return x});drawList();return H.toast('Saved. It still goes out once the Lab has a key.')}
   if(!t)return;busy=true;a.disabled=true;
   try{await editSent(t,tx);H.toast('Comment changed on its ticket.');drawList()}catch(err){if(err.code==='answered'){H.toast('Someone answered meanwhile, so the comment stays as it was. Reply to the answer instead.');refresh(true);return}d.querySelector('.lcerr').textContent='Not changed ('+err.message+'). Your text is kept: try again.';a.disabled=false}finally{busy=false}return}
  if(a.dataset.a==='wd'){
   if(a.dataset.sure!=='1'){a.dataset.sure='1';const was=a.textContent;a.textContent=(qb?'✕ Delete':'✕ Withdraw')+'? Tap again';setTimeout(()=>{if(a.isConnected){a.dataset.sure='';a.textContent=was}},4000);return}
   if(qb){setQueued(qn,()=>null);drawList();drawCount();return H.toast('Deleted. It was never sent.')}
   if(!t||busy)return;busy=true;a.disabled=true;
   try{await withdraw(t);mine=mine.filter(x=>x!==t);drawList();drawCount();marks();H.toast('Comment withdrawn. It stays on its ticket, struck through.')}catch(err){a.disabled=false;if(err.code==='answered'){H.toast('Someone answered meanwhile, so the comment stays. Reply to the answer instead.');refresh(true);return}H.toast('Not withdrawn ('+err.message+').')}finally{busy=false}return}
  if(a.dataset.a==='rsend'&&t){const d=a.closest('.lcrep'),tx=d.querySelector('textarea').value.trim();if(!tx||busy)return;busy=true;a.disabled=true;
   try{await reply(t,tx);H.toast(`Reply sent. The comment waits for the ${roleName(t.j.to)} again.`);await refresh(true)}catch(err){d.querySelector('.lcerr').textContent='Could not send ('+err.message+').';a.disabled=false}finally{busy=false}}};
}
function drawCount(){
 if(!ui)return;const n=mine.length+(page?queued(page.id).length:0),un=mine.some(t=>t.unread.length);
 ui.n.hidden=!n;ui.n.querySelector('b').textContent=n||'';ui.n.title=n?'Comments on this page':'Comment on this page';ui.n.querySelector('i').hidden=!un;
 ui.n.setAttribute('aria-label',`${n} comment${n===1?'':'s'} on this page${un?', new answer':''}`);
}
function showNote(t,a){
 if(!ui)return;const lab=ctxLine(t.j);
 ui.note.innerHTML=`<span>${esc((STATE[a.j.state]||STATE.answered)[1])} ${esc(a.j.role||'The team')} answered your ${esc(kindName(t.j.kind).toLowerCase())}${lab?' on '+esc(lab):''}</span><button type="button" class="primary">Show</button><button type="button" aria-label="Close">✕</button>`;
 ui.note.hidden=false;const [s,x]=ui.note.querySelectorAll('button');s.onclick=()=>{ui.note.hidden=true;openList(t.id)};x.onclick=()=>{ui.note.hidden=true};
 clearTimeout(showNote.t);showNote.t=setTimeout(()=>{ui.note.hidden=true},20000);
}
/* markers: the page's own mark(), else the hub marks decision points and headings */
function marks(){
 const h=myHooks(),list=mine.map(t=>({id:t.id,kind:t.j.kind,text:t.j.text,state:t.state,unread:t.unread.length>0,ctx:t.j.ctx||{},at:t.j.back?decodeURIComponent(t.j.back.split('?at=')[1]||''):'',answer:(t.answers[t.answers.length-1]||{j:null}).j}));
 if(h&&typeof h.mark==='function'){try{h.mark(list)}catch(e){}return}
 const d=fdoc();if(!d||!d.body)return;
 d.querySelectorAll('.lab-cmark').forEach(x=>x.remove());
 if(!d.getElementById('lab-cmark-css')){const s=d.createElement('style');s.id='lab-cmark-css';s.textContent=FCSS;(d.head||d.body).append(s)}
 const by=new Map();
 list.forEach(c=>{const el=c.ctx.point?d.querySelector(`[data-point="${CSS.escape(c.ctx.point)}"]`):c.ctx.section?d.getElementById(c.ctx.section):null;if(!el)return;
  const host=el.matches('h1,h2,h3,h4')?el:(el.querySelector('h1,h2,h3,h4')||el);if(!by.has(host))by.set(host,[]);by.get(host).push(c)});
 by.forEach((cs,host)=>{const b=d.createElement('button');b.type='button';b.className='lab-cmark'+(cs.every(c=>c.state!=='waiting')?' ok':'')+(cs.some(c=>c.unread)?' un':'');
  b.textContent='💬'+(cs.every(c=>c.state!=='waiting')?'✓':'')+(cs.length>1?' '+cs.length:'');b.title=cs.length+' comment'+(cs.length>1?'s':'')+' here';
  b.onclick=e=>{e.preventDefault();e.stopPropagation();openList(cs[0].id)};host.append(b)});
}
async function refresh(force){
 if(!page||!Lab.key())return;const id=page.id;
 try{if(force)issueList=null;const t=await pageThreads(id);if(!page||page.id!==id)return;
  const fresh=t.flatMap(x=>x.answers.filter(a=>!a.read).map(a=>[x,a]));
  if(seenAns){const nw=fresh.filter(([,a])=>!seenAns.has(a.cid));if(nw.length&&panelMode!=='list')showNote(...nw[nw.length-1])}
  seenAns=new Set(t.flatMap(x=>x.answers.map(a=>a.cid)));mine=t;drawCount();drawList();marks();
 }catch(e){}
}
/* restore: "Take me there" */
async function restore(at,wait){
 if(!at)return;
 if(wait)for(let k=0;k<12&&!myHooks();k++)await new Promise(r=>setTimeout(r,250));      // a page registers its hooks while it starts
 const h=myHooks();if(h&&typeof h.restore==='function'){try{await h.restore(at);return}catch(e){}}
 const d=fdoc();if(!d)return;const [k,...rest]=String(at).split(':'),v=rest.join(':');
 const el=k==='point'?d.querySelector(`[data-point="${CSS.escape(v)}"]`):k==='sec'?d.getElementById(v):null;
 if(el){el.scrollIntoView({block:'start'});el.classList.add('lab-flash');setTimeout(()=>el.classList.remove('lab-flash'),1800);return}
 if(k==='y'&&d.scrollingElement){const se=d.scrollingElement;se.scrollTop=(+v||0)*(se.scrollHeight-se.clientHeight)}
}
/* here: where the page is now and what a reload would lose (WS #910). The hub and the app shell call it before an update
   reload and hand `at` back through #…?at=, so the page reopens where it was. Without hooks: the decision point or the
   scroll position, like a comment's context. */
async function here(){
 const h=myHooks(),cap=(f,d)=>Promise.race([Promise.resolve().then(f),new Promise(r=>setTimeout(()=>r(d),300))]).catch(()=>d);
 let at=null,unsaved='';
 if(h&&typeof h.context==='function'){const c=await cap(()=>h.context(),null);if(c&&c.at)at=String(c.at)}
 if(h&&typeof h.unsaved==='function')unsaved=String(await cap(()=>h.unsaved(),'')||'');
 /* the Lab's own sheet: the comment text is kept as a draft, but its pictures and an open reply are not */
 if(!unsaved&&ui&&!ui.p.hidden){
  if(panelMode==='new'&&sheet&&sheet.pics&&sheet.pics.length)unsaved=sheet.pics.length===1?'the picture on your comment':`the ${sheet.pics.length} pictures on your comment`;
  else if([...ui.p.querySelectorAll('.lcrep textarea')].some(t=>t.value.trim()))unsaved='the reply you are writing'}
 if(!at){const d=fdoc(),se=d&&d.scrollingElement;if(se&&se.scrollHeight>se.clientHeight+4&&se.scrollTop>0)at='y:'+(se.scrollTop/(se.scrollHeight-se.clientHeight)).toFixed(4)}
 return {at,unsaved}}
/* called by the host (hub viewer or app shell) */
function attach(item,fr,opts){
 page=item;frame=fr;hooks=null;mine=[];seenAns=null;closePanel();if(ui){ui.bar.hidden=!item;drawCount();ui.note.hidden=true;place()}
 pending=opts&&opts.at||null;
 clearInterval(poll);if(!item)return;
 flush();refresh();
 poll=setInterval(()=>{if(!document.hidden)refresh()},60e3);
}
async function loaded(){ // the page's frame has loaded
 if(!page)return;const at=pending;pending=null;
 const d=fdoc();if(d&&!d.getElementById('lab-cmark-css')){const s=d.createElement('style');s.id='lab-cmark-css';s.textContent=FCSS;(d.head||d.documentElement).append(s)}
 if(at)await restore(at,true);setTimeout(marks,600);
}
function detach(){attach(null,null)}
/* Since your last visit: answers newer than t */
async function answersSince(t){
 const out=[];(await all()).forEach(x=>x.answers.forEach(a=>{if(new Date(a.at).getTime()>t)out.push({thread:x,answer:a})}));
 return out;
}
Lab.hooks=h=>{hooks=h&&typeof h==='object'?h:null;if(page)setTimeout(marks,100)};
window.LabComments={init(o){Object.assign(H,o||{})},pageHooks:()=>myHooks(),here,shrink,uploadImages,imageUrl,picsAllowed,mount,attach,loaded,detach,restore,refresh,openCompose,openList,all,reply,markRead,answersSince,
 unread:()=>lastAll.filter(t=>t.unread.length).length,roleName,kindName,STATE,ROLES,KINDS,ctxLine,go:b=>H.go(b),hasPage:()=>!!page};
})();
