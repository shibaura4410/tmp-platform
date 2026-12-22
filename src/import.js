// 展開図の読み込み。戻り値 {segs:[{x1,y1,x2,y2,g}], groups:[{key,name,color,kind,n}], notes:[]}（mm、上向きが正）
function Importer(){const I={};
const NAME=[[/mountain|(^|[^a-z])mt?n?([^a-z]|$)|山/i,1],[/valley|(^|[^a-z])va?l?([^a-z]|$)|谷/i,-1],[/cut|outline|border|edge|contour|切|輪郭|外形/i,'cut'],[/hole|relief|text|label|dim|穴|文字|寸法/i,'no'],[/score|crease|fold|mark|aux|折|補助/i,0]];
const byName=s=>{for(const[r,k]of NAME)if(r.test(s||''))return k};
const rgb=c=>{c=(c||'').trim().toLowerCase();const nm={black:[0,0,0],red:[255,0,0],blue:[0,0,255],green:[0,128,0],lime:[0,255,0],gray:[128,128,128],grey:[128,128,128],white:[255,255,255],magenta:[255,0,255],cyan:[0,255,255],yellow:[255,255,0]};if(nm[c])return nm[c];let m=/^#([0-9a-f]{3})$/.exec(c);if(m)return[...m[1]].map(v=>parseInt(v+v,16));m=/^#([0-9a-f]{6})/.exec(c);if(m)return[0,2,4].map(i=>parseInt(m[1].substr(i,2),16));m=/^rgba?\(([^)]+)/.exec(c);if(m)return m[1].split(/[ ,/]+/).slice(0,3).map(v=>v.endsWith('%')?parseFloat(v)*2.55:parseFloat(v));return null};
const byCol=c=>{const v=rgb(c);if(!v)return'cut';const[r,g,b]=v,mx=Math.max(r,g,b),mn=Math.min(r,g,b);if(mx-mn<50)return mx<90?'cut':0;if(r===mx&&b<r*.6)return g>r*.6?0:1;if(b===mx&&r<b*.6)return-1;return 0};
const cname=c=>{const v=rgb(c);if(!v)return'色なし';const[r,g,b]=v,mx=Math.max(r,g,b);if(mx-Math.min(r,g,b)<50)return mx<90?'黒':'灰色';if(r===mx&&b<r*.6)return g>r*.8?'黄色':g>r*.4?'オレンジ':'赤';if(b===mx&&r<b*.6)return g>b*.8?'水色':'青';if(g===mx)return'緑';return'紫'};
function group(raw,notes){const m=new Map();raw=raw.filter(s=>Math.hypot(s.x2-s.x1,s.y2-s.y1)>1e-6);for(const s of raw){const key=(s.name||'')+'|'+(s.color||'')+'|'+(s.dash?1:0);if(!m.has(key)){const k=s.kind!==undefined?s.kind:byName(s.name),kc=k===undefined?byCol(s.color):k;m.set(key,{key,name:s.name?String(s.name).slice(0,30):cname(s.color)+'の'+(s.dash?'破線':'線'),color:s.color||'#000',kind:kc,n:0})}m.get(key).n++;s.g=key}
  return{segs:raw,groups:[...m.values()],notes}}
// ---- SVG ----
const mul=(a,b)=>[a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
const tf=s=>{let M=[1,0,0,1,0,0];for(const[,f,a]of(s||'').matchAll(/(\w+)\s*\(([^)]*)\)/g)){const v=a.trim().split(/[\s,]+/).map(Number),r=(v[0]||0)*Math.PI/180;let t;
  if(f==='matrix')t=v;else if(f==='translate')t=[1,0,0,1,v[0],v[1]||0];else if(f==='scale')t=[v[0],0,0,v[1]===undefined?v[0]:v[1],0,0];else if(f==='rotate'){t=[Math.cos(r),Math.sin(r),-Math.sin(r),Math.cos(r),0,0];if(v.length>2)t=mul(mul([1,0,0,1,v[1],v[2]],t),[1,0,0,1,-v[1],-v[2]])}else if(f==='skewX')t=[1,0,Math.tan(r),1,0,0];else if(f==='skewY')t=[1,Math.tan(r),0,1,0,0];
  if(t)M=mul(M,t)}return M};
const path=(d,st)=>{const out=[],tk=d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g)||[];let i=0,c='',x=0,y=0,sx=0,sy=0;const N=()=>+tk[i++],L=(a,b)=>{out.push([x,y,a,b]);x=a;y=b};
  while(i<tk.length){if(/[a-zA-Z]/.test(tk[i]))c=tk[i++];else if(!c)break;const r=c===c.toLowerCase(),C=c.toUpperCase(),ox=r?x:0,oy=r?y:0;
    if(C==='Z'){L(sx,sy);c=''}else if(C==='M'){x=ox+N();y=oy+N();sx=x;sy=y;c=r?'l':'L'}else if(C==='L')L(ox+N(),oy+N());else if(C==='H')L(ox+N(),y);else if(C==='V')L(x,oy+N());
    else if(C==='A'){i+=5;st.curve=1;L(ox+N(),oy+N())}else if('CSQT'.includes(C)){const k={C:6,S:4,Q:4,T:2}[C],v=[];for(let q=0;q<k;q++)v.push((q%2?oy:ox)+N());const ex=v[k-2],ey=v[k-1];
      const P=[[x,y]];for(let q=0;q<k;q+=2)P.push([v[q],v[q+1]]);const dv=P.slice(1,-1).some(p=>Math.abs((p[0]-P[0][0])*(ey-P[0][1])-(p[1]-P[0][1])*(ex-P[0][0]))>.01*((ex-P[0][0])**2+(ey-P[0][1])**2));
      if(dv){st.curve=1;const bz=t=>{let Q=P;while(Q.length>1)Q=Q.slice(1).map((p,j)=>[Q[j][0]+(p[0]-Q[j][0])*t,Q[j][1]+(p[1]-Q[j][1])*t]);return Q[0]};for(let q=1;q<=6;q++)L(...bz(q/6))}else L(ex,ey)}
    else break;if(out.length>60000)break}return out};
// 同じ要素の中で一直線に並ぶ切れ端（ミシン目）を1本にまとめる
const join=L=>{if(L.length<2)return[L,0];const o=[];let k=0;for(const s of L){const p=o[o.length-1];if(p){const dx=p[2]-p[0],dy=p[3]-p[1],l=Math.hypot(dx,dy),h=(a,b)=>Math.abs((a-p[0])*dy-(b-p[1])*dx)/l,g=Math.hypot(s[0]-p[2],s[1]-p[3]),f=((s[2]-p[2])*dx+(s[3]-p[3])*dy)/l;if(l>0&&g>1e-6&&h(s[0],s[1])<.02*l+1e-3&&h(s[2],s[3])<.01*Math.max(l,f)+1e-3&&f>0){p[2]=s[2];p[3]=s[3];k++;continue}}o.push(s.slice())}return[o,k]};
I.svg=t=>{const D=new DOMParser().parseFromString(t,'image/svg+xml'),R=D.documentElement;if(D.querySelector('parsererror')||R.nodeName.toLowerCase()!=='svg')throw'SVGの中身を読めませんでした';
  const css={};D.querySelectorAll('style').forEach(s=>{for(const[,q,b]of s.textContent.matchAll(/([^{}]+)\{([^}]*)\}/g))q.split(',').forEach(c=>{c=c.trim();if(/^\.[\w-]+$/.test(c))css[c.slice(1)]=(css[c.slice(1)]||'')+';'+b})});
  const pr=(e,k)=>{const f=s=>{const m=new RegExp('(?:^|;)\\s*'+k+'\\s*:\\s*([^;!]+)','i').exec(s||'');return m&&m[1].trim()};let v=f(e.getAttribute('style'));if(v)return v;for(const c of(e.getAttribute('class')||'').split(/\s+/)){v=f(css[c]);if(v)return v}return e.getAttribute(k)};
  const un={mm:1,cm:10,in:25.4,pt:25.4/72,pc:25.4/6,px:25.4/96,'':25.4/96},ln=s=>{const m=/^\s*([\d.eE+-]+)\s*(mm|cm|in|pt|pc|px|)\s*$/.exec(s||'');return m?+m[1]*un[m[2]]:0},vb=(R.getAttribute('viewBox')||'').trim().split(/[\s,]+/).map(Number),w=ln(R.getAttribute('width')),k=vb.length===4&&vb[2]>0?(w?w/vb[2]:25.4/96):25.4/96;
  const raw=[],st={},notes=[];let jn=0,circ=0,use=0;
  const walk=(e,M,col,dash,nm)=>{const T=e.nodeName.toLowerCase();if(/^(defs|clippath|mask|symbol|marker|pattern|metadata|style|script|title|desc|foreignobject)$/.test(T))return;if(pr(e,'display')==='none'||pr(e,'visibility')==='hidden')return;
    M=mul(M,tf(e.getAttribute('transform')));const s=pr(e,'stroke');if(s)col=s;const da=pr(e,'stroke-dasharray');if(da)dash=da!=='none';
    const lab=e.getAttribute('inkscape:label')||e.getAttribute('data-name')||e.getAttribute('id')||'';if(byName(lab)!==undefined)nm=lab;else for(const c of(e.getAttribute('class')||'').split(/\s+/))if(byName(c)!==undefined)nm=c;
    const a=n=>parseFloat(e.getAttribute(n))||0;let L=[];
    if(T==='line')L=[[a('x1'),a('y1'),a('x2'),a('y2')]];
    else if(T==='polyline'||T==='polygon'){const v=(e.getAttribute('points')||'').trim().split(/[\s,]+/).map(Number);for(let i=0;i+3<v.length;i+=2)L.push(v.slice(i,i+4));if(T==='polygon'&&v.length>5)L.push([v[v.length-2],v[v.length-1],v[0],v[1]])}
    else if(T==='rect'){const x=a('x'),y=a('y'),W=a('width'),H=a('height');L=[[x,y,x+W,y],[x+W,y,x+W,y+H],[x+W,y+H,x,y+H],[x,y+H,x,y]]}
    else if(T==='path')L=path(e.getAttribute('d')||'',st);else if(T==='circle'||T==='ellipse')circ++;else if(T==='use')use++;
    if(L.length){const fl=pr(e,'fill');if(!col||col==='none'){if(T==='rect'&&fl&&fl!=='none')L=[]}const[q,j]=join(L);jn+=j;for(const[x1,y1,x2,y2]of q){const f=(x,y)=>[(M[0]*x+M[2]*y+M[4])*k,-(M[1]*x+M[3]*y+M[5])*k],A=f(x1,y1),B=f(x2,y2);raw.push({x1:A[0],y1:A[1],x2:B[0],y2:B[1],color:col&&col!=='none'?col:'#000',dash,name:nm})}}
    for(const c of e.children)walk(c,M,col,dash,nm);if(raw.length>60000)throw'線が多すぎます'};
  walk(R,[1,0,0,1,0,0],null,false,'');
  if(circ)notes.push(`穴などの円${circ}個は省きました`);if(st.curve)notes.push('曲線は短い直線に置きかえました');if(use)notes.push('くり返し部品（use）は読めないため省きました');if(!w)notes.push('大きさの単位がないため、幅を確かめてください');
  const o=group(raw,notes);o.dashed=jn>0;return o};
// ---- DXF ----
I.dxf=t=>{if(t.startsWith('AutoCAD Binary'))throw'バイナリ形式のDXFは読めません。テキスト（ASCII）形式で保存してください';const l=t.split(/\r?\n/),P=[];for(let i=0;i+1<l.length;i+=2)P.push([parseInt(l[i]),l[i+1].trim()]);
  const aci={1:'#ff0000',2:'#ffff00',3:'#00a000',4:'#00ffff',5:'#0000ff',6:'#ff00ff',7:'#000000'},lay={},raw=[],notes=[];let sec='',U=1,skip=0,circ=0,cur=null,pl=null;
  const F=e=>{if(!e)return;const g=c=>{const v=e.v.find(p=>p[0]===c);return v&&v[1]},nm=g(8)||'0',ci=Math.abs(parseInt(g(62))),col=aci[ci]||(isFinite(ci)&&ci!==256?'#808080':lay[nm]||'#000000'),lt=g(6)||'',add=(a,b)=>raw.push({x1:a[0],y1:a[1],x2:b[0],y2:b[1],name:nm==='0'?'':nm,color:col,dash:/dash|hidden|dot|破/i.test(lt)});
    if(sec==='TABLES'&&e.t==='LAYER')lay[g(2)]=aci[Math.abs(parseInt(g(62)))]||'#000000';
    if(sec!=='ENTITIES')return;
    if(e.t==='LINE')add([+g(10),+g(20)],[+g(11),+g(21)]);
    else if(e.t==='LWPOLYLINE'){const p=[];let bl=0;e.v.forEach(([c,v])=>{if(c===10)p.push([+v,0]);else if(c===20&&p.length)p[p.length-1][1]=+v;else if(c===42&&+v)bl=1});for(let i=0;i+1<p.length;i++)add(p[i],p[i+1]);if((+g(70)||0)&1&&p.length>2)add(p[p.length-1],p[0]);if(bl&&!notes.length)notes.push('円弧は直線に置きかえました')}
    else if(e.t==='POLYLINE')pl={p:[],c:(+g(70)||0)&1,add};else if(e.t==='VERTEX'&&pl)pl.p.push([+g(10),+g(20)]);else if(e.t==='SEQEND'&&pl){for(let i=0;i+1<pl.p.length;i++)pl.add(pl.p[i],pl.p[i+1]);if(pl.c&&pl.p.length>2)pl.add(pl.p[pl.p.length-1],pl.p[0]);pl=null}
    else if(e.t==='CIRCLE')circ++;else if(/^(ARC|SPLINE|ELLIPSE|INSERT)$/.test(e.t))skip++};
  for(let i=0;i<P.length;i++){const[c,v]=P[i];if(c===9&&v==='$INSUNITS'&&P[i+1])U={1:25.4,2:304.8,4:1,5:10,6:1000}[+P[i+1][1]]||1;if(c===0){F(cur);cur=null;if(v==='SECTION'){sec=P[i+1]?P[i+1][1]:'';i++}else if(v==='ENDSEC')sec='';else cur={t:v,v:[]}}else if(cur)cur.v.push([c,v])}F(cur);
  raw.forEach(s=>{s.x1*=U;s.x2*=U;s.y1*=U;s.y2*=U});if(circ)notes.push(`穴などの円${circ}個は省きました`);if(skip)notes.push(`曲線やブロック${skip}個は読めないため省きました`);return group(raw,notes)};
// ---- 折り紙用の形式（ORIPAなどのCP、FOLD） ----
const KN={cut:'切る線（外形）','1':'山折り','-1':'谷折り','0':'折り筋・補助線'},KC={cut:'#000','1':'#d0271d','-1':'#1b57cf','0':'#808080'};
const std=(x1,y1,x2,y2,k)=>({x1,y1,x2,y2,kind:k,name:KN[k],color:KC[k]});
I.cp=t=>{const raw=[];for(const l of t.split(/\r?\n/)){const v=l.trim().split(/[\s,]+/).map(Number);if(v.length>=5&&v.slice(0,5).every(isFinite))raw.push(std(v[1],-v[2],v[3],-v[4],{1:'cut',2:1,3:-1}[v[0]]??0))}return group(raw,['大きさの単位がないため、幅を確かめてください'])};
I.fold=t=>{const o=JSON.parse(t),V=o.vertices_coords,E=o.edges_vertices,A=o.edges_assignment||[];if(!Array.isArray(V)||!Array.isArray(E))throw'FOLDファイルに線の情報がありません';const u={mm:1,cm:10,m:1000,in:25.4,pt:25.4/72}[o.frame_unit];const raw=E.map(([a,b],i)=>std(+V[a][0],+V[a][1],+V[b][0],+V[b][1],{B:'cut',C:'cut',M:1,V:-1}[A[i]]??0)).filter(s=>[s.x1,s.y1,s.x2,s.y2].every(isFinite));if(u)raw.forEach(s=>['x1','y1','x2','y2'].forEach(k=>s[k]*=u));return group(raw,u?[]:['大きさの単位がないため、幅を確かめてください'])};
I.parse=(name,t)=>{const x=(/\.(\w+)$/.exec(name)||[])[1]?.toLowerCase(),h=t.slice(0,3000).replace(/^\uFEFF/,'').trimStart();if(x==='svg'||/^<(\?xml|svg|!DOCTYPE svg)/i.test(h))return I.svg(t.replace(/^\uFEFF/,''));if(x==='dxf'||/^\s*(0\s*\r?\n\s*SECTION|999)/.test(h))return I.dxf(t);if(x==='fold'||h[0]==='{')return I.fold(t);if(x==='cp'||/^[0-4]\s+-?[\d.]+\s+-?[\d.]+/.test(h))return I.cp(t);throw'この形式は読めません。SVG・DXF・CP・FOLD、または画像を選んでください'};
// ---- 種類の割り当てから、部品（外形＋折り筋）を作る ----
I.parts=(d,kinds)=>{const S=d.segs.map(s=>({...s,k:kinds[s.g]})).filter(s=>s.k!=='no'),notes=[];if(!S.length)return{parts:[],notes};
  let x0=1e18,x1=-1e18,y0=1e18,y1=-1e18;const bb=L=>{const b=[1e18,1e18,-1e18,-1e18];L.forEach(s=>{b[0]=Math.min(b[0],s.x1,s.x2);b[1]=Math.min(b[1],s.y1,s.y2);b[2]=Math.max(b[2],s.x1,s.x2);b[3]=Math.max(b[3],s.y1,s.y2)});return b};[x0,y0,x1,y1]=bb(S);
  const eps=Math.max(x1-x0,y1-y0)*1e-3,cut=S.filter(s=>s.k==='cut'),fold=S.filter(s=>s.k!=='cut');
  // 切る線をつないで輪にする
  const V=[],vid=(x,y)=>{for(let i=0;i<V.length;i++)if(Math.hypot(V[i].x-x,V[i].y-y)<eps)return i;V.push({x,y,e:[]});return V.length-1},E=[],seen=new Set();for(const s of cut){const a=vid(s.x1,s.y1),b=vid(s.x2,s.y2),q=Math.min(a,b)+'_'+Math.max(a,b);if(a===b||seen.has(q))continue;seen.add(q);E.push({a,b});V[a].e.push(E.length-1);V[b].e.push(E.length-1)}
  const loops=[],us=new Set();let open=0;E.forEach((e,i)=>{if(us.has(i))return;us.add(i);const L=[e.a,e.b];while(L[L.length-1]!==L[0]){const c=L[L.length-1],n=V[c].e.filter(k=>!us.has(k));if(!n.length)break;us.add(n[0]);const q=E[n[0]];L.push(q.a===c?q.b:q.a)}if(L.length>3&&L[L.length-1]===L[0])loops.push(L.slice(0,-1).map(k=>[V[k].x,V[k].y]));else open++});
  const area=l=>Math.abs(l.reduce((s,p,i)=>{const q=l[(i+1)%l.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2),inn=(l,x,y)=>{let c=false;l.forEach((p,i)=>{const q=l[(i+1)%l.length];if((p[1]>y)!==(q[1]>y)&&x<p[0]+(y-p[1])/(q[1]-p[1])*(q[0]-p[0]))c=!c});return c};
  if(open)notes.push('つながっていない切る線は省きました');
  loops.sort((a,b)=>area(b)-area(a));const parts=[];for(const l of loops){const c=[(l[0][0]+l[1][0])/2,(l[0][1]+l[1][1])/2],o=parts.find(p=>inn(p.loop,...c));if(o)o.holes.push(l);else if(!parts.length||area(l)>area(loops[0])*.02)parts.push({loop:l,holes:[],fold:[]})}
  if(!parts.length){notes.push('閉じた外形が見つからないため、線全体を囲む長方形をシートにしました');const b=fold.length?bb(S):null;if(!b)return{parts,notes};parts.push({loop:[[b[0],b[1]],[b[2],b[1]],[b[2],b[3]],[b[0],b[3]]],holes:[],fold:fold.slice()})}
  else for(const s of fold){const o=parts.find(p=>inn(p.loop,(s.x1+s.x2)/2,(s.y1+s.y2)/2));if(o)o.fold.push(s)}
  for(const p of parts){const xs=p.loop.map(v=>v[0]),ys=p.loop.map(v=>v[1]),X=Math.min(...xs),Y=Math.min(...ys),W=Math.max(...xs)-X,H=Math.max(...ys)-Y;p.W=W;p.H=H;const sg=l=>l.map((a,i)=>{const b=l[(i+1)%l.length];return[a[0]-X,a[1]-Y,b[0]-X,b[1]-Y]});p.out=[p.loop,...p.holes].flatMap(sg);
    let F=p.fold.map(s=>({p:[s.x1-X,s.y1-Y,s.x2-X,s.y2-Y],mv:s.k}));const tol=Math.max(W,H)*.004;
    // 交点の手前で止まっている線（ミシン目など）を、近くの交点まで延ばす
    if(d.dashed){const gap=Math.min(9,Math.max(W,H)*.03),src=F.map(f=>f.p.slice()),O=p.out;F=F.map((f,i)=>{const q=src[i],L=Math.hypot(q[2]-q[0],q[3]-q[1]),ux=(q[2]-q[0])/L,uy=(q[3]-q[1])/L,r=q.slice();for(const e of[0,1]){const x=q[2*e],y=q[2*e+1],dir=e?1:-1;let best=null;const tr=(a,own)=>{const dx=a[2]-a[0],dy=a[3]-a[1],l=Math.hypot(dx,dy),cr=ux*dy-uy*dx;if(Math.abs(cr)<.05*l)return;const t=((a[0]-x)*dy-(a[1]-y)*dx)/cr,s=((a[0]-x)*uy-(a[1]-y)*ux)/cr*l;if(t*dir<-tol||Math.abs(t)>gap||s<-own-tol||s>l+own+tol)return;if(best===null||Math.abs(t)<Math.abs(best))best=t};O.forEach(a=>tr(a,0));src.forEach((a,j)=>{if(j!==i)tr(a,gap)});if(best!==null){r[2*e]=x+ux*best;r[2*e+1]=y+uy*best}}return{...f,p:r}})}
    p.fold=F}
  return{parts,notes}};
I.isRect=p=>{const t=Math.max(p.W,p.H)*.003;return!p.holes.length&&p.out.every(s=>[[0,0,p.W],[1,0,p.H]].some(([z,a,b])=>(Math.abs(s[z]-a)<t&&Math.abs(s[z+2]-a)<t)||(Math.abs(s[z]-b)<t&&Math.abs(s[z+2]-b)<t)))};
return I}
