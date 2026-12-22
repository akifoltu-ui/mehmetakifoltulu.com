// isci_klinik_v1.js -- Web Worker: makbuzu denetler; istenirse once B1..B9'dan birini uygular ve muhru yeniler (kurcalayan kisi gibi).
importScripts('operator_bt_v1.js','denetci_klinik_v1.js');
const V=DenetciKlinik,N=362,K=30,D=512;let dosya=null;
async function getir(){if(dosya)return dosya;const d={};await Promise.all(['makbuz.json'].concat(V.AD).map(async a=>{const r=await fetch(a);if(!r.ok)throw new Error(a+' '+r.status);d[a]=await r.arrayBuffer();}));return dosya=d;}
async function boz(b,A){const P={};for(const a in A)P[a]=A[a].slice(0);const M=JSON.parse(new TextDecoder().decode(P['makbuz.json']));
 const F=a=>new Float32Array(P[a]),G=()=>new Float64Array(P['g.f64']);
 if(b==='B1'){const g=G();let m=0;g.forEach((v,i)=>{if(Math.abs(v)>Math.abs(g[m]))m=i;});g[m]+=1e-3;}
 if(b==='B2'){const t=OperatorBT.acilar(K);t[7]+=Math.PI/(2*K);M.operator.acilar_rad[7]=String(t[7]);M.operator.acilar_sha256=await V.hex(t.buffer);}
 if(b==='B3')F('x.f32')[180*N+200]+=.05;
 if(b==='B4'){const r=F('r.f32');for(let i=0;i<N;i++)r.subarray(i*N,(i+1)*N).reverse();}
 if(b==='B5')M.esikler.rho='0.001';
 if(b==='B6'){const d=new Uint8Array(P['damar.u8']);d.copyWithin(1,0,d.length-1);d[0]=0;}
 if(b==='B7')M.olculen.e_B=String(Number(M.olculen.e_B)/2);
 if(b==='B8'){const y=F('y.f32');for(let s=0;s<D;s++){const t=y[s*K+3];y[s*K+3]=y[s*K+4];y[s*K+4]=t;}}
 if(b==='B9')G()[5]=1e-13;
 for(const a of V.AD)M.dosyalar[a]={sha256:await V.hex(P[a]),bayt:P[a].byteLength};
 delete M.ozet_sha256;M.ozet_sha256=await V.hex(new TextEncoder().encode(V.kanon(M)));P['makbuz.json']=new TextEncoder().encode(JSON.stringify(M)).buffer;return P;}
onmessage=async e=>{try{const A=await getir(),t=performance.now();if(e.data.tur==='veri'){postMessage({tur:'veri',x:A['x.f32'],g:A['g.f64'],r:A['r.f32'],d:A['damar.u8'],makbuz:new TextDecoder().decode(A['makbuz.json'])});return;}
 const P=e.data.boz?await boz(e.data.boz,A):A,s=await V.denetle(async a=>P[a]);postMessage({tur:'sonuc',boz:e.data.boz||'',R:s.R,rho:s.rho,delta_y:s.delta_y,q:s.q,ozet:s.M.ozet_sha256,ms:performance.now()-t});}
 catch(h){postMessage({tur:'hata',mesaj:String(h&&h.message||h)});}};
