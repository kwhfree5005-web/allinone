"""「한눈에 보는 특수교육」(oniong)의 zones.json(한국교육시설안전원 학구도 2026. 9. 20.)을 data/zone/busan.json 으로 바꿉니다.
python3 tools/zone-busan.py zones.json 경로
E 초등 통학구역, M 중학교 학교군·중학구, H 고등학교 학교군: [이름, 공동이면 1, [학교 번호], [고리...]]
고리는 (경도, 위도)×100000 정수를 앞 점과의 차이로 적은 것. SC 학교 번호: [이름, 주소, 위도, 경도, 초·중·고, 설립]. d 기준일"""
import json,sys,os
z=json.load(open(sys.argv[1]));U,KX,KY,A,O=z['U'],z['KX'],z['KY'],z['LAT0'],z['LON0']
lo=lambda x:round((x*U/KX+O)*1e5);la=lambda y:round((A-y*U/KY)*1e5)
def ring(r):
    x=y=px=py=0;o=[]
    for i in range(0,len(r),2):
        x+=r[i];y+=r[i+1];a,b=lo(x),la(y)
        if i and a==px and b==py:continue
        o+=[a-px,b-py];px,py=a,b
    return o
R={k:[[v['n'],v['c'],v['s'],[ring(r) for r in v['r']]] for v in z[k]] for k in 'EMH'}
R['SC']={k:[v['n'],v['a'],la(v['y'])/1e5,lo(v['x'])/1e5,v['t'],v['f']] for k,v in z['SC'].items()};R['d']='2026-09-20'
json.dump(R,open(os.path.dirname(os.path.abspath(__file__))+'/../data/zone/busan.json','w'),ensure_ascii=False,separators=(',',':'))
