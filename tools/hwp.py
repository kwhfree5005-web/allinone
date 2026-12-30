import olefile,zlib,struct,sys
o=olefile.OleFileIO(sys.argv[1]);h=o.openstream('FileHeader').read();comp=h[36]&1
print('enc',h[36]&2,[ '/'.join(x) for x in o.listdir()][:20],file=sys.stderr)
for i in range(50):
    p=f'BodyText/Section{i}'
    if not o.exists(p):break
    d=o.openstream(p).read()
    if comp:d=zlib.decompress(d,-15)
    j=0
    while j+4<=len(d):
        v=struct.unpack('<I',d[j:j+4])[0];j+=4;t=v&1023;lv=v>>10&1023;s=v>>20
        if s==4095:s=struct.unpack('<I',d[j:j+4])[0];j+=4
        b=d[j:j+s];j+=s
        if t==72 and len(b)>=16:
            c,r,cs,rs=struct.unpack('<HHHH',b[8:16]);print(f'\n@{r},{c},{cs},{rs}\t',end='')
        elif t==77: print('\n#TABLE',end='')
        elif t==67:
            k=0;u=''
            while k+1<len(b):
                ch=struct.unpack('<H',b[k:k+2])[0]
                if ch<32:
                    if ch in(0,10,13,24,25,26,27,28,29,30,31):k+=2;u+=' ' if ch!=13 else ''
                    else:k+=16
                else:u+=chr(ch) if not 0xd800<=ch<0xe000 else '';k+=2
            print(u,end=' ')
