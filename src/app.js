{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),NS=Engine();
const DEF={kind:'miura',gam:75,th:30,m:6,n:4,W:200,H:200,t:.5,kt:2,ks:1,frame:1,E:1300,nu:.4,sy:30,crease:50};
let S={p:{...DEF},base:[],user:[],tool:3,color:'vm',dir:'top',saved:[],cal:{},gd:5,as:0};
const F1=[['kt','上からの力','kg',.1,50,.1,'n'],['ks','横からの力（壁を押す）','kg',.1,50,.1,'n'],['frame','上下の枠','',0,0,0,'s'],['gam','折り目の角度','°',50,88,1],['th','折る強さ（面の傾き）','°',5,65,1],['m','横のマス','',2,12,1],['n','縦のマス','',1,10,1],['W','完成の幅','mm',50,1000,1,'n'],['H','完成の高さ','mm',50,1000,1,'n'],['t','板の厚さ','mm',.1,3,.05,'n']];
const F2=[['E','硬さ（ヤング率）','MPa',100,10000,10,'n'],['sy','耐えられる力の限界（降伏応力）','MPa',1,200,1,'n'],['crease','折り目のやわらかさ','',5,500,5,'n']];
const field=([k,l,u,a,b,s,t])=>t==='s'?`<label for="p_${k}">${l}<select id="p_${k}"><option value="1">あり（端が広がらない）</option><option value="0">なし（端が横に動ける）</option></select></label>`:t==='n'?`<label for="p_${k}">${l}${u?`（${u}）`:''}<input id="p_${k}" type="number" inputmode="decimal" min="${a}" max="${b}" step="any"></label>`:`<label for="p_${k}">${l} <b id="v_${k}"></b><input id="p_${k}" type="range" min="${a}" max="${b}" step="${s}"></label>`;
$('num').innerHTML=F1.map(field).join('');$('num2').innerHTML=F2.map(field).join('');
let hist=[],fut=[],R=null,refs={},busy=false,again=false,sheet={sw:200,sh:200},sweep=null,drag=null,bad=[],sel=null,pick=new Set(),box=null;
const snap=()=>JSON.stringify({p:S.p,base:S.base,user:S.user,out:S.out||null,lock:S.lock||0}),push=()=>{hist.push(snap());if(hist.length>80)hist.shift();fut=[]};
const regen=()=>{const q=NS.preset(S.p);S.base=q.lines;sheet={sw:q.sw,sh:q.sh}};
const size=()=>{const q=NS.preset(S.p);sheet={sw:q.sw,sh:q.sh}};
const lines=()=>[...S.base,...S.user];
const keep=()=>{try{localStorage.setItem('oriita1',JSON.stringify(S))}catch(e){}};
// 計算は別の処理（Worker）で行う
let wk=null,id=0;const wait=new Map();
try{wk=new Worker(URL.createObjectURL(new Blob([$('eng').textContent+';const N=Engine();onmessage=e=>{let r=null;try{r=N.run(e.data.o)}catch(x){r={error:String(x)}}postMessage({id:e.data.id,r})}'],{type:'text/javascript'})));wk.onmessage=e=>{wait.get(e.data.id)(e.data.r);wait.delete(e.data.id)};wk.onerror=()=>{wk=null;wait.forEach(f=>f({error:'worker'}));wait.clear()}}catch(e){}
const run=o=>wk?new Promise(r=>{wait.set(++id,r);wk.postMessage({id,o})}):new Promise(r=>setTimeout(()=>{try{r(NS.run(o))}catch(x){r({error:String(x)})}},20));
const opt=(p,ls,sh,dir)=>{const A=sh.sw*sh.sh,f=p.kind==='flat'?(ls.length?Math.sqrt(A/(ls.length*.5+1))/2.3:1e9):Math.min(sh.sw/p.m,p.kind==='wave'?1e9:sh.sh/p.n)/2.5;return{lines:ls,...sh,h:Math.max(Math.sqrt(A/900),Math.min(Math.sqrt(A/420),f)),th:p.th,t:p.t,E:p.E,nu:p.nu,sy:p.sy,crease:p.crease,frame:!!+p.frame,dir,load:(dir==='top'?p.kt:p.ks)*9.81}};
const preset=(p,x)=>{const q={...p,...x},r=NS.preset(q);return d=>run(opt(q,r.lines,{sw:r.sw,sh:r.sh},d))};
const kg=(r,d)=>r.fail/9.81*(S.cal[d+'F']||1),df=(r,d)=>r.def*(S.cal[d+'D']||1);
async function calc(){if(busy){again=true;return}busy=true;$('st').textContent='計算中…';const p={...S.p},ls=lines(),sh={...sheet};
  const ot=S.out||null,ex=d=>run({...opt(p,ls,sh,d),out:ot}),T=await ex('top'),Z=T.error?T:await ex('side');
  if(T.error||Z.error){$('st').textContent='この形は計算できませんでした。最後に描いた線を戻してみてください。';busy=false;if(again){again=false;calc()}return}
  R={top:T,side:Z,p};show();draw3();
  if(p.kind==='flat'){p.W=T.size[0];p.H=T.size[1]}
  const key=JSON.stringify([p.W.toFixed(1),p.H.toFixed(1),p.t,p.E,p.sy,p.crease,p.frame,p.m,p.th]);
  if(refs.key!==key){const r={key},A=preset(p,{kind:'flat'}),B=preset(p,{kind:'wave'});r.flat={top:await A('top'),side:await A('side')};if(!again)r.wave={top:await B('top'),side:await B('side')};if(r.wave)refs=r}
  $('st').textContent=again?'計算中…':'計算が終わりました。';show();busy=false;if(again){again=false;calc()}}
let tm;const later=()=>{clearTimeout(tm);keep();tm=setTimeout(calc,350)};
const n=(v,d=3)=>!isFinite(v)?'—':v>=100?Math.round(v).toLocaleString():v<.001?'0.001未満':String(+v.toPrecision(d));
function show(){if(!R)return;const p=R.p,ref=refs.flat;
  $('out').innerHTML=[['top','上からの力',p.kt],['side','横からの力',p.ks]].map(([d,l,q])=>{const r=R[d],k=kg(r,d),over=q>k,fl=ref&&!ref[d].error?k/kg(ref[d],d):0,sf=fl?ref[d].def/r.def:0,e=df(r,d);
    return`<div><h2 style="margin:0">${l}：潰れ始める目安</h2><p class="big">約${n(k,2)} <small>kg</small></p><p class="${over?'ng':''}">${over?`${q}kgでは潰れるおそれがあります。`:`今の${q}kgは、目安の${Math.max(1,Math.round(q/k*100))}%です。`}</p><dl><dt>${q}kgでのたわみ</dt><dd>${n(e)}${e<.001?'mm':' mm'}</dd><dt>潰れ始める原因</dt><dd>${({buckle:'面が波打つ',yield:'材料の限界',bend:'高さの1割までたわむ'})[r.why]}</dd><dt>平らな板とくらべた強さ</dt><dd>${fl?`約${n(fl,2)}倍`:'計算中'}</dd>${d==='side'?`<dt>平らな板とくらべたたわみにくさ</dt><dd>${sf?`約${n(sf,2)}倍`:'計算中'}</dd>`:''}</dl>${d==='side'&&e>p.H/20&&!over?'<p class="sub" style="margin-top:6px">たわみが大きいため、実際とのずれが大きくなります。</p>':''}</div>`}).join('');
  const z=R.top.size,g=R.top.area*p.t*.9e-3;$('hint').textContent=`シート ${sheet.sw.toFixed(0)}×${sheet.sh.toFixed(0)}mm → 折ると ${z[0].toFixed(0)}×${z[1].toFixed(0)}×${z[2].toFixed(0)}mm（約${g.toFixed(0)}g）`;
  bads();bars();G1('g1','top',p.kt);G1('g2','side',p.ks)}
function bads(){const w={};bad.forEach(b=>w[b.why]=(w[b.why]||0)+1);let h=Object.entries(w).map(([k,v])=>`${k}（${v}か所）`);
  if(R&&(R.top.strain>.004||R.top.bend>.05||R.top.angErr>.45))h.push('この折り筋は最後まで折れず、面がゆがんだ形で計算しています');
  $('bad').innerHTML=h.length?'実際には折りにくい形です：'+h.map(esc).join('、')+'。':''}
const ICO=[['flat','平らな板'],['wave','波板']];
function bars(){for(const[d,el]of[['top','b1'],['side','b2']]){const L=[['今の形',kg(R[d],d),1]];ICO.forEach(([k,l])=>refs[k]&&!refs[k][d].error&&L.push([l,kg(refs[k][d],d)]));S.saved.forEach(s=>L.push([s.name,s[d]*(S.cal[d+'F']||1)]));const m=Math.max(...L.map(x=>x[1]));$(el).innerHTML=L.map(([l,v,c])=>`<div class="br"><span>${esc(l)}</span><span><i style="width:${Math.max(.6,v/m*100)}%;${c?'background:var(--m)':''}"></i></span><b>${n(v,2)}</b></div>`).join('')}
  $('sv').innerHTML=S.saved.map((s,i)=>`<button data-i="${i}">${esc(s.name)}を消す</button>`).join('')}
const nice=m=>{const e=10**Math.floor(Math.log10(m)),f=m/e;return(f<=1?1:f<=2?2:f<=5?5:10)*e/5};
function axes(el,xm,ym,xl,yl,x0=0){const W=el.clientWidth||340,H=280,l=52,r=14,t=26,b=44,X=v=>l+(v-x0)/(xm-x0)*(W-l-r),Y=v=>H-b-v/ym*(H-t-b);let s='';const dy=nice(ym),dx=nice(xm-x0);
  for(let v=0;v<=ym*1.001;v+=dy)s+=`<line x1="${l}" x2="${W-r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${l-6}" y="${Y(v)+4}" text-anchor="end">${+v.toPrecision(3)}</text>`;
  for(let v=x0;v<=xm*1.001;v+=dx)s+=`<text x="${X(v)}" y="${H-b+18}" text-anchor="middle">${+v.toPrecision(3)}</text>`;
  s+=`<text x="4" y="13">${yl}</text><text x="${W-r}" y="${H-4}" text-anchor="end">${xl}</text><clipPath id="c${el.id}"><rect x="${l}" y="${t}" width="${W-l-r}" height="${H-t-b}"/></clipPath>`;return{s,X,Y,W,H}}
function G1(id,d,q){const el=$(id);if(!R)return;const r=R[d],k=kg(r,d),e=df(r,d)/q,xm=Math.max(Math.min(k*1.25,q*20),q*1.25),ym=Math.max(e*xm*1.15,1e-4),a=axes(el,xm,ym,'力（kg）','たわみ（mm）');let s=a.s+`<g clip-path="url(#c${id})" fill="none" stroke-width="3">`;
  const line=(e,k,c)=>{const p=Math.min(k,xm);return`<path stroke="${c}" d="M${a.X(0)} ${a.Y(0)}L${a.X(p)} ${a.Y(e*p)}"/>`+(k<xm?`<path stroke="${c}" stroke-dasharray="3 6" d="M${a.X(k)} ${a.Y(e*k)}L${a.X(xm)} ${a.Y(e*xm)}"/>`:'')};
  const f=refs.flat&&refs.flat[d];let fl='';if(f&&!f.error){const fe=df(f,d)/q;s+=line(fe,kg(f,d),'var(--sub)');const xt=Math.min(xm*.6,ym/fe*.9);fl=`<text x="${a.X(xt)+8}" y="${fe>e*1.6?a.Y(Math.min(ym*.93,fe*xt)):a.Y(fe*xt)+18}">平らな板</text>`}
  s+=line(e,k,'var(--m)')+'</g>'+fl;s+=`<circle cx="${a.X(q)}" cy="${a.Y(e*q)}" r="5" fill="var(--ink)"/>`;
  if(k<xm)s+=`<circle cx="${a.X(k)}" cy="${a.Y(e*k)}" r="5" fill="var(--m)"/><text x="${a.X(k)}" y="${a.Y(e*k)-10}" text-anchor="end" style="fill:var(--ink);font-weight:700">約${n(k,2)}kgで潰れ始める</text>`;
  el.innerHTML=s}
function G3(){const el=$('g3');if(!sweep){el.innerHTML=`<text x="50%" y="50%" text-anchor="middle">ボタンを押すと、ここにグラフが出ます</text>`;return}
  const v=d=>sweep.map(s=>s[d]*(S.cal[d+'F']||1)),a=axes(el,85,Math.max(...v('top'),...v('side'))*1.15,'折り目の角度（°）','潰れ始める重さ（kg）',60);
  el.innerHTML=a.s+[['top','上から','var(--m)'],['side','横から','var(--v)']].map(([d,l,c])=>{const y=v(d);return`<polyline fill="none" stroke="${c}" stroke-width="3" points="${sweep.map((s,i)=>a.X(s.g)+','+a.Y(y[i])).join(' ')}"/>`+sweep.map((s,i)=>`<circle cx="${a.X(s.g)}" cy="${a.Y(y[i])}" r="4" fill="${c}"/>`).join('')+`<text x="${a.X(61)}" y="${a.Y(y[0])-12}" style="fill:${c};font-weight:700">${l}</text>`}).join('')}
$('sw').onclick=async()=>{const b=$('sw');b.disabled=true;const o=[],p={...S.p};for(let g=60;g<=85;g+=5){b.textContent=`計算中 ${g}°`;const f=preset(p,{kind:'miura',gam:g}),t=await f('top'),s=await f('side');if(!t.error&&!s.error)o.push({g,top:t.fail/9.81,side:s.fail/9.81})}if(o.length>1)sweep=o;b.disabled=false;b.textContent='もう一度計算する';G3()};
// 折り筋の編集
const M=16,VB=()=>Math.max(sheet.sw,sheet.sh)*.05,ed=$('ed');
const dots=(g,r)=>{const{sw,sh}=sheet;let d='';for(let x=0;x<=sw+.01;x+=g)for(let y=0;y<=sh+.01;y+=g)d+=`M${x} ${(sh-y).toFixed(2)}h0`;return`<path d="${d}" stroke="var(--sub)" stroke-width="${2*r}" stroke-linecap="round"/>`};
const loopD=(o,sw,sh)=>{let d='',px=null,py=null;for(const s of o){if(px===null||Math.hypot(s.x1-px,s.y1-py)>1e-6)d+=`${d?'Z':''}M${s.x1*sw} ${sh-s.y1*sh}`;d+=`L${s.x2*sw} ${sh-s.y2*sh}`;px=s.x2;py=s.y2}return d+'Z'};
function drawE(){const{sw,sh}=sheet,m=VB();ed.setAttribute('viewBox',`${-m} ${-m} ${sw+2*m} ${sh+2*m}`);ed.style.aspectRatio=(sw+2*m)+'/'+(sh+2*m);
  const u=(sw+2*m)/(ed.clientWidth||340);const op=S.out?loopD(S.out,sw,sh):`M0 0H${sw}V${sh}H0Z`;let s=`<path d="${op}" fill-rule="evenodd" fill="var(--bg)" stroke="var(--ink)" stroke-width="${1.5*u}"/>`;if(bg){const c=bg.c,W=sw/(c[2]-c[0]),H=sh/(c[3]-c[1]);s+=`<svg width="${sw}" height="${sh}" viewBox="0 0 ${sw} ${sh}"><image href="${bg.u}" x="${-c[0]*W}" y="${-c[1]*H}" width="${W}" height="${H}" preserveAspectRatio="none" opacity="${bg.o}"/></svg>`}
  const gd=+S.gd,big=gd*(gd===20?5:gd===10?10:gd===5?10:10);if(gd/u<5)s+=dots(gd*5,1.1*u);else s+=dots(gd,1.1*u);s+=dots(big,2.1*u);
  const L=(l,c='')=>`<line x1="${l.x1*sw}" y1="${sh-l.y1*sh}" x2="${l.x2*sw}" y2="${sh-l.y2*sh}" stroke="var(--${l.mv>0?'m':l.mv<0?'v':'ink'})" stroke-width="${(l.mv?2.2:1.1)*u}" ${l.mv<0?`stroke-dasharray="${7*u} ${4*u}"`:''} ${c}/>`;
  s+=[...pick].map(l=>`<line x1="${l.x1*sw}" y1="${sh-l.y1*sh}" x2="${l.x2*sw}" y2="${sh-l.y2*sh}" stroke="#f2b705" stroke-width="${9*u}" stroke-linecap="round"/>`).join('')+lines().map(l=>L(l)).join('');const g=NS.graph(lines(),sw,sh,S.out);bad=NS.check(g,sw,sh);s+=bad.map(b=>`<circle cx="${b.x*sw}" cy="${sh-b.y*sh}" r="${8*u}" fill="none" stroke="var(--warn)" stroke-width="${2.5*u}"/>`).join('');
  s+=g.P.map(p=>`<circle cx="${p[0]}" cy="${sh-p[1]}" r="${3*u}" fill="var(--ink)"/>`).join('');
  if(drag)s+=L({...drag,mv:TM()},'opacity=".7"')+`<circle cx="${drag.x2*sw}" cy="${sh-drag.y2*sh}" r="${6*u}" fill="var(--ink)"/>`;
  if(box)s+=`<rect x="${Math.min(box[0],box[2])}" y="${sh-Math.max(box[1],box[3])}" width="${Math.abs(box[2]-box[0])}" height="${Math.abs(box[3]-box[1])}" fill="#f2b705" fill-opacity=".18" stroke="var(--ink)" stroke-width="${u}"/>`;
  ed._g=g;ed._u=u;ed.innerHTML=s+overlay(u);$('un').disabled=!hist.length;$('re').disabled=!fut.length;bads()}
const pos=e=>{const r=ed.getBoundingClientRect(),m=VB(),{sw,sh}=sheet;return[(e.clientX-r.left)/r.width*(sw+2*m)-m,sh-((e.clientY-r.top)/r.height*(sh+2*m)-m)]};
const near=(x,y,px)=>{let b=null,d=px*ed._u;for(const q of ed._g.P){const v=Math.hypot(q[0]-x,q[1]-y);if(v<d){d=v;b=q}}return b};
const ang=(dx,dy)=>((Math.atan2(dy,dx)*180/Math.PI)+360)%360,fa=a=>(Math.round(a*10)/10%360).toFixed(1)+'°';
// 点から角度aの向きに進み、シートの端で止まる長さ
const reach=(x,y,a)=>{const{sw,sh}=sheet,c=Math.cos(a),s=Math.sin(a);let t=1e9;if(c>1e-9)t=Math.min(t,(sw-x)/c);if(c<-1e-9)t=Math.min(t,-x/c);if(s>1e-9)t=Math.min(t,(sh-y)/s);if(s<-1e-9)t=Math.min(t,-y/s);return Math.max(0,t)};
const snapP=(e,from)=>{let[x,y]=pos(e);const{sw,sh}=sheet,u=ed._u;let b=near(x,y,12);
  if(!b&&from&&+S.as){const fx=from.x1*sw,fy=from.y1*sh,st=+S.as,a=Math.round(ang(x-fx,y-fy)/st)*st*Math.PI/180,mx=reach(fx,fy,a);let l=Math.max(0,(x-fx)*Math.cos(a)+(y-fy)*Math.sin(a));l=l>mx-10*u?mx:Math.min(mx,Math.round(l));b=[fx+l*Math.cos(a),fy+l*Math.sin(a)]}
  if(!b){const s=+S.gd;x=x<8*u&&x<s/2+4*u?0:x>sw-6*u?sw:Math.round(x/s)*s;y=y<8*u&&y<s/2+4*u?0:y>sh-6*u?sh:Math.round(y/s)*s;b=[Math.max(0,Math.min(sw,x)),Math.max(0,Math.min(sh,y))]}
  return[b[0]/sw,b[1]/sh]};
const hit=(x,y)=>{const{sw,sh}=sheet;let b=null,d=20*ed._u;for(const k of['base','user'])S[k].forEach((l,i)=>{const ax=l.x1*sw,ay=l.y1*sh,dx=l.x2*sw-ax,dy=l.y2*sh-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy))),v=Math.hypot(x-ax-t*dx,y-ay-t*dy);if(v<d){d=v;b=[k,i]}});return b};
const info=l=>{const{sw,sh}=sheet,dx=(l.x2-l.x1)*sw,dy=(l.y2-l.y1)*sh;return{x:l.x1*sw,y:l.y1*sh,x2:l.x2*sw,y2:l.y2*sh,len:Math.hypot(dx,dy),a:ang(dx,dy)}};
// 点のまわりの、となり合う線の角度
const around=(x,y)=>{const{sw,sh}=sheet,g=ed._g,i=g.P.findIndex(p=>Math.hypot(p[0]-x,p[1]-y)<.6);if(i<0)return[];const r=g.seg.filter(s=>s.a===i||s.b===i).map(s=>{const q=g.P[s.a===i?s.b:s.a];return ang(q[0]-g.P[i][0],q[1]-g.P[i][1])}).sort((a,b)=>a-b);if(r.length<2)return[];
  return r.map((a,k)=>{const w=(r[(k+1)%r.length]-a+360)%360,m=(a+w/2)*Math.PI/180;return{a,w,m}}).filter(v=>{const X=x+Math.cos(v.m)*.5,Y=y+Math.sin(v.m)*.5;return NS.inside(S.out,X/sw,Y/sh)})};
function overlay(u){const{sw,sh}=sheet,tx=(x,y,t,c='var(--ink)')=>`<text x="${x}" y="${sh-y}" font-size="${13*u}" text-anchor="middle" dominant-baseline="central" font-weight="700" fill="${c}" stroke="var(--bg)" stroke-width="${4*u}" paint-order="stroke">${t}</text>`;
  const arcs=(x,y)=>around(x,y).map(v=>{const R=20*u,p=t=>[x+R*Math.cos(t*Math.PI/180),sh-y-R*Math.sin(t*Math.PI/180)],[ax,ay]=p(v.a),[bx,by]=p(v.a+v.w);return`<path d="M${ax} ${ay}A${R} ${R} 0 ${v.w>180?1:0} 0 ${bx} ${by}" fill="none" stroke="var(--ink)" stroke-width="${1.5*u}"/>`+tx(x+Math.cos(v.m)*40*u,y+Math.sin(v.m)*36*u,fa(v.w))}).join('');
  let s='',m='';const say=v=>`長さ ${v.len.toFixed(1)}mm　角度 ${fa(v.a)}<br>始点（${v.x.toFixed(1)}, ${v.y.toFixed(1)}）→ 終点（${v.x2.toFixed(1)}, ${v.y2.toFixed(1)}）`;
  if(drag){const v=info(drag);m=say(v);if(v.len>1){const R=26*u,a=v.a*Math.PI/180;s+=`<line x1="${v.x}" x2="${v.x+R*1.5}" y1="${sh-v.y}" y2="${sh-v.y}" stroke="var(--sub)" stroke-width="${u}"/><path d="M${v.x+R} ${sh-v.y}A${R} ${R} 0 ${v.a>180?1:0} 0 ${v.x+R*Math.cos(a)} ${sh-v.y-R*Math.sin(a)}" fill="none" stroke="var(--ink)" stroke-width="${1.5*u}"/>`;
      const lx=Math.max(30*u,Math.min(sw-30*u,v.x2)),ly=v.y2>sh-50*u?v.y2-44*u:v.y2+44*u;s+=tx(lx,ly,fa(v.a))}}
  else if(sel&&sel.k){const l=S[sel.k][sel.i];if(l){const v=info(l);m=say(v);s+=`<line x1="${v.x}" y1="${sh-v.y}" x2="${v.x2}" y2="${sh-v.y2}" stroke="var(--ink)" stroke-width="${7*u}" opacity=".25" stroke-linecap="round"/><circle cx="${v.x}" cy="${sh-v.y}" r="${5*u}" fill="var(--ink)"/>`+tx((v.x+v.x2)/2,(v.y+v.y2)/2,fa(v.a))}}
  else if(sel){const x=sel.x*sw,y=sel.y*sh,A=around(x,y);m=`点（${x.toFixed(1)}, ${y.toFixed(1)}）<br>${A.length?'まわりの角度 '+A.map(v=>fa(v.w)).join('、'):'この点に線はありません'}`;s+=arcs(x,y)+`<circle cx="${x}" cy="${sh-y}" r="${5*u}" fill="var(--ink)"/>`}
  $('rd').innerHTML=m||(S.tool===2?'線か交点をタップすると、角度が出ます。':S.tool===9?'折り曲げずに、跡だけをつける線です。ドラッグして引きます。':isDraw()?'ドットからドットへドラッグすると、線を引けます。':'線をタップするか、囲んで選びます。囲むときは、線の全体が入るようにします。');$('ne').disabled=!(sel&&sel.k);return s}
const isDraw=()=>S.tool===1||S.tool===-1||S.tool===9,TM=()=>S.tool===9?0:S.tool;
ed.onpointerdown=e=>{e.preventDefault();const[x,y]=pos(e),{sw,sh}=sheet;if(isDraw()){sel=null;const p=snapP(e);drag={x1:p[0],y1:p[1],x2:p[0],y2:p[1]};ed.setPointerCapture(e.pointerId);drawE();return}
  const b=hit(x,y);
  if(S.tool===2){const q=near(x,y,16);if(q)sel={x:q[0]/sw,y:q[1]/sh};else if(b){sel={k:b[0],i:b[1]};const v=info(S[b[0]][b[1]]);$('nx').value=+v.x.toFixed(2);$('ny').value=+v.y.toFixed(2);$('na').value=+v.a.toFixed(2);$('nn').value=+v.len.toFixed(2)}else sel=null;drawE();return}
  box=[x,y,x,y];ed.setPointerCapture(e.pointerId)};
ed.onpointermove=e=>{if(box){const[x,y]=pos(e);box[2]=x;box[3]=y;drawE();return}if(!drag)return;const p=snapP(e,drag);drag.x2=p[0];drag.y2=p[1];drawE()};
ed.onpointerup=()=>{if(box){const[a,b,c,d]=box,{sw,sh}=sheet,t=3*ed._u;box=null;
    if(Math.hypot(c-a,d-b)<8*ed._u){const h=hit(a,b);if(h){const l=S[h[0]][h[1]];pick.has(l)?pick.delete(l):pick.add(l)}}
    else{const q=(x,y)=>x*sw>=Math.min(a,c)-t&&x*sw<=Math.max(a,c)+t&&y*sh>=Math.min(b,d)-t&&y*sh<=Math.max(b,d)+t;lines().forEach(l=>{if(q(l.x1,l.y1)&&q(l.x2,l.y2))pick.add(l)})}
    sbar();drawE();return}if(!drag)return;const l=drag;drag=null;if(Math.hypot((l.x2-l.x1)*sheet.sw,(l.y2-l.y1)*sheet.sh)>.9){push();S.user.push({...l,mv:TM()});sel={k:'user',i:S.user.length-1};later()}drawE()};ed.onpointercancel=()=>{drag=box=null;drawE()};
// 選んだ線への操作
const cnt=()=>{const c=[0,0,0];pick.forEach(l=>c[l.mv>0?0:l.mv<0?1:2]++);return c};
function sbar(){$('sb').hidden=S.tool!==3;$('sb').style.display=S.tool===3?'':'none';const c=cnt(),k=pick.size;$('sc').textContent=k?`${k}本を選択中（山${c[0]}・谷${c[1]}・折り筋${c[2]}）`:'選んだ線はありません';document.querySelectorAll('[data-o]').forEach(b=>b.disabled=b.dataset.o==='all'?!lines().length:!k);$('fa').disabled=!lines().some(l=>l.mv)}
const change=f=>{push();sel=null;const nx=new Set();for(const k of['base','user'])S[k]=S[k].flatMap(l=>{if(!pick.has(l))return[l];const q=f(l);if(!q)return[];nx.add(q);return[q]});pick=nx;sbar();drawE();later()};
$('sb').onclick=e=>{const o=e.target.dataset.o;if(o===undefined)return;if(o==='all'){pick=new Set(lines());sbar();drawE()}else if(o==='none'){pick=new Set();sbar();drawE()}else if(o==='del')change(()=>null);else if(o==='flip')change(l=>({...l,mv:-l.mv||0}));else change(l=>({...l,mv:+o}))};
$('fa').onclick=()=>{const old=pick,all=lines(),was=all.map(l=>old.has(l));pick=new Set(all);change(l=>({...l,mv:-l.mv||0}));pick=new Set(lines().filter((l,i)=>was[i]));sbar();drawE()};
addEventListener('keydown',e=>{if(S.tool===3&&pick.size&&(e.key==='Delete'||e.key==='Backspace')&&!/INPUT|SELECT/.test(e.target.tagName)){e.preventDefault();change(()=>null)}});
const numL=()=>{const{sw,sh}=sheet,[x,y,a,l]=['nx','ny','na','nn'].map(i=>parseFloat($(i).value));if(![x,y,a,l].every(isFinite)||x<0||x>sw+.01||y<0||y>sh+.01||l<=0){$('rd').textContent=`始点は左から0〜${sw.toFixed(1)}mm、下から0〜${sh.toFixed(1)}mm、長さは0より大きい数にしてください。`;return}
  const X=Math.min(x,sw),Y=Math.min(y,sh),r=a*Math.PI/180,t=Math.min(l,reach(X,Y,r));if(t<.9){$('rd').textContent='この向きにはシートがありません。角度か始点を変えてください。';return}return{x1:X/sw,y1:Y/sh,x2:(X+t*Math.cos(r))/sw,y2:(Y+t*Math.sin(r))/sh}};
const addN=mv=>{const l=numL();if(!l)return;push();S.user.push({...l,mv});sel={k:'user',i:S.user.length-1};drawE();later()};
$('nm').onclick=()=>addN(1);$('nv').onclick=()=>addN(-1);$('nc').onclick=()=>addN(0);$('ne').onclick=()=>{const l=numL();if(!l||!sel||!sel.k)return;push();const o=S[sel.k][sel.i];S[sel.k][sel.i]={...o,...l};drawE();later()};
$('gd').onchange=e=>{S.gd=+e.target.value;drawE();keep()};$('as').onchange=e=>{S.as=+e.target.value;drawE();keep()};
const load=j=>{Object.assign(S,JSON.parse(j));sel=null;pick=new Set();size();sync();later()};
$('un').onclick=()=>{if(hist.length){fut.push(snap());load(hist.pop())}};$('re').onclick=()=>{if(fut.length){hist.push(snap());load(fut.pop())}};
// 立体図
const cv=$('cv');let yaw=-.55,pit=.38,hold=null;
const ramp=[[59,111,181],[143,195,216],[244,230,162],[238,148,64],[198,47,36]],col=(v,s)=>{v=Math.max(0,Math.min(.9999,v))*4;const i=v|0,f=v-i;return`rgb(${ramp[i].map((c,k)=>Math.round((c+(ramp[i+1][k]-c)*f)*s)).join()})`};
function draw3(){if(!R)return;const r=R[S.dir],w=cv.clientWidth,dp=Math.min(2,devicePixelRatio||1);cv.width=cv.height=w*dp;const x=cv.getContext('2d');x.scale(dp,dp);
  const N=r.Y.length/3,U=S.color==='mode'?r.mode:r.U;let um=0;const mag=new Float64Array(N);for(let i=0;i<N;i++){mag[i]=Math.hypot(U[3*i],U[3*i+1],U[3*i+2]);um=Math.max(um,mag[i])}
  const big=Math.max(...r.size),k=um?big*.05/um:0,cx=r.mn.map((v,i)=>v+r.size[i]/2),sc=w*.6/big,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pit),sp=Math.sin(pit),P=[];
  const pj=(a,b,c)=>{const X=a*cy+c*sy,Z=-a*sy+c*cy;return[w/2+X*sc,w/2-(b*cp-Z*sp)*sc,b*sp+Z*cp]};
  for(let i=0;i<N;i++)P.push(pj(r.Y[3*i]+k*U[3*i]-cx[0],r.Y[3*i+1]+k*U[3*i+1]-cx[1],r.Y[3*i+2]+k*U[3*i+2]-cx[2]));
  const sv=[...r.vm].sort((a,b)=>a-b),vmx=sv[Math.floor(sv.length*.98)]||1;
  const T=r.T.map((t,i)=>[t,(P[t[0]][2]+P[t[1]][2]+P[t[2]][2])/3,S.color==='vm'?r.vm[i]/vmx:(mag[t[0]]+mag[t[1]]+mag[t[2]])/3/(um||1)]).sort((a,b)=>a[1]-b[1]);
  const C=new Map();r.seg.forEach(s=>C.set(Math.min(s[0],s[1])*1e5+Math.max(s[0],s[1]),s[2]?1:2));x.lineJoin='round';
  for(const[t,,v]of T){const[a,b,c]=t.map(i=>P[i]),ux=b[0]-a[0],uy=b[1]-a[1],uz=(b[2]-a[2])*sc,vx=c[0]-a[0],vy=c[1]-a[1],vz=(c[2]-a[2])*sc,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1,sh=.72+.28*Math.abs((nx*.35-ny*.5+nz*.79)/l);
    x.fillStyle=x.strokeStyle=col(v,sh);x.lineWidth=.7;x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.lineTo(c[0],c[1]);x.closePath();x.fill();x.stroke();
    x.strokeStyle='#1b2230';x.lineWidth=1.3;for(let q=0;q<3;q++){const i=t[q],j=t[(q+1)%3];const cm=C.get(Math.min(i,j)*1e5+Math.max(i,j));if(cm){x.lineWidth=cm===1?1.4:.6;x.beginPath();x.moveTo(P[i][0],P[i][1]);x.lineTo(P[j][0],P[j][1]);x.stroke()}}}
  const ink=getComputedStyle(cv).color;x.strokeStyle=x.fillStyle=ink;x.lineWidth=3;const ar=(p,q)=>{const a=Math.atan2(q[1]-p[1],q[0]-p[0]),d=Math.hypot(q[0]-p[0],q[1]-p[1]);if(d<6)return;x.beginPath();x.moveTo(...p);x.lineTo(q[0]-9*Math.cos(a),q[1]-9*Math.sin(a));x.stroke();x.beginPath();x.moveTo(q[0],q[1]);x.lineTo(q[0]-12*Math.cos(a-.45),q[1]-12*Math.sin(a-.45));x.lineTo(q[0]-12*Math.cos(a+.45),q[1]-12*Math.sin(a+.45));x.fill()};
  const s=r.size;if(S.dir==='top')for(const f of[-.3,0,.3])ar(pj(f*s[0],s[1]/2+big*.24,0).slice(0,2),pj(f*s[0],s[1]/2+big*.05,0).slice(0,2));
  else for(const f of[-.25,.25])ar(pj(f*s[0],0,s[2]/2+big*.42).slice(0,2),pj(f*s[0],0,s[2]/2+big*.04).slice(0,2));
  $('k0').textContent=S.color==='vm'?'弱くかかる':'動かない';$('k1').textContent=S.color==='vm'?'強くかかる':'大きく動く'}
cv.onpointerdown=e=>{hold=[e.clientX,e.clientY];cv.setPointerCapture(e.pointerId)};cv.onpointermove=e=>{if(!hold)return;yaw+=(e.clientX-hold[0])*.01;pit=Math.max(-1.4,Math.min(1.4,pit+(e.clientY-hold[1])*.01));hold=[e.clientX,e.clientY];draw3()};cv.onpointerup=cv.onpointercancel=()=>hold=null;
// 入力
function sync(){for(const[k,,u,,,,t]of[...F1,...F2]){const e=$('p_'+k);if(document.activeElement!==e||t!=='n')e.value=S.p[k];if(!t)$('v_'+k).textContent=S.p[k]+u}
  const kd=S.p.kind;$('p_gam').disabled=$('p_n').disabled=kd!=='miura';$('p_m').disabled=kd==='flat';
  document.querySelectorAll('[data-p]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===kd));document.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.t===S.tool));document.querySelectorAll('[data-c]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.c===S.color));
  $('dr').textContent=S.dir==='top'?'表示：上から':'表示：横から';calm();sbar();$('gd').value=S.gd;$('as').value=S.as;drawE()}
let grp=0;for(const[k,,,a,b,,t]of[...F1,...F2])$('p_'+k).addEventListener('input',e=>{const v=parseFloat(e.target.value),ok=t==='s'||(v>=a&&v<=b);if(t==='n')e.target.style.borderColor=ok?'':'var(--m)';if(!ok){$('st').textContent=`入力できる範囲は${a}〜${b}です。`;return}
  if(Date.now()-grp>800)push();grp=Date.now();if(S.lock&&(k==='W'||k==='H')){const o=k==='W'?'H':'W',nv=S.p[o]*v/S.p[k];if(nv<50||nv>1000){$('st').textContent='縦横の比を保つと、もう一方が50〜1000mmに入りません。';return}S.p[o]=+nv.toFixed(3)}S.p[k]=v;if(['gam','th','m','n','W','H'].includes(k)){sel=null;pick=new Set();regen()}sync();later()});
$('pre').onclick=e=>{const k=e.target.dataset.p;if(!k)return;push();sel=null;pick=new Set();S.p.kind=k;S.user=[];S.out=null;S.lock=0;if(bg)$('bx').onclick();if(k!=='flat'||S.p.W%1||S.p.H%1){S.p.W=Math.round(S.p.W);S.p.H=Math.round(S.p.H)}regen();if(k==='flat')S.tool=1;sync();later()};
$('tool').onclick=e=>{const t=e.target.dataset.t;if(t===undefined)return;S.tool=+t;sel=null;pick=new Set();sync();keep()};
$('cm').onclick=e=>{const c=e.target.dataset.c;if(c)S.color=c;else if(e.target.id==='dr')S.dir=S.dir==='top'?'side':'top';else return;sync();draw3();keep()};
$('save').onclick=()=>{if(!R)return;const p=R.p,b=(p.kind==='miura'?`ミウラ${p.gam}°`:p.kind==='wave'?'波板':'自作')+(S.user.length?'＋線':'')+` ${p.t}mm`;let nm=b,i=2;while(S.saved.some(s=>s.name===nm))nm=b+' '+i++;S.saved.push({name:nm,top:R.top.fail/9.81,side:R.side.fail/9.81});if(S.saved.length>8)S.saved.shift();bars();keep()};
$('sv').onclick=e=>{if(e.target.dataset.i){S.saved.splice(+e.target.dataset.i,1);bars();keep()}};
function calm(){const c=S.cal,L=[['topF','上からの強さ'],['topD','上からのたわみ'],['sideF','横からの強さ'],['sideD','横からのたわみ']].filter(x=>c[x[0]]).map(x=>`${x[1]} ×${+c[x[0]].toPrecision(3)}`);$('calm').textContent=L.length?'補正中：'+L.join('、'):'補正なし'}
$('cal').onclick=()=>{if(!R)return;const c={...S.cal};let ok=0;for(const[i,k,v]of[['e1','topF',R.top.fail/9.81],['e2','topD',R.top.def],['e3','sideF',R.side.fail/9.81],['e4','sideD',R.side.def]]){const x=parseFloat($(i).value);if(x>0){c[k]=x/v;ok++}}if(!ok){$('calm').textContent='0より大きい数を1つ以上入れてください';return}S.cal=c;calm();show();G3();keep()};
$('cal0').onclick=()=>{S.cal={};calm();show();G3();keep()};
// ---- 読み込み画面 ----
const IM=Importer();let im=null,bg=null;const KS=[['1','山折り'],['-1','谷折り'],['0','折り筋（跡）'],['cut','切る線（外形）'],['no','使わない']];
const say=t=>{$('ims').textContent=t};
const openF=async f=>{if(!f)return;$('imp').hidden=false;$('imv').hidden=$('imi').hidden=true;$('go').disabled=true;im=null;say('読み込み中…');$('imp').scrollIntoView({block:'start'});
  try{if((/^image\/(?!svg)/.test(f.type)&&!/\.(dxf|cp|fold|svg)$/i.test(f.name))||/\.(png|jpe?g|webp|gif|bmp|heic)$/i.test(f.name)){const u=URL.createObjectURL(f),i=new Image();await new Promise((r,j)=>{i.onload=r;i.onerror=()=>j('この画像は開けません。PNGかJPEGにしてください');i.src=u});im={img:u,w:i.naturalWidth,h:i.naturalHeight,crop:[0,0,1,1]};$('imi').hidden=false;$('go').disabled=false;$('iw').value=S.p.W;say(`${f.name}：下絵として使い、上から線をなぞります。`);imgV();return}
    if(/\.pdf$/i.test(f.name)||f.type==='application/pdf')throw'PDFは読めません。同じ図のSVGかDXFを選ぶか、画面を画像で保存して下絵にしてください';
    if(f.size>2e7)throw'ファイルが大きすぎます（20MBまで）';const d=IM.parse(f.name,await f.text());if(!d.segs.length)throw'線が見つかりませんでした';
    im={d,k:Object.fromEntries(d.groups.map(g=>[g.key,g.kind])),part:0,rot:0,name:f.name,w:null};$('imv').hidden=false;$('img').innerHTML=d.groups.slice(0,24).map((g,i)=>`<label for="ig${i}"><span style="display:inline-block;width:22px;height:4px;vertical-align:middle;margin-right:6px;background:${/^[#\w(),.% ]+$/.test(g.color)?esc(g.color):'#000'};outline:1px solid var(--line)"></span>${esc(g.name)}（${g.n}本）<select id="ig${i}" data-g="${i}">${KS.map(([v,l])=>`<option value="${v}"${String(g.kind)===v?' selected':''}>${l}</option>`).join('')}</select></label>`).join('');remake()}
  catch(e){say(typeof e==='string'?e:'このファイルは読めませんでした。別の形式で保存して試してください。')}};
function remake(){const r=IM.parts(im.d,im.k);im.ps=r.parts;im.part=Math.min(im.part,Math.max(0,r.parts.length-1));$('ip').innerHTML=r.parts.map((p,i)=>`<option value="${i}">${i+1}：${p.W.toFixed(0)}×${p.H.toFixed(0)}mm・折り線${p.fold.length}本</option>`).join('');$('ip').value=im.part;im.notes=[...im.d.notes,...r.notes];im.w=null;view()}
const cur=()=>{const p=im.ps[im.part];if(!p)return null;let q={W:p.W,H:p.H,out:p.out.map(s=>s.slice()),fold:p.fold.map(f=>({mv:f.mv,p:f.p.slice()})),holes:p.holes};for(let i=0;i<im.rot;i++){const H=q.H,t=s=>[H-s[1],s[0],H-s[3],s[2]];q={W:q.H,H:q.W,out:q.out.map(t),fold:q.fold.map(f=>({mv:f.mv,p:t(f.p)})),holes:q.holes}}return q};
function view(){const p=cur();$('go').disabled=true;if(!p){$('ipv').innerHTML='';say('線の種類を選んでください。');return}
  if(im.w==null){im.w=+p.W.toFixed(2);$('ix').value=im.w}const k=im.w/p.W,h=p.H*k,m=Math.max(p.W,p.H)*.03;$('ipv').setAttribute('viewBox',`${-m} ${-m} ${p.W+2*m} ${p.H+2*m}`);const w=Math.max(p.W,p.H)/250,ln=(s,c,z,d='')=>`<line x1="${s[0]}" y1="${p.H-s[1]}" x2="${s[2]}" y2="${p.H-s[3]}" stroke="var(--${c})" stroke-width="${z*w}" ${d}/>`;
  $('ipv').innerHTML=p.out.map(s=>ln(s,'ink',1.6)).join('')+p.fold.map(f=>ln(f.p,f.mv>0?'m':f.mv<0?'v':'ink',f.mv?1.1:.6,f.mv<0?`stroke-dasharray="${5*w} ${3*w}"`:'')).join('');
  const c=[0,0,0];p.fold.forEach(f=>c[f.mv>0?0:f.mv<0?1:2]++);let e='';if(p.fold.length>600)e='線が多すぎます（600本まで）。';else if(!(im.w>=50&&im.w<=1000&&h>=50&&h<=1000))e='幅と高さは、どちらも50〜1000mmになるようにしてください。';
  const L=z=>p.out.reduce((s,q)=>s+(Math.abs(q[1]-z)<p.H*.003&&Math.abs(q[3]-z)<p.H*.003?Math.abs(q[2]-q[0]):0),0),fl=Math.min(L(0),L(p.H))/p.W<.4;
  say(`${im.name}：${im.w.toFixed(1)}×${h.toFixed(1)}mm、山${c[0]}・谷${c[1]}・折り筋${c[2]}。${e}${e?'':fl?'上下の端がまっすぐでないため、強さが正しく出ないことがあります。90°回すと合う場合があります。':''}${im.notes.length?'（'+im.notes.join('。')+'）':''}`);$('go').disabled=!!e}
$('imb').onclick=()=>$('imf').click();$('imf').onchange=e=>{openF(e.target.files[0]);e.target.value=''};
addEventListener('dragover',e=>e.preventDefault());addEventListener('drop',e=>{e.preventDefault();openF(e.dataTransfer.files[0])});
$('img').onchange=e=>{const v=e.target.value,g=im.d.groups[+e.target.dataset.g];im.k[g.key]=v==='cut'||v==='no'?v:+v;remake()};
$('ip').onchange=e=>{im.part=+e.target.value;im.w=null;view()};$('ix').oninput=e=>{im.w=parseFloat(e.target.value)||0;view()};$('ir').onclick=()=>{im.rot=(im.rot+1)%4;im.w=null;view()};
$('ic').onclick=()=>{$('imp').hidden=true;if(im&&im.img&&(!bg||bg.u!==im.img))URL.revokeObjectURL(im.img);im=null};
// 下絵（画像）
let cd=null;function imgV(){const v=$('iiv'),c=im.crop;v.setAttribute('viewBox',`0 0 ${im.w} ${im.h}`);v.innerHTML=`<image href="${im.img}" width="${im.w}" height="${im.h}"/><path fill-rule="evenodd" fill="#000" fill-opacity=".5" d="M0 0H${im.w}V${im.h}H0ZM${c[0]*im.w} ${c[1]*im.h}H${c[2]*im.w}V${c[3]*im.h}H${c[0]*im.w}Z"/><rect x="${c[0]*im.w}" y="${c[1]*im.h}" width="${(c[2]-c[0])*im.w}" height="${(c[3]-c[1])*im.h}" fill="none" stroke="#f2b705" stroke-width="${im.w/150}"/>`}
const ipos=e=>{const r=$('iiv').getBoundingClientRect(),f=v=>Math.max(0,Math.min(1,v));return[f((e.clientX-r.left)/r.width),f((e.clientY-r.top)/r.height)]};
$('iiv').onpointerdown=e=>{e.preventDefault();cd=ipos(e);$('iiv').setPointerCapture(e.pointerId)};$('iiv').onpointermove=e=>{if(!cd)return;const p=ipos(e);if(Math.abs(p[0]-cd[0])>.03&&Math.abs(p[1]-cd[1])>.03){im.crop=[Math.min(p[0],cd[0]),Math.min(p[1],cd[1]),Math.max(p[0],cd[0]),Math.max(p[1],cd[1])];imgV()}};$('iiv').onpointerup=$('iiv').onpointercancel=()=>cd=null;
$('bo').oninput=e=>{if(bg){bg.o=+e.target.value;drawE()}};$('bx').onclick=()=>{if(bg)URL.revokeObjectURL(bg.u);bg=null;$('bgc').hidden=true;drawE()};
const take=(W,H)=>{push();sel=null;pick=new Set();S.p.kind='flat';S.p.W=+W.toFixed(3);S.p.H=+H.toFixed(3);S.base=[];S.lock=1};
$('go').onclick=()=>{if(!im)return;if(im.img){const w=parseFloat($('iw').value),c=im.crop,h=w*(c[3]-c[1])*im.h/((c[2]-c[0])*im.w);if(!(w>=50&&w<=1000&&h>=50&&h<=1000)){say('幅と高さが、どちらも50〜1000mmになるように、幅か範囲を直してください。');return}take(w,h);S.user=[];S.out=null;if(bg&&bg.u!==im.img)URL.revokeObjectURL(bg.u);bg={u:im.img,c,o:+$('bo').value};$('bgc').hidden=false;S.tool=1}
  else{const p=cur();take(im.w,p.H*im.w/p.W);const n=(v,m)=>Math.max(0,Math.min(1,v/m));S.user=p.fold.map(f=>({x1:n(f.p[0],p.W),y1:n(f.p[1],p.H),x2:n(f.p[2],p.W),y2:n(f.p[3],p.H),mv:f.mv}));S.out=IM.isRect(p)?null:p.out.map(s=>({x1:n(s[0],p.W),y1:n(s[1],p.H),x2:n(s[2],p.W),y2:n(s[3],p.H)}));if(bg)$('bx').onclick();S.tool=3}
  im=null;$('imp').hidden=true;size();sync();later();$('tool').scrollIntoView({block:'start'})};
const start=d=>{let o=d&&d.p?d:null;if(!o)try{o=JSON.parse(localStorage.getItem('oriita1'))}catch(e){}
  if(o&&o.p){S={...S,...o,p:{...DEF,...o.p}};if(!S.tool)S.tool=3;size()}else regen();sync();G3();calc()};
const ro=new ResizeObserver(()=>{drawE();show();draw3();G3()});ro.observe($('cv'));
window.claude?.hot?.snapshot(()=>S);window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);
}
