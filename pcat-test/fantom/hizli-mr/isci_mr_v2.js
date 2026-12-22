importScripts('motor_mr_v2.js','denetci_mr_v2.js');
let hazir=null,V=null,K=null,son=null;const M=MotorMR,al=async a=>{const r=await fetch(a);if(!r.ok)throw Error(a+' '+r.status);return r.arrayBuffer();};
async function yukle(){if(!hazir)hazir=(async()=>{const [v,k,w]=await Promise.all([al('mr_v2.json').then(q=>JSON.parse(new TextDecoder().decode(q))),al('kesit_mr.bin'),al(M.simdVar()?'mr_v4_simd.wasm':'mr_v4.wasm')]);V=v;K=k;await M.kur(w,V,K);postMessage({tur:'hazir'});})();return hazir;}
const kopya=a=>a.map(b=>b.map(c=>c.slice()));
const BOZ={C1:v=>{const q=v.g.length>>1;v.g[q][0][v.cj]=v.enb*V.fark/V.beyaz*1.02;v.g[q][1][v.cj]=0;},C2:v=>{v.ust*=.97;},C3:v=>{const s=M.leke(v.ci,v.cj,v.cap).S;v.g.forEach((a,q)=>{for(let x=0;x<s[q].length;x++)a[0][x]+=.1*s[q][x];});},C4:v=>{v.alt*=1.03;},C5:v=>{const L=v.satirlar;let i=L.findIndex((k,q)=>q&&L[q-1]<k-1);L[i]-=1;}};
onmessage=async e=>{const m=e.data;try{await yukle();
 if(m.tur==='sor'){const t0=performance.now(),L=V.satir[m.duzen],r=M.cevapla({ci:m.ci,cj:m.cj,cap:m.cap,J:m.J,snr:m.snr,satirlar:L});son={ci:m.ci,cj:m.cj,cap:m.cap,J:m.J,snr:m.snr,satirlar:L,duzen:m.duzen,sat:r.sat,alt:r.alt,ust:r.ust,enb:r.enb,e:r.e,u:r.u,g:r.g};
  postMessage({tur:'sonuc',no:m.no,karar:r.karar,alt:r.alt,ust:r.ust,enb:r.enb,d:r.dg,dilk:r.dilk,sat:r.sat,g:r.g,ms:performance.now()-t0});}
 if(m.tur==='denetle'&&son){const v=Object.assign({kesit:K},son,{satirlar:son.satirlar.slice(),e:kopya(son.e),u:kopya(son.u),g:kopya(son.g)});if(m.boz)BOZ[m.boz](v);const t0=performance.now(),s=await DenetciMR.denetle(v);postMessage({tur:'denetim',no:m.no,boz:m.boz||'',R:s.R,ms:performance.now()-t0});}
 }catch(h){postMessage({tur:'hata',no:m.no,ileti:String(h)});}};
yukle().catch(h=>postMessage({tur:'hata',ileti:String(h)}));
