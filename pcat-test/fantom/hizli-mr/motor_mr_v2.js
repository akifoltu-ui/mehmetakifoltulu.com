// motor_mr_v2.js -- hizli MR sorusunun motoru: mr_v4.wasm (kaynak: mr_motor_v4.c) icin ince katman. Isci ve Node.
(function(kok){'use strict';
const NP=192,RM=13,JM=32,AD=['Cr','Ci','S','Kr','Ki','Des','Er','Ei','Ur','Ui','Gr','Gi','o'];
const simdVar=()=>{try{return WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11]));}catch(h){return false;}};
let W=null,A={},V=null,K=null,onbellek=new Map(),kurulu='';
const f=(ad,n,b)=>new Float64Array(W.memory.buffer,A[ad]+8*(b||0),n);
async function kur(wasm,veri,kesit){const m=await WebAssembly.instantiate(wasm,{});W=m.instance.exports;AD.forEach((a,i)=>A[a]=W.adres(i));V=veri;K=new Uint8Array(kesit);onbellek.clear();halkaBellek.clear();kurulu='';}
const bas=(i,x)=>(K[NP*V.nr+i*NP+x]&1)===1;
/** J halka: merkezler bas elipsinden 25 mm disarida, esit yay araligi; yaricap = aralik/1.5. 60000 kiris: yerler 1e-9 oraninda dogru (4000 kiriste sinyal 100'de alt sinir 1e-6 oynuyordu) */
const halkaBellek=new Map();
function halkalar(J){if(halkaBellek.has(J))return halkaBellek.get(J);const [,,ax,ay]=V.elips,a=ax+V.bosluk,b=ay+V.bosluk,n=60000,t=[0],c=[0];for(let q=1;q<=n;q++){t[q]=q*2*Math.PI/n;c[q]=c[q-1]+Math.hypot(a*(Math.cos(t[q])-Math.cos(t[q-1])),b*(Math.sin(t[q])-Math.sin(t[q-1])));}
 const L=c[n],H=[];let p=0;for(let j=0;j<J;j++){const h=(j+.5)*L/J;while(c[p+1]<h)p++;const q=t[p]+(t[p+1]-t[p])*(h-c[p])/(c[p+1]-c[p]);let nx=Math.cos(q)/a,ny=Math.sin(q)/b;const u=Math.hypot(nx,ny);H.push([a*Math.cos(q),b*Math.sin(q),nx/u,ny/u,L/J/1.5]);}halkaBellek.set(J,H);return H;}
/** goruntu satiri i icin J x NP karmasik duyarlilik: Biot-Savart (64 parca), Bx - i By, karelerinin toplami 1 */
function bobin(J,i){const ad=J+'/'+i;let r=onbellek.get(ad);if(r)return r;const re=new Float64Array(J*NP),im=new Float64Array(J*NP);if(J===1)re.fill(1);else{const H=halkalar(J),y=i-V.elips[1];
 H.forEach(([cx,cy,nx,ny,rad],j)=>{for(let q=0;q<64;q++){const w=q*2*Math.PI/64,s=Math.sin(w),c=Math.cos(w),px=cx-ny*s*rad,py=cy+nx*s*rad,pz=c*rad,dx=-ny*c,dy=nx*c,dz=-s,ry=y-py,rz=-pz;for(let x=0;x<NP;x++){const rx=x-V.elips[0]-px,u=rx*rx+ry*ry+rz*rz,k=1/(u*Math.sqrt(u));re[j*NP+x]+=(dy*rz-dz*ry)*k;im[j*NP+x]-=(dz*rx-dx*rz)*k;}}});
 for(let x=0;x<NP;x++){let t=0;for(let j=0;j<J;j++)t+=re[j*NP+x]**2+im[j*NP+x]**2;t=1/Math.sqrt(t);for(let j=0;j<J;j++){re[j*NP+x]*=t;im[j*NP+x]*=t;}}}
 r=[re,im];if(onbellek.size>600)onbellek.clear();onbellek.set(ad,r);return r;}
/** yuvarlak leke: {sat:[satirlar], S:[Float64Array(NP)]} (beyaz cevher = 1) */
function leke(ci,cj,cap){const r=cap/2,g=V.guc*V.fark/V.beyaz,sat=[],S=[];for(let i=Math.max(0,Math.ceil(ci-r-1));i<Math.min(V.nr,ci+r+1);i++){if(r+.5-Math.abs(i-ci)<=0)continue;const s=new Float64Array(NP);for(let x=0;x<NP;x++)s[x]=g*Math.min(1,Math.max(0,r+.5-Math.hypot(i-ci,x-cj)));sat.push(i);S.push(s);}return {sat,S};}
/** o: {ci,cj,cap,satirlar:[olculen satir indisleri],J,snr}. donus gri-beyaz farki biriminde alt, ust, enb; e,u,g satir satir (beyaz cevher = 1) */
function cevapla(o){const B=V.fark/V.beyaz,{sat,S}=leke(o.ci,o.cj,o.cap),n=sat.length,ad=[sat[0],n,o.J,o.snr,o.satirlar.join()].join('|');
 if(ad!==kurulu){sat.forEach((i,q)=>{const [re,im]=bobin(o.J,i);f('Cr',o.J*NP,q*JM*NP).set(re);f('Ci',o.J*NP,q*JM*NP).set(im);const d=new Uint8Array(W.memory.buffer,A.Des+q*NP,NP);for(let x=0;x<NP;x++)d[x]=bas(i,x)?1:0;});
  const kr=f('Kr',2*NP),ki=f('Ki',2*NP);for(let d=-NP+1;d<NP;d++){let u=0,v=0;for(const k of o.satirlar){const t=2*Math.PI*(((k-NP/2)*d)%NP)/NP;u+=Math.cos(t);v+=Math.sin(t);}kr[d+NP]=u/NP;ki[d+NP]=v/NP;}const yari=o.satirlar.every(k=>k>=NP/4&&k<3*NP/4);W.kur(n,o.J,o.snr,yari?(o.snr>60?o.snr/6:o.snr/10):o.snr/3);kurulu=ad;}
 S.forEach((s,q)=>f('S',NP,q*NP).set(s));const adimSay=W.coz(8000,.01,.02),c=f('o',16),al=(a,b)=>sat.map((_,q)=>[f(a,NP,q*NP).slice(),f(b,NP,q*NP).slice()]),alt=c[0],ust=c[1],dilk=c[4],d=c[3],e=al('Er','Ei'),u=al('Ur','Ui');let g=e,enb=ust,dg=d;
 if(dilk>1&&ust<1e29&&W.resim(1.15*ust,4000)){g=al('Gr','Gi');enb=f('o',16)[5];dg=f('o',16)[6];}
 return {sat,alt:alt/B,ust:ust<1e29?ust/B:Infinity,enb:enb/B,d,dg,dilk,adim:adimSay,e,u,g,karar:ust<=.5*B?'yok':alt>=B?'var':'orta'};}
const P={surum:'motor_mr_v2',NP,simdVar,kur,bobin,halkalar,leke,cevapla,bas};if(typeof module!=='undefined'&&module.exports)module.exports=P;else kok.MotorMR=P;
})(typeof self!=='undefined'?self:this);
