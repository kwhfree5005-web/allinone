import re,sys
s=open(sys.argv[1],encoding='utf-8').read()
tb=re.split(r'#TABLE',s);print('HEAD',re.sub(r'@\S+|\s+',' ',tb[0]))
for t in tb[1:]:
    R={}
    for m in re.finditer(r'@(\d+),(\d+),(\d+),(\d+)\t([^@]*)',t):
        r,c,cs,rs=map(int,m.groups()[:4]);v=re.sub(r'\s+',' ',m[5]).strip()
        for q in range(r,r+rs):R.setdefault(q,{})[c]=v
    print('==',len(R))
    for r in sorted(R):print('|'.join(R[r].get(c,'') for c in range(max(R[r])+1)))
