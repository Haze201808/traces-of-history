{
const D=JSON.parse(document.getElementById('data').textContent);
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg';
const svg=$('map'),layers=$('layers'),texts=$('texts');
const RIV=D.pal||['#3f6f8f','#5f8a5a','#a67c2e','#7a5c8f','#4f8a85','#9a5a3c','#6b6b4f'];
const RIVD=D.pald||['#6a9ac0','#7fae78','#c99a45','#a183b8','#6fb0aa','#c07a58','#9a9a72'];
const dark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches};
const el=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e};
$('grat').setAttribute('d',D.grat);$('land').setAttribute('d',D.land);
// 地図データの範囲(BBOX)の外の陸地。広く引いたとき範囲外が無地にならないようにする。継ぎ目(landSeam)は陸地の色で消す
if(D.landOut){$('land').before(el('path',{d:D.landOut,fill:'var(--land)',stroke:'var(--edge)','stroke-width':.8,'vector-effect':'non-scaling-stroke'}));
  if(D.landSeam)$('land').after(el('path',{d:D.landSeam,fill:'none',stroke:'var(--land)','stroke-width':2,'vector-effect':'non-scaling-stroke'}))}
$('lakes').setAttribute('d',D.lakes);$('modern').setAttribute('d',D.modern);
const rv=$('rivers');for(const[m,d]of D.rivers.concat(D.riversOut||[]))rv.append(el('path',{d,'vector-effect':'non-scaling-stroke','stroke-width':m?1.8:.9,'stroke-opacity':m?.95:.6}));

let cur=-1,vb=[0,0,D.W,D.H],anim=0,timer=0,layer=null,routeOn=true,hiStop=-1;
const MINW=D.minW||420;
function strip(){
  $('strip').innerHTML=D.eras.map((e,i)=>`<button data-i="${i}"><b>${esc(e.name)}</b><span>${esc(e.at)}</span>${e.route?`<span class="pp">${esc(e.route.who)}</span>`:''}</button>`).join('');
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function fill(r){
  if(r.k==='main')return null;
  if(r.k==='rival')return(dark()?RIVD:RIV)[r.c%7];
  return null;
}
function legend(e){
  const L=D.legend||{},P=dark()?RIVD:RIV;
  const sw={main:()=>'background:var(--zhu)',rival:c=>'background:'+P[c%7],vassal:()=>'background:repeating-linear-gradient(45deg,var(--zhu) 0 2px,transparent 2px 5px)',
    lost:()=>'background:repeating-linear-gradient(-45deg,#a33 0 2px,transparent 2px 5px)',gain:()=>'background:light-dark(#4f8a3a,#7fc06a)'};
  let items=e.leg;
  if(!items){const seen=new Set();items=[];for(const r of e.regs){const key=r.k==='rival'?'rival'+r.c:r.k;if(seen.has(key))continue;seen.add(key);items.push([r.k,r.c,r.k==='rival'?r.n:(L[r.k]||r.n)])}}
  const out=items.map(([k,c,t])=>`<span><i style="${sw[k](c)}"></i>${esc(t)}</span>`);
  out.push(`<span><i style="background:var(--card);border:2px solid var(--ink);border-radius:50%;width:10px;height:10px"></i>${esc(D.capLabel||'都')}</span>`);
  $('legend').innerHTML=out.join('');
}
function draw(i){
  const e=D.eras[i];
  if(e.regsFrom&&!e.regs){const s=D.eras.find(x=>x.id===e.regsFrom);e.regs=s?s.regs.filter(r=>!e.regsPick||e.regsPick.includes(r.n)):[]}
  const g=el('g',{class:'era'});g.style.opacity=0;
  for(const r of e.regs){const p=el('path',{d:r.d,class:'reg '+r.k});const f=fill(r);if(f){p.setAttribute('fill',f);p.setAttribute('fill-opacity','.85')}g.append(p)}
  layers.append(g);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{g.style.opacity=1}));
  if(layer){const old=layer;old.style.opacity=0;setTimeout(()=>old.remove(),750)}
  layer=g;
  // 前の時代の輪郭
  $('ghost').setAttribute('d',cur>=0&&cur!==i?D.eras[cur].regs.filter(r=>r.k!=='lost').map(r=>r.d).join(''):'');
  // 文字
  texts.innerHTML='';
  for(const[t,x,y]of e.others)texts.append(Object.assign(el('text',{x,y,class:'oth','text-anchor':'middle','data-s':'.9'}),{textContent:t}));
  for(const[t,x,y,k]of e.labels)texts.append(Object.assign(el('text',{x,y,class:k==='main'?'lbl':'lbl','text-anchor':'middle','data-s':k==='main'?'1.45':'1.1'}),{textContent:t}));
  for(const[t,x,y]of e.caps){texts.append(el('circle',{cx:x,cy:y,class:'cap','data-r':'1'}));texts.append(Object.assign(el('text',{x,y,class:'oth','data-s':'.85','data-dx':'1','data-dy':'.35'}),{textContent:t}))}
  for(const[t,x,y]of D.rlabels)texts.append(Object.assign(el('text',{x,y,class:'rv','data-s':'.8','text-anchor':'middle',style:'fill:light-dark(#4f7383,#7fa7bc);font-style:italic'}),{textContent:t}));
  stopPlay(true);drawRoute(e);
  // 説明
  $('name').innerHTML=`${esc(e.name)}<small>${esc(e.yomi)}</small>`;
  $('span').textContent=e.span;$('at').textContent=e.at;$('text').textContent=e.text;$('note').textContent=e.note;stopsPanel(e);
  legend(e);
  for(const b of $('strip').children){b.setAttribute('aria-current',+b.dataset.i===i)}
  const st=$('strip'),cb=st.children[i];st.scrollTo({left:cb.offsetLeft-st.offsetLeft-(st.clientWidth-cb.offsetWidth)/2,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  $('prev').disabled=i===0;$('next').disabled=i===D.eras.length-1;
  cur=i;
  if(location.hash.slice(1)!==e.id)history.replaceState(null,'','#'+e.id);
  zoomTo(g);
}
function fit(g){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(const p of g.querySelectorAll('path')){const b=p.getBBox();if(!b.width)continue;x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);x1=Math.max(x1,b.x+b.width);y1=Math.max(y1,b.y+b.height)}
  const fig=svg.getBoundingClientRect(),ar=fig.width/fig.height||D.W/D.H;
  const rg=$('route');if(rg.childElementCount){const b=rg.getBBox();if(D.eras[cur].route.minW){x0=b.x;y0=b.y;x1=b.x+b.width;y1=b.y+b.height}else{x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);x1=Math.max(x1,b.x+b.width);y1=Math.max(y1,b.y+b.height)}}
  const er=D.eras[cur]&&D.eras[cur].route,mw=rg.childElementCount&&er&&er.minW?er.minW:MINW;
  let w=Math.max((x1-x0)*1.3,mw),h=Math.max((y1-y0)*1.3+60,w/ar);w=Math.max(w,h*ar);h=w/ar;
  if(w>D.W){w=D.W;h=w/ar}if(h>D.H&&ar>=D.W/D.H){h=D.H;w=h*ar}
  let cx=(x0+x1)/2,cy=(y0+y1)/2+18;
  let x=Math.min(Math.max(cx-w/2,Math.min(0,D.W-w)),Math.max(0,D.W-w)),y=Math.min(Math.max(cy-h/2,Math.min(0,D.H-h)),Math.max(0,D.H-h));
  if(w>=D.W)x=(D.W-w)/2;if(h>=D.H)y=(D.H-h)/2;
  return[x,y,w,h];
}
function zoomTo(g){
  const to=fit(g),from=vb.slice(),t0=performance.now(),dur=matchMedia('(prefers-reduced-motion: reduce)').matches?0:900;
  cancelAnimationFrame(anim);
  const step=now=>{let k=dur?Math.min(1,(now-t0)/dur):1;k=k<.5?2*k*k:1-(-2*k+2)**2/2;
    vb=from.map((v,j)=>v+(to[j]-v)*k);apply();if(k<1)anim=requestAnimationFrame(step)};
  anim=requestAnimationFrame(step);
}
function apply(){
  svg.setAttribute('viewBox',vb.map(v=>v.toFixed(1)).join(' '));
  const u=vb[2]/(svg.clientWidth||1000);// 画面1pxあたりのユーザー単位
  const base=svg.clientWidth<520?12.5:14.5;
  for(const t of texts.querySelectorAll('text')){const s=+t.dataset.s*base*u;t.setAttribute('font-size',s.toFixed(2));t.setAttribute('stroke-width',(3.2*u).toFixed(2));
    if(t.dataset.dx){t.setAttribute('dx',(6*u).toFixed(2));t.setAttribute('dy',(4*u).toFixed(2))}}
  for(const c of texts.querySelectorAll('circle'))c.setAttribute('r',(4.2*u).toFixed(2));
  const rg=$('route');
  for(const p of rg.querySelectorAll('.halo'))p.setAttribute('stroke-width',(6*u).toFixed(2));
  for(const p of rg.querySelectorAll('.rl')){p.setAttribute('stroke-width',(2.4*u).toFixed(2));if(p.dataset.m==='sea')p.setAttribute('stroke-dasharray',`${(7*u).toFixed(2)} ${(5*u).toFixed(2)}`)}
  const pg=rg.querySelector('.prog');if(pg)pg.setAttribute('stroke-width',(4*u).toFixed(2));
  const mk=rg.querySelector('.mk');if(mk&&RP.on!==null)mk.setAttribute('r',(RP.L>0?7*u:0).toFixed(2));
  for(const g of rg.querySelectorAll('.st')){const o=+g.dataset.dup*15*u;g.setAttribute('transform',`translate(${(+g.dataset.x+o).toFixed(1)},${(+g.dataset.y+o).toFixed(1)})`);const big=+g.dataset.i===hiStop;g.querySelector('circle').setAttribute('r',((big?12:8.5)*u).toFixed(2));g.querySelector('circle').setAttribute('stroke-width',(1.6*u).toFixed(2));const tx=g.querySelector('text');tx.setAttribute('font-size',((big?13:10.5)*u).toFixed(2));tx.setAttribute('dy',((big?4.5:3.7)*u).toFixed(2))}
}
function drawRoute(e){
  const rg=$('route');rg.innerHTML='';const r=e.route;
  $('tRoute').hidden=!r;
  if(!r||!routeOn)return;
  for(const[m,d]of r.segs){rg.append(el('path',{d,class:'halo'}));rg.append(el('path',{d,class:'rl','data-m':m}))}
  if(r.play){rg.append(el('path',{d:r.segs.map((s,i)=>i?s[1].replace(/^M/,'L'):s[1]).join(''),class:'prog'}));}
  r.stops.forEach(([n,x,y],i)=>{
    // 同じ場所に2度来る点は、2つ目を少しずらす
    const dup=r.stops.findIndex(s=>s[1]===x&&s[2]===y)<i?1:0;
    const g=el('g',{class:'st','data-i':i,'data-x':x,'data-y':y,'data-dup':dup,transform:`translate(${x},${y})`});
    g.append(el('circle',{cx:0,cy:0}));g.append(Object.assign(el('text',{'text-anchor':'middle'}),{textContent:i+1}));
    const tl=el('title',{});tl.textContent=`${i+1}. ${n}(${r.stops[i][3]})`;g.append(tl);rg.append(g)});
  if(r.play)rg.append(el('circle',{class:'mk',r:0}));
  rg.style.opacity=0;requestAnimationFrame(()=>requestAnimationFrame(()=>rg.style.opacity=1));
}
function stopsPanel(e){
  const box=$('stops'),r=e.route;hiStop=-1;
  if(!r){box.innerHTML='';box.hidden=true;return}
  box.hidden=false;
  box.innerHTML=`<h3 class="sf">${esc(r.title)}</h3>${r.play?'<button id="rplay" class="rplay">▶ 足取りを再生</button>':''}<ol>${r.stops.map(([n,x,y,d,t],i)=>`<li data-i="${i}" tabindex="0"><span class="no">${i+1}</span><div><b>${esc(n)}</b><span class="d">${esc(d)}</span><p>${esc(t)}</p>${r.stops[i][5]?`<p class="story"><em>${esc(r.tag||'西遊記')}</em>${esc(r.stops[i][5])}</p>`:''}</div></li>`).join('')}</ol><p class="rn">${esc(r.note)}</p>`;
}
function hilite(i){hiStop=i;for(const li of $('stops').querySelectorAll('li'))li.classList.toggle('on',+li.dataset.i===i);apply()}
const RP={on:false,L:0,total:0,sl:[],idx:0,hold:0,last:0,raf:0};
const cap=document.createElement('div');cap.id='rcap';cap.hidden=true;svg.parentNode.append(cap);
function stopPlay(reset){cancelAnimationFrame(RP.raf);RP.on=false;const b=$('rplay');if(b)b.textContent=RP.L>0&&!reset?'▶ 続きから再生':'▶ 足取りを再生';
  if(reset){RP.L=0;RP.idx=0;RP.sl=[];cap.hidden=true;$('route').classList.remove('playing')}}
function measure(){
  const pg=$('route').querySelector('.prog');RP.total=pg.getTotalLength();const r=D.eras[cur].route;
  const N=Math.ceil(RP.total/1.2),pts=[];for(let k=0;k<=N;k++){const l=RP.total*k/N;const p=pg.getPointAtLength(l);pts.push([l,p.x,p.y])}
  let from=0;RP.sl=r.stops.map(([n,x,y],i)=>{
    const dd=k=>(pts[k][1]-x)**2+(pts[k][2]-y)**2;let bk=-1;
    for(let k=from;k<pts.length;k++){if(dd(k)<4){bk=k;while(bk+1<pts.length&&dd(bk+1)<dd(bk))bk++;break}}
    if(bk<0){let best=1e9;for(let k=from;k<pts.length;k++)if(dd(k)<best){best=dd(k);bk=k}}
    from=bk+1;return i===0?0:pts[bk][0]});
}
function frame(now){
  if(!RP.on)return;const r=D.eras[cur].route,pg=$('route').querySelector('.prog'),mk=$('route').querySelector('.mk');if(!pg)return stopPlay(true);
  const dt=Math.min(.05,(now-RP.last)/1000);RP.last=now;
  if(now<RP.hold){RP.raf=requestAnimationFrame(frame);return}
  const next=RP.sl[RP.idx];
  if(next!==undefined&&RP.L>=next-.01){RP.L=next;showCap(RP.idx);RP.hold=now+(r.stops[RP.idx][5]?3400:1700);RP.idx++}
  else if(next===undefined){RP.L=RP.total;draw1(pg,mk);stopPlay(false);$('rplay').textContent='↺ もう一度';RP.L=0;RP.idx=0;return}
  else RP.L=Math.min(next,RP.L+RP.total/26*dt);
  draw1(pg,mk);RP.raf=requestAnimationFrame(frame);
}
function draw1(pg,mk){pg.setAttribute('stroke-dasharray',`${RP.L.toFixed(1)} ${(RP.total+10).toFixed(1)}`);const p=pg.getPointAtLength(RP.L);mk.setAttribute('cx',p.x.toFixed(1));mk.setAttribute('cy',p.y.toFixed(1));apply()}
function showCap(i){const r=D.eras[cur].route,[n,,,d,tx,st]=r.stops[i];
  cap.innerHTML=`<b>${i+1}. ${esc(n)}</b><span>${esc(d)}</span><p>${esc(tx)}</p>${st?`<p class="story"><em>${esc(r.tag||'西遊記')}</em>${esc(st)}</p>`:''}`;cap.hidden=false;hilite(i)}
function togglePlay(){
  if(RP.on)return stopPlay(false);
  setPlay(false);const rg=$('route');if(!rg.querySelector('.prog'))return;
  if(!RP.sl.length)measure();
  if(RP.L===0&&RP.idx===0){cap.hidden=true}
  rg.classList.add('playing');RP.on=true;RP.last=performance.now();RP.hold=0;$('rplay').textContent='❚❚ 一時停止';RP.raf=requestAnimationFrame(frame);
}
function go(i){i=Math.max(0,Math.min(D.eras.length-1,i));if(i!==cur)draw(i)}
function setPlay(on){
  clearInterval(timer);timer=0;$('play').textContent=on?'❚❚ 停止':'▶ 再生';
  if(on){if(cur===D.eras.length-1)go(0);timer=setInterval(()=>{if(cur>=D.eras.length-1)return setPlay(false);go(cur+1)},3200)}
}
strip();
$('strip').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b){setPlay(false);go(+b.dataset.i)}});
$('prev').onclick=()=>{setPlay(false);go(cur-1)};$('next').onclick=()=>{setPlay(false);go(cur+1)};
$('play').onclick=()=>setPlay(!timer);
const tog=(id,fn)=>{const b=$(id);b.onclick=()=>{const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',on);fn(on);try{localStorage.setItem('cmap-'+id,on?'1':'0')}catch(e){}}};
tog('tGhost',on=>$('ghost').style.display=on?'':'none');
tog('tModern',on=>$('modern').style.display=on?'':'none');
for(const id of['tGhost','tModern']){try{const v=localStorage.getItem('cmap-'+id);if(v!==null&&(v==='1')!==($(id).getAttribute('aria-pressed')==='true'))$(id).click()}catch(e){}}
addEventListener('keydown',ev=>{if(ev.target.closest('input,textarea'))return;
  if(ev.key==='ArrowRight'){setPlay(false);go(cur+1);ev.preventDefault()}else if(ev.key==='ArrowLeft'){setPlay(false);go(cur-1);ev.preventDefault()}else if(ev.key===' '&&!ev.target.closest('button')){setPlay(!timer);ev.preventDefault()}});
const fromHash=()=>{const i=D.eras.findIndex(e=>e.id===location.hash.slice(1));return i<0?0:i};
addEventListener('hashchange',()=>go(fromHash()));
const ro=new ResizeObserver(()=>{if(layer){vb=fit(layer);apply()}});ro.observe(svg);
new MutationObserver(()=>{if(cur>=0){const i=cur;cur=-1;layer&&layer.remove();layer=null;draw(i)}}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
const ppl=D.eras.map((e,i)=>e.route?[i,e]:null).filter(Boolean);
$('people').innerHTML=ppl.length?'<span>人物の足取り</span>'+ppl.map(([i,e])=>`<button data-i="${i}">${esc(e.route.who)}<small>${esc(e.name)}・${esc(e.at)}</small></button>`).join(''):'';
$('people').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;setPlay(false);routeOn=true;$('tRoute').setAttribute('aria-pressed','true');const i=+b.dataset.i;if(i===cur){drawRoute(D.eras[i]);zoomTo(layer)}else go(i)});
$('tRoute').onclick=()=>{stopPlay(true);routeOn=!routeOn;$('tRoute').setAttribute('aria-pressed',routeOn);drawRoute(D.eras[cur]);zoomTo(layer)};
$('stops').addEventListener('click',ev=>{if(ev.target.closest('#rplay'))togglePlay()});
$('stops').addEventListener('pointerover',ev=>{if(RP.on)return;const li=ev.target.closest('li');if(li)hilite(+li.dataset.i)});
$('stops').addEventListener('pointerleave',()=>{if(!RP.on&&cap.hidden)hilite(-1)});
$('stops').addEventListener('focusin',ev=>{const li=ev.target.closest('li');if(li)hilite(+li.dataset.i)});
$('route').addEventListener('click',ev=>{const g=ev.target.closest('.st');if(!g)return;const i=+g.dataset.i;hilite(i);const li=$('stops').querySelector(`li[data-i="${i}"]`);if(li)li.scrollIntoView({block:'nearest',behavior:'smooth'})});
draw(fromHash());
}
