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
// 時代の切り替え(時代順に江戸を左)。押した時代の人物ボタンだけを出し、開いている時代をもう一度押すと畳む
const GROUPS=[['edo','江戸'],['baku','幕末・明治']];
let wgrp=null; // null=選んでいる人物の時代を開く、''=畳む、ほか=その時代を開く
const openGroup=()=>wgrp===null?D.people[sel].group:wgrp;
// 人物ボタンは没年(組織は解散)の早い順。同じ年は最後の地点の時期、その次は元の並び
const DK=p=>{const ls=p.stops.filter(s=>s.m!=='dash'),l=ls[ls.length-1];return p.death+(Math.floor(l.y)===p.death?l.y-p.death:.5)};
const byDeath=(a,b)=>DK(D.people[a])-DK(D.people[b])||a-b;
function renderWho(){const og=openGroup();
  $('who').innerHTML=`<div class="seg wtab" role="group" aria-label="時代">${GROUPS.map(([g,label])=>`<button data-g="${g}" aria-pressed="${g===og}" aria-expanded="${g===og}">${esc(label)}<small>${D.people.filter(p=>p.group===g).length}</small></button>`).join('')}</div>`+
  GROUPS.filter(([g])=>g===og).map(([g,label])=>{const ps=D.people.map((p,i)=>[p,i]).filter(([p])=>p.group===g).sort((a,b)=>byDeath(a[1],b[1]));if(!ps.length)return'';
  return`<div class="wg" aria-label="${esc(label)}">${ps.map(([p,i])=>`<button data-i="${i}" aria-pressed="${i===sel}"><i style="background:${col(p)}"></i>${esc(p.n)}</button>`).join('')}</div>`}).join('')}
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
  for(const b of $('who').querySelectorAll('.wg button'))b.setAttribute('aria-pressed',+b.dataset.i===sel);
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
  for(const t of svg.querySelectorAll('#labels text,#people text,#evg text')){t.setAttribute('font-size',(+t.dataset.s*base*u).toFixed(2));t.setAttribute('stroke-width',(3*u).toFixed(2))}
  applyMulti(u);layoutPeople(u);
  const rg=$('route');
  for(const p of rg.querySelectorAll('.halo'))p.setAttribute('stroke-width',((p.classList.contains('cl')?(+p.dataset.i===hi?6.5:4.5):6)*u).toFixed(2));
  const dash=m=>m==='sea'||m==='dash'?`${(6*u).toFixed(2)} ${(5*u).toFixed(2)}`:'none';
  for(const p of rg.querySelectorAll('.rl')){const w=p.classList.contains('cl')?(p.dataset.m==='move'?1.6:+p.dataset.i===hi?3.6:2.2):p.dataset.m==='dash'?1.6:2.8;p.setAttribute('stroke-width',(w*u).toFixed(2));p.setAttribute('stroke-dasharray',dash(p.dataset.m))}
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
  const g=$('people'),cs=[...g.querySelectorAll('.pm')],ts=[...g.querySelectorAll('text')],ls=[...g.querySelectorAll('line')];
  const lbs=[...LB.querySelectorAll('text'),...$('evg').querySelectorAll('text')];for(const t of lbs)t.removeAttribute('opacity');
  if(!cs.length)return;
  const it=cs.map((c,k)=>({c,t:ts[k],l:ls[k],x:+c.dataset.px,y:+c.dataset.py}));
  // 同じ地点の点は少しずらす
  it.forEach((a,k)=>{const n=it.slice(0,k).filter(b=>Math.hypot(a.x-b.x,a.y-b.y)<2).length;a.dx=n*6*u;a.dy=n*4*u;a.px=a.x+a.dx;a.py=a.y+a.dy});
  const groups=[];
  for(const a of it){const gr=groups.find(G=>G.some(b=>Math.hypot(a.x-b.x,a.y-b.y)<26*u));gr?gr.push(a):groups.push([a])}
  // 避けるもの: 藩名・地名(画面上の大きさ)と、人物の点
  const pad=2*u,obs=lbs.map(t=>{const b=t.getBBox();return{t,w:t.classList.contains('evl')?2:t.classList.contains('hanl')?1:.6,x0:b.x-pad,y0:b.y-pad,x1:b.x+b.width+pad,y1:b.y+b.height+pad}});
  const dots=it.map(a=>({x0:a.px-7*u,y0:a.py-7*u,x1:a.px+7*u,y1:a.py+7*u}));
  const fs=+ts[0].getAttribute('font-size')||13.5*u,lh=16*u,hh=fs*.62,placed=[];
  const V={x0:vb[0],y0:vb[1],x1:vb[0]+vb[2],y1:vb[1]+vb[3]};
  groups.sort((A,B)=>B.length-A.length);
  for(const G of groups){
    G.sort((a,b)=>a.y-b.y);const n=G.length,cy=G.reduce((s,a)=>s+a.py,0)/n;
    for(const a of G){if(a.c.tagName==='path'){a.c.setAttribute('d',shapeD(+a.c.dataset.sh,a.px,a.py,6.5*u));a.c.setAttribute('stroke-width',((a.c.dataset.ho==='1'?2.6:1.6)*u).toFixed(2))}
      else{a.c.setAttribute('cx',a.px.toFixed(1));a.c.setAttribute('cy',a.py.toFixed(1));a.c.setAttribute('r',(6.5*u).toFixed(2));a.c.setAttribute('stroke-width',(1.8*u).toFixed(2))}a.w=a.t.getComputedTextLength()}
    const gap=(n>1?24:10)*u,xr0=Math.max(...G.map(a=>a.px))+gap,xl0=Math.min(...G.map(a=>a.px))-gap;
    // 点が表示範囲の外(地図外の地点など)にあるときも、名前は表示範囲の内側に寄せて切れないようにする
    const xr=Math.max(xr0,V.x0+4*u),xl=Math.min(xl0,V.x1-4*u),moved=xr!==xr0||xl!==xl0;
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
    const lead=n>1||best.k!==0||best.side<0||moved;
    G.forEach((a,j)=>{const b=best.bx[j];placed.push(b);
      a.t.setAttribute('text-anchor',best.side>0?'start':'end');
      a.t.setAttribute('x',(best.side>0?xr:xl).toFixed(1));a.t.setAttribute('y',(b.ly+.33*fs).toFixed(1));
      if(lead){a.l.setAttribute('x1',a.px.toFixed(1));a.l.setAttribute('y1',a.py.toFixed(1));a.l.setAttribute('x2',(best.side>0?xr-3*u:xl+3*u).toFixed(1));a.l.setAttribute('y2',b.ly.toFixed(1));a.l.setAttribute('stroke-width',(1.2*u).toFixed(2))}
      else a.l.setAttribute('stroke-width','0')})}
  // それでも人物名と重なる藩名・地名は薄くして、人物名を読めるようにする
  for(const o of obs)if(!o.t.classList.contains('evl')&&placed.some(b=>ovl(b,o)>0))o.t.setAttribute('opacity','.18');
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
function wareki(y){const E=[[1926,'昭和'],[1912,'大正'],[1868,'明治'],[1865,'慶応'],[1864,'元治'],[1861,'文久'],[1860,'万延'],[1854,'安政'],[1848,'嘉永'],[1844,'弘化'],[1830,'天保'],[1818,'文政'],[1804,'文化'],[1801,'享和'],[1789,'寛政'],[1781,'天明'],[1772,'安永'],[1764,'明和'],[1751,'宝暦'],[1748,'寛延'],[1744,'延享'],[1741,'寛保'],[1736,'元文'],[1716,'享保'],[1711,'正徳'],[1704,'宝永'],[1688,'元禄'],[1684,'貞享'],[1681,'天和'],[1673,'延宝'],[1661,'寛文'],[1658,'万治'],[1655,'明暦'],[1652,'承応'],[1648,'慶安'],[1644,'正保'],[1624,'寛永'],[1615,'元和'],[1596,'慶長'],[1592,'文禄'],[1573,'天正'],[1570,'元亀']];for(const[s,n]of E)if(y>=s){if(!n)return'';const k=y-s+1;return`${n}${k===1?'元':k}年`}return''}
// 「年で見る」のこま: 1853〜1915年(永倉新八・斎藤一の没年)は1年ずつ、その後は幕末・明治の誰かがどこかに着くか亡くなる年だけ(1929サトウ、1931渋沢)
const YF=(()=>{const key=new Set(),ps=D.people.filter(p=>p.group==='baku');
  for(const p of ps){for(const s of p.stops)if(s.m!=='dash')key.add(Math.floor(s.y));key.add(p.death)}
  const end=Math.max(...ps.map(p=>p.death)),f=[];for(let Y=1853;Y<=end;Y++)if(Y<=1915||key.has(Y))f.push(Y);return f})();
$('ys').min=0;$('ys').max=YF.length-1;$('ys').value=Math.max(0,YF.indexOf(year));
// 一覧の並び: 生きている人は亡くなる(解散する)時期が近い順に上から、亡くなった人はその下に、亡くなったのが最近の順
function byLife(rows){const ord=r=>r.st==='live'?0:r.st==='unborn'?1:2;
  return rows.sort((a,b)=>ord(a)-ord(b)||(a.st==='dead'?deadAt(b.p)-deadAt(a.p):deadAt(a.p)-deadAt(b.p))||a.i-b.i).map(r=>r.h)}
function drawYear(){
  year=YF[+$('ys').value]??YF[0];$('yv').textContent=year;
  $('yw').textContent=wareki(year);
  const g=$('people');g.innerHTML='';const fa=$('faint');fa.innerHTML='';const out=[];
  D.people.forEach((p,i)=>{
    if(p.group!=='baku')return;
    const w=where(p,year);if(!w)return;
    // その年までの足跡を薄く
    const cc=pcol(p,year+.5),sx=stanceChip(p,year+.5);
    const P=PATHS[i],k=P.stopAt[w.i];if(!w.dead)fa.append(el('path',{d:dstr(P.pts.slice(0,k+1)),fill:'none',stroke:cc,'stroke-opacity':.35,'stroke-linecap':'round','stroke-linejoin':'round'}));
    out.push({p,i,st:w.dead?'dead':'live',h:`<div class="ev${w.dead?' gone':''}">${chip(p,cc,year+.5)}<div><b>${esc(p.n)}</b><span class="pl2">${esc(w.dead?gone(p):w.s.n+'(' +w.s.d+')')}</span>${w.dead?'':sx}${w.dead?'':`<p>${esc(w.s.t)}</p>`}</div></div>`});
    if(w.dead)return;
    const c=marker(p,cc,w.s.p[0],w.s.p[1],false,year+.5);
    const tx=Object.assign(el('text',{class:'pl','data-s':'1',fill:cc}),{textContent:p.ln||p.n});
    const ln=el('line',{stroke:cc,'stroke-opacity':.6});
    g.append(ln,c,tx);
  });
  $('evs').innerHTML=byLife(out).join('')||'<p>この年に登場する人物はいない。</p>';renderLegend();
  apply();
}
function setYPlay(on){clearInterval(ytimer);ytimer=0;$('yplay').textContent=on?'❚❚':'▶';
  if(on){if(+$('ys').value>=+$('ys').max)$('ys').value=0;drawYear();ytimer=setInterval(()=>{const v=+$('ys').value;if(v>=+$('ys').max)return setYPlay(false);$('ys').value=v+1;drawYear()},1600)}}
// --- 色分け(出身藩/立場ごと/人物ごと) ---
// 出身藩は通称でまとめた記号(p.hk)。色は D.hans(meta.py の HANS)。同じ藩の人物は点の形(丸・四角・三角…)で見分ける
const HK=Object.fromEntries(D.hans.map(([k,n,c,cd])=>[k,{n,c,cd}]));
const hcol=k=>dark()?(HK[k]||HK.other).cd:(HK[k]||HK.other).c;
{const cnt={};for(const p of D.people)if(p.group==='baku'||p.hk){const k=HK[p.hk]?p.hk:'other';p.sh=cnt[k]=(cnt[k]??-1)+1}}
// 形の番号 n: 0丸 1四角 2三角 3菱形 4逆三角 5六角形 6五角形 7星。8人目からは同じ順で中抜きにする
function shapeD(n,x,y,r){const k=n%8,f=v=>v.toFixed(2);
  if(k===0)return`M${f(x-r)},${f(y)}a${f(r)},${f(r)} 0 1,0 ${f(2*r)},0a${f(r)},${f(r)} 0 1,0 ${f(-2*r)},0Z`;
  const poly=(m,R,a0,R2)=>{let d='';const M=R2?m*2:m;for(let j=0;j<M;j++){const a=a0+j*2*Math.PI/M,q=R2&&j%2?R2:R;d+=(j?'L':'M')+f(x+q*Math.cos(a))+','+f(y+q*Math.sin(a))}return d+'Z'};
  return k===1?poly(4,r*1.22,Math.PI/4):k===2?poly(3,r*1.5,-Math.PI/2):k===3?poly(4,r*1.32,0):k===4?poly(3,r*1.5,Math.PI/2):k===5?poly(6,r*1.12,0):k===6?poly(5,r*1.18,-Math.PI/2):poly(5,r*1.55,-Math.PI/2,r*.68)}
const hollow=p=>(p.sh||0)>=8;
const useShape=()=>colorBy!=='p';
// 立場は年ごとの値(p.pos = [[年, 記号], ...])。その年から次の値の前の年まで続く。分類は大まかで、解釈を含む
const ST=Object.fromEntries(D.stances.map(([k,n,c,cd])=>[k,{n,c,cd}]));
const stanceAt=(p,T)=>{let k=null;for(const[y,s]of p.pos||[])if(T>=y)k=s;return k};
const scol=k=>dark()?ST[k].cd:ST[k].c;
let colorBy='h';
// 立場が空の時期(最初の値の年より前、外国人、政治で動いていない人)は「分類しない」とし、色を付けずに中抜きで描く
const NOST=()=>dark()?'#8f897c':'#9a9284';
const nost=(p,T)=>colorBy==='s'&&T!=null&&!stanceAt(p,T);
const pcol=(p,T)=>colorBy==='s'?(stanceAt(p,T)?scol(stanceAt(p,T)):NOST()):colorBy==='h'?hcol(p.hk):col(p);
// 地図の点: 人物ごとの色分けでは丸、それ以外は藩の中の順番で決まる形。位置と大きさは layoutPeople が決める
function marker(p,cc,x,y,unc,T){const ho=(hollow(p)&&useShape())||nost(p,T);const a={fill:ho?'var(--card)':cc,stroke:ho?cc:'var(--card)','data-px':x,'data-py':y,class:'pm'+(unc?' unc':'')};
  if(!useShape())return el('circle',{cx:x,cy:y,...a});return el('path',{...a,'data-sh':p.sh||0,'data-ho':ho?1:0})}
// 一覧・人物ボタンの小さな印(地図の点と同じ形と色)
function chip(p,cc,T){const ho=hollow(p)||nost(p,T);if(!useShape())return`<i style="background:${cc}"></i>`;
  return`<svg class="shp" viewBox="-8 -8 16 16" aria-hidden="true"><path d="${shapeD(p.sh||0,0,0,5)}" fill="${ho?'none':cc}" stroke="${cc}" stroke-width="${ho?1.8:0}"/></svg>`}
function stanceChip(p,T){const k=stanceAt(p,T);if(!k)return'';return`<em class="sx" style="color:${scol(k)}">${esc(ST[k].n)}</em>`}
function renderLegend(){const L=$('leg');L.hidden=colorBy==='p';
  if(colorBy==='s')L.innerHTML=D.stances.map(([k,n])=>`<span><i style="background:${scol(k)}"></i>${esc(n)}</span>`).join('')+`<span><i class="no" style="border-color:${NOST()}"></i>分類しない</span>`;
  // 出身藩: 今見ている人物(年で見るは全員、同時に見るは選んだ人物)の藩だけを並べる
  else if(colorBy==='h'){const on=new Set((mode==='m'?[...msel]:BAKU).map(i=>HK[D.people[i].hk]?D.people[i].hk:'other'));
    L.innerHTML=D.hans.filter(([k])=>on.has(k)).map(([k,n])=>`<span><i style="background:${hcol(k)}"></i>${esc(n)}</span>`).join('')+'<span class="lh">同じ藩の人物は点の形で見分ける</span>'}}
function setColorBy(v){colorBy=v;for(const b of $('colorBox').querySelectorAll('button'))b.setAttribute('aria-pressed',b.dataset.c===v);
  if(mode==='y')drawYear();else if(mode==='m'){renderMulti();drawMulti()}renderLegend()}
// --- 同時に見る(幕末は月送り、箱館戦争の後は年送り) ---
// 地点の時期 y は年の小数(新暦)。q は日付の精度: d=日、m=月、省略=年まで、r=幅(y1〜y2)
// 地点の間の移動は、着いた時期の直前に、道のりに応じた短い期間(江戸〜京都でおよそ半月)で動かす
// 移動の時期が年までしか分からない区間と、着いてから1年以上たって所在がはっきりしない時期は、点線・薄い点で示す
const ARR=s=>s.y1??s.y,sure=s=>s.q==='d'||s.q==='m';
// 組織(新選組など)は「亡くなった」でなく「解散した」と書く
const gone=p=>p.org?'すでに解散している':'すでに亡くなっている';
const BAKU=D.people.map((p,i)=>i).filter(i=>D.people[i].group==='baku');
function timeline(p){const st=p.stops,tl=[{x:st[0].p[0],y:st[0].p[1],t:ARR(st[0]),i:0,u:0,m:''}];
  for(let j=1;j<st.length;j++){const s=st[j],a=st[j-1],poly=[a.p,...s.via,s.p],c=cumOf(poly),L=c[c.length-1],arr=ARR(s),prev=tl[tl.length-1].t;
    const dur=Math.max(.004,Math.min((arr-prev)*.5,L/4000+.015)),dep=arr-dur,u=sure(s)?0:1;
    tl.push({x:a.p[0],y:a.p[1],t:dep,i:j-1,u:0,m:''});
    for(let k=1;k<poly.length;k++)tl.push({x:poly[k][0],y:poly[k][1],t:dep+dur*(L?c[k]/L:1),i:k===poly.length-1?j:j-1,u,m:s.m})}
  return tl}
const TLS=D.people.map(p=>p.kind!=='coast'?timeline(p):null);
const canMulti=i=>i>=0&&!!TLS[i];
// m が dash の地点(没後の埋葬地など)は本人の移動ではないので、亡くなった時期の判定から外す
// 最後の地点が幅(y2)を持ち、その終わりが没年なら、y2 を亡くなった時期とする
const deadAt=p=>{const ls=p.stops.filter(s=>s.m!=='dash'),l=ls[ls.length-1];return Math.floor(l.y)===p.death?l.y:l.y2&&Math.floor(l.y2)===p.death?l.y2:p.death+.5};
function lerpTL(tl,T){let k=0;while(k<tl.length-1&&tl[k+1].t<=T)k++;if(k===tl.length-1)return{x:tl[k].x,y:tl[k].y,k,f:0};
  const a=tl[k],b=tl[k+1],f=(T-a.t)/((b.t-a.t)||1);return{x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,k,f}}
// T の時点の居場所。null は生まれる前
function at(pi,T){const p=D.people[pi],tl=TLS[pi];if(T<tl[0].t)return null;
  if(T>deadAt(p))return{dead:true};
  const r=lerpTL(tl,T),a=tl[r.k],b=tl[r.k+1];
  if(b&&(a.x!==b.x||a.y!==b.y)){let j=r.k+1;while(tl[j].i!==undefined&&j<tl.length-1&&tl[j].i===a.i)j++;
    return{x:r.x,y:r.y,moving:true,from:p.stops[a.i],to:p.stops[tl[j].i],unc:!!b.u}}
  const s=p.stops[a.i],cov=s.q==='r'?T<=s.y2:T-ARR(s)<=1;
  return{x:r.x,y:r.y,s,idx:a.i,unc:!cov,fresh:T-ARR(s)<Math.max(.25,mspan),arrived:ARR(s)>T-mspan}}
let mset='satcho',msel=new Set(),mrange=[1853,1878.99],mtimer=0,mstep=1,mframes=[],mspan=1/12;
// こまの並び(月の通し番号 年*12+月-1)。1869年6月(箱館戦争の終わり)までは1か月ずつ(江戸のセットは step か月ずつ)、
// その後は1年ずつ(各年の12月)。1915年(永倉新八・斎藤一の没年)より後は、選んだ人物がどこかに着くか亡くなる年だけ残す
const MONTHLY_END=1869*12+5,YEARLY_END=1915;
function buildFrames(){const a=Math.floor(mrange[0]*12),b=Math.floor(mrange[1]*12),f=[],key=new Set();
  for(const i of msel){const p=D.people[i];for(const s of p.stops)if(s.m!=='dash')key.add(Math.floor(ARR(s)));key.add(Math.floor(deadAt(p)))}
  for(let m=a;m<=Math.min(b,MONTHLY_END);m+=mstep)f.push(m);
  for(let Y=Math.floor(Math.max(a,MONTHLY_END+1)/12);Y*12<=b;Y++){if(Y>YEARLY_END&&!key.has(Y))continue;const m=Math.min(b,Y*12+11);if(m>(f[f.length-1]??-1))f.push(m)}
  if(f[f.length-1]<b)f.push(b);return f}
const ALLEND=()=>Math.max(...BAKU.map(i=>deadAt(D.people[i])))+.1;
// 自由に選んだときの範囲: 幕末・明治の人物だけなら1853年から選んだ人の最後の没年まで、江戸の人物を含むときは選んだ人の生涯に合わせる
function freeRange(){const ps=[...msel].map(i=>D.people[i]);if(ps.every(p=>p.group==='baku'))return[1853,Math.max(...ps.map(p=>deadAt(p)))+.1];
  return[Math.min(...[...msel].map(i=>TLS[i][0].t)),Math.max(...ps.map(p=>deadAt(p)))+.1]}
// スライダーはこまの番号で動かす。範囲は見ている期間(セットの t0〜t1。全員と自由に選んだときは上のとおり)
function applyRange(){const cur=mframes.length?mM():-1;mframes=buildFrames();$('ms').min=0;$('ms').max=mframes.length-1;$('ms').value=cur<0?0:frameAt(cur)}
const mM=()=>mframes[+$('ms').value]??mframes[0],mT=()=>(mM()+.5)/12;
// 今のこまが表す期間(年)。前のこまから今のこままで
const spanOf=k=>k>0?(mframes[k]-mframes[k-1])/12:mstep/12;
const frameAt=m=>{let k=mframes.findIndex(x=>x>=m);return k<0?mframes.length-1:k};
function useSet(id){const S=D.sets.find(s=>s.id===id);mset=id;
  if(S){msel=new Set(S.who.map(w=>D.people.findIndex(p=>p.id===w)));mrange=[S.t0,S.t1];mstep=S.step||1}
  else{msel=new Set(BAKU);mrange=[1853,ALLEND()];mstep=1}
  applyRange();$('ms').value=0}
function mHash(){return mset?'set-'+mset:'with-'+[...msel].map(i=>D.people[i].id).join('.')}
function mFromHash(h){
  if(h==='together'||h==='set-all'){useSet('all');return true}
  if(h.startsWith('set-')&&D.sets.some(s=>s.id===h.slice(4))){useSet(h.slice(4));return true}
  if(h.startsWith('with-')){const ids=h.slice(5).split('.').map(x=>D.people.findIndex(p=>p.id===x)).filter(canMulti);
    if(!ids.length)return false;mset=null;msel=new Set(ids);mrange=freeRange();mstep=mrange[0]<1850?3:1;applyRange();return true}
  return false}
function renderMulti(){
  $('mcur').textContent=mset==='all'?'全員':(D.sets.find(s=>s.id===mset)||{n:'自由に選んだ人物'}).n;$('mhint').textContent=$('msetsBox').open?'':`(${D.sets.length+1}個から選ぶ)`;
  $('msets').innerHTML=[...D.sets,{id:'all',n:'全員'}].map(S=>`<button data-s="${S.id}" aria-pressed="${S.id===mset}">${esc(S.n)}</button>`).join('');
  $('mwho').innerHTML=[...[...BAKU].sort(byDeath),...[...msel].filter(i=>!BAKU.includes(i)).sort(byDeath)].map(i=>{const p=D.people[i];return`<button data-i="${i}" aria-pressed="${msel.has(i)}">${chip(p,colorBy==='h'?hcol(p.hk):col(p))}${esc(p.n)}</button>`}).join('');
  const S=D.sets.find(s=>s.id===mset);
  $('mnote').innerHTML=S?esc(S.note)+(S.todo?`<span class="todo">準備中: ${S.todo.map(esc).join('・')}</span>`:''):mset==='all'?'幕末・明治の全員を同時に動かす。名前が重なる場所では寄せて並べる。':'選んだ人物を同時に動かす。セットを選び直すか、人物を押して足し引きできる。';
}
function mBox(){const pts=[];const[t0,t1]=mrange;
  for(const i of msel){const tl=TLS[i];for(const q of tl)if(q.t>=t0&&q.t<=t1)pts.push([q.x,q.y]);const r=lerpTL(tl,Math.max(t0,tl[0].t));pts.push([r.x,r.y])}
  for(const e of D.events)if(e.who.some(w=>msel.has(D.people.findIndex(p=>p.id===w)))&&e.y<=t1&&(e.y2||e.y)>=t0)pts.push(e.p);
  // 地図外(海外)の地点は枠に入れない
  const inn=pts.filter(([x,y])=>x>5&&x<D.W-5&&y>5&&y<D.H-5);
  return inn.length?bboxOf(inn,1.25,300):bboxOf([[D.jbox[0],D.jbox[1]],[D.jbox[0]+D.jbox[2],D.jbox[1]+D.jbox[3]]],1.02,0)}
const linked=e=>e.who.some(w=>msel.has(D.people.findIndex(p=>p.id===w)));
// 年送りのこまでは、その1年の間にあった出来事を今の出来事とする
const evOn=(e,T)=>T>=e.y-1/24&&T<=(e.y2||e.y)+Math.max(.25,mspan);
function mlabel(T){const m=Math.floor(T*12+1e-6),Y=Math.floor(m/12);return[m>MONTHLY_END?`${Y}年`:`${Y}年${m%12+1}月`,wareki(Y)]}
// 戻り値は、このこまで新しく読むもの(着いた地点の説明・亡くなった知らせ・始まった出来事)があるか。再生の速さに使う
function drawMulti(){
  const k=+$('ms').value;mspan=spanOf(k);const T=mT(),[lab,wr]=mlabel(T),inWin=t=>t>T-mspan&&t<=T;let news=false;$('mv').textContent=lab;$('mw').textContent=wr;
  const g=$('people'),tr=$('trails'),eg=$('evg');g.innerHTML='';tr.innerHTML='';eg.innerHTML='';const out=[];
  for(const i of[...msel].sort((a,b)=>a-b)){const p=D.people[i],w=at(i,T),cc=pcol(p,T);
    if(!w){out.push({p,i,st:'unborn',h:`<div class="ev gone">${chip(p,cc)}<div><b>${esc(p.n)}</b><span class="pl2">${p.org?'まだできていない':'まだ生まれていない'}</span></div></div>`});continue}
    const hn=`<span class="pl2">${esc(p.han||'')}${p.hn?'('+esc(p.hn)+')':''}</span>`;
    if(w.dead){const just=inWin(deadAt(p));news=news||just;
      const msg=just?(mM()>MONTHLY_END?'この年に':mstep>1?'このころ':'この月に')+(p.org?'解散した':'亡くなった'):gone(p);
      out.push({p,i,st:'dead',h:`<div class="ev gone">${chip(p,cc)}<div><b>${esc(p.n)}</b>${hn}<p>${msg}(${esc(p.life)})</p></div></div>`});continue}
    if(!w.moving&&w.arrived)news=true;
    // それまでの足跡: 選んだ範囲の始めから今まで。時期のはっきりしない区間は点線
    const tl=TLS[i],t0=Math.max(mrange[0],tl[0].t);
    if(T>t0){const r0=lerpTL(tl,t0),pts=[[r0.x,r0.y,0,'']];for(const q of tl)if(q.t>t0&&q.t<T)pts.push([q.x,q.y,q.u,q.m]);
      const r1=lerpTL(tl,T),nx=tl[Math.min(r1.k+1,tl.length-1)];pts.push([w.x,w.y,nx.u,nx.m]);
      let cur=null;for(let k=1;k<pts.length;k++){const key=pts[k][2]?'u':pts[k][3]==='sea'?'s':'l';
        if(!cur||cur.key!==key){cur={key,a:[pts[k-1]]};tr.append(cur.e=el('path',{class:'tr','data-k':key,stroke:cc}))}
        cur.a.push(pts[k]);cur.e.setAttribute('d',dstr(cur.a.map(q=>[q[0].toFixed(1),q[1].toFixed(1)])))}}
    const c=marker(p,cc,w.x,w.y,w.unc,T);
    const tx=Object.assign(el('text',{class:'pl'+(w.unc?' unc':''),'data-s':'1',fill:cc}),{textContent:p.ln||p.n});
    const ln=el('line',{stroke:cc,'stroke-opacity':.6});g.append(ln,c,tx);
    const where=w.moving?`${w.from.n} → ${w.to.n}へ移動中${w.unc?'(時期は推定)':''}`:`${w.s.n}(${w.s.d})${w.unc?' ※この時期の所在ははっきりしない':''}`;
    out.push({p,i,st:'live',h:`<div class="ev${w.unc?' unc':''}">${chip(p,cc,T)}<div><b>${esc(p.n)}</b>${hn}${stanceChip(p,T)}<p class="wh">${esc(where)}</p>${!w.moving&&w.fresh?`<p>${esc(w.s.t)}</p>`:''}</div></div>`})}
  $('mst').innerHTML=byLife(out).join('')||'<p>人物を選ぶと、ここに今の居場所が出る。</p>';
  // 出来事: 選んだ人物に関わるものは名前つきで強く、ほかは小さな印だけ
  for(const e of D.events){if(!evOn(e,T))continue;const on=linked(e);if(on&&inWin(e.y))news=true;
    const d=el('rect',{class:'evd'+(on?' on':''),'data-x':e.p[0],'data-y':e.p[1]});const t=el('title',{});t.textContent=`${e.n}(${e.d})`;d.append(t);eg.append(d);
    if(on)eg.append(Object.assign(el('text',{class:'evl','data-s':'.92','text-anchor':'end','data-x':e.p[0],'data-y':e.p[1]}),{textContent:e.n}))}
  const evs=D.events.filter(e=>(!msel.size||linked(e))&&e.y<=mrange[1]&&(e.y2||e.y)>=mrange[0]);
  $('mev').innerHTML=evs.map(e=>`<li><button data-e="${e.id}" class="${evOn(e,T)?'now':e.y>T?'fut':''}"><b>${esc(e.n)}</b><span>${esc(e.d)}・${esc(e.pl)}</span></button></li>`).join('')||'<li class="none">この範囲に、選んだ人物の関わる出来事はない。</li>';
  renderLegend();apply();return news;
}
function applyMulti(u){
  for(const p of $('trails').querySelectorAll('path')){const k=p.dataset.k;p.setAttribute('stroke-width',((k==='u'?2.2:2.8)*u).toFixed(2));
    p.setAttribute('stroke-dasharray',k==='u'?`${(.1*u).toFixed(2)} ${(5*u).toFixed(2)}`:k==='s'?`${(6*u).toFixed(2)} ${(5*u).toFixed(2)}`:'none')}
  for(const r of $('evg').querySelectorAll('.evd')){const s=(r.classList.contains('on')?11:7)*u,x=+r.dataset.x,y=+r.dataset.y;
    r.setAttribute('x',(x-s/2).toFixed(2));r.setAttribute('y',(y-s/2).toFixed(2));r.setAttribute('width',s.toFixed(2));r.setAttribute('height',s.toFixed(2));
    r.setAttribute('transform',`rotate(45 ${x} ${y})`);r.setAttribute('stroke-width',(1.4*u).toFixed(2))}
  // 近くの出来事が同時に起きているときは、名前を上に積む
  const done=[];for(const t of $('evg').querySelectorAll('text')){const x=+t.dataset.x,y=+t.dataset.y,n=done.filter(q=>Math.abs(q[0]-x)<90*u&&Math.abs(q[1]-y)<30*u).length;done.push([x,y]);
    t.setAttribute('x',(x-9*u).toFixed(1));t.setAttribute('y',(y-9*u-n*19*u).toFixed(1))}
}
// 再生: こまを1つずつ進め、範囲の終わりで止まる。新しく読むものがあるこまは「年で見る」と同じ1.6秒、
// ないこま(移動中や所在のはっきりしない時期)は0.52秒で送る
const M_SLOW=1600,M_FAST=()=>RM?900:520;
function setMPlay(on){clearTimeout(mtimer);mtimer=0;$('mplay').textContent=on?'❚❚':'▶';$('mplay').setAttribute('aria-label',on?'一時停止':'進めて再生');
  if(!on)return;const end=mframes.length-1;if(+$('ms').value>=end)$('ms').value=0;
  const tick=news=>{mtimer=setTimeout(()=>{const v=+$('ms').value;if(v>=end)return setMPlay(false);$('ms').value=v+1;tick(drawMulti())},news?M_SLOW:M_FAST())};
  tick(drawMulti())}
applyRange();
$('ms').addEventListener('input',()=>{setMPlay(false);drawMulti()});$('mplay').onclick=()=>setMPlay(!mtimer);
// セット一覧は折りたためる。開け閉めはこの端末に覚えておく(保存できない環境では毎回閉じた状態から)
{let o=null;try{o=localStorage.getItem('jp-msets-open')}catch(e){}$('msetsBox').open=o==='1';
  $('msetsBox').addEventListener('toggle',()=>{try{localStorage.setItem('jp-msets-open',$('msetsBox').open?'1':'0')}catch(e){}$('mhint').textContent=$('msetsBox').open?'':`(${D.sets.length+1}個から選ぶ)`})}
$('msets').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;setMPlay(false);useSet(b.dataset.s);renderMulti();zoomTo(mBox());drawMulti();setHash(mHash())});
$('mwho').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;const i=+b.dataset.i;
  if(msel.has(i))msel.delete(i);else msel.add(i);mset=null;mrange=msel.size?freeRange():[1853,ALLEND()];mstep=mrange[0]<1850?3:1;applyRange();renderMulti();if(msel.size)zoomTo(mBox());drawMulti();setHash(mHash())});
$('mev').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;const e=D.events.find(x=>x.id===b.dataset.e);setMPlay(false);$('ms').value=frameAt(Math.floor(e.y*12));drawMulti()});
$('colorBox').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b)setColorBy(b.dataset.c)});
// --- 切り替え ---
function setMode(m){
  mode=m;stopPlay(true);setYPlay(false);setMPlay(false);document.body.classList.toggle('mm',m==='m');
  $('mP').setAttribute('aria-pressed',m==='p');$('mY').setAttribute('aria-pressed',m==='y');$('mM').setAttribute('aria-pressed',m==='m');
  $('personBox').hidden=m!=='p';$('yearBox').hidden=m!=='y';$('multiBox').hidden=m!=='m';$('who').hidden=m!=='p';$('colorBox').hidden=m==='p';
  $('route').innerHTML='';$('people').innerHTML='';$('faint').innerHTML='';$('trails').innerHTML='';$('evg').innerHTML='';$('cap').hidden=true;
  if(m==='p'){drawPerson();setHash(D.people[sel].id)}else if(m==='m'){if(!msel.size&&mset)useSet(mset);renderMulti();zoomTo(mBox());drawMulti();setHash(mHash())}else{zoomTo([0,0,D.W,D.H]);requestAnimationFrame(()=>{zoomTo(bboxOf([[D.jbox[0],D.jbox[1]],[D.jbox[0]+D.jbox[2],D.jbox[1]+D.jbox[3]]],1.02,0));drawYear()});setHash('year')}
}
function setHash(h){if(location.hash.slice(1)!==h)history.replaceState(null,'','#'+h)}
$('who').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.g){wgrp=openGroup()===b.dataset.g?'':b.dataset.g;renderWho();return}
  stopPlay(true);sel=+b.dataset.i;drawPerson();setHash(D.people[sel].id)});
$('pplay').onclick=togglePlay;
$('stops').addEventListener('pointerover',ev=>{if(RP.on)return;const li=ev.target.closest('li');if(li)hilite(+li.dataset.i)});
$('stops').addEventListener('focusin',ev=>{const li=ev.target.closest('li');if(li)hilite(+li.dataset.i)});
$('stops').addEventListener('pointerleave',()=>{if(!RP.on&&$('cap').hidden)hilite(-1)});
$('route').addEventListener('click',ev=>{const g=ev.target.closest('.st');if(!g||RP.on)return;const i=+g.dataset.i;showCap(i)});
$('mP').onclick=()=>setMode('p');$('mY').onclick=()=>setMode('y');$('mM').onclick=()=>setMode('m');
$('ys').addEventListener('input',()=>{setYPlay(false);drawYear()});$('yplay').onclick=()=>setYPlay(!ytimer);
function fromHash(){const h=decodeURIComponent(location.hash.slice(1));wgrp=null;if(h==='year')return setMode('y');if(mFromHash(h))return setMode('m');const i=D.people.findIndex(p=>p.id===h);if(i>=0)sel=i;renderWho();setMode('p')}
addEventListener('hashchange',fromHash);
const ro=new ResizeObserver(()=>{if(target){vb=mode==='p'?bboxOf(PATHS[sel].pts,1.25,300):mode==='m'?mBox():bboxOf([[D.jbox[0],D.jbox[1]],[D.jbox[0]+D.jbox[2],D.jbox[1]+D.jbox[3]]],1.02,0);apply()}});ro.observe(svg);
new MutationObserver(()=>{const m=mode;renderWho();if(m==='m'){renderMulti();drawMulti()}else setMode(m)}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
fromHash();
}
