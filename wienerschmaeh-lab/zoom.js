/* Wiener Schmäh Lab – detail view for images on Lab pages (decision pages and every other page).
   A tap on a link to an image (href ends in .png .jpg .jpeg .webp .gif .avif .svg), or on any element with
   data-full="<url of the big image>", opens the big image in an overlay inside the page instead of downloading it
   or leaving the page. The small image already shown stays visible while the big one loads.
   In the overlay: ‹ › arrows, swipe or the arrow keys go through every image the page shows right now (hidden tabs are skipped); a tap on the image
   switches between "fit to screen" and full size (then drag/scroll to look around); ✕, a tap beside the image or
   Esc closes it; "Open original" opens the file itself in a new tab.
   Caption: data-caption, else the link's title, else the figcaption of its figure, else the image's alt text.
   A link with data-nozoom keeps its normal behaviour. Pages need no script of their own: the Lab calls
   LabZoom.attach(document) when a page has loaded. */
(function(){
const IMG=/\.(png|jpe?g|webp|gif|avif|svg)(?:[?#].*)?$/i;
const CSS=`
.labzoom{position:fixed;inset:0;z-index:2147483000;background:rgba(8,6,4,.97);display:flex;flex-direction:column;color:#efe6d2;font:15px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-user-select:none;user-select:none}
.labzoom[hidden]{display:none}
.labzoom .lzbar{display:flex;align-items:center;gap:10px;padding:8px 10px;padding-top:max(8px,env(safe-area-inset-top))}
.labzoom .lzcap{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.labzoom .lzn{opacity:.7;font-variant-numeric:tabular-nums;white-space:nowrap}
.labzoom button,.labzoom a.lzorig{all:unset;cursor:pointer;box-sizing:border-box;min-width:44px;height:44px;padding:0 12px;border-radius:22px;display:inline-flex;align-items:center;justify-content:center;background:rgba(255,255,255,.1);color:#efe6d2;font-size:15px;white-space:nowrap}
.labzoom button:hover,.labzoom a.lzorig:hover{background:rgba(255,255,255,.2)}
.labzoom button:focus-visible,.labzoom a.lzorig:focus-visible{outline:2px solid #e0b25a}
.labzoom .lzx{font-size:22px;padding:0}
.labzoom .lzstage{position:relative;flex:1;min-height:0;overflow:hidden;display:flex;align-items:center;justify-content:center}
.labzoom .lzstage.full{overflow:auto;display:block;-webkit-overflow-scrolling:touch}
.labzoom .lzstage img{max-width:100%;max-height:100%;object-fit:contain;cursor:zoom-in;display:block;-webkit-user-drag:none}
.labzoom .lzstage.full img{max-width:none;max-height:none;cursor:zoom-out;margin:auto}
.labzoom .lzstage .lzmsg{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);background:rgba(0,0,0,.6);padding:6px 12px;border-radius:14px;font-size:13px;pointer-events:none}
.labzoom .lznav{position:absolute;top:50%;transform:translateY(-50%);font-size:28px;padding:0;width:48px;height:64px;border-radius:12px;background:rgba(0,0,0,.35)}
.labzoom .lzprev{left:8px}.labzoom .lznext{right:8px}
.labzoom .lzstage.full .lznav{display:none}
.labzoom .lzfoot{padding:6px 10px;padding-bottom:max(8px,env(safe-area-inset-bottom));display:flex;justify-content:center;gap:10px;font-size:13px;opacity:.8}
@media (max-width:600px){.labzoom .lznav{width:40px;height:56px;font-size:24px}}
`;

function bigOf(el){
 if(el.hasAttribute('data-full'))return el.getAttribute('data-full');
 if(el.tagName==='A'){const h=el.getAttribute('href')||'';return IMG.test(h)?el.href:null}
 return null;
}
function captionOf(el){
 const img=el.tagName==='IMG'?el:el.querySelector('img');
 const fig=el.closest('figure');const fc=fig&&fig.querySelector('figcaption');
 return (el.getAttribute('data-caption')||el.getAttribute('title')||(fc&&fc.textContent)||(img&&img.getAttribute('alt'))||'').replace(/\s+/g,' ').trim();
}
function thumbOf(el){const img=el.tagName==='IMG'?el:el.querySelector('img');return img&&img.complete&&img.naturalWidth?img.currentSrc||img.src:''}

function attach(d){
 if(!d||!d.body||d.__labzoom)return;d.__labzoom=true;
 const st=d.createElement('style');st.textContent=CSS;d.head?d.head.appendChild(st):d.body.appendChild(st);
 const box=d.createElement('div');box.className='labzoom';box.hidden=true;box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','Image');
 box.innerHTML='<div class="lzbar"><span class="lzcap"></span><span class="lzn"></span><a class="lzorig" target="_blank" rel="noopener">Open original</a><button type="button" class="lzx" aria-label="Close">✕</button></div>'+
  '<div class="lzstage"><img alt=""><button type="button" class="lznav lzprev" aria-label="Previous image">‹</button><button type="button" class="lznav lznext" aria-label="Next image">›</button><span class="lzmsg" hidden></span></div>'+
  '<div class="lzfoot">Tap or click the image for full size · swipe or ‹ › for the next one</div>';
 d.body.appendChild(box);
 const q=s=>box.querySelector(s),stage=q('.lzstage'),img=q('.lzstage img'),msg=q('.lzmsg');
 let list=[],at=0,lastFocus=null,token=0;

 const all=()=>[...d.querySelectorAll('a[href],[data-full]')].filter(el=>!box.contains(el)&&!el.closest('[data-nozoom]')&&bigOf(el)&&el.getClientRects().length);
 function say(t){msg.textContent=t||'';msg.hidden=!t}
 function show(i){
  at=(i+list.length)%list.length;const el=list[at],big=bigOf(el),my=++token;
  stage.classList.remove('full');stage.scrollTop=stage.scrollLeft=0;
  q('.lzcap').textContent=captionOf(el);q('.lzn').textContent=list.length>1?`${at+1} / ${list.length}`:'';
  q('.lzorig').href=big;
  box.querySelectorAll('.lznav').forEach(b=>b.hidden=list.length<2);
  const th=thumbOf(el);
  /* show the small image at once, swap in the big one when it has loaded */
  if(th){img.src=th;say('Loading full size…')}else{img.removeAttribute('src');say('Loading…')}
  const pre=new Image();
  pre.onload=()=>{if(my!==token)return;img.src=big;say('')};
  pre.onerror=()=>{if(my!==token)return;say(th?'Full size did not load. "Open original" tries the file itself.':'Image did not load. "Open original" tries the file itself.')};
  pre.src=big;
  /* warm up the neighbours */
  [1,-1].forEach(k=>{if(list.length>1){const n=list[(at+k+list.length)%list.length];const u=bigOf(n);if(u){const p=new Image();p.src=u}}});
 }
 function open(el){list=all();at=Math.max(0,list.indexOf(el));if(!list.length)list=[el];lastFocus=d.activeElement;box.hidden=false;d.documentElement.style.overflow='hidden';show(at);q('.lzx').focus({preventScroll:true})}
 function close(){box.hidden=true;token++;img.removeAttribute('src');d.documentElement.style.overflow='';if(lastFocus&&lastFocus.focus)try{lastFocus.focus({preventScroll:true})}catch(e){}}

 d.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  const el=e.target.closest&&e.target.closest('a[href],[data-full]');
  if(!el||box.contains(el)||el.closest('[data-nozoom]')||!bigOf(el))return;
  e.preventDefault();e.stopPropagation();open(el);
 },true);
 q('.lzx').onclick=close;
 q('.lzprev').onclick=e=>{e.stopPropagation();show(at-1)};
 q('.lznext').onclick=e=>{e.stopPropagation();show(at+1)};
 /* tap on the image: fit <-> full size, keeping the tapped spot in view */
 img.addEventListener('click',e=>{
  e.stopPropagation();if(moved)return;
  if(stage.classList.contains('full')){stage.classList.remove('full');return}
  const r=img.getBoundingClientRect(),fx=(e.clientX-r.left)/r.width,fy=(e.clientY-r.top)/r.height;
  stage.classList.add('full');
  stage.scrollLeft=fx*img.offsetWidth-stage.clientWidth/2;stage.scrollTop=fy*img.offsetHeight-stage.clientHeight/2;
 });
 /* tap beside the image closes (not after a swipe) */
 stage.addEventListener('click',e=>{if(e.target===stage&&!moved)close()});
 d.addEventListener('keydown',e=>{
  if(box.hidden)return;
  if(e.key==='Escape'){e.preventDefault();close()}
  else if(e.key==='Tab'){const f=[...box.querySelectorAll('a.lzorig,button')].filter(b=>!b.hidden);const i=f.indexOf(d.activeElement);if(f.length){e.preventDefault();f[(i+(e.shiftKey?-1:1)+f.length)%f.length].focus()}}
  else if(e.key==='ArrowRight'&&list.length>1){e.preventDefault();show(at+1)}
  else if(e.key==='ArrowLeft'&&list.length>1){e.preventDefault();show(at-1)}
 });
 /* swipe left/right for the next image while it fits the screen */
 let sx=0,sy=0,moved=false,touches=0;
 stage.addEventListener('touchstart',e=>{touches=e.touches.length;moved=false;if(touches===1){sx=e.touches[0].clientX;sy=e.touches[0].clientY}},{passive:true});
 stage.addEventListener('touchmove',e=>{if(e.touches.length>1)touches=2},{passive:true});
 stage.addEventListener('touchend',e=>{
  if(touches!==1||stage.classList.contains('full')||list.length<2)return;
  const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;
  if(Math.abs(dx)>50&&Math.abs(dx)>1.5*Math.abs(dy)){moved=true;show(at+(dx<0?1:-1));setTimeout(()=>moved=false,400)}
 });
}
window.LabZoom={attach(d){try{attach(d)}catch(e){console.error('LabZoom',e)}}};
})();
