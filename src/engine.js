// 折り板の計算エンジン（単位：mm, N, MPa）
function Engine(){
const S={};
const RAD=Math.PI/180;
// ---- ミウラ折りの寸法比 ----
S.ratio=(gam,th)=>{const s=Math.sin(th*RAD)*Math.sin(gam*RAD),L=Math.sqrt(1-s*s);
  if(gam>=89.9)return{L,S:1,V:0,H:s};
  const k=Math.cos(th*RAD)*Math.tan(gam*RAD),q=Math.sqrt(1+k*k);return{L,S:k/q/Math.sin(gam*RAD),V:1/q,H:s}};
// ---- 決まった形の折り筋。戻り値：シート寸法と線（座標は0〜1） ----
S.preset=o=>{const{kind,W,H,gam:g0,th,m,n}=o;
  if(kind==='flat')return{sw:W,sh:H,lines:[]};
  const gam=kind==='wave'?90:g0,r=S.ratio(gam,th),sw=W/r.L,sh=H/r.S,rows=kind==='wave'?1:n,a=sw/m,bh=sh/rows,v=gam>=89.9?0:bh/Math.tan(gam*RAD);
  const px=(i,j)=>i*a+(j%2?v/2:-v/2),t=[Math.cos(th*RAD)*Math.tan(gam*RAD)];
  const e1=s=>[r.L,0,s*r.H],e2=s=>gam>=89.9?[0,1,0]:[s*r.V,t[0]*r.V,0];
  const cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nz=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)};
  const ang=(p,q)=>Math.acos(Math.max(-1,Math.min(1,p[0]*q[0]+p[1]*q[1]+p[2]*q[2])));
  const rz=ang(nz(cr(e1(1),e2(1))),nz(cr(e1(-1),e2(1)))),rs=ang(nz(cr(e1(1),e2(1))),nz(cr(e1(1),e2(-1))));
  const out=[],add=(x1,y1,x2,y2,mv,rho)=>{ // 左右の端で切る
    let t0=0,t1=1;const dx=x2-x1;
    if(Math.abs(dx)<1e-9){if(x1<=1e-6||x1>=sw-1e-6)return}
    else{let p=(0-x1)/dx,q=(sw-x1)/dx;if(p>q)[p,q]=[q,p];t0=Math.max(t0,p);t1=Math.min(t1,q);if(t1-t0<1e-6)return}
    out.push({x1:(x1+dx*t0)/sw,y1:(y1+(y2-y1)*t0)/sh,x2:(x1+dx*t1)/sw,y2:(y1+(y2-y1)*t1)/sh,mv,rho})};
  for(let i=1;i<m;i++)for(let j=0;j<rows;j++)add(px(i,j),j*bh,px(i,j+1),(j+1)*bh,i%2?1:-1,rz);
  for(let j=1;j<rows;j++)for(let i=0;i<m;i++)add(i?px(i,j):0,j*bh,i===m-1?sw:px(i+1,j),j*bh,(i+j)%2?-1:1,rs);
  return{sw,sh,lines:out}};
// ---- 線どうしの交点で分割して、点と線分にする ----
// 外形（省略時は長方形）。out は {x1,y1,x2,y2} の並びで、座標は0〜1
S.inside=(out,x,y)=>{if(!out)return x>0&&x<1&&y>0&&y<1;let c=false;for(const s of out)if((s.y1>y)!==(s.y2>y)&&x<s.x1+(y-s.y1)/(s.y2-s.y1)*(s.x2-s.x1))c=!c;return c};
S.graph=(lines,sw,sh,out)=>{
  const tol=Math.max(sw,sh)*2e-3,P=[],pt=(x,y)=>{x=Math.min(sw,Math.max(0,x));y=Math.min(sh,Math.max(0,y));
    if(x<tol)x=0;if(x>sw-tol)x=sw;if(y<tol)y=0;if(y>sh-tol)y=sh;
    for(let i=0;i<P.length;i++)if(Math.hypot(P[i][0]-x,P[i][1]-y)<tol)return i;P.push([x,y]);return P.length-1};
  if(!out)[[0,0],[sw,0],[sw,sh],[0,sh]].forEach(p=>pt(...p));
  const onE=(x,y)=>!out?(x<tol||x>sw-tol||y<tol||y>sh-tol):out.some(s=>{const ax=s.x1*sw,ay=s.y1*sh,dx=s.x2*sw-ax,dy=s.y2*sh-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-ax-t*dx,y-ay-t*dy)<tol});
  let L=[];lines.forEach((l,k)=>{const a=pt(l.x1*sw,l.y1*sh),b=pt(l.x2*sw,l.y2*sh);if(a!==b)L.push({a,b,k,mv:l.mv,rho:l.rho})});
  if(out)for(const s of out){const a=pt(s.x1*sw,s.y1*sh),b=pt(s.x2*sw,s.y2*sh);if(a!==b)L.push({a,b,k:-1,mv:0,rho:0})}
  else for(let k=0;k<4;k++)L.push({a:k,b:(k+1)%4,k:-1,mv:0,rho:0});
  for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){
    const p=P[L[i].a],q=P[L[i].b],r=P[L[j].a],s=P[L[j].b],dx=q[0]-p[0],dy=q[1]-p[1],ex=s[0]-r[0],ey=s[1]-r[1],d=dx*ey-dy*ex;
    if(Math.abs(d)<1e-6)continue;const u=((r[0]-p[0])*ey-(r[1]-p[1])*ex)/d,v=((r[0]-p[0])*dy-(r[1]-p[1])*dx)/d;
    if(u>-1e-9&&u<1+1e-9&&v>-1e-9&&v<1+1e-9)pt(p[0]+u*dx,p[1]+u*dy)}
  const seg=new Map();
  for(const l of L){const p=P[l.a],q=P[l.b],len=Math.hypot(q[0]-p[0],q[1]-p[1]),on=[];
    P.forEach((r,i)=>{const t=((r[0]-p[0])*(q[0]-p[0])+(r[1]-p[1])*(q[1]-p[1]))/len/len,d=Math.abs((r[0]-p[0])*(q[1]-p[1])-(r[1]-p[1])*(q[0]-p[0]))/len;
      if(i===l.a)on.push([0,i]);else if(i===l.b)on.push([1,i]);else if(t>0&&t<1&&d<tol)on.push([t,i])});
    on.sort((a,b)=>a[0]-b[0]);
    for(let i=0;i+1<on.length;i++){const a=on[i][1],b=on[i+1][1],key=Math.min(a,b)+'_'+Math.max(a,b),x=(P[a][0]+P[b][0])/2,y=(P[a][1]+P[b][1])/2;
      const edge=l.k<0||onE(x,y);if(out&&!edge&&!S.inside(out,x/sw,y/sh))continue;
      if(!seg.has(key)||(!edge&&l.k>=0&&(l.mv||!seg.get(key).mv)))seg.set(key,edge?{a,b,mv:0,rho:0,k:-1}:{a,b,mv:l.mv,rho:l.rho,k:l.k})}}
  const use=new Map(),Q=[],id=i=>{if(!use.has(i)){use.set(i,Q.length);Q.push(P[i])}return use.get(i)},sg=[...seg.values()].map(s=>({...s,a:id(s.a),b:id(s.b)}));
  return{P:Q,seg:sg,out,edge:Q.map(p=>onE(p[0],p[1]))}};
// ---- 平らに折れるかの確認（川崎・前川の条件） ----
S.check=(g,sw,sh)=>{const bad=[];g.P.forEach((p,i)=>{if(g.edge[i])return;
  const e=g.seg.filter(s=>s.k>=0&&s.mv&&(s.a===i||s.b===i)).map(s=>{const q=g.P[s.a===i?s.b:s.a];return{t:Math.atan2(q[1]-p[1],q[0]-p[0]),mv:s.mv}}).sort((a,b)=>a.t-b.t);
  if(!e.length)return;let why='';
  if(e.length===1)why='線が途中で止まっています';
  else if(e.length===2){const d=Math.abs(e[1].t-e[0].t);if(Math.abs(d-Math.PI)>.03)why='折り筋が途中で曲がっています';else if(e[0].mv!==e[1].mv)why='1本の線の途中で山と谷が変わっています'}
  else if(e.length%2)why='集まる線の数が奇数です';
  else{let s=0;e.forEach((x,k)=>{let d=(e[(k+1)%e.length].t-x.t+2*Math.PI)%(2*Math.PI);s+=k%2?-d:d});
    if(Math.abs(s)>.06)why='角度が合わず、きれいに畳めません';else if(Math.abs(e.reduce((a,x)=>a+x.mv,0))!==2)why='山と谷の数が合いません（差が2本必要）';
    else if(e.length===4){const w=e.map((x,k)=>(e[(k+1)%4].t-x.t+2*Math.PI)%(2*Math.PI)),m=Math.min(...w),k=w.findIndex(v=>v<m+.02),eq=w.map(v=>v<m+.02),c=eq.filter(Boolean).length;
      if(c===1&&e[k].mv===e[(k+1)%4].mv)why='一番せまい角の両側は、山と谷にする必要があります';
      if(c===2)for(let i=0;i<4;i++)if(eq[i]&&eq[(i+1)%4]&&Math.abs(e[i].mv+e[(i+1)%4].mv+e[(i+2)%4].mv)!==1)why='山と谷の組み合わせが合いません'}}
  if(why)bad.push({x:p[0]/sw,y:p[1]/sh,why})});return bad};
// ---- 角度の指定がない折り筋へ、つじつまの合う曲げ角を割り当てる（4本が集まる点の関係式） ----
S.assign=(g,th)=>{const n=g.seg.length,link=Array.from({length:n},()=>[]),con=(i,j,p)=>{if(p>1e-3){link[i].push([j,p]);link[j].push([i,1/p])}};
  g.P.forEach((p,v)=>{if(g.edge[v])return;const e=[];g.seg.forEach((s,i)=>{if(s.k>=0&&s.mv&&(s.a===v||s.b===v)){const q=g.P[s.a===v?s.b:s.a];e.push({i,mv:s.mv,t:Math.atan2(q[1]-p[1],q[0]-p[0])})}});e.sort((a,b)=>a.t-b.t);
    if(e.length===2)con(e[0].i,e[1].i,1);
    if(e.length===4){const w=e.map((x,k)=>(e[(k+1)%4].t-x.t+2*Math.PI)%(2*Math.PI)),m=e.reduce((s,x)=>s+x.mv,0);if(Math.abs(w[0]+w[2]-Math.PI)>.03||Math.abs(m)!==2)return;
      const k=e.findIndex(x=>x.mv===-m/2),al=w[(k+3)%4],be=w[k],r=Math.cos((al+be)/2)/Math.cos((al-be)/2);con(e[k].i,e[(k+2)%4].i,1);con(e[(k+1)%4].i,e[(k+3)%4].i,1);con(e[(k+1)%4].i,e[k].i,r)}});
  const f=new Float64Array(n);for(let i=0;i<n;i++)if(!f[i]&&g.seg[i].k>=0&&g.seg[i].mv){f[i]=1;const c=[i];for(let h=0;h<c.length;h++)for(const[j,p]of link[c[h]])if(!f[j]){f[j]=f[c[h]]*p;c.push(j)}const m=Math.max(...c.map(j=>f[j]));c.forEach(j=>f[j]/=m)}
  g.seg.forEach((s,i)=>{if(s.rho==null&&s.mv)s.rho=2*Math.atan(Math.tan(th*RAD)*f[i])})};
// ---- 三角形分割 ----
let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
function delaunay(P){const n=P.length;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(const p of P){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
  const s=Math.max(x1-x0,y1-y0),Q=P.map(p=>[p[0]+(rnd()-.5)*s*2e-6,p[1]+(rnd()-.5)*s*2e-6]);
  const cx=(x0+x1)/2,cy=(y0+y1)/2;Q.push([cx-60*s,cy-50*s],[cx+60*s,cy-50*s],[cx,cy+80*s]);
  const mk=(a,b,c)=>{const A=Q[a],B=Q[b],C=Q[c],bx=B[0]-A[0],by=B[1]-A[1],dx=C[0]-A[0],dy=C[1]-A[1],d=2*(bx*dy-by*dx),bb=bx*bx+by*by,cc=dx*dx+dy*dy,ux=(dy*bb-by*cc)/d,uy=(bx*cc-dx*bb)/d;return{v:[a,b,c],x:A[0]+ux,y:A[1]+uy,r:ux*ux+uy*uy}};
  let T=[mk(n,n+1,n+2)];
  for(let i=0;i<n;i++){const p=Q[i],E=new Map(),keep=[];
    for(const t of T){const dx=t.x-p[0],dy=t.y-p[1];if(dx*dx+dy*dy<t.r){for(let k=0;k<3;k++){const a=t.v[k],b=t.v[(k+1)%3],r=b*1e5+a;if(E.has(r))E.delete(r);else E.set(a*1e5+b,[a,b])}}else keep.push(t)}
    T=keep;for(const[a,b]of E.values())T.push(mk(a,b,i))}
  return T.map(t=>t.v).filter(v=>v[0]<n&&v[1]<n&&v[2]<n).filter(v=>{const[a,b,c]=v.map(i=>P[i]);return(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>s*s*2e-6})}
S.mesh=(g,sw,sh,h)=>{seed=7;const P=g.P.map(p=>p.slice()),seg=[];
  for(const s of g.seg){const A=g.P[s.a],B=g.P[s.b],k=h?Math.max(1,Math.round(Math.hypot(B[0]-A[0],B[1]-A[1])/h)):1;let pr=s.a;
    for(let i=1;i<=k;i++){let q=s.b;if(i<k){P.push([A[0]+(B[0]-A[0])*i/k,A[1]+(B[1]-A[1])*i/k]);q=P.length-1}seg.push({a:pr,b:q,mv:s.mv,rho:s.rho,k:s.k});pr=q}}
  if(h){const hy=h*.866;let r=0;for(let y=hy;y<sh-.4*h;y+=hy,r++)for(let x=(r%2?h:h/2);x<sw-.4*h;x+=h){let ok=!g.out||S.inside(g.out,x/sw,y/sh);
      for(const s of g.seg){const A=g.P[s.a],B=g.P[s.b],dx=B[0]-A[0],dy=B[1]-A[1],t=Math.max(0,Math.min(1,((x-A[0])*dx+(y-A[1])*dy)/(dx*dx+dy*dy)));if(Math.hypot(x-A[0]-t*dx,y-A[1]-t*dy)<.6*h){ok=false;break}}
      if(ok)P.push([x,y])}}
  let T,sg=seg;const onB=(a,b)=>[0,1].some(z=>{const m=z?sh:sw,p=P[a][z],q=P[b][z];return(p<1e-6&&q<1e-6)||(p>m-1e-6&&q>m-1e-6)});
  for(let it=0;it<8;it++){T=delaunay(P);const E=new Set();for(const t of T)for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3];E.add(Math.min(a,b)*1e5+Math.max(a,b))}
    const nx=[];let miss=0;for(const s of sg){if(E.has(Math.min(s.a,s.b)*1e5+Math.max(s.a,s.b))||(s.k<0&&onB(s.a,s.b)))nx.push(s);else{miss++;P.push([(P[s.a][0]+P[s.b][0])/2,(P[s.a][1]+P[s.b][1])/2]);const c=P.length-1;nx.push({...s,b:c},{...s,a:c})}}
    sg=nx;if(!miss)break}
  if(g.out)T=T.filter(t=>S.inside(g.out,(P[t[0]][0]+P[t[1]][0]+P[t[2]][0])/3/sw,(P[t[0]][1]+P[t[1]][1]+P[t[2]][1])/3/sh));
  return{P,T,seg:sg}};
// ---- 折った形を求める（辺の長さを保ち、折り目を目標の角度へ） ----
S.fold=(M,th)=>{const n=M.P.length,key=(a,b)=>Math.min(a,b)*1e5+Math.max(a,b),E=new Map();
  for(const t of M.T)for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3],c=t[(k+2)%3],q=key(a,b);if(!E.has(q))E.set(q,{a,b,c:[]});const e=E.get(q);if(e.a===a)e.c.unshift(c);else e.c.push(c)}
  const C=new Map();for(const s of M.seg)if(s.k>=0)C.set(key(s.a,s.b),s.mv*(s.rho==null?2*th*RAD:s.rho));
  const bars=[],hin=[];for(const[q,e]of E){const l=Math.hypot(M.P[e.a][0]-M.P[e.b][0],M.P[e.a][1]-M.P[e.b][1]);bars.push([e.a,e.b,l]);if(e.c.length===2)hin.push([e.a,e.b,e.c[0],e.c[1],l,C.has(q)?C.get(q):0,C.has(q)?1:60])}
  const N=3*n,x=new Float64Array(N);M.P.forEach((p,i)=>{x[3*i]=p[0];x[3*i+1]=p[1]});
  const last=new Float64Array(hin.length),ka=3000;
  const f=(x,g,s,upd)=>{g.fill(0);let e=0;
    for(const[a,b,l]of bars){const A=3*a,B=3*b,dx=x[B]-x[A],dy=x[B+1]-x[A+1],dz=x[B+2]-x[A+2],L=Math.sqrt(dx*dx+dy*dy+dz*dz),d=(L-l)/l;e+=.5*ka*l*d*d;const k=ka*d/L;g[A]-=k*dx;g[A+1]-=k*dy;g[A+2]-=k*dz;g[B]+=k*dx;g[B+1]+=k*dy;g[B+2]+=k*dz}
    for(let h=0;h<hin.length;h++){const[a,b,c,d,l,t,k]=hin[h],A=3*a,B=3*b,I=3*c,J=3*d;
      const ex=x[B]-x[A],ey=x[B+1]-x[A+1],ez=x[B+2]-x[A+2],L=Math.sqrt(ex*ex+ey*ey+ez*ez);
      const px=x[I]-x[A],py=x[I+1]-x[A+1],pz=x[I+2]-x[A+2],qx=x[J]-x[A],qy=x[J+1]-x[A+1],qz=x[J+2]-x[A+2];
      let n1=[ey*pz-ez*py,ez*px-ex*pz,ex*py-ey*px],n2=[qy*ez-qz*ey,qz*ex-qx*ez,qx*ey-qy*ex];
      const s1=n1[0]**2+n1[1]**2+n1[2]**2,s2=n2[0]**2+n2[1]**2+n2[2]**2;
      const cs=n1[0]*n2[0]+n1[1]*n2[1]+n1[2]*n2[2],sn=((n1[1]*n2[2]-n1[2]*n2[1])*ex+(n1[2]*n2[0]-n1[0]*n2[2])*ey+(n1[0]*n2[1]-n1[1]*n2[0])*ez)/L;
      let ph=-Math.atan2(sn,cs);while(ph-last[h]>Math.PI)ph-=2*Math.PI;while(ph-last[h]<-Math.PI)ph+=2*Math.PI;if(upd)last[h]=ph;
      const r=ph-t*s,w=k*l;e+=.5*w*r*r;const m=w*r;
      // dph/dc = +L n1/|n1|^2（山折りを正にする向き）
      const u=L/s1,v=L/s2,tc=(px*ex+py*ey+pz*ez)/L/L,td=(qx*ex+qy*ey+qz*ez)/L/L;
      for(let z=0;z<3;z++){const gc=u*n1[z],gd=v*n2[z];g[I+z]+=m*gc;g[J+z]+=m*gd;g[A+z]-=m*((1-tc)*gc+(1-td)*gd);g[B+z]-=m*(tc*gc+td*gd)}}
    return e};
  S._f=f;S._hin=hin;
  const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s};
  let g=new Float64Array(N),gn=new Float64Array(N),xn=new Float64Array(N);const steps=8;
  for(let st=1;st<=steps;st++){const s=st/steps;let e=f(x,g,s,true),Sx=[],Yx=[],R=[];
    for(let it=0;it<(st===steps?900:250);it++){const q=Float64Array.from(g),al=[];
      for(let i=Sx.length-1;i>=0;i--){al[i]=R[i]*dot(Sx[i],q);for(let z=0;z<N;z++)q[z]-=al[i]*Yx[i][z]}
      const sc=Sx.length?1/(R[R.length-1]*dot(Yx[Yx.length-1],Yx[Yx.length-1])):1/ka;for(let z=0;z<N;z++)q[z]*=sc;
      for(let i=0;i<Sx.length;i++){const b=R[i]*dot(Yx[i],q);for(let z=0;z<N;z++)q[z]+=(al[i]-b)*Sx[i][z]}
      let gd=-dot(g,q);if(gd>=0){Sx=[];Yx=[];R=[];for(let z=0;z<N;z++)q[z]=g[z]/ka;gd=-dot(g,q)}
      let mx=0;for(let z=0;z<N;z++)mx=Math.max(mx,Math.abs(q[z]));let a=Math.min(1,4/mx),en,ok=false;
      for(let k=0;k<30;k++){for(let z=0;z<N;z++)xn[z]=x[z]-a*q[z];en=f(xn,gn,s);if(en<=e+1e-4*a*gd){ok=true;break}a*=.5}
      if(!ok)break;const sv=new Float64Array(N),yv=new Float64Array(N);for(let z=0;z<N;z++){sv[z]=xn[z]-x[z];yv[z]=gn[z]-g[z]}
      const sy=dot(sv,yv);if(sy>1e-12){Sx.push(sv);Yx.push(yv);R.push(1/sy);if(Sx.length>12){Sx.shift();Yx.shift();R.shift()}}
      const de=e-en;x.set(xn);e=f(x,g,s,true);if(de<1e-9*(1+e))break}}
  let str=0,err=0,tot=0,bend=0;for(const[a,b,l]of bars)str=Math.max(str,Math.abs(Math.hypot(x[3*b]-x[3*a],x[3*b+1]-x[3*a+1],x[3*b+2]-x[3*a+2])-l)/l);
  hin.forEach((h,i)=>{if(h[5]){err+=Math.abs(last[i]-h[5])*h[4];tot+=Math.abs(h[5])*h[4]}else if(h[6]!==1)bend=Math.max(bend,Math.abs(last[i]))});
  return{X:x,strain:str,angErr:tot?err/tot:0,bend}};
// ---- 細かい網を、折った形の上へ移す ----
S.map=(C,X,F)=>{const n=F.P.length,Y=new Float64Array(3*n);
  for(let i=0;i<n;i++){const p=F.P[i];let best=null,bd=-1e9;for(const t of C.T){const[a,b,c]=t.map(k=>C.P[k]),d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),u=((p[0]-a[0])*(c[1]-a[1])-(p[1]-a[1])*(c[0]-a[0]))/d,v=((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/d,m=Math.min(u,v,1-u-v);if(m>bd){bd=m;best=[t,1-u-v,u,v];if(m>=0)break}}
    for(let z=0;z<3;z++)Y[3*i+z]=best[1]*X[3*best[0][0]+z]+best[2]*X[3*best[0][1]+z]+best[3]*X[3*best[0][2]+z]}
  return Y};
// ---- DKT曲げ三角形 + 平面応力三角形 ----
function dktB(x,y,xi,et,A2){const ed=[[1,2],[2,0],[0,1]].map(([i,j])=>{const X=x[i]-x[j],Y=y[i]-y[j],l=X*X+Y*Y;return{a:-X/l,b:.75*X*Y/l,c:(.25*X*X-.5*Y*Y)/l,d:-Y/l,e:(.25*Y*Y-.5*X*X)/l}});
  const z=1-xi-et,dx=[-3+4*xi+4*et,4*xi-1,0],dy=[-3+4*xi+4*et,0,4*et-1],mx=[4*et,-4*et,4*(z-xi)],my=[4*xi,4*(z-et),-4*xi];
  const h=(N,M)=>{const X=[],Y=[];for(let i=0;i<3;i++){const p=(i+2)%3,q=(i+1)%3,P=ed[p],Q=ed[q];X.push(1.5*(P.a*M[p]-Q.a*M[q]),P.b*M[p]+Q.b*M[q],N[i]-P.c*M[p]-Q.c*M[q]);Y.push(1.5*(P.d*M[p]-Q.d*M[q]),-N[i]+P.e*M[p]+Q.e*M[q],-(P.b*M[p]+Q.b*M[q]))}return[X,Y]};
  const[Hx1,Hy1]=h(dx,mx),[Hx2,Hy2]=h(dy,my),y31=y[2]-y[0],y12=y[0]-y[1],x31=x[2]-x[0],x12=x[0]-x[1],B=[[],[],[]];
  for(let i=0;i<9;i++){const Xx=(y31*Hx1[i]+y12*Hx2[i])/A2,Xy=(-x31*Hx1[i]-x12*Hx2[i])/A2,Yx=(y31*Hy1[i]+y12*Hy2[i])/A2,Yy=(-x31*Hy1[i]-x12*Hy2[i])/A2;B[0][i]=Xx;B[1][i]=Yy;B[2][i]=Xy+Yx}return B}
// ---- 構造計算本体 ----
S.solve=(F,Y,o)=>{const{t,E,nu,crease,frame,dir,load,sw,sh}=o,n=F.P.length,D=E*t**3/12/(1-nu*nu),Em=E/(1-nu*nu);
  const key=(a,b)=>Math.min(a,b)*1e5+Math.max(a,b),cs=new Set();for(const s of F.seg)if(s.k>=0)cs.add(key(s.a,s.b));
  // 折り目の左右で回転を分ける
  const inc=Array.from({length:n},()=>[]);F.T.forEach((T,i)=>T.forEach((a,k)=>inc[a].push([i,k])));
  const rg=F.T.map(()=>[0,0,0]);let ng=0;const gNode=[];
  for(let a=0;a<n;a++){const L=inc[a],id=L.map(()=>-1);for(let i=0;i<L.length;i++)if(id[i]<0){const g=ng++;gNode.push(a);const st=[i];id[i]=g;while(st.length){const c=st.pop(),Tc=F.T[L[c][0]];for(let j=0;j<L.length;j++)if(id[j]<0){const sh_=F.T[L[j][0]].find(v=>v!==a&&Tc.includes(v));if(sh_!==undefined&&!cs.has(key(a,sh_))){id[j]=g;st.push(j)}}}}
    L.forEach(([ti,k],i)=>rg[ti][k]=id[i])}
  const eps=1e-6*Math.max(sw,sh),top=F.P.map(p=>p[1]>sh-eps),bot=F.P.map(p=>p[1]<eps);
  // 番号の並べ替え（幅優先）
  const adj=Array.from({length:n},()=>new Set());for(const T of F.T)for(const a of T)for(const b of T)if(a!==b)adj[a].add(b);
  let s0=0;for(let i=0;i<n;i++)if(F.P[i][0]+F.P[i][1]*.01<F.P[s0][0]+F.P[s0][1]*.01)s0=i;
  const rank=F.P.map((p,i)=>i).sort((a,b)=>sw<=sh?F.P[a][1]-F.P[b][1]:F.P[a][0]-F.P[b][0]),ord=[];const seen=new Uint8Array(n);
  let q=rank.filter(i=>sw<=sh?F.P[i][1]<eps:F.P[i][0]<eps);q.forEach(i=>seen[i]=1);
  for(let h=0;h<q.length;h++){const a=q[h];ord.push(a);[...adj[a]].sort((u,v)=>adj[u].size-adj[v].size).forEach(b=>{if(!seen[b]){seen[b]=1;q.push(b)}})}
  for(let i=0;i<n;i++)if(!seen[i])ord.push(i);
  ord.reverse();
  const grp=Array.from({length:n},()=>[]);gNode.forEach((a,g)=>grp[a].push(g));
  const ud=new Int32Array(3*n).fill(-1),rd=new Int32Array(3*ng).fill(-1);let nd=0;
  const topY=dir==='top';
  for(const a of ord){for(let z=0;z<3;z++){let fix=false;
      if(z===1){if(bot[a])fix=true;if(topY&&top[a])continue}
      if(z===2&&(top[a]||bot[a]))fix=true;
      if(z===0&&(top[a]||bot[a])&&frame)fix=true;
      if(!fix)ud[3*a+z]=nd++}
    for(const g of grp[a])for(let z=0;z<3;z++)rd[3*g+z]=nd++}
  if(topY){const m=nd++;for(let a=0;a<n;a++)if(top[a])ud[3*a+1]=m}
  const els=F.T.map((T,ti)=>{const p=T.map(a=>[Y[3*a],Y[3*a+1],Y[3*a+2]]),sb=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nm=a=>{const l=Math.hypot(...a);return a.map(v=>v/l)},dt=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const e1=nm(sb(p[1],p[0])),N=cr(sb(p[1],p[0]),sb(p[2],p[0])),e3=nm(N),e2=cr(e3,e1),x=p.map(v=>dt(sb(v,p[0]),e1)),y=p.map(v=>dt(sb(v,p[0]),e2)),A2=Math.hypot(...N);
    const dof=[];for(let k=0;k<3;k++){for(let z=0;z<3;z++)dof.push(ud[3*T[k]+z]);for(let z=0;z<3;z++)dof.push(rd[3*rg[ti][k]+z])}
    const b=[y[1]-y[2],y[2]-y[0],y[0]-y[1]].map(v=>v/A2),c=[x[2]-x[1],x[0]-x[2],x[1]-x[0]].map(v=>v/A2);
    return{R:[e1,e2,e3],x,y,A2,dof,b,c}});
  // スカイライン行列
  const first=new Int32Array(nd);for(let i=0;i<nd;i++)first[i]=i;
  const hinge=[];const te=new Map();F.T.forEach((T,ti)=>{for(let k=0;k<3;k++){const a=T[k],b=T[(k+1)%3],q=key(a,b);if(cs.has(q)){if(!te.has(q))te.set(q,[]);te.get(q).push([ti,k])}}});
  const kc=D/(crease*t); // 折り目の回転ばね（単位長さあたり）
  for(const[,v]of te)if(v.length===2){const[[ti,k],[tj,l]]=v,T=F.T[ti],a=T[k],b=T[(k+1)%3],d=[0,1,2].map(z=>Y[3*b+z]-Y[3*a+z]),L=Math.hypot(...d),u=d.map(v=>v/L);const o=F.T[tj];
    for(const nd_ of[a,b]){const g1=rg[ti][T.indexOf(nd_)],g2=rg[tj][o.indexOf(nd_)];if(g1!==g2)hinge.push({dof:[0,1,2].map(z=>rd[3*g1+z]).concat([0,1,2].map(z=>rd[3*g2+z])),v:[...u,...u.map(q=>-q)],k:kc*L/2})}}
  const reg=ds=>{let m=1e9;for(const d of ds)if(d>=0&&d<m)m=d;for(const d of ds)if(d>=0&&m<first[d])first[d]=m};
  els.forEach(e=>reg(e.dof));hinge.forEach(h=>reg(h.dof));
  const ptr=new Float64Array(nd+1);for(let i=0;i<nd;i++)ptr[i+1]=ptr[i]+i-first[i]+1;
  const K=new Float64Array(ptr[nd]),at=(i,j)=>ptr[i]+j-first[i];
  const GP=[[1/6,1/6],[2/3,1/6],[1/6,2/3]];
  const kz=1e-3*D;
  const addK=(dof,k)=>{const m=dof.length;for(let i=0;i<m;i++){const I=dof[i];if(I<0)continue;for(let j=0;j<m;j++){const J=dof[j];if(J<0||J>I)continue;K[at(I,J)]+=k[i*m+j]}}};
  const rot=(e,kl)=>{const o=new Float64Array(324),R=e.R;for(let a=0;a<6;a++)for(let b=0;b<6;b++)for(let i=0;i<3;i++)for(let j=0;j<3;j++){let s=0;for(let p=0;p<3;p++)for(let q=0;q<3;q++)s+=R[p][i]*kl[(3*a+p)*18+3*b+q]*R[q][j];o[(3*a+i)*18+3*b+j]=s}return o};
  for(const e of els){const k=new Float64Array(324),A=e.A2/2,G=(1-nu)/2;
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){const f=A*t*Em,b=e.b,c=e.c;k[(6*i)*18+6*j]+=f*(b[i]*b[j]+G*c[i]*c[j]);k[(6*i)*18+6*j+1]+=f*(nu*b[i]*c[j]+G*c[i]*b[j]);k[(6*i+1)*18+6*j]+=f*(nu*c[i]*b[j]+G*b[i]*c[j]);k[(6*i+1)*18+6*j+1]+=f*(c[i]*c[j]+G*b[i]*b[j])}
    for(const[xi,et]of GP){const B=dktB(e.x,e.y,xi,et,e.A2),w=e.A2/6*D;for(let i=0;i<9;i++)for(let j=0;j<9;j++){const v=w*(B[0][i]*(B[0][j]+nu*B[1][j])+B[1][i]*(nu*B[0][j]+B[1][j])+G*B[2][i]*B[2][j]);k[(6*(i/3|0)+2+i%3)*18+6*(j/3|0)+2+j%3]+=v}}
    for(let i=0;i<3;i++)k[(6*i+5)*19]+=kz;
    addK(e.dof,rot(e,k))}
  for(const h of hinge)addK(h.dof,h.v.flatMap(a=>h.v.map(b=>h.k*a*b)));
  for(let i=0;i<nd;i++)K[at(i,i)]*=1+1e-10;
  for(let a=0;a<n;a++)if(ud[3*a]>=0)K[at(ud[3*a],ud[3*a])]+=1e-9*E*t; // 全体が滑るのを止める弱いばね
  // LDL分解
  for(let i=0;i<nd;i++){const fi=first[i],pi=ptr[i]-fi;for(let j=fi;j<i;j++){const fj=first[j],pj=ptr[j]-fj;let s=K[pi+j];for(let k=Math.max(fi,fj);k<j;k++)s-=K[pi+k]*K[pj+k];K[pi+j]=s}
    let d=K[pi+i];for(let j=fi;j<i;j++){const l=K[pi+j]/K[ptr[j]+j-first[j]];d-=l*K[pi+j];K[pi+j]=l}
    K[pi+i]=d>1e-14?d:1e-14}
  const sol=f=>{const x=Float64Array.from(f);for(let i=0;i<nd;i++){const p=ptr[i]-first[i];let s=x[i];for(let k=first[i];k<i;k++)s-=K[p+k]*x[k];x[i]=s}for(let i=0;i<nd;i++)x[i]/=K[at(i,i)];for(let i=nd-1;i>=0;i--){const p=ptr[i]-first[i],v=x[i];for(let k=first[i];k<i;k++)x[k]-=K[p+k]*v}return x};
  // 荷重
  const f=new Float64Array(nd);if(topY)f[nd-1]=-load;else{let tot=0;const w=new Float64Array(n);F.T.forEach((T,i)=>{const a=els[i].A2/6*Math.abs(els[i].R[2][2]);tot+=3*a;T.forEach(v=>w[v]+=a)});for(let a=0;a<n;a++)if(ud[3*a+2]>=0)f[ud[3*a+2]]-=load*w[a]/tot}
  const u=sol(f);
  const stress=u=>els.map(e=>{const l=new Float64Array(18);for(let a=0;a<6;a++)for(let p=0;p<3;p++){let s=0;for(let z=0;z<3;z++){const d=e.dof[3*a+z];if(d>=0)s+=e.R[p][z]*u[d]}l[3*a+p]=s}
    let ex=0,ey=0,g=0;for(let i=0;i<3;i++){ex+=e.b[i]*l[6*i];ey+=e.c[i]*l[6*i+1];g+=e.c[i]*l[6*i]+e.b[i]*l[6*i+1]}
    const m=[Em*(ex+nu*ey),Em*(ey+nu*ex),Em*(1-nu)/2*g],B=dktB(e.x,e.y,1/3,1/3,e.A2),k=[0,0,0];for(let r=0;r<3;r++)for(let i=0;i<9;i++)k[r]+=B[r][i]*l[6*(i/3|0)+2+i%3];
    const bd=[Em*t/2*(k[0]+nu*k[1]),Em*t/2*(k[1]+nu*k[0]),Em*t/2*(1-nu)/2*k[2]];
    const vm=s=>{const a=m[0]+s*bd[0],b=m[1]+s*bd[1],c=m[2]+s*bd[2];return Math.sqrt(a*a-a*b+b*b+3*c*c)};return{m,vm:Math.max(vm(1),vm(-1))}});
  const st=stress(u);
  // 座屈：K φ = λ (-Kσ) φ の最小の正のλ
  const kg=v=>{const r=new Float64Array(nd);els.forEach((e,i)=>{const s=st[i].m,w=e.A2/2*t;for(let a=0;a<3;a++)for(let b=0;b<3;b++){const k=-w*(e.b[a]*(s[0]*e.b[b]+s[2]*e.c[b])+e.c[a]*(s[2]*e.b[b]+s[1]*e.c[b]));for(let z=0;z<3;z++){const I=e.dof[6*a+z],J=e.dof[6*b+z];if(I>=0&&J>=0)r[I]+=k*v[J]}}});return r};
  let lam=Infinity,mode=null;
  if(o.buckle!==false){const m=Math.min(46,nd),V=[],W=[],al=[],be=[];seed=11;let w=new Float64Array(nd);for(let i=0;i<nd;i++)w[i]=rnd()-.5;let v=sol(kg(w)),Bv=null;
    // Kの内積で直交化（w=K v を保持するためv=K^-1 wで進める）
    const dot=(a,b)=>{let s=0;for(let i=0;i<nd;i++)s+=a[i]*b[i];return s};
    let wv=kg(w),nr=Math.sqrt(Math.abs(dot(v,wv)));
    if(nr>1e-30){V.push(v.map(x=>x/nr));W.push(wv.map(x=>x/nr));
      for(let j=0;j<m;j++){let r=kg(V[j]),x=sol(r);const a=dot(r,V[j]);al.push(a);for(let rep=0;rep<2;rep++)for(let i=0;i<V.length;i++){const c=dot(x,W[i]);for(let z=0;z<nd;z++){x[z]-=c*V[i][z];r[z]-=c*W[i][z]}}
        const b=Math.sqrt(Math.max(0,dot(x,r)));if(b<1e-9*Math.abs(al[0])||j===m-1||!(b>0))break;be.push(b);V.push(x.map(q=>q/b));W.push(r.map(q=>q/b))}
      const k=al.length;let T=Array.from({length:k},(_,i)=>{const r=new Float64Array(k);r[i]=al[i];if(i)r[i-1]=be[i-1];if(i<k-1)r[i+1]=be[i];return r}),Q=Array.from({length:k},(_,i)=>{const r=new Float64Array(k);r[i]=1;return r});
      for(let sw_=0;sw_<30;sw_++){let off=0;for(let p=0;p<k;p++)for(let q=p+1;q<k;q++){if(Math.abs(T[p][q])<1e-14*Math.abs(al[0]))continue;off++;const h=(T[q][q]-T[p][p])/2/T[p][q],tt=(h>=0?1:-1)/(Math.abs(h)+Math.sqrt(1+h*h)),c=1/Math.sqrt(1+tt*tt),s=tt*c;for(let i=0;i<k;i++){const a=T[i][p],b=T[i][q];T[i][p]=c*a-s*b;T[i][q]=s*a+c*b}for(let i=0;i<k;i++){const a=T[p][i],b=T[q][i];T[p][i]=c*a-s*b;T[q][i]=s*a+c*b;const d=Q[i][p],e=Q[i][q];Q[i][p]=c*d-s*e;Q[i][q]=s*d+c*e}}if(!off)break}
      let bi=0;for(let i=1;i<k;i++)if(T[i][i]>T[bi][bi])bi=i;if(T[bi][bi]>1e-12){lam=1/T[bi][bi];mode=new Float64Array(nd);for(let i=0;i<k;i++)for(let z=0;z<nd;z++)mode[z]+=Q[i][bi]*V[i][z]}}}
  const nodal=v=>{const r=new Float64Array(3*n);if(v)for(let i=0;i<3*n;i++)if(ud[i]>=0)r[i]=v[ud[i]];return r};
  // 上位1%を除いた最大応力（1点だけの尖りを避ける）
  const so=st.map((s,i)=>[s.vm,els[i].A2]).sort((a,b)=>b[0]-a[0]);let ac=0,tot=so.reduce((a,b)=>a+b[1],0),smax=so[0][0];for(const[s,a]of so){ac+=a;smax=s;if(ac>.01*tot)break}
  const U=nodal(u);let def=0;if(topY)def=Math.abs(u[nd-1]);else for(let a=0;a<n;a++)def=Math.max(def,Math.abs(U[3*a+2]));
  return{U,mode:nodal(mode),lam,smax,def,vm:Float64Array.from(st,s=>s.vm),nd,area:tot/2}};
// ---- まとめて実行 ----
S.run=o=>{const g=S.graph(o.lines,o.sw,o.sh,o.out);if(o.lines.length&&o.lines.every(l=>l.rho==null))S.assign(g,o.th);const C=S.mesh(g,o.sw,o.sh,0),fo=o.lines.length?S.fold(C,o.th):{X:Float64Array.from(C.P.flatMap(p=>[...p,0])),strain:0,angErr:0,bend:0};
  const F=S.mesh(g,o.sw,o.sh,o.h),Y=S.map(C,fo.X,F);let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<Y.length;i++){mn[i%3]=Math.min(mn[i%3],Y[i]);mx[i%3]=Math.max(mx[i%3],Y[i])}
  const r=S.solve(F,Y,o),lb=r.lam*o.load,ly=o.sy/r.smax*o.load,ld=o.dir==='side'?.1*(mx[1]-mn[1])/r.def*o.load:Infinity;
  return{Y,T:F.T,seg:F.seg.filter(s=>s.k>=0).map(s=>[s.a,s.b,s.mv]),size:mx.map((v,i)=>v-mn[i]),mn,strain:fo.strain,angErr:fo.angErr,bend:fo.bend,bad:S.check(g,o.sw,o.sh),U:r.U,mode:r.mode,vm:r.vm,def:r.def,smax:r.smax,fail:Math.min(lb,ly,ld),why:ld<Math.min(lb,ly)?'bend':lb<ly?'buckle':'yield',area:r.area,nodes:F.P.length}};
return S}
if(typeof module!=='undefined')module.exports=Engine;
