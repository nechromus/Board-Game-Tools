/* Wiener Schmäh Lab – detail view for every picture on a Lab page (decision pages and every other page).
   What counts as a picture: a link to an image file (href ends in .png .jpg .jpeg .webp .gif .avif .svg), any element
   with data-full="<url of the big image>", and every image, drawn canvas and SVG drawing on the page that is at least
   about thumbnail size (icons and small marks are left alone).
   Opening it: on decision pages a tap on the picture opens the detail view. A picture that is itself clickable
   (inside a link or button, or showing a hand cursor) keeps its own click; it gets a small ⤢ button in its corner
   instead, as does every picture on tool and prototype pages, so their own clicks keep working.
   In the detail view: zoom with + / −, a tap on the picture (fit ↔ ×3 at that spot), pinch, or ctrl/⌘ + wheel,
   up to ×16, also past the picture's own resolution; drag or scroll to look around. ‹ › arrows, swipe or the arrow
   keys go to the other pictures the page shows right now (hidden tabs are skipped). ✕, Esc or a tap beside the
   picture closes it. "Open original" opens the image file itself where there is one. A canvas is shown as it
   looked when tapped; an SVG stays sharp at every zoom.
   Caption: data-caption, else title, aria-label, the figcaption of its figure, or the image's alt text.
   data-nozoom on an element (or a parent) leaves it out. Pages need no script of their own: the Lab calls
   LabZoom.attach(document, {tap}) when a page has loaded; tap = open on a plain tap (decision pages). */
(function(){
const IMG=/\.(png|jpe?g|webp|gif|avif|svg)(?:[?#].*)?$/i;
const MAXS=16;
const CSS=`
.labzoom{position:fixed;inset:0;z-index:2147483000;background:#0b0907;display:flex;flex-direction:column;color:#efe6d2;font:15px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-user-select:none;user-select:none}
.labzoom[hidden]{display:none}
.labzoom .lzbar{display:flex;align-items:center;gap:8px;padding:8px 10px;padding-top:max(8px,env(safe-area-inset-top))}
.labzoom .lzcap{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.labzoom .lzn,.labzoom .lzs{opacity:.75;font-variant-numeric:tabular-nums;white-space:nowrap}
.labzoom .lzs{min-width:34px;text-align:center}
.labzoom button,.labzoom a.lzorig{all:unset;cursor:pointer;box-sizing:border-box;min-width:44px;height:44px;padding:0 12px;border-radius:22px;display:inline-flex;align-items:center;justify-content:center;background:rgba(255,255,255,.1);color:#efe6d2;font-size:15px;white-space:nowrap}
.labzoom button:hover,.labzoom a.lzorig:hover{background:rgba(255,255,255,.2)}
.labzoom button:disabled{opacity:.35;cursor:default}
.labzoom button:focus-visible,.labzoom a.lzorig:focus-visible{outline:2px solid #e0b25a}
.labzoom button[hidden],.labzoom a.lzorig[hidden]{display:none}
.labzoom .lzx,.labzoom .lzin,.labzoom .lzout{font-size:22px;padding:0}
.labzoom .lzmain{position:relative;flex:1;min-height:0}
.labzoom .lzstage{position:absolute;inset:0;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-x pan-y;overscroll-behavior:contain}
.labzoom .lzwrap{min-width:100%;min-height:100%;width:max-content;box-sizing:border-box;padding:8px;display:flex;align-items:center;justify-content:center}
.labzoom .lzwrap>*{flex:none;display:block;max-width:none;max-height:none;cursor:zoom-in;-webkit-user-drag:none;background:transparent}
.labzoom .lzstage.zoomed .lzwrap>*{cursor:zoom-out}
.labzoom .lzmsg{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);background:rgba(0,0,0,.6);padding:6px 12px;border-radius:14px;font-size:13px;pointer-events:none}
.labzoom .lznav{position:absolute;top:50%;transform:translateY(-50%);font-size:28px;padding:0;width:48px;height:64px;border-radius:12px;background:rgba(0,0,0,.35)}
.labzoom .lzprev{left:8px}.labzoom .lznext{right:8px}
.labzoom .lzmain.zoomed .lznav{display:none}
.labzoom .lzfoot{padding:6px 10px;padding-bottom:max(8px,env(safe-area-inset-bottom));text-align:center;font-size:13px;opacity:.8}
@media (max-width:600px){.labzoom .lznav{width:40px;height:56px;font-size:24px}.labzoom .lzorig{display:none!important}.labzoom .lzbar{gap:6px}}
.labzoom-open{position:absolute;z-index:2147482999;width:44px;height:44px;border:0;border-radius:22px;background:rgba(10,8,6,.72);color:#f3e7c9;font:20px/44px system-ui,sans-serif;text-align:center;cursor:zoom-in;padding:0;box-shadow:0 1px 4px rgba(0,0,0,.4)}
.labzoom-open[hidden]{display:none}
`;
const LINKISH='a[href],button,label,input,select,textarea,summary,[onclick],[role=button],[role=link],[contenteditable]';
const HAND=/^(pointer|grab|grabbing|crosshair|move|cell|copy|alias)$/;

function bigOf(el){
 if(el.hasAttribute&&el.hasAttribute('data-full'))return el.getAttribute('data-full');
 if(el.tagName==='A'){const h=el.getAttribute('href')||'';return IMG.test(h)?el.href:null}
 return null;
}
function innerImg(el){return el.tagName==='IMG'?el:el.querySelector&&el.querySelector('img')}

function attach(d,opts){
 if(!d||!d.body||d.__labzoom)return;d.__labzoom=true;
 const tap=!opts||opts.tap!==false,W=d.defaultView;
 const st=d.createElement('style');st.textContent=CSS;(d.head||d.body).appendChild(st);
 const box=d.createElement('div');box.className='labzoom';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Picture');box.setAttribute('data-nozoom','');
 box.innerHTML='<div class="lzbar"><span class="lzcap"></span><span class="lzn"></span><button type="button" class="lzout" aria-label="Zoom out">−</button><span class="lzs">fit</span><button type="button" class="lzin" aria-label="Zoom in">+</button><a class="lzorig" target="_blank" rel="noopener">Open original</a><button type="button" class="lzx" aria-label="Close">✕</button></div>'+
  '<div class="lzmain"><div class="lzstage"><div class="lzwrap"></div></div><button type="button" class="lznav lzprev" aria-label="Previous picture">‹</button><button type="button" class="lznav lznext" aria-label="Next picture">›</button><span class="lzmsg" hidden></span></div>'+
  '<div class="lzfoot">Tap or click to zoom · pinch or + − · swipe or ‹ › for the next picture</div>';
 d.body.appendChild(box);
 const fab=d.createElement('button');fab.type='button';fab.className='labzoom-open';fab.hidden=true;fab.textContent='⤢';fab.title='View large';fab.setAttribute('aria-label','View large');fab.setAttribute('data-nozoom','');
 d.body.appendChild(fab);
 const q=s=>box.querySelector(s),main=q('.lzmain'),stage=q('.lzstage'),wrap=q('.lzwrap'),msg=q('.lzmsg');
 let list=[],at=0,lastFocus=null,token=0,view=null,nat={w:1,h:1},scale=1,fit=1,moved=false,fabFor=null,fabT=0;

 /* ---------- what is a picture ---------- */
 function big(el){const r=el.getBoundingClientRect();return Math.min(r.width,r.height)>=56&&Math.max(r.width,r.height)>=96}
 function isPic(el){
  if(!el||el.nodeType!==1||box.contains(el)||el===fab||el.closest('[data-nozoom]'))return false;
  if(bigOf(el))return el.getClientRects().length>0;
  const t=el.tagName;
  if(t==='IMG'){const a=el.closest('a[href],[data-full]');if(a&&bigOf(a))return false;return big(el)}
  if(t==='CANVAS')return el.width>0&&el.height>0&&big(el);
  if(t.toLowerCase()==='svg'){if(el.parentElement&&el.parentElement.closest('svg'))return false;return big(el)}
  return false;
 }
 const all=()=>[...d.querySelectorAll('a[href],[data-full],img,canvas,svg')].filter(isPic);
 function picFrom(t){
  if(!t||!t.closest)return null;
  const l=t.closest('a[href],[data-full]');if(l&&bigOf(l)&&isPic(l))return l;
  let p=t.closest('img,canvas,svg');if(!p)return null;
  if(p.tagName.toLowerCase()==='svg')while(p.parentElement&&p.parentElement.closest('svg'))p=p.parentElement.closest('svg');
  return isPic(p)?p:null;
 }
 /* does this tap belong to the page itself (a link, a button, an interactive drawing)? */
 function pageOwnsTap(pic,t){
  if(bigOf(pic))return false;
  if(t.closest(LINKISH)||pic.closest(LINKISH))return true;
  try{if(HAND.test(W.getComputedStyle(t).cursor)||HAND.test(W.getComputedStyle(pic).cursor))return true}catch(e){}
  return false;
 }
 function captionOf(el){
  const img=innerImg(el);const fig=el.closest('figure');const fc=fig&&fig.querySelector('figcaption');
  let t=el.getAttribute('data-caption')||el.getAttribute('title')||el.getAttribute('aria-label')||(fc&&fc.textContent)||(img&&(img.getAttribute('title')||img.getAttribute('alt')))||'';
  if(!t&&el.tagName.toLowerCase()==='svg'){const tt=el.querySelector('title');t=tt?tt.textContent:''}
  return t.replace(/\s+/g,' ').trim();
 }

 /* ---------- building the view ---------- */
 /* the colour the drawing sits on, on the page (its own, or the first parent that has one) */
 function bgOf(el){for(let n=el;n&&n.nodeType===1;n=n.parentElement){const b=W.getComputedStyle(n).backgroundColor;if(b&&!/^(transparent|rgba\(0, 0, 0, 0\))$/.test(b))return b}return '#fff'}
 function say(t){msg.textContent=t||'';msg.hidden=!t}
 function build(el,my){
  wrap.textContent='';q('.lzorig').hidden=true;say('');scale=1;
  const url=bigOf(el),t=el.tagName.toLowerCase();
  if(url||t==='img'){
   const im=d.createElement('img');im.alt='';im.draggable=false;view=im;
   const small=innerImg(el),th=small&&small.complete&&small.naturalWidth?(small.currentSrc||small.src):'';
   const full=url||(el.currentSrc||el.src);
   if(full){q('.lzorig').href=full;q('.lzorig').hidden=false}
   const set=(src,w,h)=>{im.src=src;nat={w:w||nat.w,h:h||nat.h};layout()};
   if(th){set(th,small.naturalWidth,small.naturalHeight);if(full!==th)say('Loading full size…')}else say('Loading…');
   if(full&&full!==th){
    const pre=new Image();
    pre.onload=()=>{if(my!==token)return;say('');const keep=scale;set(full,pre.naturalWidth,pre.naturalHeight);if(keep>1)setScale(keep)};
    pre.onerror=()=>{if(my!==token)return;say(th?'Full size did not load. "Open original" tries the file itself.':'Picture did not load. "Open original" tries the file itself.')};
    pre.src=full;
   }
  }else if(t==='canvas'){
   const c=d.createElement('canvas');c.width=el.width;c.height=el.height;
   try{c.getContext('2d').drawImage(el,0,0)}catch(e){say('This drawing could not be copied.')}
   nat={w:el.width,h:el.height};view=c;
  }else{
   const r=el.getBoundingClientRect(),c=el.cloneNode(true);
   if(!c.getAttribute('viewBox'))c.setAttribute('viewBox',`0 0 ${r.width} ${r.height}`);
   c.setAttribute('preserveAspectRatio','xMidYMid meet');
   /* keep the look the page gave it (inherited colour and font) */
   try{const cs=W.getComputedStyle(el);c.style.color=cs.color;c.style.fontFamily=cs.fontFamily;c.style.fontSize=cs.fontSize;c.style.background=bgOf(el)}catch(e){}
   c.style.margin='0';c.style.maxWidth='none';c.style.maxHeight='none';
   const vb=(c.getAttribute('viewBox')||'').split(/[\s,]+/).map(Number);
   nat={w:vb[2]>0?vb[2]:r.width||300,h:vb[3]>0?vb[3]:r.height||150};
   view=c;
  }
  wrap.appendChild(view);layout();
 }
 function layout(){
  if(!view)return;
  const aw=Math.max(40,stage.clientWidth-16),ah=Math.max(40,stage.clientHeight-16);
  fit=Math.min(aw/nat.w,ah/nat.h);size();
 }
 function size(){
  const w=Math.round(nat.w*fit*scale),h=Math.round(nat.h*fit*scale);
  view.style.width=w+'px';view.style.height=h+'px';
  if(view.tagName.toLowerCase()==='svg'){view.setAttribute('width',w);view.setAttribute('height',h)}
  const z=scale>1.01;stage.classList.toggle('zoomed',z);main.classList.toggle('zoomed',z);
  q('.lzs').textContent=z?'×'+(scale<10?scale.toFixed(1).replace(/\.0$/,''):Math.round(scale)):'fit';
  q('.lzout').disabled=!z;q('.lzin').disabled=scale>=MAXS;
 }
 /* zoom to s, keeping the point (cx,cy) on screen where it is */
 function setScale(s,cx,cy){
  if(!view)return;s=Math.max(1,Math.min(MAXS,s));
  const sr=stage.getBoundingClientRect();if(cx==null){cx=sr.left+sr.width/2;cy=sr.top+sr.height/2}
  const r0=view.getBoundingClientRect(),fx=r0.width?(cx-r0.left)/r0.width:.5,fy=r0.height?(cy-r0.top)/r0.height:.5;
  scale=s;size();
  const r1=view.getBoundingClientRect();
  stage.scrollLeft+=r1.left+fx*r1.width-cx;stage.scrollTop+=r1.top+fy*r1.height-cy;
 }

 function show(i){
  at=(i+list.length)%list.length;const el=list[at],my=++token;
  q('.lzcap').textContent=captionOf(el);q('.lzn').textContent=list.length>1?`${at+1} / ${list.length}`:'';
  box.querySelectorAll('.lznav').forEach(b=>b.hidden=list.length<2);
  build(el,my);stage.scrollTop=stage.scrollLeft=0;
  [1,-1].forEach(k=>{if(list.length>1){const u=bigOf(list[(at+k+list.length)%list.length]);if(u){const p=new Image();p.src=u}}});
 }
 function open(el){list=all();at=list.indexOf(el);if(at<0){list=[el];at=0}lastFocus=d.activeElement;fab.hidden=true;box.hidden=false;d.documentElement.style.overflow='hidden';show(at);q('.lzx').focus({preventScroll:true})}
 function close(){box.hidden=true;token++;wrap.textContent='';view=null;d.documentElement.style.overflow='';if(lastFocus&&lastFocus.focus)try{lastFocus.focus({preventScroll:true})}catch(e){}}

 /* ---------- opening ---------- */
 d.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!box.hidden)return;
  const t=e.target,pic=picFrom(t);if(!pic)return;
  if(!bigOf(pic)&&(!tap||pageOwnsTap(pic,t)))return;
  e.preventDefault();e.stopPropagation();open(pic);
 },true);
 /* the ⤢ button: on pictures whose tap belongs to the page, and on every picture of tool pages */
 function placeFab(pic){
  const r=pic.getBoundingClientRect(),sx=W.scrollX||0,sy=W.scrollY||0;
  fab.style.left=(r.right+sx-50)+'px';fab.style.top=(Math.max(r.top,0)+sy+6)+'px';fab.hidden=false;fabFor=pic;
 }
 d.addEventListener('pointerover',e=>{
  if(!box.hidden||e.target===fab)return;const pic=picFrom(e.target);
  if(!pic||bigOf(pic)||(tap&&!pageOwnsTap(pic,e.target))){if(fabFor){clearTimeout(fabT);fabT=setTimeout(()=>{fab.hidden=true;fabFor=null},e.pointerType==='touch'?4000:700)}return}
  clearTimeout(fabT);placeFab(pic);
 },true);
 fab.addEventListener('pointerover',()=>clearTimeout(fabT));
 fab.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(fabFor)open(fabFor)});
 W.addEventListener('scroll',()=>{if(fabFor&&!fab.hidden)placeFab(fabFor)},{passive:true});

 /* ---------- in the view ---------- */
 q('.lzx').onclick=close;
 q('.lzprev').onclick=e=>{e.stopPropagation();show(at-1)};
 q('.lznext').onclick=e=>{e.stopPropagation();show(at+1)};
 q('.lzin').onclick=()=>setScale(scale*1.6);
 q('.lzout').onclick=()=>setScale(scale<=1.6?1:scale/1.6);
 stage.addEventListener('click',e=>{
  if(moved)return;
  if(!view||!view.contains(e.target)){close();return}
  if(scale>1.01)setScale(1,e.clientX,e.clientY);else setScale(3,e.clientX,e.clientY);
 });
 d.addEventListener('keydown',e=>{
  if(box.hidden)return;
  if(e.key==='Escape'){e.preventDefault();close()}
  else if(e.key==='Tab'){const f=[...box.querySelectorAll('a.lzorig,button')].filter(b=>!b.hidden&&!b.disabled&&b.offsetParent);const i=f.indexOf(d.activeElement);if(f.length){e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus()}}
  else if(e.key==='+'||e.key==='='){e.preventDefault();setScale(scale*1.6)}
  else if(e.key==='-'){e.preventDefault();setScale(scale<=1.6?1:scale/1.6)}
  else if(scale<=1.01&&e.key==='ArrowRight'&&list.length>1){e.preventDefault();show(at+1)}
  else if(scale<=1.01&&e.key==='ArrowLeft'&&list.length>1){e.preventDefault();show(at-1)}
 });
 /* trackpad pinch and ctrl/⌘ + wheel zoom; a plain wheel scrolls */
 stage.addEventListener('wheel',e=>{if(!(e.ctrlKey||e.metaKey))return;e.preventDefault();setScale(scale*Math.exp(-e.deltaY*0.01),e.clientX,e.clientY)},{passive:false});
 /* touch: pinch to zoom, swipe for the next picture while it fits the screen */
 let sx=0,sy=0,pinch=null,multi=false;
 const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
 stage.addEventListener('touchstart',e=>{
  if(e.touches.length===2){multi=true;pinch={d:dist(e.touches)||1,s:scale};e.preventDefault()}
  else if(e.touches.length===1){multi=false;moved=false;sx=e.touches[0].clientX;sy=e.touches[0].clientY}
 },{passive:false});
 stage.addEventListener('touchmove',e=>{
  if(pinch&&e.touches.length===2){e.preventDefault();const t=e.touches;setScale(pinch.s*dist(t)/pinch.d,(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2)}
 },{passive:false});
 stage.addEventListener('touchend',e=>{
  if(pinch){if(e.touches.length<2){pinch=null;moved=true;setTimeout(()=>moved=false,400)}return}
  if(multi||scale>1.01||list.length<2)return;
  const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;
  if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(dy)){moved=true;show(at+(dx<0?1:-1));setTimeout(()=>moved=false,400)}
 });
 /* iOS: keep the page itself from zooming while pinching in the view */
 ['gesturestart','gesturechange'].forEach(n=>box.addEventListener(n,e=>e.preventDefault()));
 W.addEventListener('resize',()=>{if(!box.hidden&&view)layout()});
}
window.LabZoom={attach(d,o){try{attach(d,o)}catch(e){console.error('LabZoom',e)}}};
})();
