import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';

const $ = id => document.getElementById(id);
const data = await (await fetch('frames.json')).json();
const {meta, frames} = data; const G = meta.gammas; const NP = meta.types.length;
const DZ = 7.1;              // 完成形のモデルを床（z=0）に置くためのずらし
const TOPZ = 210.7;          // 天板の上面（床から）

// ---------- 描画（WebGL、使えなければ2Dの簡易表示） ----------
const el = $('view');
let renderer = null, cv2 = null, ctx2 = null;
try { renderer = new THREE.WebGLRenderer({antialias:true}); renderer.setPixelRatio(devicePixelRatio); el.appendChild(renderer.domElement); }
catch(e){ cv2 = document.createElement('canvas'); el.appendChild(cv2); ctx2 = cv2.getContext('2d');
  $('err').textContent = 'このブラウザでは3D表示（WebGL）が使えないので、簡易表示にしています。寸法の測定は使えません。'; }
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf4f2ee);
const cam = new THREE.PerspectiveCamera(35, 1, 1, 20000); cam.up.set(0,0,1); cam.position.set(560,-820,560);
const ctl = renderer ? new OrbitControls(cam, renderer.domElement) : null; if(ctl){ ctl.target.set(0,0,100); ctl.update(); }
scene.add(new THREE.HemisphereLight(0xffffff,0x998877,1.4));
const dl = new THREE.DirectionalLight(0xffffff,1.6); dl.position.set(300,-500,800); scene.add(dl);
const grid = new THREE.GridHelper(2000,40,0xbbbbbb,0xdddddd); grid.rotation.x = Math.PI/2; scene.add(grid);

// 三角形の集まりを1つの「層」として持つ。WebGLでも簡易表示でも同じデータを使う。
const layers = [];
function addLayer(pos, col, opts={}){
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos,3)); geo.setAttribute('color', new THREE.BufferAttribute(col,3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({vertexColors:true, side:THREE.DoubleSide, roughness:.8, polygonOffset:true, polygonOffsetFactor:1, polygonOffsetUnits:1}));
  scene.add(mesh); const L = {mesh, pos, col, edges:!!opts.edges}; layers.push(L); return L;
}
function setVisible(L, v){ L.mesh.visible = v; }

// ---------- 畳む動き（板の厚みなし） ----------
const pal = [[0.86,0.72,0.52],[0.80,0.64,0.44],[0.86,0.72,0.52],[0.80,0.64,0.44]];
const fpos = new Float32Array(NP*6*3), fcol = new Float32Array(NP*6*3);
for(let i=0;i<NP;i++){ const c = pal[meta.strips[i]].map(v => meta.types[i]==='C' ? v : v*0.88); for(let k=0;k<6;k++) fcol.set(c,(i*6+k)*3); }
const fold = addLayer(fpos, fcol, {edges:true});
const NC = meta.creases.length; const lpos = new Float32Array(NC*6), lcol = new Float32Array(NC*6);
meta.creases.forEach((c,i)=>{ const cc = c[4]==='M' ? [0.8,0.1,0.1] : [0.1,0.25,0.85]; lcol.set(cc,i*6); lcol.set(cc,i*6+3); });
const lgeo = new THREE.BufferGeometry(); lgeo.setAttribute('position',new THREE.BufferAttribute(lpos,3)); lgeo.setAttribute('color',new THREE.BufferAttribute(lcol,3));
const lines = new THREE.LineSegments(lgeo, new THREE.LineBasicMaterial({vertexColors:true})); lines.visible = false; scene.add(lines);
const cur = new Float32Array(NP*12); let gNow = meta.gammaUse;
function setGamma(g){
  g = Math.min(Math.max(g,G[0]),G[G.length-1]);
  let k=0; while(k<G.length-2 && G[k+1]<g) k++;
  const t=(g-G[k])/(G[k+1]-G[k]), A=frames[k], B=frames[k+1];
  for(let j=0;j<NP*12;j++) cur[j]=A[j]+(B[j]-A[j])*t;
  let minz=Infinity; for(let j=2;j<NP*12;j+=3) minz=Math.min(minz,cur[j]);
  for(let j=2;j<NP*12;j+=3) cur[j]-=minz;
  const tri=[0,1,2,0,2,3];
  for(let i=0;i<NP;i++) for(let m=0;m<6;m++){ const v=tri[m]; fpos.set(cur.subarray(i*12+v*3,i*12+v*3+3),(i*6+m)*3); }
  meta.creases.forEach((c,i)=>{ const a=c[0],p=c[1],q=(c[1]+1)%4; lpos.set(cur.subarray(a*12+p*3,a*12+p*3+3),i*6); lpos.set(cur.subarray(a*12+q*3,a*12+q*3+3),i*6+3); });
  fold.mesh.geometry.attributes.position.needsUpdate = true; fold.mesh.geometry.computeVertexNormals(); lgeo.attributes.position.needsUpdate = true;
  const e0=meta.ext[k], e1=meta.ext[k+1], lerp=(a,b)=>a+(b-a)*t;
  $('gv').textContent = g.toFixed(2);
  $('dims').textContent = `幅 ${lerp(e0[1],e1[1]).toFixed(0)} mm ・ 奥行き ${lerp(e0[2],e1[2]).toFixed(0)} mm ・ 高さ ${lerp(e0[3],e1[3]).toFixed(0)} mm（板の厚みなし）`;
  const s=$('state'); if(g>=meta.gammaCrit){ s.textContent='上から押しても形を保つ側'; s.className='ok'; } else { s.textContent='上から押すと平らに畳める側'; s.className='ng'; }
  $('g').value = Math.round((g-G[0])/(G[G.length-1]-G[0])*1000); gNow = g;
}

// ---------- 完成形（板の厚み・上下の板・ベルト入り） ----------
const CAT = {panel:[0.85,0.72,0.53], base:[0.70,0.55,0.38], top:[0.76,0.61,0.43], grip:[0.25,0.25,0.25], strap:[0.15,0.32,0.55]};
let full = null, fullTop = null;
const stlGeo = await new Promise((res,rej)=>new STLLoader().load('model/tmp_platform.stl', res, undefined, rej));
{
  const isTop=[]; const src = stlGeo.attributes.position.array; const pos = new Float32Array(src.length), col = new Float32Array(src.length);
  for(let i=0;i<src.length;i+=9){
    for(let k=0;k<9;k+=3){ pos[i+k]=src[i+k]; pos[i+k+1]=src[i+k+1]; pos[i+k+2]=src[i+k+2]+DZ; }
    const cx=(pos[i]+pos[i+3]+pos[i+6])/3, cy=(pos[i+1]+pos[i+4]+pos[i+7])/3, cz=(pos[i+2]+pos[i+5]+pos[i+8])/3;
    const ux=pos[i+3]-pos[i],uy=pos[i+4]-pos[i+1],uz=pos[i+5]-pos[i+2],vx=pos[i+6]-pos[i],vy=pos[i+7]-pos[i+1],vz=pos[i+8]-pos[i+2];
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx, n=Math.hypot(nx,ny,nz)||1;
    const axis = Math.max(Math.abs(nx),Math.abs(ny),Math.abs(nz))/n > 0.999;
    let c = CAT.panel;
    if(!axis && (Math.abs(cx)>=212 || Math.abs(cy)>=126 || cz>TOPZ+1.2 || cz<-0.5)) c = CAT.strap;
    else if(cz>TOPZ-0.05) c = CAT.grip;
    else if(axis && cz>=193.1) c = CAT.top;
    else if(axis && cz<=12.7) c = CAT.base;
    for(let k=0;k<3;k++) col.set(c,i+k*3);
    isTop.push(c===CAT.top||c===CAT.grip);
  }
  const nT=isTop.filter(Boolean).length, nR=isTop.length-nT;
  const pT=new Float32Array(nT*9), cT=new Float32Array(nT*9), pR=new Float32Array(nR*9), cR=new Float32Array(nR*9);
  let a=0,b=0; isTop.forEach((t,j)=>{ if(t){ pT.set(pos.subarray(j*9,j*9+9),a); cT.set(col.subarray(j*9,j*9+9),a); a+=9; } else { pR.set(pos.subarray(j*9,j*9+9),b); cR.set(col.subarray(j*9,j*9+9),b); b+=9; } });
  full = addLayer(pR, cR); fullTop = addLayer(pT, cT);
}
$('legend').innerHTML = [['panel','TMPの板'],['base','下の板'],['top','天板'],['grip','滑り止め'],['strap','ベルト']]
  .map(([k,n])=>`<span><i style="background:rgb(${CAT[k].map(v=>v*255|0).join(',')})"></i>${n}</span>`).join('');

// ---------- 乗ってみる：身長170 cmの人 ----------
function boxTris(cx,cy,cz,sx,sy,sz,c,out){
  const x0=cx-sx/2,x1=cx+sx/2,y0=cy-sy/2,y1=cy+sy/2,z0=cz,z1=cz+sz;
  const V=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
  const F=[[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
  for(const f of F) for(const t of [[0,1,2],[0,2,3]]) for(const j of t){ out.p.push(...V[f[j]]); out.c.push(...c); }
}
function personTris(phase){   // 0..1 で脚と腕を振る
  const o={p:[],c:[]}, skin=[0.93,0.78,0.65], shirt=[0.25,0.45,0.70], pants=[0.22,0.22,0.28];
  const sw = Math.sin(phase*Math.PI*2)*60;
  boxTris(-sw/2,-55,0,100,120,820,pants,o); boxTris(sw/2,55,0,100,120,820,pants,o);   // 脚
  boxTris(0,0,820,220,380,560,shirt,o);                                                // 胴
  boxTris(sw/3,-235,860,80,80,520,shirt,o); boxTris(-sw/3,235,860,80,80,520,shirt,o);  // 腕
  boxTris(0,0,1420,200,180,250,skin,o);                                                 // 頭（合計1670 mm）
  return o;
}
const per0 = personTris(0);
const person = addLayer(new Float32Array(per0.p.length), new Float32Array(per0.c));
const personBase = new Float32Array(per0.p.length);
function setPerson(x,y,z,phase){
  const o = personTris(phase); const P = person.pos;
  for(let i=0;i<o.p.length;i+=3){ P[i]=o.p[i]+x; P[i+1]=o.p[i+1]+y; P[i+2]=o.p[i+2]+z; }
  person.mesh.geometry.attributes.position.needsUpdate = true; person.mesh.geometry.computeVertexNormals();
}
let tryT = -1;
function tryStep(dt){
  if(tryT<0) return; tryT += dt; const t = tryT;
  const ease = s => s<0?0:s>1?1:s*s*(3-2*s);
  let x,z,ph=0;
  if(t<2.4){ x=-1000+ease(t/2.4)*650; z=0; ph=t*1.2; $('tryNote').textContent='台に近づきます。'; }
  else if(t<3.4){ const s=ease((t-2.4)); x=-350+s*350; z=s*TOPZ; ph=0.25; $('tryNote').textContent='天板の上に乗ります（高さ約21 cm）。'; }
  else if(t<5.4){ x=0; z=TOPZ; $('tryNote').textContent='立っています。重さは六角形の向かい合う面の方向（上下）にかかり、形が保たれます。'; }
  else if(t<6.4){ const s=ease(t-5.4); x=s*350; z=TOPZ*(1-s); ph=0.75; $('tryNote').textContent='降ります。'; }
  else if(t<8.6){ x=350+ease((t-6.4)/2.2)*650; z=0; ph=t*1.2; $('tryNote').textContent='降りました。'; }
  else { tryT=-1; x=1000; z=0; }
  setPerson(x,0,z,ph);
}

// ---------- 強さを試す：支えと足の位置 ----------
const testLayer = (()=>{
  const o={p:[],c:[]}, blue=[0.15,0.45,0.9];
  for(const x of [0,141.8,-141.8]) for(const y of [82.7,27.6,-27.6,-82.7]) boxTris(x,y,186.08+DZ+7.4,87,26,1.2,blue,o);
  return addLayer(new Float32Array(o.p), new Float32Array(o.c));
})();
let arrow = null;
function setArrow(i){
  const spots=[[0,-40],[70.9,0]], kg=[100,150]; const [x,y]=spots[i]; const o={p:[],c:[]}, red=[0.85,0.1,0.1];
  const len = kg[i]*1.6;
  boxTris(x,y,TOPZ+30,10,10,len,red,o);
  // 矢じり（四角すい）
  const a=[x,y,TOPZ+1], r=22, h=30, B=[[x-r,y-r,TOPZ+h],[x+r,y-r,TOPZ+h],[x+r,y+r,TOPZ+h],[x-r,y+r,TOPZ+h]];
  for(let k=0;k<4;k++){ o.p.push(...a,...B[k],...B[(k+1)%4]); o.c.push(...red,...red,...red); }
  o.p.push(...B[0],...B[1],...B[2],...B[0],...B[2],...B[3]); for(let k=0;k<6;k++) o.c.push(...red);
  if(arrow){ scene.remove(arrow.mesh); layers.splice(layers.indexOf(arrow),1); }
  arrow = addLayer(new Float32Array(o.p), new Float32Array(o.c));
}
setArrow(0);

// ---------- 寸法の測定（WebGLのみ） ----------
let measuring=false, mPts=[]; const ray=new THREE.Raycaster(), mouse=new THREE.Vector2();
const mGeo=new THREE.BufferGeometry(); mGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(6),3));
const mLine=new THREE.Line(mGeo,new THREE.LineBasicMaterial({color:0xd00000,depthTest:false})); mLine.renderOrder=9; mLine.visible=false; scene.add(mLine);
const dots=[0,1].map(()=>{const m=new THREE.Mesh(new THREE.SphereGeometry(4,12,8),new THREE.MeshBasicMaterial({color:0xd00000,depthTest:false})); m.renderOrder=9; m.visible=false; scene.add(m); return m;});
if(renderer){
  let down=null;
  renderer.domElement.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);
  renderer.domElement.addEventListener('pointerup',e=>{
    if(!measuring||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4) return;
    const r=renderer.domElement.getBoundingClientRect(); mouse.set((e.clientX-r.left)/r.width*2-1, -(e.clientY-r.top)/r.height*2+1);
    ray.setFromCamera(mouse,cam); const hit=ray.intersectObjects(layers.filter(L=>L.mesh.visible).map(L=>L.mesh))[0]; if(!hit) return;
    if(mPts.length>=2) mPts=[]; mPts.push(hit.point.clone());
    dots.forEach((d,i)=>{d.visible=i<mPts.length; if(i<mPts.length) d.position.copy(mPts[i]);});
    if(mPts.length===2){ mGeo.attributes.position.array.set([...mPts[0].toArray(),...mPts[1].toArray()]); mGeo.attributes.position.needsUpdate=true; mLine.visible=true;
      $('measureOut').textContent=`2点の距離：${mPts[0].distanceTo(mPts[1]).toFixed(1)} mm`; }
    else { mLine.visible=false; $('measureOut').textContent='もう1点をクリックしてください。'; }
  });
}
function setMeasure(on){
  measuring=on&&!!renderer; $('measure').classList.toggle('on',measuring); $('measureOut').style.display=measuring?'block':'none';
  if(measuring){ mPts=[]; $('measureOut').textContent='測りたい2点をクリックしてください。'; } dots.forEach(d=>d.visible=false); mLine.visible=false;
}
if(!renderer) $('measure').disabled=true;

// ---------- タブと画面の切り替え ----------
let tab='model', fullOn=false, playing=false, dir=-1, hideTop=false;
function apply(){
  const showFull = tab!=='model' || fullOn;
  setVisible(fold, tab==='model' && !fullOn); lines.visible = lines.visible && tab==='model' && !fullOn;
  setVisible(full, showFull); setVisible(fullTop, showFull && !(tab==='test' && hideTop)); $('hideTop').classList.toggle('on',hideTop); setVisible(person, tab==='try'); setVisible(testLayer, tab==='test'); setVisible(arrow, tab==='test');
  for(const id of ['model','try','test','build','parts']) $('p-'+id).classList.toggle('hidden', id!==tab);
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on', b.dataset.tab===tab));
  $('full').textContent = fullOn ? '畳む動き' : '完成形'; $('full').classList.toggle('on', fullOn);
  document.querySelectorAll('#g,button[data-g],#play,#lines').forEach(e=>e.disabled=fullOn);
  $('legend').style.display = showFull ? 'flex' : 'none';
  $('modeNote').textContent = fullOn ? '使う形（γ = 0.37）の完成形です。板の厚み2.5 mm、上下の板、ベルト、滑り止めシート入り。全体 約470 × 277 × 214 mm、重さ約3 kg。'
                                     : '板の厚みは入れていない形です。赤い線は山折り、青い線は谷折り。';
  if(tab==='try'){ cam.position.set(900,-2600,1500); if(ctl){ctl.target.set(0,0,700);} }
  else { cam.position.set(560,-820,560); if(ctl){ctl.target.set(0,0,100);} }
  if(ctl) ctl.update(); zoom=1; yaw=-0.6; pitch=0.5;
  if(tab!=='model') setMeasure(false);
}
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{ tab=b.dataset.tab; playing=false; if(tab==='try'){ tryT=-1; setPerson(-1000,0,0,0); $('tryNote').textContent=''; } apply(); });
$('g').oninput=()=>{ playing=false; setGamma(G[0]+$('g').value/1000*(G[G.length-1]-G[0])); };
document.querySelectorAll('button[data-g]').forEach(b=>b.onclick=()=>{ playing=false; setGamma(+b.dataset.g); });
$('play').onclick=()=>{ playing=!playing; $('play').classList.toggle('on',playing); };
$('lines').onclick=()=>{ lines.visible=!lines.visible; $('lines').classList.toggle('on',lines.visible); };
$('full').onclick=()=>{ fullOn=!fullOn; playing=false; apply(); };
$('measure').onclick=()=>setMeasure(!measuring);
$('tryPlay').onclick=()=>{ tryT=0; };
$('tryReset').onclick=()=>{ tryT=-1; setPerson(-1000,0,0,0); $('tryNote').textContent=''; };
$('hideTop').onclick=()=>{ hideTop=!hideTop; apply(); };
document.querySelectorAll('button[data-load]').forEach(b=>b.onclick=()=>setArrow(+b.dataset.load));

// ---------- 板の一覧 ----------
{
  const txt = await (await fetch('panels.csv')).text(); const rows = txt.trim().split('\n').slice(1);
  $('partsList').innerHTML = rows.map(r=>{
    const c=r.split(','); const pts=c.slice(5).join(',').split(' / ').map(s=>s.split(' ').map(Number));
    const w=+c[3], h=+c[4], sc=1.4; const poly=pts.map(p=>`${(p[0]*sc+4).toFixed(1)},${((h-p[1])*sc+4).toFixed(1)}`).join(' ');
    return `<div class="part"><svg width="${w*sc+8}" height="${h*sc+8}"><polygon points="${poly}" fill="#e8d3b0" stroke="#8a6a40" stroke-width="1"/></svg>
      <b>${c[0]}</b> ${c[3]}×${c[4]} mm<br>そのまま ${c[1]}枚・裏返し ${c[2]}枚</div>`;
  }).join('');
}

// ---------- 簡易表示（WebGLが使えないとき） ----------
let yaw=-0.6, pitch=0.5, zoom=1, drag=null;
if(!renderer){
  cv2.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY,yaw,pitch];});
  addEventListener('pointerup',()=>drag=null);
  addEventListener('pointermove',e=>{ if(!drag) return; yaw=drag[2]+(e.clientX-drag[0])*0.01; pitch=Math.min(1.5,Math.max(-0.2,drag[3]+(e.clientY-drag[1])*0.01)); });
  cv2.addEventListener('wheel',e=>{ e.preventDefault(); zoom*=Math.exp(-e.deltaY*0.001); },{passive:false});
}
let img=null, zbuf=null, dirty=true, lastKey='';
function draw2d(){
  const W=cv2.width, H=cv2.height;
  if(!img || img.width!==W || img.height!==H){ img=ctx2.createImageData(W,H); zbuf=new Float32Array(W*H); }
  const px=img.data; for(let i=0;i<W*H;i++){ px[i*4]=244; px[i*4+1]=242; px[i*4+2]=238; px[i*4+3]=255; zbuf[i]=Infinity; }
  const cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch);
  const big = tab==='try'; const sc=Math.min(W,H)/(big?2800:900)*zoom, ox=W/2, oy=H*(big?0.40:0.45), zc0=big?700:100;
  const L=[0.4,-0.5,0.77];
  const pr=(x,y,z)=>{ const x1=cy*x-sy*y, y1=sy*x+cy*y, zc=z-zc0; return [ox+x1*sc, oy-(cp*zc+sp*y1)*sc, cp*y1-sp*zc]; };
  for(const Ly of layers){ if(!Ly.mesh.visible) continue; const a=Ly.pos, c=Ly.col;
    for(let i=0;i<a.length;i+=9){
      const A=pr(a[i],a[i+1],a[i+2]), B=pr(a[i+3],a[i+4],a[i+5]), C=pr(a[i+6],a[i+7],a[i+8]);
      const ux=a[i+3]-a[i],uy=a[i+4]-a[i+1],uz=a[i+5]-a[i+2],vx=a[i+6]-a[i],vy=a[i+7]-a[i+1],vz=a[i+8]-a[i+2];
      const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx, n=Math.hypot(nx,ny,nz)||1;
      const sh=0.55+0.45*Math.abs((nx*L[0]+ny*L[1]+nz*L[2])/n);
      const r=c[i]*255*sh, g=c[i+1]*255*sh, b=c[i+2]*255*sh;
      const area=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]); if(Math.abs(area)<1e-9) continue;
      const x0=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0]))), x1=Math.min(W-1,Math.ceil(Math.max(A[0],B[0],C[0])));
      const y0=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1]))), y1=Math.min(H-1,Math.ceil(Math.max(A[1],B[1],C[1])));
      for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){
        const X=x+0.5, Y=y+0.5;
        const w0=((B[0]-X)*(C[1]-Y)-(B[1]-Y)*(C[0]-X))/area, w1=((C[0]-X)*(A[1]-Y)-(C[1]-Y)*(A[0]-X))/area, w2=1-w0-w1;
        if(w0<-1e-4||w1<-1e-4||w2<-1e-4) continue;
        const z=w0*A[2]+w1*B[2]+w2*C[2], k=y*W+x;
        if(z<zbuf[k]-0.05){ zbuf[k]=z; px[k*4]=r; px[k*4+1]=g; px[k*4+2]=b; }
      }
    }}
  ctx2.putImageData(img,0,0);
  if(lines.visible){ for(let i=0;i<NC;i++){ const a=pr(lpos[i*6],lpos[i*6+1],lpos[i*6+2]), b=pr(lpos[i*6+3],lpos[i*6+4],lpos[i*6+5]);
    ctx2.strokeStyle=meta.creases[i][4]==='M'?'#c11':'#1840d8'; ctx2.lineWidth=1.2; ctx2.beginPath(); ctx2.moveTo(a[0],a[1]); ctx2.lineTo(b[0],b[1]); ctx2.stroke(); }}
}
function resize(){ const w=el.clientWidth, h=el.clientHeight;
  if(renderer) renderer.setSize(w,h); else { cv2.width=w; cv2.height=h; cv2.style.width=w+'px'; cv2.style.height=h+'px'; dirty=true; }
  cam.aspect=w/h; cam.updateProjectionMatrix(); }
addEventListener('resize',resize); resize();
setGamma(meta.gammaUse); setPerson(-1000,0,0,0); apply();
let last=performance.now();
function tick(now){ const dt=Math.min(0.1,(now-last)/1000); last=now;
  if(playing && tab==='model' && !fullOn){ let g=gNow+dir*0.004; if(g<=0.02||g>=0.6) dir=-dir; setGamma(g); }
  tryStep(dt);
  if(renderer){ ctl.update(); renderer.render(scene,cam); }
  else { const key=[tab,fullOn,hideTop,gNow,yaw,pitch,zoom,lines.visible,tryT,arrow&&arrow.pos[0],cv2.width].join('|'); if(key!==lastKey||dirty){ lastKey=key; dirty=false; draw2d(); } }
  requestAnimationFrame(tick); }
requestAnimationFrame(tick);
