import openpyxl,json,re,math,warnings,collections;warnings.simplefilter('ignore')
import os
D=os.path.dirname(os.path.abspath(__file__))+'/../'
RG={'서울특별시':'seoul','대구광역시':'daegu','인천광역시':'incheon','전남광주통합특별시':'jngj','광주광역시':'jngj','전라남도':'jngj','대전광역시':'daejeon','울산광역시':'ulsan','세종특별자치시':'sejong','경기도':'gyeonggi','강원특별자치도':'gangwon','강원도':'gangwon','충청북도':'chungbuk','충청남도':'chungnam','전북특별자치도':'jeonbuk','전라북도':'jeonbuk','경상북도':'gyeongbuk','경상남도':'gyeongnam','제주특별자치도':'jeju','부산광역시':'busan'}
R=list(openpyxl.load_workbook(__import__('sys').argv[1]).active.iter_rows(values_only=True))
H=R[2];rows=[dict(zip(H,r)) for r in R[3:] if (r[16] or 0)>0];print(len(rows))
km=lambda a,b,c,d:math.hypot((a-c)*111,(b-d)*88)
G={};out=collections.Counter();bus=[];bad=[]
for r in rows:
    a=re.sub(r'\s+',' ',r['주소'].strip()).replace('경기도 여주군','경기도 여주시');sd,rest=a.split(' ',1);k=RG.get(sd)
    if not k: bad.append(('시도',r['유치원명'],a));continue
    if k=='busan': bus.append(r);continue
    g=G.setdefault(k,json.load(open(f'{D}data/geo/{k}.json',encoding='utf-8')))
    if k=='sejong': gi=0;rest=re.sub('^세종특별자치시 ','',rest)
    else:
        gu=rest.split(' ')[0]
        if gu not in g['GU']: bad.append(('구',r['유치원명'],a));continue
        gi=g['GU'].index(gu)
    rest=re.sub(r'\(.*?\)','',rest).strip(' ,')
    rest=re.sub(r'[ ,]*'+re.escape(r['유치원명'])+'$','',rest).strip(' ,') or rest
    la=ln=None
    try:
        la,ln=round(float(r['위도']),5),round(float(r['경도']),5);c=g['GEO']['c'][gi];d=km(la,ln,c[0],c[1])
        if d>45: bad.append((f'위치 {d:.0f}km',r['유치원명'],a,la,ln)); la=ln=None if d>90 else la; ln=None if la is None else round(float(r['경도']),5)
    except Exception as e: bad.append(('좌표',r['유치원명'],a,r['위도']))
    t=re.sub(r'~\d+$','',(r['전화번호'] or '').strip());z=re.sub(r'\D','',t)
    if len(z)==8 and k=='seoul': z='02'+z
    m=re.fullmatch(r'(02|0\d\d)(\d{3,4})(\d{4})',z);t='-'.join(m.groups()) if m else t
    if not re.fullmatch(r'0\d{1,2}-\d{3,4}-\d{4}',t): bad.append(('전화',r['유치원명'],t));t='' if len(re.sub(r'\D','',t))<9 else t
    if re.match('01',t): bad.append(('휴대전화',r['유치원명']));t=''
    u=re.sub(r'\s','',r['홈페이지'] or '')
    if not re.match(r'https?://[\w가-힣.-]+\.\w',u): u='http://'+u if re.match(r'[\w-]+(\.[\w-]+)+',u) else ''
    row=['k',r['유치원명'].strip(),gi,rest,t,f"특수학급 {int(r['특수학급수'])} · {r['설립유형']}",la,ln]
    if u: row.append(u)
    g.setdefault('_n',[]).append(row);out[k]+=1
for k,g in G.items():
    n=sorted(g.pop('_n'),key=lambda x:(x[2],x[1]));o=g['GEO']['o'];o[:]=[x for x in o if x[0]!='k']+n
    json.dump(g,open(f'{D}data/geo/{k}.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print(out,sum(out.values()));print(*bad,sep='\n')
o=json.load(open(D+'data/busan-own.json'))
def f(x):
    if isinstance(x,list):
        if len(x)>4 and x[0]=='k' and isinstance(x[1],str):yield x
        else:
            for y in x: yield from f(y)
    elif isinstance(x,dict):
        for y in x.values(): yield from f(y)
s=lambda n:n.replace('초등학교','초').replace(' ','')
B={s(x[1]):x for x in f(o)};F={s(r['유치원명']):r for r in bus}
print('부산',len(B),len(F),'사이트만',set(B)-set(F),'파일만',[(n,F[n]['특수학급수'],F[n]['주소']) for n in set(F)-set(B)])
print([(n,B[n][5],F[n]['특수학급수']) for n in set(B)&set(F) if not B[n][5].startswith(f"특수학급 {int(F[n]['특수학급수'])} ")])
print([(r['유치원명'],r['특수학급수'],r['주소']) for r in rows if r['특수학급수']>=5])
