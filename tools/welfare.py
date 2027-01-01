# 복지로 목록 → data/welfare/{nation,지역}.json, tools/known.json
# 전체 바꾸기:  python3 -I tools/welfare.py 전체목록.json
# 바뀐 것만:    python3 -I tools/welfare.py 바뀐것.json --merge [--remove 없어진번호.json]
# 입력: [{id,k,n,o,a,i,r,on,t,b,e}, ...]  만드는 법은 tools/bokjiro.js
import json,re,sys,os,datetime,collections as C
T=os.path.dirname(os.path.abspath(__file__))+'/';D=T+'../data/';TODAY=(datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=9)).strftime('%Y%m%d')
MERGE='--merge' in sys.argv;GONE=set(json.load(open(sys.argv[sys.argv.index('--remove')+1]))) if '--remove' in sys.argv else set()
R=json.load(open(sys.argv[1],encoding='utf-8'))
def h32(t):
    v=2166136261;b=t.encode('utf-16-le')
    for i in range(0,len(b),2):v=((v^(b[i]|b[i+1]<<8))*16777619)&0xffffffff
    return v
SD={'서울특별시':'seoul','인천광역시':'incheon','경기도':'gyeonggi','강원특별자치도':'gangwon','충청남도':'chungnam','세종특별자치시':'sejong','충청북도':'chungbuk','경상북도':'gyeongbuk','전북특별자치도':'jeonbuk','대전광역시':'daejeon','대구광역시':'daegu','울산광역시':'ulsan','전남광주통합특별시':'jngj','제주특별자치도':'jeju','경상남도':'gyeongnam','부산광역시':'busan'}
GU={k:json.load(open(D+('busan-own.json' if k=='busan' else f'geo/{k}.json'),encoding='utf-8'))['GU'] for k in SD.values()}
AG={'영유아':(0,6),'아동':(6,12),'청소년':(12,18),'청년':(19,39),'중장년':(40,64),'노년':(65,120)}
# 주요 중앙부처 서비스의 나이 기준
NA={'01171':(0,9),'04657':(0,1),'03250':(0,5),'00969':(3,5),'03253':(1,7),'04656':(0,1),'06335':(4,5),'01164':(65,120),'01155':(60,120),'03248':(65,120),'03194':(65,120),'00103':(65,120),'01086':(65,120),'01177':(65,120),'03191':(65,120),'04661':(19,34),'06266':(19,34),'00060':(15,39),'01176':(20,120),'00781':(9,24),'03258':(0,17),'03184':(6,12),'00089':(6,12),'01107':(6,17),'01118':(15,17),'01179':(60,120),'01115':(60,120),'05004':(60,120),'01108':(55,120),'00024':(0,12),'05440':(19,120),'06229':(15,74),'03240':(19,120),'00055':(6,120),'03245':(15,69),'03283':(0,12),'01104':(6,18),'01103':(6,18),'01089':(6,18),'00867':(6,18),'01060':(18,34),'03197':(18,34),'01071':(18,34),'00052':(18,34),'03276':(18,55),'03277':(18,39),'00072':(0,120),'03242':(0,12),'01130':(0,3),'03237':(0,1),'06300':(0,4),'00040':(0,18),'00092':(0,1),'00037':(0,5),'00030':(0,6),'00028':(0,12),'00948':(9,24),'03236':(9,24),'03204':(9,24),'01182':(6,18),'06332':(0,14),'01076':(19,34),'03254':(10,15),'04658':(6,18),'01161':(0,6),'05442':(0,120),'05567':(12,120),'05411':(13,64),'01140':(6,12),'00076':(5,18),'03281':(19,120),'03241':(60,120),'04647':(55,120)}
# 앞에 보여 줄 전국 서비스
TOP='01171 04657 04656 03250 00969 03253 06335 00024 03242 03213 03184 00089 01103 00867 03263 01118 03197 01060 04661 06266 00060 06229 03245 05440 01176 01164 01155 03191 03248 05004 01148 03222 03271 01063 03240 00055 05442 05567 06313 01188 05858 03226 01107 01182 00028 00037 00030 03247'.split()
NOC='01164 05440 01155 03191 03197 03222 03271 00024 01060 04661 03184 00089 01107 00028 01076 03247 03277 05858 03245 01148 01180'.split();INC1='01164 01155 04661 03197 01060 03222 03271 03247 03277 03245 01076 01148 06266 01063 03191'.split()
NA2={'01148':(19,120),'06290':(19,120),'03247':(0,120),'03222':(19,120),'03271':(19,120),'05858':(19,49)}
TH=[('농어업',r'농업|어업|농어|농가|어가|귀농|귀촌|임업|축산|농촌|농민|어민|농작|영농|수산|양봉|어선'),('보훈',r'보훈|유공|참전|독립|국가유공|고엽|제대군인|6\.?25|월남|의사상자'),('임신·출산',r'임신|임산|출산|산모|산후|난임|신생아|출생|첫만남|태아|모자보건|불임|난자|정관|신혼|결혼|혼인|예비부부'),('보육·양육',r'보육|어린이집|양육|육아|아이돌봄|영유아|유아|장난감|기저귀|분유|아동수당|부모급여|키즈|아이|어린이'),('교육·장학',r'교육|장학|학비|학자금|학생|학교|입학|교복|수학여행|학습|급식|우유|졸업|대학|방과후|도서'),('일자리·창업',r'일자리|취업|고용|창업|구직|직업|근로|자활|면접|인턴|소상공|기업|채용|직장'),('주거',r'주거|주택|월세|전세|임대|이사|집수리|보금자리|부동산|중개|전입|빈집|버팀목|디딤돌|주택연금|임차'),('교통',r'교통|버스|택시|통학|운임|주차|운전|면허|여객선|이동지원|K-?패스|모두의카드'),('건강·의료',r'건강|의료|병원|진료|검진|접종|백신|치료|수술|질환|치매|틀니|임플란트|보청기|정신|심리|상담|암|혈압|당뇨|금연|영양|약|안경|요양|인공관절|간병|보건|비만|산정특례'),('돌봄·안전',r'돌봄|안전|안부|긴급|위기|도시락|식사|경로|노인|어르신|가사|홀몸|독거|재난|보험|목욕|고독|응급'),('문화·여가',r'문화|스포츠|체육|여행|관광|공연|여가|평생|수강|취미|독서'),('생활·금융',r'')]
CK='임신 신혼 다자녀 한부모 저소득 다문화 보훈 1인 농어업 사업 상황'.split() # 조건 번호
def P(r):
    d={}
    for kv in (r['r'] or '').split(';'):
        if ':' in kv:
            a,b=kv.split(':',1);d[a]=[x.strip() for x in b.split(',')]
    return d
cl=lambda s:re.sub(r'\s+',' ',re.sub(r'[❍○◦ㅇ□■▶ㆍ∙·•※*-]+(?= )|^[oO○ㅇ□❍\-·•∙\s]+',' ',s or '')).strip()
def ages(r,d):
    out=ages0(r,d);n=r['n']
    if r['k']=='01' and r['id'][-5:] in NA:return out
    K=[(6,12) if '초등' in n else 0,(12,15) if re.search('중학|중·고',n) else 0,(15,18) if re.search('고등학|고교|중·고',n) and '고졸' not in n else 0,(0,5) if '어린이집' in n else 0,(3,6) if '유치원' in n else 0]
    K=[x for x in K if x]
    if K and not re.search('대학|부모|교사|교직원',n):return [(min(a for a,b in K),max(b for a,b in K))]
    if re.search(r'(출산|출생|탄생)',n) and re.search('금|선물|축하|용품|바우처|통장|봉투',n) and '양육' not in n and (not out or out[0][0]<=0 or '출산' in n):return [(0,1)]
    for w,q in(('청년',(19,39)),('노인|어르신|경로|노년',(65,120)),('영유아|영아',(0,6)),('중장년',(40,64))):
        if re.search(w,n) and not any(a<=q[1] and b>=q[0] for a,b in out):return [q]
    return out
def ages0(r,d):
    i=r['id'][-5:]
    if r['k']=='01' and (i in NA or i in NA2):return [NA.get(i) or NA2[i]]
    L=[x for x in dict.fromkeys(d.get('LFTM_CYC_CD',[])+d.get('BKJR_LFTM_CYC_CD',[])) if x in AG]
    v=sorted(AG[x] for x in L)
    if len(v)>=5:v=[]
    out=[]
    for a,b in v:
        if out and a<=out[-1][1]+1:out[-1]=(out[-1][0],max(b,out[-1][1]))
        else:out.append((a,b))
    t=(r['n'] or '')+' '+(r['o'] or '')
    m=[(int(a),int(b)) for a,b in re.findall(r'(?<!\d)(\d{1,2})세?\s*(?:이상)?\s*[~∼-]\s*(?:만\s*)?(\d{1,2})세(?! ?대)',t)]
    lo=[int(x) for x in re.findall(r'(?<!\d)(\d{1,2})세\s*이상',t)];hi=[int(a)-(b=='미만') for a,b in re.findall(r'(?<!\d)(\d{1,2})세\s*(이하|미만)',t)]
    if len(set(m))==1 and m[0][0]<m[0][1]:q=m[0]
    elif not m and len(set(lo))<=1 and len(set(hi))<=1 and (lo or hi):q=(lo[0] if lo else 0,hi[0] if hi else 120)
    else:return out
    if q[0]>q[1]:return out
    if q[0]==0 and out and out[0][0]>0 and out[0][0]<=q[1]:q=(out[0][0],q[1])
    return [q]
def cond(r,d,ag):
    n=r['n'];t=n+' '+(r['o'] or '');f=set(d.get('FMLY_CIRC_CD',[]));h=set(d.get('FMLY_CRTR_ERSW_CD',[]));inc=set(d.get('INC_CRTR_ERSW_CD',[]));c=set()
    if '저소득' in f or inc&{'기초생활수급대상자','차상위계층','긴급지원대상자'} or re.search(r'저소득|기초생활|차상위|수급자|취약계층|긴급복지|생활이 어려운',n):c.add('저소득')
    if '한부모·조손' in f or h&{'한부모 가구','조손가구','소년소녀가구'} or re.search(r'한부모|조손|미혼모',n):c.add('한부모')
    if '다문화·탈북민' in f or h&{'다문화가구'} or re.search(r'다문화|북한이탈|결혼이민|외국인|탈북|이주배경|사할린',n):c.add('다문화')
    if '다자녀' in f or h&{'다자녀가구'} or re.search(r'다자녀|셋째|둘째|다둥이|세자녀|두자녀',n):c.add('다자녀')
    if '보훈대상자' in f or re.search(TH[1][1],n):c.add('보훈')
    if h&{'신혼부부 가구'} or re.search(r'신혼|결혼|혼인|예비부부',n):c.add('신혼')
    if h&{'1인 가구','독거노인 가구'} or re.search(r'1인 ?가구|독거|홀몸|홀로',n):c.add('1인')
    if set(d.get('BKJR_LFTM_CYC_CD',[]))=={'임신 · 출산'} or re.search(r'임신|임산|난임|산전|엽산|철분|산모|산후|불임|태아|출산(?!장려)',n):c.add('임신')
    if len(c)>=4 and not re.search(r'저소득|취약|차상위|긴급|기초|한부모|다자녀|보훈|유공',n):c=set()
    if r['k']=='01' and r['id'][-5:] in NOC:return set()
    must=set()
    if re.search(TH[0][1],n):must.add('농어업')
    if re.search(r'소상공|창업|기업|자영업|사업주|상인|고용장려금|두루누리|일자리창출사업|중소기업 취업연계 지원|고용지원금|점포|예술인|예술활동|햇살론|미소금융',n):must.add('사업')
    if re.search(r'피해|출소|노숙|한센|산재|석면|성매매|알코올|중독|실종|납북|원폭|위안부|자립준비|보호종료|위탁|입양|의사상자|체불|퇴소|학대|폭력|희귀|난치|암환자|결핵|진폐|투석|파킨슨|질환|재해|범죄|장제|장례|화장|장사|사망|유족|위로금|대지급|파산|채무|불법사금융|경계선|병역|외국민|보호대상|전문아동보호|아동용품구입|자립지원 전담|청소년부모|행려|이재민|묘지|신문 구독|에이즈|HIV|조현|정신질환|자살|고립|은둔|탈모|도박|요실금|미숙아|저체중|선천|이식|학교 ?밖|위기청소년|위기 청소년|주민참여|자원봉사|헌혈|개발제한|수상안전|보육교직원|종사자|교사|요양보호사|해녀|환경미화|시설 ?입소|시설 ?운영|중도입국|요양비|만성|건강보험 임의|산정특례|배상책임|풍수해|전립선|실업|실직|간병|소송',n):must.add('상황')
    return must or c
drop=C.Counter();out=C.defaultdict(list)
for r in R:
    d=P(r);n=r['n'];f=set(d.get('FMLY_CIRC_CD',[]))
    if r['e'] and r['e']!='19700101' and r['e']<TODAY:drop['끝난 사업']+=1;continue
    s=set(d.get('SRSP_TRGT_CD',[]))
    if s and not s&{'개인','가구'}:drop['기관 대상']+=1;continue
    reg=set(d.get('DSPSN_REG_DCD',[]))
    if f=={'장애인'} or re.search(r'장애(?!물|\(?성? ?관계)|발달재활|언어발달지원|특수교육|휠체어|점자|수어|활동지원|농아|청각|인공달팽이|보장구',n) and not re.search(r'기저귀|비장애|무장애',n) or (reg-{'해당없음',''} and (f<= {'장애인','저소득'}) and '장애' in (r['o'] or '')):drop['장애 관련']+=1;continue
    if re.search(r'부랑|행여자|행려|무연고|불우|위문(?!금|수당)|목욕장|놀이시설|어린이날|축제|큰잔치|자판기|김장|신고 ?포상|공동주택 관리|공설묘지|신문 구독|환경조성|요보호|수혜금|응급구호|(사망자|사체).*처리$',n):drop['개인이 신청하지 않는 사업']+=1;continue
    ag=ages(r,d);c=cond(r,d,ag)
    if '임신 · 출산' in d.get('BKJR_LFTM_CYC_CD',[]) and not c and not ag:c={'임신'}
    if c=={'저소득'} and False:pass
    th=next(i for i,(a,p) in enumerate(TH) if re.search(p,n))
    if th==11:th=next(i for i,(a,p) in enumerate(TH) if i>1 and re.search(p,n+' '+(r['o'] or '')[:60])) if ag else 11
    inc=int(bool(set(d.get('INCPR_SLCR_CD',[]))-{'해당없음','','장기요양보험료 제외)','장기요양보험료 포함)'}) or '저소득' in c)
    o=cl(r['o']);o=o if len(o)<=110 else o[:108].rsplit(' ',1)[0]+'…'
    sp=r['i'].split();ap=''.join({'방문':'v','인터넷':'w','전화':'t','모바일앱':'w'}.get(x,'') for x in d.get('APLY_MTD_DCD',[]));ap=''.join(sorted(set(ap)))
    if r['k']=='01' and r['id'][-5:] in INC1:inc=1
    row=[r['id'][3:],cl(n),o,-1,[list(x) for x in ag],[CK.index(x) for x in CK if x in c],th,inc,' '.join(sp[1:] if r['k']=='02' and sp and sp[0] in SD else sp),ap]
    if r['k']=='01':
        if r['id'][-5:] in('06215','00814','06306','06305','00037')and r['id'][-5:]!='00037':drop['뺀 전국']+=1;continue
        if r['id'][-5:]=='06290':row.append('01');out['gyeongnam'].append(row);continue
        out['nation'].append(row);continue
    k=SD[r['a'].split()[0]];w=(r['a'].split()[1:2] or [''])[0];w2=(sp[1:2] or [''])[0]
    g=next((GU[k].index(x) for x in(w,w2) if x in GU[k]),-1)
    if k=='incheon' and w in('동구','중구'):
        for z in(['제물포구'] if w=='동구' else ['제물포구','영종구']):
            q=list(row);q[3]=GU[k].index(z);out[k].append(q)
        continue
    if g<0 and w and '교육청' not in w and k!='sejong':drop['모르는 시군구 '+k+' '+w]+=1
    row[3]=0 if k=='sejong' else g;out[k].append(row)
print(drop)
tk={x:i for i,x in enumerate(TOP)};ch={r['id'][3:] for r in R}|{x[3:] for x in GONE}
old={k:json.load(open(D+f'welfare/{k}.json',encoding='utf-8')) for k in ['nation',*SD.values()]}
if MERGE:
    for k,v in old.items():out[k]=[x for x in v if x[0] not in ch]+out[k]
for k in old:
    v=out[k];span=lambda x:sum(b-a for a,b in x[4]) if x[4] else 200
    # 안전장치: 한 번에 4분의 1 넘게 줄면 자료가 덜 받아진 것이므로 멈춤
    assert len(v)>=len(old[k])*.75,('너무 많이 줄었음',k,len(old[k]),len(v))
    seen=set();w=[]
    for x in v:
        q=(re.sub(r'\W','',x[1]),x[3])
        if q in seen:continue
        seen.add(q);w.append(x)
    w.sort(key=lambda x:(x[0][-5:] not in tk,tk.get(x[0][-5:],0),bool(x[5]),span(x)) if k=='nation' else (len(x[5])>0,span(x),x[6]))
    out[k]=w
for k in old:
    json.dump(out[k],open(D+f'welfare/{k}.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'));print(k,len(old[k]),'→',len(out[k]))
kn=json.load(open(T+'known.json')) if MERGE else {}
for x in GONE:kn.pop(x,None)
for r in R:kn[r['id']]=h32('|'.join([r['n'] or '',r['o'] or '',r['a'] or '']))
json.dump(kn,open(T+'known.json','w'),separators=(',',':'));print('복지로 전체',len(kn))
