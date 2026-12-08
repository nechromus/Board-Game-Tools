/* Wiener Schmäh Lab – app icons and shelves (WienerSchmaeh D077 #813, D078 #819).
   Tools and prototypes are apps: a coloured tile with a small drawing in code (no images to load), the name under it and a
   draft / proto tag. Groups come from `shelf` in the private lab.json (maps, light, play, story; work sits at the top of the
   Work tab, docs on the Docs shelf), the drawing from `icon`. The same drawings give a home-screen app its icon (D078):
   LabApps.png(item) paints the tile on a canvas. Nothing here names project content: names and icons come from lab.json. */
(function(){
/* Icon names: WienerSchmaeh tools/check_lab.py keeps a copy of this list (ICONS) to warn about unknown icons; add new ones there too. */
const G={
 map:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
 eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 stack:'<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
 room:'<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M3 12h7M14 12h7M12 3v5M12 16v5"/>',
 bulb:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c1 1 1.5 2 1.5 3h5c0-1 .5-2 1.5-3A6 6 0 0 0 12 3z"/>',
 candle:'<path d="M12 3c2 2 2 4 0 5-2-1-2-3 0-5z"/><rect x="9" y="10" width="6" height="11" rx="1"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
 cone:'<circle cx="5" cy="12" r="2"/><path d="M7 11l14-6v14L7 13"/>',
 shapes:'<circle cx="7" cy="7" r="4"/><rect x="13" y="13" width="8" height="8" rx="1"/><path d="M17 3l4 7h-8z"/>',
 box:'<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
 die:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.2"/><circle cx="16" cy="16" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="16" cy="8" r="1.2"/><circle cx="8" cy="16" r="1.2"/>',
 bug:'<rect x="7" y="7" width="10" height="13" rx="5"/><path d="M12 7V4M7 12H3M21 12h-4M7 17l-3 2M17 17l3 2M8 5l2 2M16 5l-2 2"/>',
 screen:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M10 18h4"/>',
 list:'<path d="M9 6h12M9 12h12M9 18h12"/><path d="M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
 time:'<path d="M3 12h18"/><circle cx="6" cy="12" r="2"/><circle cx="13" cy="12" r="2"/><circle cx="19" cy="12" r="2"/><path d="M6 6v4M13 14v4M19 6v4"/>',
 net:'<circle cx="5" cy="6" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M7 7l3.5 9M17 7l-3.5 9M7.5 6h9"/>',
 path:'<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M7 5h6a3 3 0 0 1 0 6h-2a3 3 0 0 0 0 6h6"/>',
 image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M3 18l6-5 4 3 3-2 5 4"/>',
 chat:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',
 book:'<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
 bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
 gear:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
 check:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12l3 3 5-6"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
 idea:'<path d="M12 3a6 6 0 0 0-4 10.5c1 1 1.5 2 1.5 3h5c0-1 .5-2 1.5-3A6 6 0 0 0 12 3z"/><path d="M10 20h4"/>',
 lab:'<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7.5 15h9"/>',
 home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
 share:'<path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 12v8h14v-8"/>'
};
let SHELVES=[['maps','Maps & levels','#2d6a4f'],['light','Light & look','#b8741a'],['play','Play & test','#8b2a1c'],['story','Story & world','#5b3f8c']];
const COLOR={maps:'#2d6a4f',light:'#b8741a',play:'#8b2a1c',story:'#5b3f8c',work:'#1f4e78',docs:'#5e5446',lab:'#8b2a1c'};
const COVERS=['#7a2e22','#8a6a2a','#2f4f6f','#4f3f6e','#3f4a3a','#5e5446','#6a3b4f'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=(name,cls)=>`<svg class="${cls||'gl'}" viewBox="0 0 24 24" aria-hidden="true">${G[name]||G.grid}</svg>`;
const isApp=i=>(i.kind==='tool'||i.kind==='prototype')&&i.doc!==true&&i.shelf!=='docs'&&i.shelf!=='work';
const isDocShelf=i=>i.doc===true||i.shelf==='docs';
const stage=i=>i.kind==='prototype'||i.status==='prototype'?'proto':i.status==='draft'?'draft':'';
const RANK={'':0,draft:1,proto:2};
function groups(items){
 const apps=items.filter(isApp);
 const out=SHELVES.map(([k,l,c])=>({k,l,c,list:apps.filter(i=>i.shelf===k)}));
 const rest=apps.filter(i=>!SHELVES.some(s=>s[0]===i.shelf));if(rest.length)out.push({k:'',l:'Other',c:'#5e5446',list:rest});
 out.forEach(g=>g.list=g.list.map((i,n)=>[i,n]).sort((a,b)=>RANK[stage(a[0])]-RANK[stage(b[0])]||a[1]-b[1]).map(x=>x[0]));
 return out.filter(g=>g.list.length);
}
/* the short app name ("app" in lab.json, UX review of #813), else the title */
const name=i=>i.app||String(i.title||i.id).replace(/\s*\([^)]*\)\s*$/,'');
const tileColor=i=>COLOR[i.shelf]||'#5e5446';
const short=t=>String(t||'').replace(/\s*\([^)]*\)\s*$/,'').replace(/^(.{0,26})[\s\S]*$/,(m,a)=>a.length<String(t).length&&String(t).length>26?a.replace(/\s+\S*$/,'')+'…':a);
function tile(i,o={}){
 const st=stage(i);
 return `<a class="app" href="#${esc(i.id)}" title="${esc(i.title)}"${o.attrs||''}><span class="ic" style="background:${tileColor(i)}">${svg(i.icon)}${o.dot?'<i class="adot" aria-label="new answer"></i>':''}</span><span class="an">${esc(name(i))}</span>${st?`<span class="ast">${st}</span>`:''}</a>`;
}
function cover(i,n){
 const sub=[i.status,String(i.about||'').split(/\. /)[0]].filter(Boolean).join(' · ');
 return `<a class="cover" href="#${esc(i.id)}" style="background:${COVERS[n%COVERS.length]}" title="${esc(i.about||i.title)}"><b>${esc(name(i))}</b><small>${esc(sub)}</small></a>`;
}
/* a home-screen icon: the tile drawn on a canvas, as a PNG data URL (apple-touch-icon is 180 px) */
function png(i,size){
 size=size||180;const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');
 x.fillStyle=i.id==='lab'?COLOR.lab:tileColor(i);x.fillRect(0,0,size,size);
 const g=x.createLinearGradient(0,0,0,size);g.addColorStop(0,'rgba(255,255,255,.12)');g.addColorStop(1,'rgba(0,0,0,.18)');x.fillStyle=g;x.fillRect(0,0,size,size);
 const s=size*0.56/24,o=size*0.22;x.save();x.translate(o,o);x.scale(s,s);x.strokeStyle='#fff';x.lineWidth=1.8;x.lineCap='round';x.lineJoin='round';
 const d=new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${G[i.icon]||G.grid}</svg>`,'image/svg+xml');
 d.querySelectorAll('path,circle,rect').forEach(e=>{let p;
  if(e.tagName==='path')p=new Path2D(e.getAttribute('d'));
  else if(e.tagName==='circle'){p=new Path2D();p.arc(+e.getAttribute('cx'),+e.getAttribute('cy'),+e.getAttribute('r'),0,Math.PI*2)}
  else{p=new Path2D();const rx=+(e.getAttribute('rx')||0),X=+e.getAttribute('x'),Y=+e.getAttribute('y'),W=+e.getAttribute('width'),H=+e.getAttribute('height');p.roundRect?p.roundRect(X,Y,W,H,rx):p.rect(X,Y,W,H)}
  x.stroke(p)});
 x.restore();return c.toDataURL('image/png');
}
/* a project's own shelves (project.json hub.shelves: key → title, in order). "work" and "docs" are not app shelves.
   Known keys keep their colour; new ones take the next free one. */
const SPARE=['#2f4f6f','#6a3b4f','#3f4a3a','#7a2e22','#4f3f6e','#8a6a2a'];
function setShelves(o){
 const e=Object.entries(o||{}).filter(([k])=>k!=='work'&&k!=='docs');if(!e.length)return;let n=0;
 SHELVES=e.map(([k,l])=>{if(!COLOR[k])COLOR[k]=SPARE[n++%SPARE.length];return [k,String(l),COLOR[k]]});window.LabApps.SHELVES=SHELVES;
}
window.LabApps={name,G,svg,SHELVES,setShelves,COLOR,groups,tile,cover,png,isApp,isDocShelf,stage,short};
})();
