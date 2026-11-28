/* TWOW Lab – shared helper for every prototype and tool on nechromus.github.io/Board-Game-Tools.
   One GitHub key per browser, stored once (localStorage, same site = shared by every page here:
   GitHub Kanban, Story Explorer, Lab prototypes). Prototypes are NOT on this public site: they live in the private
   repo (twow-campaign-app/lab/<id>/index.html) and the Lab page loads them with the key into a frame. Inside a
   prototype use `const Lab = parent.Lab;`.
   API: Lab.key(), Lab.setKey(k), Lab.gh(path, opts), Lab.ghRaw(repo, path, ref), Lab.pack(), Lab.need(), Lab.checks() */
(function(){
  const KEY='twow-gh-kanban-token';            // the one shared key (name kept from the Kanban so nothing breaks)
  const API='https://api.github.com';
  const APP='nechromus/twow-campaign-app', DATA='nechromus/twow-playtest-data';
  const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
  async function gh(path,opts={}){
    const k=ls.get(KEY); if(!k) throw Object.assign(new Error('No GitHub key in this browser'),{code:'nokey'});
    const r=await fetch(API+path,{...opts,cache:'no-store',headers:{'Accept':'application/vnd.github+json','Authorization':'Bearer '+k,'X-GitHub-Api-Version':'2022-11-28',...(opts.body?{'Content-Type':'application/json'}:{}),...(opts.headers||{})}});
    if(r.status===204) return null;
    const j=await r.json().catch(()=>null);
    if(!r.ok) throw Object.assign(new Error((j&&j.message)||('HTTP '+r.status)),{code:r.status});
    return j;
  }
  async function ghRaw(repo,path,ref){
    const k=ls.get(KEY); if(!k) throw Object.assign(new Error('No GitHub key in this browser'),{code:'nokey'});
    const r=await fetch(`${API}/repos/${repo}/contents/${path}${ref?'?ref='+encodeURIComponent(ref):''}`,{cache:'no-store',headers:{'Accept':'application/vnd.github.raw+json','Authorization':'Bearer '+k,'X-GitHub-Api-Version':'2022-11-28'}});
    if(!r.ok) throw Object.assign(new Error('HTTP '+r.status),{code:r.status});
    return r.text();
  }
  let packP=null;
  function pack(){ // the private card/stats pack used by digital play (read-only), cached for this page load
    if(!packP) packP=ghRaw(DATA,'pack.json').then(t=>JSON.parse(t)).catch(e=>{packP=null;throw e});
    return packP;
  }
  async function checks(){ // what this key can do – shown on the Lab page
    const out={};
    const t=async(name,fn)=>{try{await fn();out[name]=true}catch(e){out[name]=e.code===403||e.code===404||e.code===401?false:String(e.message||e)}};
    await t('login',()=>gh('/user'));
    await t('issues',()=>gh(`/repos/${APP}/issues?per_page=1`));
    await t('contents',()=>gh(`/repos/${APP}/contents/README.md`));
    await t('pack',()=>gh(`/repos/${DATA}/contents/pack.json`));
    return out;
  }
  window.Lab={KEY,APP,DATA,key:()=>ls.get(KEY),setKey:k=>ls.set(KEY,k||null),gh,ghRaw,pack,checks,
    need(){ if(!ls.get(KEY)){location.href=new URL('../twow-lab/#key',location.href).href; return false} return true }};
})();
