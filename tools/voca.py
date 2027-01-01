"""tools/voca/*.txt 를 모아 data/voca.json 을 만듭니다. python3 tools/voca.py
e 영어 `낱말|뜻`, h 한자 `글자|훈 음|보기 한자 읽는 법`, c 중국어 `낱말|병음|뜻`, j 일본어 `낱말|가나|뜻`.
단계는 ## 0 기초(300), ## 1 기본(400), ## 2 심화(300). 앞에서부터 열 개가 하루 치입니다. 새 낱말은 차례를 바꾸지 말고 그 단계 맨 뒤에 더하세요"""
import json,re,os,sys
D=os.path.dirname(os.path.abspath(__file__));N=[300,400,300]
I=dict(zip('b p m f d t n l g k h j q x zh ch sh r z c s'.split(),'ㅂㅍㅁㅍㄷㅌㄴㄹㄱㅋㅎㅈㅊㅅㅈㅊㅅㄹㅉㅊㅆ'))
F=dict(x.split(':') for x in 'a:아 o:오 e:어 ai:아이 ei:에이 ao:아오 ou:어우 an:안 en:언 ang:앙 eng:엉 i:이 ia:야 ie:예 iao:야오 iu:유 ian:옌 in:인 iang:양 ing:잉 iong:융 u:우 ua:와 uo:워 uai:와이 ui:우이 uan:완 un:운 uang:왕 ong:웅 v:위 ve:웨 van:위안 vn:윈'.split())
Y=dict(x.split(':') for x in 'yi:이 ya:야 ye:예 yao:야오 you:유 yan:옌 yin:인 yang:양 ying:잉 yong:융 wu:우 wa:와 wo:워 wai:와이 wei:웨이 wan:완 wen:원 wang:왕 weng:웡 yu:위 yue:웨 yuan:위안 yun:윈 er:얼'.split())
CH='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';J='ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
TM=str.maketrans('āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü','aaaaeeeeiiiioooouuuuvvvvv')
def py(s):
    """병음 한 음절을 외래어 표기법에 맞춰 한글로"""
    s=s.lower().translate(TM)
    if s in Y:return Y[s]
    er=''
    if s.endswith('r') and s!='er':s=s[:-1];er='ㄹ'
    m=re.match(r'(zh|ch|sh|[bpmfdtnlgkhjqxrzcs]?)(.+)$',s);a,b=m[1],m[2]
    if a and a in 'j q x'.split() and b[0]=='u':b='v'+b[1:]
    if a in('zh','ch','sh','r','z','c','s') and b=='i':return chr(0xAC00+CH.index(I[a])*588+J.index('ㅡ')*28)
    f=F[b]
    if not a:return f
    c=ord(f[0])-0xAC00;v=J[c//28%21]
    if I[a] in 'ㅈㅉㅊ':v={'ㅑ':'ㅏ','ㅕ':'ㅓ','ㅖ':'ㅔ','ㅛ':'ㅗ','ㅠ':'ㅜ'}.get(v,v)
    return chr(0xAC00+CH.index(I[a])*588+J.index(v)*28+c%28)+f[1:]+('얼' if er else '')
KA={}
for r,h in {'あいうえお':'아이우에오','かきくけこ':'카키쿠케코','がぎぐげご':'가기구게고','さしすせそ':'사시스세소','ざじずぜぞ':'자지즈제조','たちつてと':'타치츠테토','だぢづでど':'다지즈데도','なにぬねの':'나니누네노','はひふへほ':'하히후헤호','ばびぶべぼ':'바비부베보','ぱぴぷぺぽ':'파피푸페포','まみむめも':'마미무메모','やゆよ':'야유요','らりるれろ':'라리루레로','わを':'와오'}.items():KA.update(zip(r,h))
EX={'こんにちは':'콘니치와','こんばんは':'콘방와','みずうみ':'미즈우미'}
def ja(k,verb):
    """가나를 한글로. 긴소리는 -로 적습니다"""
    if k in EX:return EX[k]
    k=''.join(chr(ord(c)-96) if 'ァ'<=c<='ヶ' else c for c in k);o='';n=len(k);i=0
    while i<n:
        c=k[i];p=k[i-1] if i else ''
        if c in 'ゃゅょぁぃぅぇぉ':
            b=ord(o[-1])-0xAC00;t='ㅑㅠㅛ'['ゃゅょ'.index(c)] if c in 'ゃゅょ' else 'ㅏㅣㅜㅔㅗ'['ぁぃぅぇぉ'.index(c)]
            if CH[b//588] in 'ㅈㅊ':t={'ㅑ':'ㅏ','ㅠ':'ㅜ','ㅛ':'ㅗ'}.get(t,t)
            o=o[:-1]+chr(0xAC00+b//588*588+J.index(t)*28)
        elif c in 'んっ':o=o[:-1]+chr(ord(o[-1])+(4 if c=='ん' else 19))
        elif c=='ー':o+='-'
        elif c=='う' and o and not(verb and i==n-1) and (p in 'すずつづ' or J[(ord(o[-1])-0xAC00)//28%21] in 'ㅗㅛㅜㅠ') and (ord(o[-1])-0xAC00)%28==0:o+='-'
        else:o+=KA[c]
        i+=1
    return o
def load(l):
    out=[[],[],[]];seen=set();lv=0
    for ln in open(f'{D}/voca/{l}.txt',encoding='utf-8'):
        ln=ln.strip()
        if ln.startswith('##'):lv=int(ln[2:]);continue
        if not ln or ln[0]=='#':continue
        for e in ln.split(';'):
            x=e.split('|')
            if x[0] in seen:print(l,lv,'겹침',x[0]);continue
            seen.add(x[0]);out[lv].append(x)
    return out
def main():
    R={}
    for l in 'ehcj':
        L=load(l)
        for i,g in enumerate(L):
            if len(g)<N[i]:print(l,i,'모자람',len(g))
            L[i]=g=g[:N[i]];mm={}
            for x in g:
                k=x[1] if l in 'eh' else x[2]
                if k in mm:print(l,i,'뜻 겹침',k,mm[k],x[0])
                mm[k]=x[0]
                if l=='c':
                    s=x[1].split();x.append(''.join(map(py,s)))
                    j=s[0]
                    for w in s[1:]:j+=("'" if w.translate(TM)[0] in 'aoe' else '')+w
                    x[1]=j
                if l=='j':x[1]=x[1] or '';x.append(ja(x[1] or x[0],x[2].endswith('다')))
        R[l]=L
    json.dump(R,open(f'{D}/../data/voca.json','w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
    print({l:[len(g) for g in R[l]] for l in R})
if __name__=='__main__':main()
