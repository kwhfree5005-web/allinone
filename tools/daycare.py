# 유치원알리미 '장애아' 조회 결과를 옮긴 파일(dc/지역.txt: 이름|전화|주소|전문/통합|설립)을 지역 자료에 넣음
import json,glob,os,re
import os
D=os.path.dirname(os.path.abspath(__file__))+'/../'
for f in sorted(glob.glob(__import__('sys').argv[1]+'/*.txt')):
    k=os.path.basename(f)[:-4];p=f'{D}data/geo/{k}.json';g=json.load(open(p,encoding='utf-8'));n=[]
    for l in open(f,encoding='utf-8'):
        if not l.strip():continue
        nm,t,a,s,e=l.strip().split('|');assert (not t or re.fullmatch(r'0\d{1,2}-\d{3,4}-\d{4}',t)) and s in('전문','통합'),l
        n.append(['d',nm,0 if k=='sejong' else g['GU'].index(a.split(' ')[0]),a,t,f'장애아{s} · {e}',None,None])
    o=g['GEO']['o'];o[:]=[x for x in o if x[0]!='d']+sorted(n,key=lambda x:(x[2],x[5]!='전문' and '통합' in x[5],x[1]))
    json.dump(g,open(p,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'));print(k,len(n))
