// denetci_mr_v2.js -- hizli MR cevabinin bagimsiz denetcisi. Motordan (mr_v4.wasm, motor_mr_v2.js) hicbir sey almaz:
// bobin alanini kapali formulden (tam eliptik integraller) kurar, taramayi tanimindan hesaplar, matris kullanmaz.
(function(kok){'use strict';
const NP=192,NR=224,BEYAZ=110,FARK=24,GUC=2,CX=95.5,CY=108.5,A=87.5+25,B=103.5+25,B0=FARK/BEYAZ,KESIT='f5690b4416cea413816522e9113a742e08baeec55584450c6a35330e292f42c1';
const hex=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
// tam eliptik integraller K(m), E(m): aritmetik-geometrik ortalama
function KE(m){let a=1,b=Math.sqrt(1-m),t=m/2,p=1;for(let i=0;i<40&&Math.abs(a-b)>1e-16*a;i++){const c=(a-b)/2,q=(a+b)/2;b=Math.sqrt(a*b);a=q;t+=p*c*c;p*=2;}const K=Math.PI/(2*a);return [K,K*(1-t)];}
// elips yayi: Gauss-Legendre 5 nokta, 360 dilim; merkezler Newton ile
const yay=(()=>{const g=[[0,.5688888888888889],[.5384693101056831,.47862867049936647],[-.5384693101056831,.47862867049936647],[.906179845938664,.23692688505618908],[-.906179845938664,.23692688505618908]],h=t=>Math.hypot(A*Math.sin(t),B*Math.cos(t)),n=360,w=2*Math.PI/n,ara=(a,b)=>{let s=0;for(const [x,k] of g)s+=k*h((a+b)/2+x*(b-a)/2);return s*(b-a)/2;},T=[0];for(let i=0;i<n;i++)T.push(T[i]+ara(i*w,(i+1)*w));return {top:T[n],bul:s=>{let i=0;while(i<n-1&&T[i+1]<s)i++;let t=(i+.5)*w;for(let q=0;q<30;q++)t-=(T[i]+ara(i*w,t)-s)/h(t);return t;}};})();
/** goruntu satiri i: J bobinin kapali formulden duyarliligi, karelerinin toplami 1 */
function bobinler(J,i){const L=[];if(J===1){L.push([new Float64Array(NP).fill(1),new Float64Array(NP)]);return L;}const R=yay.top/J/1.5;for(let j=0;j<J;j++){const t=yay.bul((j+.5)*yay.top/J),n1=Math.cos(t)/A,n2=Math.sin(t)/B,u=Math.hypot(n1,n2),nx=n1/u,ny=n2/u,re=new Float64Array(NP),im=new Float64Array(NP);
  for(let x=0;x<NP;x++){const dx=x-CX-A*Math.cos(t),dy=i-CY-B*Math.sin(t),z=dx*nx+dy*ny,e=-dx*ny+dy*nx,r=Math.max(Math.abs(e),1e-9),S=Math.sqrt((R+r)**2+z*z),[K,E]=KE(4*R*r/(S*S)),D=(R-r)**2+z*z,bz=(K+(R*R-r*r-z*z)/D*E)/S,br=(e<0?-1:1)*z/(r*S)*(-K+(R*R+r*r+z*z)/D*E);re[x]=bz*nx-br*ny;im[x]=-(bz*ny+br*nx);}L.push([re,im]);}
 for(let x=0;x<NP;x++){let t=0;for(const [a,b] of L)t+=a[x]*a[x]+b[x]*b[x];t=1/Math.sqrt(t);for(const [a,b] of L){a[x]*=t;b[x]*=t;}}return L;}
// secilen duzen: 192/R satir, ortada 0.32/R'lik tam blok; 'esit' (butun alan) ve 'orta' (yalniz orta yari: 48..143) kurali burada yeniden kurulur, 'rast' yayimlanan cekilisin ozetiyle kiyaslanir
const RAST={"2":91637141,"4":681696572,"8":985607575};
function duzenUygun(kl,ad){const [r,tur]=String(ad).split('_'),R=+r;if(!(R===2||R===4||R===8)||!(tur==='esit'||tur==='rast'||tur==='orta')||kl.length!==NP/R)return false;const nm=Math.round(NP*.32/R),p=(NP-nm+1)>>1,S=new Set(kl);for(let k=p;k<p+nm;k++)if(!S.has(k))return false;if(tur==='rast')return kl.slice().sort((a,b)=>a-b).reduce((h,k)=>(h*193+k+1)%2147483647,7)===RAST[r];
 const dis=[],a=tur==='orta'?NP/4:0;for(let k=a;k<NP-a;k++)if(k<p||k>=p+nm)dis.push(k);const n=NP/R-nm;for(let i=0;i<n;i++)if(!S.has(dis[Math.floor((i+.5)*dis.length/n)]))return false;return true;}
/** v: {kesit:ArrayBuffer, satirlar, duzen ('8_esit' gibi), J, snr (30 ya da 100), ci,cj,cap, sat, alt,ust,enb (gri-beyaz farki), e,u,g: satir basina [re,im]}
 *  D1 kesit, D2 gosterilen goruntunun siniri, D3 gosterilen goruntunun taramasi, D4 ust sinirin ornegi, D5 alt sinirin kaniti (devrigi de sinanir), D6 olculen satirlar ve sinyal secilenler */
async function denetle(v){const SNR=v.snr,R={},T=new Uint8Array(v.kesit);R.D1=(await hex(v.kesit))===KESIT&&T.length===2*NP*NR;
 const n=v.sat.length,r=v.cap/2,ic=q=>{const o=new Uint8Array(NP);for(let x=0;x<NP;x++)o[x]=T[NP*NR+v.sat[q]*NP+x]&1;return o;},M=v.sat.map((_,q)=>ic(q)),C=v.sat.map(i=>bobinler(v.J,i)),S=v.sat.map(i=>Float64Array.from({length:NP},(_,x)=>GUC*B0*Math.min(1,Math.max(0,r+.5-Math.sqrt((i-v.ci)**2+(x-v.cj)**2)))));
 // lekenin butun satirlari listede mi; olculen satirlar gecerli mi
 let tam=true;for(let i=0;i<NR;i++)if(r+.5-Math.abs(i-v.ci)>0&&v.sat.indexOf(i)<0)tam=false;const kl=Array.from(new Set(v.satirlar)).filter(k=>Number.isInteger(k)&&k>=0&&k<NP);if(kl.length!==v.satirlar.length)tam=false;
 const cs=kl.map(k=>Float64Array.from({length:NP},(_,x)=>Math.cos(2*Math.PI*(((k-NP/2)*x)%NP)/NP)/Math.sqrt(NP))),sn=kl.map(k=>Float64Array.from({length:NP},(_,x)=>-Math.sin(2*Math.PI*(((k-NP/2)*x)%NP)/NP)/Math.sqrt(NP)));
 // tarama: y = SNR * toplam C f exp(-i..), bas disi 0
 const tara=(q,a,b)=>{const Y=[];for(const [cr,ci] of C[q]){const fr=new Float64Array(NP),fi=new Float64Array(NP);for(let x=0;x<NP;x++)if(M[q][x]){fr[x]=cr[x]*a[x]-ci[x]*b[x];fi[x]=cr[x]*b[x]+ci[x]*a[x];}for(let k=0;k<kl.length;k++){let u=0,w=0;const c=cs[k],s=sn[k];for(let x=0;x<NP;x++){u+=c[x]*fr[x]-s[x]*fi[x];w+=c[x]*fi[x]+s[x]*fr[x];}Y.push(SNR*u,SNR*w);}}return Y;};
 const sinir=(e,s)=>{for(let q=0;q<n;q++)for(let x=0;x<NP;x++){const m=Math.hypot(e[q][0][x],e[q][1][x]);if(M[q][x]?!(m<=s*B0*(1+1e-9)):m!==0)return false;}return true;},uzak=e=>{let t=0;for(let q=0;q<n;q++)for(const y of tara(q,S[q].map((s,x)=>s-e[q][0][x]),e[q][1].map(z=>-z)))t+=y*y;return Math.sqrt(t);};
 const d=uzak(v.g),du=uzak(v.e);R.D2=tam&&sinir(v.g,v.enb);R.D3=tam&&d<=1;R.D4=tam&&sinir(v.e,v.ust)&&du<=1;
 // alt sinir: p = tarama(u). |e|<=alt olan her degisiklik icin  Re<p,tarama(s-e)> >= Re<p,tarama(s)> - alt * toplam|devrik(p)|  ve bu |p|'den buyuk
 let ps=0,pp=0,top=0,ok=true;for(let q=0;q<n;q++){const p=tara(q,v.u[q][0],v.u[q][1]),ys=tara(q,S[q],new Float64Array(NP)),gr=new Float64Array(NP),gi=new Float64Array(NP);let c=0;for(let i=0;i<p.length;i++){ps+=p[i]*ys[i];pp+=p[i]*p[i];}
  for(const [cr,ci] of C[q])for(let k=0;k<kl.length;k++){const a=p[c++],b=p[c++];for(let x=0;x<NP;x++)if(M[q][x]){const hr=cs[k][x]*a+sn[k][x]*b,hi=cs[k][x]*b-sn[k][x]*a;gr[x]+=SNR*(cr[x]*hr+ci[x]*hi);gi[x]+=SNR*(cr[x]*hi-ci[x]*hr);}}
  let t=q+7919,a=0,b=0;const ur=new Float64Array(NP),ui=new Float64Array(NP);for(let x=0;x<NP;x++){t=(t*48271)%2147483647;ur[x]=t/2147483647-.5;t=(t*48271)%2147483647;ui[x]=t/2147483647-.5;}const yu=tara(q,ur,ui);for(let i=0;i<p.length;i++)a+=yu[i]*p[i];let bb=0;for(let x=0;x<NP;x++){b+=ur[x]*gr[x]+ui[x]*gi[x];bb+=Math.abs(ur[x]*gr[x])+Math.abs(ui[x]*gi[x]);top+=Math.hypot(gr[x],gi[x]);}if(!(Math.abs(a-b)<=1e-9*bb+1e-12))ok=false;}
 const yeni=top>0?(ps-Math.sqrt(pp))/top/B0:0;R.D5=tam&&ok&&(v.alt===0||yeni>=v.alt*(1-1e-6));R.D6=tam&&duzenUygun(kl,v.duzen)&&(SNR===30||SNR===100);return {R,d,du,alt:yeni};}
const P={surum:'denetci_mr_v2',denetle,bobinler,KE,KESIT};if(typeof module!=='undefined'&&module.exports)module.exports=P;else kok.DenetciMR=P;
})(typeof self!=='undefined'?self:this);
