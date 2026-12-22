# makbuz_denetle_v1.py -- K1..K9. Esikler ve operator tanimi DENETCININ icinde sabittir; makbuz onlari degistiremez.
import sys,os,json,math,hashlib,numpy as np
S={'rho':1e-10,'delta_y':1e-10,'y':1e-6,'satir':1e-9}; N,K,D=362,30,512; TIP={'x.f32':'<f4','g.f64':'<f8','y.f32':'<f4','r.f32':'<f4','damar.u8':'u1'}
def A(x):
    c=(N-1)/2; s=np.arange(D)-(D-1)/2; X=np.pad(x,1); y=np.zeros((D,K))
    for k in range(K):
        ct,st=math.cos(k*(math.pi/K)),math.sin(k*(math.pi/K)); rf=s[:,None]*st+s[None]*ct+c; cf=s[:,None]*ct-s[None]*st+c
        m=(rf>-1)&(rf<N)&(cf>-1)&(cf<N); a,b=rf[m],cf[m]; i,j=np.floor(a).astype(int),np.floor(b).astype(int); u,v=a-i,b-j; i+=1; j+=1; w=np.zeros((D,D))
        w[m]=(1-u)*((1-v)*X[i,j]+v*X[i,j+1])+u*((1-v)*X[i+1,j]+v*X[i+1,j+1]); y[:,k]=w.sum(1)
    return y
def denetle(kl):
    n=np.linalg.norm; h=lambda b:hashlib.sha256(b).hexdigest(); M=json.load(open(kl+'/makbuz.json',encoding='utf8')); R={}; B={a:open(f'{kl}/{a}','rb').read() for a in TIP}
    R['K1']=set(M['dosyalar'])==set(TIP) and all(h(B[a])==M['dosyalar'][a]['sha256'] and len(B[a])==M['dosyalar'][a]['bayt'] for a in TIP)
    o=M['operator']; th=np.array([k*(math.pi/K) for k in range(K)]); R['K2']=(o['N'],o['D'],o['K'])==(N,D,K) and [float(t) for t in o['acilar_rad']]==list(th) and o['acilar_sha256']==h(th.astype('<f8').tobytes())
    V={a:np.frombuffer(B[a],t).astype(float) for a,t in TIP.items()}; x,G,r=(V[a].reshape(N,N) for a in ('x.f32','g.f64','r.f32')); dam=V['damar.u8'].reshape(N,N)==1; y=V['y.f32'].reshape(D,K); X2=x+G
    R['K3']=bool((G[x==0]==0).all() and X2.min()>=0 and X2.max()<=1)
    Ax,Ag,A2=A(x),A(G),A(X2); rho=n(Ag)/n(Ax); dy=abs(A2-Ax).max()/abs(Ax).max(); es=M['esikler']
    R['K4']=bool(rho<=S['rho'] and float(es['rho'])==S['rho']); R['K5']=bool(dy<=S['delta_y'] and float(es['delta_y'])==S['delta_y'])
    yb=Ax*float(o['olcek']); R['K6']=bool(abs(yb-y).max()/abs(yb).max()<=S['y'])
    L=x.max()-x.min(); q={'e_A':n(r-x),'e_B':n(r-X2),'g_norm':n(G),'psnr_A':10*math.log10(L*L/((r-x)**2).mean()),'damar_gercek':x[dam].mean(),'damar_ikiz':X2[dam].mean(),'damar_model':r[dam].mean()}
    R['K7']=all(abs(float(M['olculen'][a])-v)<=S['satir']*abs(v) for a,v in q.items()); R['K8']=bool(max(q['e_A'],q['e_B'])>=q['g_norm']/2)
    m2={a:v for a,v in M.items() if a!='ozet_sha256'}; R['K9']=h(json.dumps(m2,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode())==M['ozet_sha256']
    return R,rho,dy
if __name__=='__main__':
    for kl in sys.argv[1:]:
        R,rho,dy=denetle(kl); du=[k for k in R if not R[k]]; print(os.path.basename(kl),'GECTI' if not du else 'DUSTU:'+','.join(du))
        if '-a' in os.environ.get('AYR',''): print('  rho %.3e delta_y %.3e'%(rho,dy),file=sys.stderr)
