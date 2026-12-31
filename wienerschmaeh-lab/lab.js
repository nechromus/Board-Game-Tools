/* Wiener Schmäh Lab – shared helper for prototypes, tools and decision pages on nechromus.github.io/Board-Game-Tools.
   The GitHub key is entered by you and stored only in this browser (localStorage). It is never part of this public repo.
   Prototypes, tools and decision pages are NOT on this public site: they live in the private repo
   nechromus/WienerSchmaeh (lab/<id>/index.html) and this page loads them with the key into a frame.
   Inside a prototype use `const Lab = parent.Lab;`.
   API: Lab.key(), Lab.setKey(k), Lab.gh(path, opts), Lab.ghRaw(path, ref), Lab.checks(), Lab.decide(issue, verdict, comment)
   Deciding point by point (verdict + comment per data-point, drafts, "Decision made"): decide.js
   Every picture (image, canvas, SVG) opens large in an overlay with zoom: zoom.js */
(function(){
  /* One engine, several Labs (WienerSchmaeh #881, D082). A Lab's page sets window.LAB_HUB before loading this file:
     its name, private repo, key name, storage prefix, director, theme and the modules it shows. Without it, this is the
     Wiener Schmäh Lab, unchanged. Only public things go here; packages, shelves and roles come from the private
     project.json (Lab.profile()) once the key is in. tools are in ../lab-hubs/ (README.md, build.py). */
  const HUB=Object.assign({name:'Wiener Schmäh Lab',short:'WS Lab',url:'https://nechromus.github.io/Board-Game-Tools/wienerschmaeh-lab/',repo:'nechromus/WienerSchmaeh',data:'',key:'wienerschmaeh-gh-token',key_shared:false,prefix:'',director:'André',modules:null},window.LAB_HUB||{});
  /* Two Labs share one site (nechromus.github.io), so they share localStorage. A Lab with a prefix keeps all of its
     keys under "<prefix>:", its own GitHub key, drafts and settings included; the Wiener Schmäh Lab has none, so its
     stored key, drafts and home-screen apps stay as they are. */
  if(HUB.prefix&&!Storage.prototype.__labNs){
    const P=HUB.prefix+':',sp=Storage.prototype,g=sp.getItem,s=sp.setItem,r=sp.removeItem;
    sp.getItem=function(k){return g.call(this,this===window.localStorage?P+k:k)};
    sp.setItem=function(k,v){return s.call(this,this===window.localStorage?P+k:k,v)};
    sp.removeItem=function(k){return r.call(this,this===window.localStorage?P+k:k)};
    sp.__labNs=P;sp.__labRaw={g,s,r};
  }
  const KEY=HUB.key;
  const API='https://api.github.com';
  const APP=HUB.repo,DATA=HUB.data||'';
  /* key_shared: the GitHub key itself stays outside the prefix, so other pages on the site that read it by name
     (TWOW's GitHub Kanban and Story Explorer) keep sharing one key with this Lab */
  const RAW=HUB.prefix&&HUB.key_shared&&Storage.prototype.__labRaw;
  const ls0={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
  const ls=RAW?{get(k){if(k!==KEY)return ls0.get(k);try{return RAW.g.call(localStorage,k)}catch(e){return null}},
    set(k,v){if(k!==KEY)return ls0.set(k,v);try{v==null?RAW.r.call(localStorage,k):RAW.s.call(localStorage,k,v)}catch(e){}}}:ls0;
  /* Every reading asks GitHub "changed since?" (ETag / If-None-Match). An unchanged answer (304) does not count against
     the account's 5,000 requests an hour, so the hub's refreshes cost next to nothing (WienerSchmaeh #482, 2026-12-06:
     two open hub tabs used up the hour and the Lab locked with "HTTP 403"). Kept in memory for this tab only. */
  const etags=new Map(),ETAG_MAX=600;
  function remember(url,etag,val){if(!etag)return;etags.delete(url);etags.set(url,{etag,val});if(etags.size>ETAG_MAX)etags.delete(etags.keys().next().value)}
  /* GitHub's hourly limit is per account, so a new key doesn't help: say so, with the time it works again */
  function fail(r,msg){
    const left=r.headers.get('x-ratelimit-remaining'),reset=+r.headers.get('x-ratelimit-reset');
    if((r.status===403||r.status===429)&&(left==='0'||/rate limit/i.test(msg||''))){
      const at=reset?new Date(reset*1000):new Date(Date.now()+60*60e3);
      const t=at.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
      return Object.assign(new Error(`GitHub's hourly request limit for your account is used up. Your key is fine; the Lab works again at ${t}`),{code:'ratelimit',reset:at});
    }
    return Object.assign(new Error(msg||('HTTP '+r.status)),{code:r.status});
  }
  async function gh(path,opts={}){
    const k=ls.get(KEY); if(!k) throw Object.assign(new Error('No GitHub key in this browser'),{code:'nokey'});
    const get=!opts.method||opts.method==='GET',url=API+path,old=get&&etags.get(url);
    const r=await fetch(url,{...opts,cache:'no-store',headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+k,'X-GitHub-Api-Version':'2022-11-28',...(old?{'If-None-Match':old.etag}:{}),...(opts.body?{'Content-Type':'application/json'}:{}),...(opts.headers||{})}});
    if(r.status===304&&old) return structuredClone(old.val);
    if(r.status===204) return null;
    const j=await r.json().catch(()=>null);
    if(!r.ok) throw fail(r,j&&j.message);
    if(get)remember(url,r.headers.get('etag'),structuredClone(j));
    return j;
  }
  /* ghRaw(path, ref) reads the project repo. ghRaw(repo, path, ref) reads another repo the hub knows (its data repo):
     older prototypes call it that way (TWOW: LAB.ghRaw(LAB.APP, path)) */
  async function ghRaw(a,b,c){
    let repo=APP,path=a,ref=b;if(arguments.length>1&&(a===APP||(DATA&&a===DATA))){repo=a;path=b;ref=c}
    const k=ls.get(KEY); if(!k) throw Object.assign(new Error('No GitHub key in this browser'),{code:'nokey'});
    const url=`${API}/repos/${repo}/contents/${path}${ref?'?ref='+encodeURIComponent(ref):''}`,old=etags.get('raw:'+url);
    const r=await fetch(url,{cache:'no-store',headers:{'Accept':'application/vnd.github.raw+json','Authorization':'Bearer '+k,'X-GitHub-Api-Version':'2022-11-28',...(old?{'If-None-Match':old.etag}:{})}});
    if(r.status===304&&old) return old.val;
    if(!r.ok){let m='';try{m=(await r.json()).message}catch(e){}throw fail(r,m)}
    const t=await r.text();remember('raw:'+url,r.headers.get('etag'),t);
    return t;
  }
  async function checks(){
    const out={};
    const t=async(name,fn)=>{try{await fn();out[name]=true}catch(e){out[name]=e.code===403||e.code===404||e.code===401?false:String(e.message||e)}};
    await t('issues',()=>gh(`/repos/${APP}/issues?per_page=1`));
    await t('contents',()=>gh(`/repos/${APP}/contents/README.md`));
    if(DATA)await t('pack',()=>gh(`/repos/${DATA}/contents/pack.json`));
    return out;
  }
  const VERDICT={accept:{label:'decision: accepted',word:'Accepted',close:true},
                 decline:{label:'decision: declined',word:'Declined',close:true},
                 refine:{label:'decision: refine',word:'Refine',close:false}};
  async function decide(issue,verdict,comment){
    const v=VERDICT[verdict]; if(!v) throw new Error('Unknown verdict');
    const cur=await gh(`/repos/${APP}/issues/${issue}`);
    const c=await gh(`/repos/${APP}/issues/${issue}/comments`,{method:'POST',body:JSON.stringify({body:`**Decision: ${v.word}**\n\n${(comment||'').trim()||'_(no comment)_'}\n\n<sub>Sent from the ${HUB.name}</sub>`})});
    const page=/^D\d+/.exec(cur.title||'');
    ring(`${page?page[0]:'#'+issue}: decision made · ${(c&&c.html_url)||cur.html_url}`);
    const keep=(cur.labels||[]).map(l=>l.name).filter(n=>!n.startsWith('decision: '));
    await gh(`/repos/${APP}/issues/${issue}`,{method:'PATCH',body:JSON.stringify({labels:[...keep,v.label],state:v.close?'closed':'open'})});
    return v;
  }
  /* the private project profile (project.json in the repo): packages, shelves, roles, modules. null when there is none */
  let prof=null;
  function profile(){if(!prof)prof=ghRaw('project.json').then(t=>JSON.parse(t)).catch(()=>null);return prof}
  /* The bell (André, 2026-12-26): one line on the project's inbox pull request wakes the Claude thread that watches it, so
     nothing has to poll. Never merge or close that pull request. A ring that fails never fails the send it follows. */
  const INBOX=HUB.inbox!=null?HUB.inbox:APP==='nechromus/WienerSchmaeh'?2724:0;
  /* A ring is written down before it is sent and stays until GitHub took it: a Lab left at once, a lost connection or a
     refused request only delays it. It goes again when the Lab is next opened or shown, saying why it is late. */
  const RINGS='wienerschmaeh-lab-rings',ringing=new Set();
  const rings=()=>{try{const q=JSON.parse(ls0.get(RINGS)||'[]');return Array.isArray(q)?q:[]}catch(e){return []}};
  const keepRings=q=>ls0.set(RINGS,q.length?JSON.stringify(q):null);
  async function postRing(r,late){
    if(ringing.has(r.id))return;ringing.add(r.id);
    const body=r.line+(late?` · sent late (first try: ${r.err||'no answer, the Lab was left'})`:'');
    try{await gh(`/repos/${APP}/issues/${INBOX}/comments`,{method:'POST',keepalive:!late,signal:AbortSignal.timeout?AbortSignal.timeout(20000):undefined,body:JSON.stringify({body})});
      keepRings(rings().filter(x=>x.id!==r.id))}
    catch(e){keepRings(rings().map(x=>x.id===r.id?{...x,err:x.err||String(e.message||e)}:x));
      if(!late)setTimeout(ringLate,5000)} // one more go while the page is still here
    finally{ringing.delete(r.id)}
  }
  function ring(line){if(!INBOX)return Promise.resolve();
    const r={id:Date.now()+'-'+Math.random().toString(36).slice(2,8),at:Date.now(),line};
    keepRings([...rings(),r].slice(-20));
    return postRing(r,false)}
  async function ringLate(){if(!INBOX||!ls.get(KEY))return;
    for(const r of rings())await postRing(r,true)}
  if(INBOX&&typeof document!=='undefined'){ringLate();
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)ringLate()});addEventListener('online',ringLate)}
  /* a module is on when the profile (or LAB_HUB) lists it; with no list at all, everything is on */
  let mods=HUB.modules;
  const has=m=>!mods||mods.includes(m);
  /* the hub's private data pack (pack.json in the data repo), for prototypes that need it; cached for this page load */
  let packP=null;
  function pack(){if(!DATA)return Promise.reject(Object.assign(new Error('This Lab has no data repo'),{code:'nodata'}));
    if(!packP)packP=ghRaw(DATA,'pack.json').then(t=>JSON.parse(t)).catch(e=>{packP=null;throw e});return packP}
  window.Lab={KEY,APP,DATA,pack,HUB,DIRECTOR:HUB.director,key:()=>ls.get(KEY),setKey:k=>ls.set(KEY,k||null),gh,ghRaw,checks,decide,VERDICT,ring,INBOX,
    profile:()=>profile().then(p=>{if(p&&p.hub&&Array.isArray(p.hub.modules))mods=p.hub.modules;return p}),has};
})();
