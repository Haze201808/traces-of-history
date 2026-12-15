{
const D=JSON.parse(document.getElementById('data').textContent);
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg',svg=$('map');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const el=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e};
const dark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches};
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const col=p=>dark()?p.cd:p.c;
// 明るい色(ダークモードの金色など)の上は、白でなく墨色の文字にする
const fg=p=>{const h=col(p),v=[1,3,5].map(k=>parseInt(h.substr(k,2),16)/255);return .2126*v[0]+.7152*v[1]+.0722*v[2]>.55?'#1f1b16':'#fff'};
svg.setAttribute('viewBox',`0 0 ${D.W} ${D.H}`);
$('others').setAttribute('d',D.others);$('grat').setAttribute('d',D.grat);
const HANP=new Set(D.han.map(h=>h[3]).filter(Boolean));
for(const p of D.prefs){const e=el('path',{d:p.d,class:'pref'+(HANP.has(p.n)?' han':'')});const t=el('title',{});t.textContent=p.n;e.append(t);$('prefs').append(e)}
const LB=$('labels');
for(const[n,x,y]of D.han)LB.append(Object.assign(el('text',{x,y,class:'hanl','text-anchor':'middle','data-s':'.95'}),{textContent:n}));
for(const[n,x,y]of D.labels)LB.append(Object.assign(el('text',{x,y,class:'geo','text-anchor':'middle','data-s':'1.05'}),{textContent:n}));
let mode='p',sel=0,vb=[0,0,D.W,D.H],anim=0,hi=-1,year=1866,ytimer=0;
// 経路の点列(経由点を含む)と、各地点の位置
function pathOf(p){
  const segs=[];let cur=null;const pts=[];const stopAt=[];
  p.stops.forEach((s,i)=>{
    if(i===0){pts.push(s.p);stopAt.push(0);return}
    const seg=[pts[pts.length-1],...s.via,s.p];
    segs.push([s.m,seg]);for(const q of s.via)pts.push(q);pts.push(s.p);stopAt.push(pts.length-1)});
  if(p.kind==='coast'){const bb=p.stops.map(s=>s.p);for(const s of p.stops)for(const[,q]of s.cl||[])bb.push(...q);return{segs:[],pts:bb,stopAt,coast:true}}
  return{segs,pts,stopAt};
}
// 海岸線の人物(伊能忠敬): 地点ごとに測った海岸線を描く。内陸の往復は描かない
const isCoast=i=>D.people[i].kind==='coast';
function cumOf(q){const c=[0];for(let k=1;k<q.length;k++)c.push(c[k-1]+Math.hypot(q[k][0]-q[k-1][0],q[k][1]-q[k-1][1]));return c}
function cut(q,c,t){if(t>=c[c.length-1])return q;const o=[q[0]];let k=1;for(;k<q.length&&c[k]<=t;k++)o.push(q[k]);if(k<q.length){const f=(t-c[k-1])/(c[k]-c[k-1]||1);o.push([q[k-1][0]+(q[k][0]-q[k-1][0])*f,q[k-1][1]+(q[k][1]-q[k-1][1])*f])}return o}
const PATHS=D.people.map(pathOf);
const GROUPS=[['baku','幕末・明治'],['edo','江戸の旅人']];
function renderWho(){$('who').innerHTML=GROUPS.map(([g,label])=>{const ps=D.people.map((p,i)=>[p,i]).filter(([p])=>p.group===g);if(!ps.length)return'';
  return`<div class="wg"><span>${esc(label)}</span>${ps.map(([p,i])=>`<button data-i="${i}" aria-pressed="${i===sel}"><i style="background:${col(p)}"></i>${esc(p.n)}</button>`).join('')}</div>`}).join('')}
const dstr=a=>'M'+a.map(q=>q.join(',')).join('L');
renderWho();
// --- 人物モード ---
function drawPerson(){
  const p=D.people[sel],P=PATHS[sel],rg=$('route');rg.innerHTML='';rg.classList.remove('playing');
  rg.classList.remove('done');
  for(const[m,seg]of P.segs){const d=dstr(seg);rg.append(el('path',{d,class:'halo'}));rg.append(el('path',{d,class:'rl','data-m':m,stroke:col(p)}))}
  if(P.coast){p.stops.forEach((s,i)=>{for(const[m,q]of s.cl||[]){const d=dstr(q);rg.append(el('path',{d,class:'halo cl','data-i':i}));rg.append(el('path',{d,class:'rl cl','data-m':m,'data-i':i,stroke:col(p)}))}});
    rg.append(el('g',{class:'rvg',style:`color:${col(p)}`}))}
  else rg.append(el('path',{d:dstr(P.pts),class:'prog','stroke-dasharray':'0 99999'}));
  p.stops.forEach((s,i)=>{
    const dup=p.stops.slice(0,i).filter(t=>Math.hypot(t.p[0]-s.p[0],t.p[1]-s.p[1])<3).length;
    const g=el('g',{class:'st','data-i':i,'data-x':s.p[0],'data-y':s.p[1],'data-dup':dup,transform:`translate(${s.p[0]},${s.p[1]})`});
    g.append(el('circle',{cx:0,cy:0,fill:col(p)}));g.append(Object.assign(el('text',{'text-anchor':'middle',style:`fill:${fg(p)}`}),{textContent:i+1}));
    const t=el('title',{});t.textContent=`${i+1}. ${s.n}(${s.d})`;g.append(t);rg.append(g)});
  rg.append(el('circle',{class:'mk',r:0}));
  $('pname').innerHTML=`${esc(p.n)}<small>${esc(p.yomi)}</small>`;$('plife').textContent=p.life;$('pintro').textContent=p.intro;$('pnote').textContent=p.note||'';$('pnote').hidden=!p.note;
  $('pplay').style.background=col(p);$('pplay').style.color=fg(p);$('cap').classList.toggle('cc',!!P.coast);$('pplay').textContent='▶ 足跡を再生';
  $('stops').innerHTML=p.stops.map((s,i)=>`<li data-i="${i}" tabindex="0"><span class="no" style="background:${col(p)};color:${fg(p)}">${i+1}</span><div><b>${esc(s.n)}</b><span class="d">${esc(s.d)}</span><p>${esc(s.t)}</p>${s.h?`<p class="hk"><em>句</em>${esc(s.h)}</p>`:''}</div></li>`).join('');
  for(const b of $('who').querySelectorAll('button'))b.setAttribute('aria-pressed',+b.dataset.i===sel);
  $('cap').hidden=true;hi=-1;
  zoomTo(bboxOf(P.pts,1.25,300));
}
function bboxOf(pts,pad,minW){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const[x,y]of pts){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)}
  const fr=svg.getBoundingClientRect(),ar=fr.width/fr.height||1;
  let w=Math.max((x1-x0)*pad,minW),h=Math.max((y1-y0)*pad,w/ar);w=Math.max(w,h*ar);h=w/ar;
  let x=(x0+x1)/2-w/2,y=(y0+y1)/2-h/2;
  if(w<D.W)x=Math.min(Math.max(x,0),D.W-w);else x=(D.W-w)/2;
  if(h<D.H)y=Math.min(Math.max(y,0),D.H-h);else y=(D.H-h)/2;
  return[x,y,w,h];
}
let target=null;
function zoomTo(to){target=to;const from=vb.slice(),t0=performance.now(),dur=RM?0:850;cancelAnimationFrame(anim);
  const step=now=>{let k=dur?Math.min(1,(now-t0)/dur):1;k=k<.5?2*k*k:1-(-2*k+2)**2/2;vb=from.map((v,j)=>v+(to[j]-v)*k);apply();if(k<1)anim=requestAnimationFrame(step)};anim=requestAnimationFrame(step)}
function apply(){
  svg.setAttribute('viewBox',vb.map(v=>v.toFixed(1)).join(' '));
  const u=vb[2]/(svg.clientWidth||1000),base=svg.clientWidth<520?12:13.5;
  for(const t of svg.querySelectorAll('#labels text,#people text')){t.setAttribute('font-size',(+t.dataset.s*base*u).toFixed(2));t.setAttribute('stroke-width',(3*u).toFixed(2))}
  layoutPeople(u);
  const rg=$('route');
  for(const p of rg.querySelectorAll('.halo'))p.setAttribute('stroke-width',((p.classList.contains('cl')?(+p.dataset.i===hi?6.5:4.5):6)*u).toFixed(2));
  const dash=m=>m==='sea'||m==='dash'?`${(6*u).toFixed(2)} ${(5*u).toFixed(2)}`:'none';
  for(const p of rg.querySelectorAll('.rl')){const w=p.classList.contains('cl')?(p.dataset.m==='move'?1.6:+p.dataset.i===hi?3.6:2.2):2.8;p.setAttribute('stroke-width',(w*u).toFixed(2));p.setAttribute('stroke-dasharray',dash(p.dataset.m))}
  for(const p of rg.querySelectorAll('.rv')){p.setAttribute('stroke-width',((rg.classList.contains('done')?3.2:2.6)*u).toFixed(2));p.setAttribute('stroke-dasharray',dash(p.dataset.m))}
  const pg=rg.querySelector('.prog');if(pg)pg.setAttribute('stroke-width',(4*u).toFixed(2));
  const mk=rg.querySelector('.mk');if(mk)mk.setAttribute('r',(RP.L>0?7.5*u:0).toFixed(2)),mk.setAttribute('stroke-width',(2.2*u).toFixed(2));
  for(const g of rg.querySelectorAll('.st')){const o=+g.dataset.dup*13*u,big=+g.dataset.i===hi;g.setAttribute('transform',`translate(${(+g.dataset.x+o).toFixed(1)},${(+g.dataset.y+o).toFixed(1)})`);
    const c=g.querySelector('circle');c.setAttribute('r',((big?12.5:9)*u).toFixed(2));c.setAttribute('stroke-width',(1.8*u).toFixed(2));
    const tx=g.querySelector('text');tx.setAttribute('font-size',((big?13:10.5)*u).toFixed(2));tx.setAttribute('dy',((big?4.5:3.7)*u).toFixed(2))}
  for(const p of $('faint').querySelectorAll('path'))p.setAttribute('stroke-width',(2.2*u).toFixed(2));
}
// 年モード: 近くにいる人物の名前を縦に並べ、藩名・地名や他の名前と重ならない位置を選ぶ
const ovl=(a,b)=>Math.max(0,Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0))*Math.max(0,Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0));
function layoutPeople(u){
  const g=$('people'),cs=[...g.querySelectorAll('circle')],ts=[...g.querySelectorAll('text')],ls=[...g.querySelectorAll('line')];
  const lbs=[...LB.querySelectorAll('text')];for(const t of lbs)t.removeAttribute('opacity');
  if(!cs.length)return;
  const it=cs.map((c,k)=>({c,t:ts[k],l:ls[k],x:+c.dataset.px,y:+c.dataset.py}));
  // 同じ地点の点は少しずらす
  it.forEach((a,k)=>{const n=it.slice(0,k).filter(b=>Math.hypot(a.x-b.x,a.y-b.y)<2).length;a.dx=n*6*u;a.dy=n*4*u;a.px=a.x+a.dx;a.py=a.y+a.dy});
  const groups=[];
  for(const a of it){const gr=groups.find(G=>G.some(b=>Math.hypot(a.x-b.x,a.y-b.y)<26*u));gr?gr.push(a):groups.push([a])}
  // 避けるもの: 藩名・地名(画面上の大きさ)と、人物の点
  const pad=2*u,obs=lbs.map(t=>{const b=t.getBBox();return{t,w:t.classList.contains('hanl')?1:.6,x0:b.x-pad,y0:b.y-pad,x1:b.x+b.width+pad,y1:b.y+b.height+pad}});
  const dots=it.map(a=>({x0:a.px-7*u,y0:a.py-7*u,x1:a.px+7*u,y1:a.py+7*u}));
  const fs=+ts[0].getAttribute('font-size')||13.5*u,lh=16*u,hh=fs*.62,placed=[];
  const V={x0:vb[0],y0:vb[1],x1:vb[0]+vb[2],y1:vb[1]+vb[3]};
  groups.sort((A,B)=>B.length-A.length);
  for(const G of groups){
    G.sort((a,b)=>a.y-b.y);const n=G.length,cy=G.reduce((s,a)=>s+a.py,0)/n;
    for(const a of G){a.c.setAttribute('cx',a.px.toFixed(1));a.c.setAttribute('cy',a.py.toFixed(1));a.c.setAttribute('r',(6.5*u).toFixed(2));a.c.setAttribute('stroke-width',(1.8*u).toFixed(2));a.w=a.t.getComputedTextLength()}
    const gap=(n>1?24:10)*u,xr=Math.max(...G.map(a=>a.px))+gap,xl=Math.min(...G.map(a=>a.px))-gap;
    // 候補: 右か左、上下に少しずつずらす。重なりの面積が最も小さいものを選ぶ(同点なら右・ずらしが小さい方)
    let best=null;
    for(const side of[1,-1])for(const k of[0,-1,1,-2,2,-3,3,-4,4,-5,5,-6,6]){
      const sh=k*lh*.75,bx=G.map((a,j)=>{const ly=(n>1?cy-(n-1)*lh/2+j*lh:a.py)+sh,x0=side>0?xr:xl-a.w;return{x0:x0-u,y0:ly-hh,x1:x0+a.w+u,y1:ly+hh,ly}});
      let cost=Math.abs(k)*.5*u*u+(side<0?.3*u*u:0);
      for(const b of bx){
        for(const o of obs)cost+=ovl(b,o)*o.w;
        for(const o of placed)cost+=ovl(b,o)*3;
        for(const o of dots)cost+=ovl(b,o)*2;
        const inV=ovl(b,V),area=(b.x1-b.x0)*(b.y1-b.y0);cost+=(area-inV)*4}
      if(!best||cost<best.cost-1e-6)best={cost,side,k,bx}}
    const lead=n>1||best.k!==0||best.side<0;
    G.forEach((a,j)=>{const b=best.bx[j];placed.push(b);
      a.t.setAttribute('text-anchor',best.side>0?'start':'end');
      a.t.setAttribute('x',(best.side>0?xr:xl).toFixed(1));a.t.setAttribute('y',(b.ly+.33*fs).toFixed(1));
      if(lead){a.l.setAttribute('x1',a.px.toFixed(1));a.l.setAttribute('y1',a.py.toFixed(1));a.l.setAttribute('x2',(best.side>0?xr-3*u:xl+3*u).toFixed(1));a.l.setAttribute('y2',b.ly.toFixed(1));a.l.setAttribute('stroke-width',(1.2*u).toFixed(2))}
      else a.l.setAttribute('stroke-width','0')})}
  // それでも人物名と重なる藩名・地名は薄くして、人物名を読めるようにする
  for(const o of obs)if(placed.some(b=>ovl(b,o)>0))o.t.setAttribute('opacity','.18');
}
function hilite(i){hi=i;for(const li of $('stops').children)li.classList.toggle('on',+li.dataset.i===i);apply()}
// --- 再生 ---
const RP={on:false,L:0,total:0,sl:[],idx:0,hold:0,last:0,raf:0};
function measure(){const P=PATHS[sel];let acc=0;const cum=[0];for(let k=1;k<P.pts.length;k++){acc+=Math.hypot(P.pts[k][0]-P.pts[k-1][0],P.pts[k][1]-P.pts[k-1][1]);cum.push(acc)}RP.total=acc;RP.sl=P.stopAt.map(k=>cum[k])}
function stopPlay(reset){cancelAnimationFrame(RP.raf);RP.on=false;$('pplay').textContent=RP.L>0&&!reset?'▶ 続きから再生':'▶ 足跡を再生';if(reset){RP.L=0;RP.idx=0;RP.cs=-1;$('route').classList.remove('playing','done');const g=$('route').querySelector('.rvg');if(g)g.innerHTML='';$('cap').hidden=true}}
// 海岸線の再生: 地点に着いたら説明を出し、その回に測った海岸線を順に描き足す。最後の地点で全体を強調する
function measureCoast(){const p=D.people[sel],g=$('route').querySelector('.rvg');g.innerHTML='';
  RP.seq=p.stops.map((s,i)=>{let acc=0;const pc=(s.cl||[]).map(([m,q])=>{const c=cumOf(q),o={m,q,c,a:acc,e:el('path',{class:'rv','data-m':m,stroke:col(p),d:''})};acc+=c[c.length-1];g.append(o.e);return o});return{i,pc,total:acc}});RP.cs=-1;RP.t=0}
function coastFrame(now){
  if(!RP.on)return;const mk=$('route').querySelector('.mk'),rg=$('route');
  const dt=Math.min(.05,(now-RP.last)/1000);RP.last=now;
  if(now<RP.hold){RP.raf=requestAnimationFrame(coastFrame);return}
  if(RP.cs!==RP.idx){// 次の地点へ
    if(RP.idx>=RP.seq.length){RP.on=false;$('pplay').textContent='↺ もう一度';RP.L=0;RP.idx=0;RP.cs=-1;return}
    RP.cs=RP.idx;RP.t=0;const S=RP.seq[RP.idx],s=D.people[sel].stops[RP.idx];showCap(RP.idx);
    mk.setAttribute('cx',s.p[0]);mk.setAttribute('cy',s.p[1]);
    if(RP.idx===RP.seq.length-1)rg.classList.add('done');
    RP.dur=S.total?(RM?0:Math.min(4.5,Math.max(1.6,S.total/320))):0;
    if(!S.total){RP.hold=now+2600;RP.idx++;apply();RP.raf=requestAnimationFrame(coastFrame);return}}
  const S=RP.seq[RP.idx];RP.t=RP.dur?Math.min(S.total,RP.t+S.total/RP.dur*dt):S.total;
  let end=null;for(const o of S.pc){const lt=RP.t-o.a;if(lt<=0)continue;const q=cut(o.q,o.c,lt);o.e.setAttribute('d',dstr(q));end=q[q.length-1]}
  if(end){mk.setAttribute('cx',end[0].toFixed(1));mk.setAttribute('cy',end[1].toFixed(1))}
  if(RP.t>=S.total){RP.hold=now+1500;RP.idx++}
  apply();RP.raf=requestAnimationFrame(coastFrame);
}
function showCap(i){const p=D.people[sel],s=p.stops[i];$('cap').innerHTML=`<b>${i+1}. ${esc(s.n)}</b><span>${esc(s.d)}</span><p>${esc(s.t)}</p>${s.h?`<p class="hk"><em>句</em>${esc(s.h)}</p>`:''}`;$('cap').hidden=false;placeCap(i);hilite(i)}
// 説明の置き場所: 地図の四隅のうち、今の地点・足跡の線・ほかの地点にいちばん重ならない隅を選ぶ(同点なら今の隅のまま)
let capAt='';
function placeCap(i){
  const cap=$('cap'),F=$('fig').getBoundingClientRect(),P=PATHS[sel],p=D.people[sel],to=target||vb;
  const k=Math.min(F.width/to[2],F.height/to[3]),ox=(F.width-to[2]*k)/2,oy=(F.height-to[3]*k)/2;
  const scr=q=>[ox+(q[0]-to[0])*k,oy+(q[1]-to[1])*k];
  // 重さ: 今の地点 40、前後の区間の線 4、ほかの地点 3、そのほかの線 1
  const pts=[],add=(q,w)=>pts.push([...scr(q),w]);
  const line=(a,w)=>{for(let j=1;j<a.length;j++){const d=Math.hypot(a[j][0]-a[j-1][0],a[j][1]-a[j-1][1]),n=Math.max(1,Math.ceil(d*k/6));for(let t=0;t<n;t++)add([a[j-1][0]+(a[j][0]-a[j-1][0])*t/n,a[j-1][1]+(a[j][1]-a[j-1][1])*t/n],w)}};
  if(P.coast)p.stops.forEach((s,j)=>{for(const[,q]of s.cl||[])line(q,j===i?4:1)});
  else P.segs.forEach(([,a],j)=>line(a,j===i-1||j===i?4:1));
  p.stops.forEach((s,j)=>add(s.p,j===i?40:3));
  const pick=()=>{const cw=cap.offsetWidth,ch=cap.offsetHeight,m=10,pad=12;let best=null;
    for(const c of['bl','br','tl','tr']){
      const x0=c[1]==='l'?m:F.width-m-cw,y0=c[0]==='t'?m:F.height-m-ch;
      let cost=c===capAt?0:.5,cur=false;
      for(const[x,y,w]of pts)if(x>x0-pad&&x<x0+cw+pad&&y>y0-pad&&y<y0+ch+pad){cost+=w;if(w===40)cur=true}
      if(!best||cost<best.cost)best={c,cost,cur}}
    return best};
  // どの隅でも今の地点が隠れるとき(狭い画面など)は、見出しだけの小さい表示にする。本文は出来事の一覧で読める
  cap.classList.remove('mini');let best=pick();
  if(best.cur){cap.classList.add('mini');best=pick()}
  capAt=best.c;cap.classList.toggle('cr',capAt[1]==='r');cap.classList.toggle('ct',capAt[0]==='t');
}
function frame(now){
  if(!RP.on)return;const pg=$('route').querySelector('.prog'),mk=$('route').querySelector('.mk');
  const dt=Math.min(.05,(now-RP.last)/1000);RP.last=now;
  if(now<RP.hold){RP.raf=requestAnimationFrame(frame);return}
  const next=RP.sl[RP.idx];
  if(next!==undefined&&RP.L>=next-.01){RP.L=next;showCap(RP.idx);RP.hold=now+(D.people[sel].stops[RP.idx].h?3600:2400);RP.idx++}
  else if(next===undefined){upd(pg,mk);RP.on=false;$('pplay').textContent='↺ もう一度';RP.L=0;RP.idx=0;return}
  else RP.L=Math.min(next,RP.L+Math.max(RP.total/22,60)*dt);
  upd(pg,mk);RP.raf=requestAnimationFrame(frame);
}
function upd(pg,mk){pg.setAttribute('stroke-dasharray',`${RP.L.toFixed(1)} ${(RP.total+10).toFixed(1)}`);const p=pg.getPointAtLength(Math.min(RP.L,pg.getTotalLength()));mk.setAttribute('cx',p.x.toFixed(1));mk.setAttribute('cy',p.y.toFixed(1));apply()}
function togglePlay(){if(RP.on)return stopPlay(false);const co=isCoast(sel);
  if(RP.L===0){if(co){$('route').classList.remove('done');measureCoast();RP.L=1}else measure();RP.idx=0}
  $('route').classList.add('playing');RP.on=true;RP.last=performance.now();RP.hold=0;$('pplay').textContent='❚❚ 一時停止';RP.raf=requestAnimationFrame(co?coastFrame:frame)}
// --- 年モード ---
function where(p,Y){
  const birth=p.stops[0].y,last=p.stops[p.stops.length-1];
  if(Y<Math.floor(birth))return null;
  let s=null,i=-1;p.stops.forEach((t,k)=>{if(t.y<Y+1){s=t;i=k}});
  const dead=Y>p.death;
  return{s,i,dead};
}
function wareki(y){const E=[[1868,'明治'],[1865,'慶応'],[1864,'元治'],[1861,'文久'],[1860,'万延'],[1854,'安政'],[1848,'嘉永']];for(const[s,n]of E)if(y>=s){const k=y-s+1;return`${n}${k===1?'元':k}年`}return''}
function drawYear(){
  year=+$('ys').value;$('yv').textContent=year;
  $('yw').textContent=wareki(year);
  const g=$('people');g.innerHTML='';const fa=$('faint');fa.innerHTML='';const out=[];
  D.people.forEach((p,i)=>{
    if(p.group!=='baku')return;
    const w=where(p,year);if(!w)return;
    // その年までの足跡を薄く
    const P=PATHS[i],k=P.stopAt[w.i];if(!w.dead)fa.append(el('path',{d:dstr(P.pts.slice(0,k+1)),fill:'none',stroke:col(p),'stroke-opacity':.35,'stroke-linecap':'round','stroke-linejoin':'round'}));
    out.push(`<div class="ev${w.dead?' gone':''}"><i style="background:${col(p)}"></i><div><b>${esc(p.n)}</b><span class="pl2">${esc(w.dead?'すでに亡くなっている':w.s.n+'(' +w.s.d+')')}</span>${w.dead?'':`<p>${esc(w.s.t)}</p>`}</div></div>`);
    if(w.dead)return;
    const c=el('circle',{cx:w.s.p[0],cy:w.s.p[1],fill:col(p),stroke:'var(--card)','data-px':w.s.p[0],'data-py':w.s.p[1]});
    const tx=Object.assign(el('text',{class:'pl','data-s':'1',fill:col(p)}),{textContent:p.n});
    const ln=el('line',{stroke:col(p),'stroke-opacity':.6});
    g.append(ln,c,tx);
  });
  $('evs').innerHTML=out.join('')||'<p>この年に登場する人物はいない。</p>';
  apply();
}
function setYPlay(on){clearInterval(ytimer);ytimer=0;$('yplay').textContent=on?'❚❚':'▶';
  if(on){if(+$('ys').value>=+$('ys').max)$('ys').value=1853;drawYear();ytimer=setInterval(()=>{const v=+$('ys').value;if(v>=+$('ys').max)return setYPlay(false);$('ys').value=v+1;drawYear()},1600)}}
// --- 切り替え ---
function setMode(m){
  mode=m;stopPlay(true);setYPlay(false);
  $('mP').setAttribute('aria-pressed',m==='p');$('mY').setAttribute('aria-pressed',m==='y');
  $('personBox').hidden=m!=='p';$('yearBox').hidden=m!=='y';$('who').hidden=m!=='p';
  $('route').innerHTML='';$('people').innerHTML='';$('faint').innerHTML='';$('cap').hidden=true;
  if(m==='p'){drawPerson();setHash(D.people[sel].id)}else{zoomTo([0,0,D.W,D.H]);requestAnimationFrame(()=>{zoomTo(bboxOf([[D.jbox[0],D.jbox[1]],[D.jbox[0]+D.jbox[2],D.jbox[1]+D.jbox[3]]],1.02,0));drawYear()});setHash('year')}
}
function setHash(h){if(location.hash.slice(1)!==h)history.replaceState(null,'','#'+h)}
$('who').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;stopPlay(true);sel=+b.dataset.i;drawPerson();setHash(D.people[sel].id)});
$('pplay').onclick=togglePlay;
$('stops').addEventListener('pointerover',ev=>{if(RP.on)return;const li=ev.target.closest('li');if(li)hilite(+li.dataset.i)});
$('stops').addEventListener('focusin',ev=>{const li=ev.target.closest('li');if(li)hilite(+li.dataset.i)});
$('stops').addEventListener('pointerleave',()=>{if(!RP.on&&$('cap').hidden)hilite(-1)});
$('route').addEventListener('click',ev=>{const g=ev.target.closest('.st');if(!g||RP.on)return;const i=+g.dataset.i;showCap(i)});
$('mP').onclick=()=>setMode('p');$('mY').onclick=()=>setMode('y');
$('ys').addEventListener('input',()=>{setYPlay(false);drawYear()});$('yplay').onclick=()=>setYPlay(!ytimer);
function fromHash(){const h=location.hash.slice(1);if(h==='year')return setMode('y');const i=D.people.findIndex(p=>p.id===h);if(i>=0)sel=i;setMode('p')}
addEventListener('hashchange',fromHash);
const ro=new ResizeObserver(()=>{if(target){vb=mode==='p'?bboxOf(PATHS[sel].pts,1.25,300):bboxOf([[D.jbox[0],D.jbox[1]],[D.jbox[0]+D.jbox[2],D.jbox[1]+D.jbox[3]]],1.02,0);apply()}});ro.observe(svg);
new MutationObserver(()=>{const m=mode;renderWho();setMode(m)}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
fromHash();
}
