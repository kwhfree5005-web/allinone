#!/usr/bin/env python3
"""하루 QT 자료 만들기: tools/qt/bible.txt, sutra.txt → data/qt-b.json, data/qt-s.json
bible.txt  출처|본문(개역한글)|물음|로고스      sutra.txt  출처|본문(직접 옮긴 글)|한문 원문(없으면 빈칸)|물음|로고스
한 줄이 한 편입니다. 가까운 줄이 이어지지 않도록 일정한 간격으로 섞어 날마다 한 편씩 나오는 차례를 만듭니다.
줄 수를 바꾸면 차례가 모두 달라지므로, 고칠 때는 되도록 그 줄만 고쳐 주세요."""
import json,re,sys
from math import gcd
from pathlib import Path
H=Path(__file__).resolve().parent;O=H.parent/'data'
OLD={'소경':'시각장애인','벙어리':'언어장애인','귀먹은 자':'청각장애인','절뚝발이':'지체장애인'}
def read(f,n):
    L=[l.split('|') for l in (H/'qt'/f).read_text(encoding='utf-8').splitlines() if l.strip()]
    for i,c in enumerate(L,1):
        if len(c)!=n or not all(x.strip() for k,x in enumerate(c) if not(n==5 and k==2)):sys.exit(f'{f} {i}번째 줄의 칸을 확인해 주세요')
    for k,w in ((1,'본문'),(n-2,'물음')):
        s=[c[k] for c in L];d={x for x in s if s.count(x)>1}
        if d:sys.exit(f'{f}에 같은 {w}이 있습니다: {d}')
    return L
def mix(L):
    n=len(L);k=next(k for k in range(int(n*.382),n) if gcd(k,n)==1);return [L[(i*k+3)%n] for i in range(n)]
b=[]
for s,t,q,g in read('bible.txt',4):
    w=[f'‘{a}’은(는) 옛 번역의 낱말입니다. 오늘날에는 {z}이라고 합니다.'.replace('‘소경’은(는)','‘소경’은').replace('‘벙어리’은(는)','‘벙어리’는').replace('‘귀먹은 자’은(는)','‘귀먹은 자’는').replace('‘절뚝발이’은(는)','‘절뚝발이’는') for a,z in OLD.items() if a in t]
    b.append([s,t,'',q,g]+([' '.join(w)] if w else []))
for f,L in (('qt-b.json',b),('qt-s.json',read('sutra.txt',5))):
    (O/f).write_text('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False,separators=(',',':')) for x in mix(L))+'\n]\n',encoding='utf-8');print(f,len(L),'편')
