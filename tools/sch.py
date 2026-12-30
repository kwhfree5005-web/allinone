import csv,json,re,sys
import os
D=os.path.dirname(os.path.abspath(__file__))+'/../'
M=dict(서울='seoul',대구='daegu',인천='incheon',광주='jngj',전남='jngj',대전='daejeon',울산='ulsan',세종='sejong',경기='gyeonggi',강원='gangwon',충북='chungbuk',충남='chungnam',전북='jeonbuk',경북='gyeongbuk',경남='gyeongnam',제주='jeju')
R=list(csv.DictReader(open(sys.argv[1],encoding='utf-8-sig')))
by={r['기관명']:r for r in R};a,b=by['숭덕학교'],by['청암학교']   # 원본에서 두 학교의 주소와 누리집이 서로 바뀌어 있음
for f in('우편번호','주소','누리집'):a[f],b[f]=b[f],a[f]
G={}
for r in R:
    k=M.get(r['시도'])
    if not k: continue
    ad=re.sub(r'\s+',' ',r['주소']); n=r['기관명']
    ad=ad.split('(')[0].strip().rstrip(' ,'); ad=re.sub(r'[ ,]+'+n+'$','',ad).split(' ',1)[1].strip(' ,')
    ad=re.sub(r'(대로|로|길) (\d+번?길)',r'\1\2',ad); ad=re.sub(r'(서로) (5길)',r'\1\2',ad)
    if k=='incheon' and ad.startswith('서구 '): assert '당하동' in r['주소']; ad='검단구'+ad[2:]
    g=G.setdefault(k,json.load(open(f'{D}data/geo/{k}.json',encoding='utf-8')))
    gi=0 if k=='sejong' else g['GU'].index(ad.split(' ')[0])
    tel=r['교무실'].strip();assert re.fullmatch(r'0\d{1,2}-\d{3,4}-\d{4}',tel),(n,tel)
    u=re.sub(r'\s','',r['누리집']).rstrip('/')
    g.setdefault('_n',[]).append(['s',n,gi,ad,tel,r['장애영역']+' · '+r['설립별'],None,None,'http://'+u])
t=0
for k,g in G.items():
    n=g.pop('_n');o=g['GEO']['o'];o[:]=[x for x in o if x[0]!='s']+n;t+=len(n)
    p=f'{D}data/geo/{k}.json';raw=open(p,encoding='utf-8').read()[:300]
    json.dump(g,open(p,'w',encoding='utf-8'),ensure_ascii=False,separators=(', ',': ') if '": ' in raw else (',',':'))
    for x in n:print(k,x[1],'|',x[3],x[4],x[8])
print(t)
