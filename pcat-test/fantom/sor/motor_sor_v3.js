// motor_sor_v3.js -- "Tarama bunu gordu mu?" motoru: sor_v3.wasm (kaynak: sor_motor_v3.c) icin ince katman. Tarayici isci ve Node.
(function(kok){'use strict';
const N=362,K=30,D=512,MU=81.35858,PIX=0.26/362,F=MU*PIX,HU=19.98/(1000*MU),AD=['CT','ST','CO','SI','SIN','GK','SOL','TRI','x','s','w','As','eb','pb','eg','e','z','q'];
// SIMD destegi: v128.const iceren en kucuk modul gecerli mi
const simdVar=()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]));}catch(h){return false;}};
let W=null,A={},x=null;
const f64=(ad,n)=>new Float64Array(W.memory.buffer,A[ad],n);
/** wasm: ArrayBuffer, tri: Int16Array (on kosul), ayar: {olcek,c,sg,sol:[N]}, kesit: Float64Array */
async function kur(wasm,tri,ayar,kesit){const m=await WebAssembly.instantiate(wasm,{});W=m.instance.exports;AD.forEach((a,i)=>A[a]=W.adres(i));x=kesit;
 const ct=f64('CT',K),st=f64('ST',K),co=f64('CO',(K+1)*K),si=f64('SI',(K+1)*K),sn=f64('SIN',D),gk=f64('GK',7);for(let k=0;k<K;k++){ct[k]=Math.cos(k*(Math.PI/K));st[k]=Math.sin(k*(Math.PI/K));for(let m=0;m<=K;m++){co[m*K+k]=Math.cos(Math.PI*k*m/K);si[m*K+k]=Math.sin(Math.PI*k*m/K);}}
 for(let a=0;a<D;a++){const S=a-(D-1)/2;sn[a]=1/Math.sqrt(Math.max(2*Math.sqrt(Math.max((D/2)*(D/2)-S*S,0)),4));}let t=0;for(let a=0;a<7;a++)t+=gk[a]=Math.exp(-.5*((a-3)/.7)*((a-3)/.7));for(let a=0;a<7;a++)gk[a]/=t;
 new Int32Array(W.memory.buffer,A.SOL,N).set(ayar.sol);new Int16Array(W.memory.buffer,A.TRI,tri.length).set(tri);W.kur(K);if(W.onkosul(ayar.c*ayar.olcek,ayar.sg))throw Error('on kosul');}
function nodul(ci,cj,cap,deger){const s=new Float64Array(N*N),r=cap/2/(PIX*1000);for(let i=0;i<N;i++)for(let j=0;j<N;j++){const p=Math.min(1,Math.max(0,r+.5-Math.hypot(i-ci,j-cj)));if(p>0)s[i*N+j]=p*Math.max(deger-x[i*N+j],0);}return s;}
/** o: {ci,cj,cap (mm),deger (x birimi),I0,T1,T2 (HU)}. bildir({as,k,...}). donus {karar,alt,ust,eu,p,g:{e,enb,d},dilk}. Hepsi x biriminde. */
function cevapla(o,bildir){const bl=bildir||(()=>{}),T1=o.T1*HU,T2=o.T2*HU,s=nodul(o.ci,o.cj,o.cap,o.deger),X=f64('x',N*N),M=K*D,al=(a,n)=>f64(a,n).slice();for(let j=0;j<X.length;j++)X[j]=x[j]+s[j];W.ileri(A.x,A.w);const w=f64('w',M);for(let i=0;i<M;i++)w[i]=o.I0*Math.exp(-F*w[i])*F*F;f64('x',N*N).set(x);f64('s',N*N).set(s);const dilk=W.soru(400*HU);
 if(dilk<=1)return {karar:'yok',alt:0,ust:0,eu:new Float64Array(N*N),p:null,g:{e:new Float64Array(N*N),enb:0,d:dilk},dilk};
 const resim=(cap,as,ek)=>{W.resim_bas(cap);let d;while(!(d=W.resim_adim(3)))bl(Object.assign({as,k:W.oku(0),d:W.oku(1),e:f64('eg',N*N)},ek));return d===1?{e:al('eg',N*N),enb:W.oku(3),d:W.oku(1)}:null;};
 let g=resim(T1,'resim');if(g)bl({as:'bulundu',g});W.bedel_bas(g?1:0,T1,.13);let d=0;while(!d&&W.oku(4)<(g?150:180)){d=W.bedel_adim(4,T2);bl({as:'sayi',k:W.oku(4),alt:W.oku(5),ust:W.oku(6),d:W.oku(7)});}
 let alt=W.oku(5),ust=W.oku(6),eu=ust<1e299?al('eb',N*N):null;const p=al('pb',M),ek={alt,ust:eu?ust:Infinity};
 if(!g&&alt<T2)g=resim(eu&&ust<=T1?1.3*ust:T2,'resim2',ek);if(!g)g=resim(1e300,'resim2',ek);if(g&&(!eu||g.enb<ust)){ust=g.enb;eu=g.e;}
 return {karar:ust<=T1*(1+1e-12)?'yok':alt>=T2?'var':'orta',alt,ust:eu?ust:Infinity,eu,p,g,dilk,k:W.oku(4)};}
const API={surum:'motor_sor_v3',N,K,D,HU,MU,simdVar,kur,nodul,cevapla,_w:()=>W,_a:A};if(typeof module!=='undefined'&&module.exports)module.exports=API;else kok.MotorSor=API;
})(typeof self!=='undefined'?self:this);
