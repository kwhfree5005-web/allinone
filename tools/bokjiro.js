/* 복지로 서비스 목록에서 바뀐 것만 찾기
   쓰는 곳: Claude in Chrome의 javascript_tool.
   1) https://www.bokjiro.go.kr/ssis-tbu/twataa/wlfareInfo/moveTWAT52005M.do 를 열고 5초 기다린다.
   2) [A]를 실행하고, 40초쯤 뒤 ST가 'END'인지 본다.
   3) [B]에서 K에 tools/known.json 내용을 넣을 수 없으므로 아래처럼 공개 주소에서 읽는다.
   4) 나온 줄을 JSON 배열로 모아 tools/welfare.py --merge에 넣는다. 결과 글자는 한 줄에 1,000자까지만 나온다.
   결과가 가려지거나 막히면 우회하지 말고 그대로 알린다. */

/* [A] 모두 받기(읽기만 함, 동시에 3개) */
window.Q=async(tab,page)=>{const b={dmSearchParam:{page:String(page),onlineYn:"",searchTerm:"",tabId:String(tab),orderBy:"date",bkjrLftmCycCd:"",daesang:"",period:"",age:"",region:"",jjim:"",subject:"",favoriteKeyword:"Y",sidoCd:"",sggCd:"",endYn:"N",exclSearchTerm:""},dmScr:{curScrId:"tbu/app/twat/twata/twataa/TWAT52005M",befScrId:""}};const r=await fetch('../TWAT52005M/twataa/wlfareInfo/selectWlfareInfo.do',{method:'POST',headers:{'Content-Type':'application/json; charset=UTF-8'},body:JSON.stringify(b)});return r.json()};
window.ALL={};window.ST='';window.BAD=0;(async()=>{for(const tab of [1,2]){const n=Math.ceil((await Q(tab,1)).dmCount['dsServiceList'+tab+'Count']/9);let p=1;const w=async()=>{while(p<=n){const q=p++;let ok=0;for(let t=0;t<3&&!ok;t++){try{const j=await Q(tab,q);for(const s of j['dsServiceList'+tab])ALL[s.WLFARE_INFO_ID]=s;ok=1}catch(e){await new Promise(r=>setTimeout(r,1500))}}if(!ok)BAD++;ST=tab+':'+q+'/'+n;await new Promise(r=>setTimeout(r,120))}};await Promise.all([w(),w(),w()])}ST='END'})();'go'

/* [B] 견주기: BAD가 0이고 개수가 5,000개 안팎일 때만 */
const K=await(await fetch('https://kwhfree5005-web.github.io/allinone/tools/known.json')).json();
const h=t=>{let v=2166136261;for(let i=0;i<t.length;i++)v=Math.imul(v^t.charCodeAt(i),16777619)>>>0;return v};
window.CH=Object.values(ALL).filter(s=>K[s.WLFARE_INFO_ID]!==h([s.WLFARE_INFO_NM||'',s.WLFARE_INFO_OUTL_CN||'',s.ADDR||''].join('|')));
window.GN=Object.keys(K).filter(i=>!ALL[i]);[ST,'못 받은 쪽 '+BAD,'전체 '+Object.keys(ALL).length,'새로 생기거나 바뀜 '+CH.length,'없어짐 '+GN.length]

/* [C] 바뀐 것 꺼내기: 한 번에 12개씩 */
CH.slice(0,12).flatMap(s=>[JSON.stringify({id:s.WLFARE_INFO_ID,k:s.WLFARE_GDNC_TRGT_KCD,n:s.WLFARE_INFO_NM,o:(s.WLFARE_INFO_OUTL_CN||'').slice(0,300),a:s.ADDR,i:s.BIZ_CHR_INST_NM,on:s.ONLINEYN,b:s.ENFC_BGNG_YMD,e:s.ENFC_END_YMD}),s.RETURN_STR])
