// 計算エンジンの確認： node test/check.js
const S=require('../src/engine.js')(),assert=require('assert');
const b={t:.5,E:1300,nu:.4,crease:50,sy:30,th:30,frame:true,h:10},near=(a,x,r)=>assert(Math.abs(a/x-1)<r,`${a} と ${x} が離れています`);
const flat=S.preset({kind:'flat',W:200,H:200}),I=200*.5**3/12;
// 平らな板：座屈荷重は、はりの式と板の式の間に入る
const P=S.run({...b,...flat,dir:'top',load:1}).fail,e=Math.PI**2*1300*I/200**2;assert(P>e&&P<e/(1-.16));
// 平らな板：均等な横荷重のたわみ
near(S.run({...b,...flat,dir:'side',load:.01}).def,5*.01*200**3/384/(1300*I),.08);
// ミウラ折り：折った大きさが式と合い、面がゆがまない。角度の指定がなくても同じ形になる
for(const gam of[60,75]){const q=S.preset({kind:'miura',W:200,H:200,gam,th:30,m:6,n:4});for(const lines of[q.lines,q.lines.map(l=>({...l,rho:null}))]){const r=S.run({...b,...q,lines,dir:'top',load:1});near(r.size[1],200,.002);assert(r.bend<1e-3&&r.strain<1e-4&&!r.bad.length)}}
console.log('すべて合格');
