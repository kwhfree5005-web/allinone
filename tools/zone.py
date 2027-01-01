"""한국교육시설안전원 학구도 파일 4개로 부산을 뺀 모든 시·도의 data/zone/지역.json 을 만듭니다. (부산은 tools/zone-busan.py)
python3 tools/zone.py 폴더 기준일   폴더 안: E/ M/ H/ (통학구역·중학교·고등학교 학교군 압축을 푼 것), link.csv(학구도연계정보, UTF-8)
형식은 zone-busan.py 와 같고, 학교 주소와 위치가 파일에 없어 SC 는 [이름] 뿐입니다. 위치는 화면에서 카카오맵으로 찾습니다.
필요: pip install pyshp shapely pyproj"""
import sys,os,re,csv,json,collections,glob,warnings
import shapefile,shapely
from shapely.geometry import shape
from pyproj import Transformer
warnings.filterwarnings('ignore')
D,day=sys.argv[1:3];OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../data/zone')
RG={'서울':'seoul','대구':'daegu','인천':'incheon','대전':'daejeon','울산':'ulsan','세종':'sejong','경기':'gyeonggi','강원':'gangwon','충청북':'chungbuk','충청남':'chungnam','전북':'jeonbuk','전남광주':'jngj','경상북':'gyeongbuk','경상남':'gyeongnam','제주':'jeju','부산':'busan'}
rg=lambda n:next(v for k,v in RG.items() if n.startswith(k))
T=Transformer.from_crs(5186,4326,always_xy=True)
S=collections.defaultdict(list);N={}
for x in csv.DictReader(open(D+'/link.csv',encoding='utf-8-sig')):
    if x['학교ID'] not in S[x['학구ID']]:S[x['학구ID']].append(x['학교ID'])
    N[x['학교ID']]=x['학교명'].strip()
R=collections.defaultdict(lambda:{'E':[],'M':[],'H':[]});none=[]
def enc(g):
    o=[]
    for p in ([g] if g.geom_type=='Polygon' else [q for q in getattr(g,'geoms',[]) if q.geom_type=='Polygon']):
        for r in (p.exterior,*p.interiors):
            px=py=0;e=[]
            X,Y=T.transform(*zip(*[c[:2] for c in r.coords]))
            for x,y in zip(X,Y):
                a,b=round(x*1e5),round(y*1e5)
                if e and a==px and b==py:continue
                e+=[a-px,b-py];px,py=a,b
            if len(e)>=8:o.append((shapely.Polygon(r).area,e))
    o.sort(key=lambda x:-x[0]);return [e for a,e in o if a>1500] or [e for a,e in o[:1]]
for k,tol in (('E',8),('M',12),('H',15)):
    r=shapefile.Reader(glob.glob(f'{D}/{k}/*.shp')[0],encoding='cp949')
    by=collections.defaultdict(list)
    for q in r.iterShapeRecords():by[rg(q.record['EDU_UP_NM'])].append((q.record.as_dict(),shapely.make_valid(shape(q.shape.__geo_interface__))))
    for g,l in by.items():
        if g=='busan':continue
        for gb in '01':
            m=[x for x in l if x[0]['HAKGUDO_GB']==gb]
            if not m:continue
            G=shapely.coverage_simplify([x[1] for x in m],tol) if gb=='0' else [shapely.simplify(x[1],tol if x[1].area>1e6 else 3) for x in m]
            for (a,g0),s in zip(m,G):
                e=enc(s) or enc(g0);i=S[a['HAKGUDO_ID']]
                if not i:# 연계정보에 학교가 빠진 학구는 학구 이름에 적힌 학교로 채웁니다
                    none.append((g,k,a['HAKGUDO_NM']));i=[]
                    for w in re.findall(r'(.+?)초',a['HAKGUDO_NM'].split('공동')[0].split('통학구역')[0]):i.append('n'+w);N['n'+w]=w+'초등학교'
                if abs(s.area/g0.area-1)>.03:print('넓이 달라짐',g,k,a['HAKGUDO_NM'],round(s.area/g0.area,3))
                R[g][k].append([a['HAKGUDO_NM'].strip(),int(gb),i,e])
for g,z in R.items():
    z['SC']={i:[N[i]] for k in 'EMH' for v in z[k] for i in v[2]};z['d']=day
    p=f'{OUT}/{g}.json';json.dump(z,open(p,'w'),ensure_ascii=False,separators=(',',':'));print(g,[len(z[k]) for k in 'EMH'],len(z['SC']),os.path.getsize(p)//1024,'KB')
print('학교 없는 학구',len(none),none[:15])
