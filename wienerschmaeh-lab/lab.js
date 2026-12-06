/* Wiener Schmäh Lab – shared helper for prototypes, tools and decision pages on nechromus.github.io/Board-Game-Tools.
   The GitHub key is entered by you and stored only in this browser (localStorage). It is never part of this public repo.
   Prototypes, tools and decision pages are NOT on this public site: they live in the private repo
   nechromus/WienerSchmaeh (lab/<id>/index.html) and this page loads them with the key into a frame.
   Inside a prototype use `const Lab = parent.Lab;`.
   API: Lab.key(), Lab.setKey(k), Lab.gh(path, opts), Lab.ghRaw(path, ref), Lab.checks(), Lab.decide(issue, verdict, comment)
   Deciding point by point (verdict + comment per data-point, drafts, "Decision made"): decide.js
   Every picture (image, canvas, SVG) opens large in an overlay with zoom: zoom.js */
(function(){
  const KEY='wienerschmaeh-gh-token';
  const API='https://api.github.com';
  const APP='nechromus/WienerSchmaeh';
  const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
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
  async function ghRaw(path,ref){
    const k=ls.get(KEY); if(!k) throw Object.assign(new Error('No GitHub key in this browser'),{code:'nokey'});
    const url=`${API}/repos/${APP}/contents/${path}${ref?'?ref='+encodeURIComponent(ref):''}`,old=etags.get('raw:'+url);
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
    return out;
  }
  const VERDICT={accept:{label:'decision: accepted',word:'Accepted',close:true},
                 decline:{label:'decision: declined',word:'Declined',close:true},
                 refine:{label:'decision: refine',word:'Refine',close:false}};
  async function decide(issue,verdict,comment){
    const v=VERDICT[verdict]; if(!v) throw new Error('Unknown verdict');
    await gh(`/repos/${APP}/issues/${issue}/comments`,{method:'POST',body:JSON.stringify({body:`**Decision: ${v.word}**\n\n${(comment||'').trim()||'_(no comment)_'}\n\n<sub>Sent from the Wiener Schmäh Lab</sub>`})});
    const cur=await gh(`/repos/${APP}/issues/${issue}`);
    const keep=(cur.labels||[]).map(l=>l.name).filter(n=>!n.startsWith('decision: '));
    await gh(`/repos/${APP}/issues/${issue}`,{method:'PATCH',body:JSON.stringify({labels:[...keep,v.label],state:v.close?'closed':'open'})});
    return v;
  }
  window.Lab={KEY,APP,key:()=>ls.get(KEY),setKey:k=>ls.set(KEY,k||null),gh,ghRaw,checks,decide,VERDICT};
})();
