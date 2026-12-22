// operator_bt_v1.js -- acik formul paralel isin operatoru (float64). Tarayici ve Node ayni dosyayi kullanir.
(function(kok){'use strict';
function boyut(N){return Math.ceil(N*Math.SQRT2);}
function acilar(K){const a=new Float64Array(K);for(let k=0;k<K;k++)a[k]=k*(Math.PI/K);return a;}
// donus: Float64Array(D*K), satir sirasi [s*K+k] (Python A_ref_np ile ayni)
function ileri(x,N,th){const D=boyut(N),K=th.length,c=(N-1)/2,sc=(D-1)/2,y=new Float64Array(D*K);
 const al=(i,j)=>(i>=0&&i<N&&j>=0&&j<N)?x[i*N+j]:0;
 for(let k=0;k<K;k++){const ct=Math.cos(th[k]),st=Math.sin(th[k]);
  for(let a=0;a<D;a++){const s=a-sc;let t=0;
   for(let b=0;b<D;b++){const u=b-sc,rf=s*st+u*ct+c,cf=s*ct-u*st+c;
    if(rf<=-1||cf<=-1||rf>=N||cf>=N)continue;
    const i=Math.floor(rf),j=Math.floor(cf),fr=rf-i,fc=cf-j;
    t+=(1-fr)*((1-fc)*al(i,j)+fc*al(i,j+1))+fr*((1-fc)*al(i+1,j)+fc*al(i+1,j+1));}
   y[a*K+k]=t;}}
 return y;}
const M={surum:'operator_bt_v1',boyut,acilar,ileri};
if(typeof module!=='undefined'&&module.exports)module.exports=M;else kok.OperatorBT=M;
})(typeof self!=='undefined'?self:this);
