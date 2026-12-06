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
  async function gh(path,opts={}){
    const k=ls.get(KEY); if(!k) throw Object.assign(new Error('No GitHub key in this browser'),{code:'nokey'});
    const r=await fetch(API+path,{...opts,cache:'no-store',headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+k,'X-GitHub-Api-Version':'2022-11-28',...(opts.body?{'Content-Type':'application/json'}:{}),...(opts.headers||{})}});
    if(r.status===204) return null;
    const j=await r.json().catch(()=>null);
    if(!r.ok) throw Object.assign(new Error((j&&j.message)||('HTTP '+r.status)),{code:r.status});
    return j;
  }
  async function ghRaw(path,ref){
    const k=ls.get(KEY); if(!k) throw Object.assign(new Error('No GitHub key in this browser'),{code:'nokey'});
    const r=await fetch(`${API}/repos/${APP}/contents/${path}${ref?'?ref='+encodeURIComponent(ref):''}`,{cache:'no-store',headers:{'Accept':'application/vnd.github.raw+json','Authorization':'Bearer '+k,'X-GitHub-Api-Version':'2022-11-28'}});
    if(!r.ok) throw Object.assign(new Error('HTTP '+r.status),{code:r.status});
    return r.text();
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
