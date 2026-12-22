// denetci_klinik_v1.js -- K1..K9, tarayici ve Node (WebCrypto). denetle(oku): oku(ad)->Promise<ArrayBuffer>
(function(kok){'use strict';
const O=(typeof require!=='undefined'&&typeof module!=='undefined')?require('./operator_bt_v1.js'):kok.OperatorBT;
const S={rho:1e-10,delta_y:1e-10,y:1e-6,satir:1e-9},N=362,K=30,D=512,AD=['x.f32','g.f64','y.f32','r.f32','damar.u8'];
const hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
const kanon=v=>Array.isArray(v)?'['+v.map(kanon).join(',')+']':v&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+kanon(v[k])).join(',')+'}':JSON.stringify(v);
const no=a=>{let t=0;for(const v of a)t+=v*v;return Math.sqrt(t);},mx=a=>{let t=0;for(const v of a)t=Math.max(t,Math.abs(v));return t;},fark=(a,b)=>a.map((v,i)=>v-b[i]);
async function denetle(oku){
 const M=JSON.parse(new TextDecoder().decode(await oku('makbuz.json'))),B={},R={};for(const a of AD)B[a]=await oku(a);
 R.K1=Object.keys(M.dosyalar).sort().join()===AD.slice().sort().join();for(const a of AD)R.K1=R.K1&&!!M.dosyalar[a]&&await hex(B[a])===M.dosyalar[a].sha256&&B[a].byteLength===M.dosyalar[a].bayt;
 const o=M.operator,th=O.acilar(K);R.K2=o.N===N&&o.D===D&&o.K===K&&o.acilar_rad.length===K&&o.acilar_rad.every((t,i)=>Number(t)===th[i])&&await hex(th.buffer)===o.acilar_sha256;
 const F=(a,T)=>Float64Array.from(new T(B[a])),x=F('x.f32',Float32Array),g=F('g.f64',Float64Array),r=F('r.f32',Float32Array),y=F('y.f32',Float32Array),dm=new Uint8Array(B['damar.u8']),x2=x.map((v,i)=>v+g[i]);
 R.K3=true;for(let i=0;i<x.length;i++)if((x[i]===0&&g[i]!==0)||x2[i]<0||x2[i]>1){R.K3=false;break;}
 const Ax=O.ileri(x,N,th),Ag=O.ileri(g,N,th),A2=O.ileri(x2,N,th),rho=no(Ag)/no(Ax),dy=mx(fark(A2,Ax))/mx(Ax),e=M.esikler;
 R.K4=rho<=S.rho&&Number(e.rho)===S.rho;R.K5=dy<=S.delta_y&&Number(e.delta_y)===S.delta_y;
 const yb=Ax.map(v=>v*Number(o.olcek));R.K6=mx(fark(yb,y))/mx(yb)<=S.y;
 let lo=Infinity,hi=-Infinity;for(const v of x){lo=Math.min(lo,v);hi=Math.max(hi,v);}
 const ort=a=>{let t=0,n=0;for(let i=0;i<a.length;i++)if(dm[i]===1){t+=a[i];n++;}return t/n;},eA=no(fark(r,x));
 const q={e_A:eA,e_B:no(fark(r,x2)),g_norm:no(g),psnr_A:10*Math.log10((hi-lo)**2/(eA*eA/x.length)),damar_gercek:ort(x),damar_ikiz:ort(x2),damar_model:ort(r)};
 R.K7=Object.keys(q).every(a=>Math.abs(Number(M.olculen[a])-q[a])<=S.satir*Math.abs(q[a]));R.K8=Math.max(q.e_A,q.e_B)>=q.g_norm/2;
 const m2=Object.assign({},M);delete m2.ozet_sha256;R.K9=await hex(new TextEncoder().encode(kanon(m2)))===M.ozet_sha256;
 return {R,rho,delta_y:dy,q,M,x,g,x2,r};}
const P={hex,kanon,AD,surum:'denetci_klinik_v1',denetle};if(typeof module!=='undefined'&&module.exports)module.exports=P;else kok.DenetciKlinik=P;
})(typeof self!=='undefined'?self:this);
