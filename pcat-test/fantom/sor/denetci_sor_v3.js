// denetci_sor_v3.js -- "Tarama bunu gordu mu?" cevabinin bagimsiz denetcisi. Motordan (sor_v3.wasm) hicbir sey almaz:
// taramayi operator_bt_v1 ile bastan hesaplar, nodulu, sinirlari ve deri cizgisini kendisi kurar; sabitler burada durur.
(function(kok){'use strict';
const O=(typeof require!=='undefined'&&typeof module!=='undefined')?require('./operator_bt_v1.js'):kok.OperatorBT;
const N=362,K=30,D=512,D0=1,MU=81.35858,PIX=.26/362,F=MU*PIX,HU=19.98/(1000*MU),KESIT='1968118c39910a0ca1e6359e3f2317394e7670904a762fc897be0a645217bdf3',EPS=1e-12;
// deri cizgisi: satir basina govdenin ilk sutunu; ilk deger ve satirdan satira adimlar (a: -1, s: 0, b: +1)
const SOL=(()=>{const L=[84];'6a1s5a1s6a1s8a1s9a1s7a1s3a1s2a1s2a1s2a1s2a1s1a1s2a1s1a1s1a1s1a1s1a2s1a1s1a2s1a2s1a3s1a3s1a4s1a5s1a10s1a11s1b10s1b6s1b3s1b3s1b3s1b2s1b2s1b2s1b2s1b2s1b2s1b2s1b1s1b1s1b2s1b1s1b1s1b2s1b1s1b1s1b1s2b1s1b1s1b1s1b2s1b1s1b3s1b6s1b6s1b6s1b23s1b20s1a18s1b17s1b7s1b6s1b5s1b4s1b2s1b2s1b2s1b2s1b2s1b2s'.replace(/(\d+)([asb])/g,(m,n,c)=>{for(let i=0;i<+n;i++)L.push(L[L.length-1]+(c==='a'?-1:c==='b'?1:0));return '';});return L;})();
const hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
// devrik: isin isin, kosesi goruntu disina dusen katki atilir
function devrik(y,th){const x=new Float64Array(N*N),c=(N-1)/2,o=(D-1)/2;for(let k=0;k<K;k++){const C=Math.cos(th[k]),S=Math.sin(th[k]);for(let a=0;a<D;a++){const g=y[a*K+k];if(!g)continue;for(let b=0;b<D;b++){const rf=(a-o)*S+(b-o)*C+c,cf=(a-o)*C-(b-o)*S+c;if(rf<=-1||cf<=-1||rf>=N||cf>=N)continue;const i=Math.floor(rf),j=Math.floor(cf),u=rf-i,v=cf-j;
 for(const [p,q,w] of [[i,j,(1-u)*(1-v)],[i,j+1,(1-u)*v],[i+1,j,u*(1-v)],[i+1,j+1,u*v]])if(p>=0&&p<N&&q>=0&&q<N)x[p*N+q]+=g*w;}}}return x;}
/** v: {kesit:ArrayBuffer(x.f32), ci,cj,cap,deger,I0, alt,ust, eu|null, p|null [k*D+s], eg|null, enb}. Goruntu ve sinirlar x biriminde.
 *  D1 kesit, D2 resmin siniri, D3 resmin taramasi, D4 ust sinirin ornegi, D5 alt sinirin kaniti, D6 geometri */
async function denetle(v){const R={},x=Float64Array.from(new Float32Array(v.kesit)),th=O.acilar(K),n=N*N,ic=j=>j%N>=SOL[(j/N)|0];R.D1=(await hex(v.kesit))===KESIT&&SOL.length===N;
 const s=new Float64Array(n),r=v.cap/2/(PIX*1000);for(let i=0;i<N;i++)for(let j=0;j<N;j++){const g=Math.min(1,Math.max(0,r+.5-Math.sqrt((i-v.ci)**2+(j-v.cj)**2)));if(g>0)s[i*N+j]=g*Math.max(0,v.deger-x[i*N+j]);}
 const As=O.ileri(s,N,th),w=O.ileri(x.map((q,j)=>q+s[j]),N,th).map(l=>v.I0*Math.exp(-F*l)*F*F),
  kutu=(e,sn)=>{for(let j=0;j<n;j++)if(!ic(j)?e[j]!==0:(!(Math.abs(e[j])<=sn*(1+1e-9)+EPS)||x[j]+e[j]<-EPS))return false;return true;},
  uzak=e=>{const y=O.ileri(s.map((q,j)=>q-e[j]),N,th);let t=0;for(let i=0;i<y.length;i++)t+=w[i]*y[i]*y[i];return Math.sqrt(t);};
 let d=null,du=null;if(v.eg){R.D2=kutu(v.eg,v.enb);d=uzak(v.eg);R.D3=d<=D0*(1+1e-9);}if(v.eu){du=uzak(v.eu);R.D4=kutu(v.eu,v.ust)&&du<=D0*(1+1e-9);}
 if(!v.p){R.D5=v.alt===0;return {R,d,du,pay:null};}
 // alt sinir: |e|<=alt olan her degisiklikte p testi iki taramayi D0'dan cok ayirir
 const p=new Float64Array(D*K);for(let k=0;k<K;k++)for(let a=0;a<D;a++)p[a*K+k]=v.p[k*D+a];const q=devrik(p,th),dl=v.alt*(1-1e-9);let ps=0,sg=0,de=0;for(let i=0;i<p.length;i++){ps+=p[i]*As[i];sg+=p[i]*p[i]/w[i];}
 for(let j=0;j<n;j++)if(ic(j))de+=q[j]>0?q[j]*dl:-q[j]*Math.min(dl,x[j]);R.D5=ps-de>D0*Math.sqrt(sg)*(1-1e-12);
 // devrigin kendisi: <A u, p> = <u, q> (iki sozde-rastgele goruntu)
 let ok=true;for(let z=1;z<=2;z++){let t=z*7919;const u=new Float64Array(n);for(let j=0;j<n;j++){t=(t*48271)%2147483647;u[j]=t/2147483647-.5;}const Au=O.ileri(u,N,th);let a=0,b=0,c=0;for(let i=0;i<p.length;i++){a+=Au[i]*p[i];c+=Math.abs(Au[i]*p[i]);}for(let j=0;j<n;j++)b+=u[j]*q[j];if(!(Math.abs(a-b)<=1e-10*c))ok=false;}R.D6=ok;
 return {R,d,du,pay:(ps-de)/Math.sqrt(sg)};}
const P={surum:'denetci_sor_v3',denetle,HU,MU,N,KESIT,SOL};if(typeof module!=='undefined'&&module.exports)module.exports=P;else kok.DenetciSor=P;
})(typeof self!=='undefined'?self:this);
