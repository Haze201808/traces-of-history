{
const D=JSON.parse(document.getElementById('data').textContent);
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg',svg=$('map');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const el=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e};
const dark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches};
const col=p=>dark()?D.pow[p].cd:D.pow[p].c;
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
svg.setAttribute('viewBox',`0 0 ${D.W} ${D.H}`);
$('ocean').setAttribute('d',D.outline);$('grat').setAttribute('d',D.grat);
// 各地域のパス
const P={};
for(const[k,u]of Object.entries(D.units)){if(!u.d)continue;const p=el('path',{d:u.d,class:'u'+(u.base?'':' pc'),'data-k':k});($(u.base?'base':'pcs')).append(p);P[k]=p}
function patterns(){
  $('defs').innerHTML=Object.keys(D.pow).map(p=>`<pattern id="h-${p}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${col(p)}" fill-opacity=".28"/><line x1="0" y1="0" x2="0" y2="6" stroke="${col(p)}" stroke-width="2.4"/></pattern>`).join('');
}
const KIND={s:'植民地・領土',h:'保護国・自治領・委任統治・主張など',m:'本国'};
let cur=-1,focus=null,vb=[0,0,D.W,D.H],anim=0,timer=0,region='world';
const regs=[['world','世界'],['am','南北アメリカ'],['eu','ヨーロッパ・中東'],['af','アフリカ'],['as','アジア・太平洋']];
$('regions').innerHTML=regs.map(([k,n])=>`<button data-r="${k}" aria-pressed="${k==='world'}">${n}</button>`).join('');
$('strip').innerHTML=D.eras.map((e,i)=>`<button data-i="${i}"><b>${esc(e.at)}</b><span>${esc(e.name)}</span></button>`).join('');
$('key').innerHTML=`<span><i style="background:#888"></i>植民地・領土</span><span><i style="background:repeating-linear-gradient(45deg,#888 0 2px,transparent 2px 5px)"></i>保護国・自治領・委任統治など</span><span><i style="background:#888;outline:1.5px solid var(--ink);outline-offset:-1.5px"></i>本国</span><span><i style="background:#888;border-radius:50%;width:10px;height:10px"></i>小さな島・拠点</span>`;
const maxA=Math.max(...D.eras.flatMap(e=>Object.values(e.area)));
function powers(e){
  const ps=[...new Set(Object.values(e.a).map(v=>v[0]))];
  ps.sort((a,b)=>(e.area[b]||0)-(e.area[a]||0));
  return ps;
}
function render(){
  const e=D.eras[cur];
  for(const[k,p]of Object.entries(P)){
    const v=e.a[k];const u=D.units[k];
    if(!v){p.style.fill='';p.classList.remove('on','m','dim');p.removeAttribute('data-p');continue}
    const[pw,kind]=v;p.dataset.p=pw;p.dataset.kind=kind;
    p.style.fill=kind==='h'?`url(#h-${pw})`:col(pw);
    p.classList.add('on');p.classList.toggle('m',kind==='m');
    p.classList.toggle('dim',!!focus&&focus!==pw);
  }
  // 点
  const g=$('dots');g.innerHTML='';
  const add=(pw,n,x,y,k)=>{const c=el('circle',{cx:x,cy:y,class:'dot','data-p':pw,'data-n':n,fill:col(pw)});if(k)c.dataset.kind=k;if(focus&&focus!==pw)c.classList.add('dim');g.append(c)};
  for(const[k,[pw,kind]]of Object.entries(e.a)){const u=D.units[k];if(u.sm&&kind!=='m')add(pw,u.n,u.sm[0],u.sm[1],kind)}
  for(const[pw,n,x,y]of e.dots)add(pw,n,x,y,'s');
  sizeDots();
  // 国のボタン
  const ps=powers(e);
  $('powers').innerHTML=ps.map(p=>`<button data-p="${p}" aria-pressed="${focus===p}" class="${focus&&focus!==p?'off':''}"><i style="background:${col(p)}"></i>${esc(D.pow[p].n)}</button>`).join('');
  // 面積
  $('rows').innerHTML=ps.filter(p=>e.area[p]).map(p=>`<div class="row"><span>${esc(D.pow[p].n)}</span><div class="tr"><div style="width:${(e.area[p]/maxA*100).toFixed(1)}%;background:${col(p)}"></div></div><span class="v">${e.area[p]>=10?Math.round(e.area[p]).toLocaleString('ja-JP'):e.area[p].toFixed(1)}</span></div>`).join('')||'<p>—</p>';
}
function go(i){
  i=Math.max(0,Math.min(D.eras.length-1,i));if(i===cur)return;cur=i;const e=D.eras[i];
  $('name').textContent=e.name;$('at').textContent=e.at;$('text').textContent=e.text;$('note').textContent=e.note;
  for(const b of $('strip').children)b.setAttribute('aria-current',+b.dataset.i===i);
  const st=$('strip'),cb=st.children[i];st.scrollTo({left:cb.offsetLeft-st.offsetLeft-(st.clientWidth-cb.offsetWidth)/2,behavior:RM?'auto':'smooth'});
  $('prev').disabled=i===0;$('next').disabled=i===D.eras.length-1;
  if(focus&&!Object.values(e.a).some(v=>v[0]===focus))focus=null;
  if(location.hash.slice(1)!==e.id)history.replaceState(null,'','#'+e.id);
  render();
}
function fitVB(r){
  const [x,y,w,h]=D.vb[r],fig=svg.getBoundingClientRect(),ar=fig.width/fig.height||D.W/D.H;
  let W=w,H=h;if(W/H<ar)W=H*ar;else H=W/ar;
  return[x+w/2-W/2,y+h/2-H/2,W,H];
}
function zoom(r){
  region=r;for(const b of $('regions').children)b.setAttribute('aria-pressed',b.dataset.r===r);
  const to=fitVB(r),from=vb.slice(),t0=performance.now(),dur=RM?0:800;cancelAnimationFrame(anim);
  const step=now=>{let k=dur?Math.min(1,(now-t0)/dur):1;k=k<.5?2*k*k:1-(-2*k+2)**2/2;vb=from.map((v,j)=>v+(to[j]-v)*k);applyVB();if(k<1)anim=requestAnimationFrame(step)};
  anim=requestAnimationFrame(step);
}
function applyVB(){svg.setAttribute('viewBox',vb.map(v=>v.toFixed(1)).join(' '));sizeDots()}
function sizeDots(){const u=vb[2]/(svg.clientWidth||1000);for(const c of $('dots').children)c.setAttribute('r',(3.6*u).toFixed(2))}
function setPlay(on){clearInterval(timer);timer=0;$('play').textContent=on?'❚❚ 停止':'▶ 再生';
  if(on){if(cur===D.eras.length-1)go(0);timer=setInterval(()=>{if(cur>=D.eras.length-1)return setPlay(false);go(cur+1)},3400)}}
// ツールチップ
const tip=$('tip'),fig=$('fig');
function showTip(t,ev){
  const pw=t.dataset.p;if(!pw){tip.hidden=true;return}
  const name=t.dataset.n||D.units[t.dataset.k]?.n||'';const kind=t.dataset.kind||'s';
  tip.innerHTML=`<b>${esc(name)}</b>${esc(D.pow[pw].n)}・${esc(KIND[kind]||'')}`;tip.hidden=false;
  const r=fig.getBoundingClientRect();let x=ev.clientX-r.left+12,y=ev.clientY-r.top+12;
  if(x+tip.offsetWidth>r.width)x=ev.clientX-r.left-tip.offsetWidth-12;if(y+tip.offsetHeight>r.height)y=ev.clientY-r.top-tip.offsetHeight-12;
  tip.style.left=Math.max(4,x)+'px';tip.style.top=Math.max(4,y)+'px';
}
svg.addEventListener('pointermove',ev=>{const t=ev.target.closest('[data-p]');t?showTip(t,ev):tip.hidden=true});
svg.addEventListener('pointerleave',()=>tip.hidden=true);
svg.addEventListener('click',ev=>{const t=ev.target.closest('[data-p]');t?showTip(t,ev):tip.hidden=true});
$('regions').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b)zoom(b.dataset.r)});
$('powers').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;focus=focus===b.dataset.p?null:b.dataset.p;render()});
$('strip').addEventListener('click',ev=>{const b=ev.target.closest('button');if(b){setPlay(false);go(+b.dataset.i)}});
$('prev').onclick=()=>{setPlay(false);go(cur-1)};$('next').onclick=()=>{setPlay(false);go(cur+1)};$('play').onclick=()=>setPlay(!timer);
addEventListener('keydown',ev=>{if(ev.key==='ArrowRight'){setPlay(false);go(cur+1);ev.preventDefault()}else if(ev.key==='ArrowLeft'){setPlay(false);go(cur-1);ev.preventDefault()}});
const fromHash=()=>{const i=D.eras.findIndex(e=>e.id===location.hash.slice(1));return i<0?0:i};
addEventListener('hashchange',()=>go(fromHash()));
const ro=new ResizeObserver(()=>{vb=fitVB(region);applyVB()});ro.observe(svg);
new MutationObserver(()=>{patterns();if(cur>=0)render()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
patterns();go(fromHash());
}
