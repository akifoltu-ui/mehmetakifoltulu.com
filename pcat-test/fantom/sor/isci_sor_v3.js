importScripts('operator_bt_v1.js','motor_sor_v3.js','denetci_sor_v3.js');
let kesit=null,x=null,hazir=null,son=null;const M=MotorSor,H=M.HU,al=async a=>{const r=await fetch(a);if(!r.ok)throw Error(a+' '+r.status);return r.arrayBuffer();};
async function yukle(){if(!hazir)hazir=(async()=>{const [a,b,c,w]=await Promise.all([al('/pcat-test/fantom/klinik/x.f32'),al('onkosul30.i16'),al('sor_v3.json').then(q=>JSON.parse(new TextDecoder().decode(q))),al(M.simdVar()?'sor_v3_simd.wasm':'sor_v3.wasm')]);kesit=a;x=Float64Array.from(new Float32Array(a));postMessage({tur:'kesit',x:x.slice()});await M.kur(w,new Int16Array(b),c,x);postMessage({tur:'hazir'});})();return hazir;}
const top_=e=>{const z=new Float64Array(x.length);for(let j=0;j<z.length;j++)z[j]=x[j]+e[j];return z;};
const BOZ={C1:v=>{let j=0;for(let i=20000;i<v.eg.length;i++)if(x[i]>.02&&Math.abs(v.eg[i])<v.enb*.5){j=i;break;}v.eg[j]=v.enb*1.02;},C2:v=>{v.ust*=.97;},C3:v=>{const s=M.nodul(v.ci,v.cj,v.cap,v.deger);for(let j=0;j<s.length;j++)v.eg[j]+=.1*s[j];},C4:v=>{v.alt*=1.06;},C5:v=>{let a=0;for(let i=0;i<v.p.length;i++)if(Math.abs(v.p[i])>Math.abs(v.p[a]))a=i;v.p[a]*=3;}};
onmessage=async e=>{const m=e.data;try{await yukle();
 if(m.tur==='sor'){const s=M.nodul(m.ci,m.cj,m.cap,m.deger),t0=performance.now();let ks=0,nk=0;for(let j=0;j<s.length;j++)if(s[j]>0){ks+=s[j];nk++;}if(!nk||ks/nk<60*H){postMessage({tur:'yersiz',no:m.no});return;}
   const r=M.cevapla({ci:m.ci,cj:m.cj,cap:m.cap,deger:m.deger,I0:m.I0,T1:m.T1,T2:m.T2},a=>postMessage({tur:'ara',no:m.no,as:a.as,k:a.k,alt:a.alt/H,ust:a.ust/H,enb:a.g?a.g.enb/H:0,z:a.as==='bulundu'?top_(a.g.e):a.e?top_(a.e):null}));
   son={ci:m.ci,cj:m.cj,cap:m.cap,deger:m.deger,I0:m.I0,alt:r.alt,ust:r.ust,eu:r.eu,p:r.p,eg:r.g&&r.g.e,enb:r.g?r.g.enb:0};postMessage({tur:'sonuc',no:m.no,karar:r.karar,alt:r.alt/H,ust:r.ust/H,enb:son.enb/H,d:r.g?r.g.d:null,dilk:r.dilk,ms:performance.now()-t0,z:r.g?top_(r.g.e):null});}
 if(m.tur==='denetle'&&son){const v=Object.assign({kesit},son,{eg:son.eg&&son.eg.slice(),p:son.p&&son.p.slice()});if(m.boz)BOZ[m.boz](v);const t0=performance.now(),s=await DenetciSor.denetle(v);postMessage({tur:'denetim',boz:m.boz||'',R:s.R,d:s.d,ms:performance.now()-t0});}
 }catch(h){postMessage({tur:'hata',no:m.no,ileti:String(h)});}};
yukle().catch(h=>postMessage({tur:'hata',ileti:String(h)}));
