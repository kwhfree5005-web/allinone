import json,glob,os,re,collections
# 쓰는 법: tools/th/{지역}.txt를 고친 뒤 python3 -I tools/therapy.py [지역 ...]
import sys
T=os.path.dirname(os.path.abspath(__file__))+'/';D=T+'../'
for f in sorted(glob.glob(T+'th/*.txt')):
    k=os.path.basename(f)[:-4]
    if sys.argv[1:] and k not in sys.argv[1:]:continue
    p=f'{D}data/geo/{k}.json';g=json.load(open(p,encoding='utf-8'));n=[]
    for l in open(f,encoding='utf-8'):
        if not l.strip():continue
        nm,t,a,*z=l.strip().split('|');assert not t or re.fullmatch(r'0(?:\d{1,2}|507)-\d{3,4}-\d{4}',t),l
        a=re.sub(r' \d{3}동( \d층)?( ?\d+호)?$','',a) # 아파트 동·호는 싣지 않음
        n.append(['t',nm,0 if k=='sejong' else g['GU'].index(a.split(' ')[0]),a,t,('교육청 치료지원 제공기관' if k=='jeju' else '교육청 치료지원카드 가맹점')+(' · '+z[0] if z else ''),None,None])
    ph=collections.Counter(x[4] for x in n if x[4]);print('같은 전화',[(x[1],x[4]) for x in n if ph[x[4]]>1]);c=collections.Counter((x[1],x[2]) for x in n);assert max(c.values())==1 or k=='jeonbuk',c.most_common(3)
    o=g['GEO']['o'];o[:]=[x for x in o if x[0]!='t']+sorted(n,key=lambda x:(x[2],x[1]))
    json.dump(g,open(p,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'));print(k,len(n),collections.Counter(g['GU'][x[2]] for x in n))
