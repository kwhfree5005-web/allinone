# 전국 장애·특수교육 생애길잡이

사는 시·도를 고르면 발달 검사부터 성인기 복지까지 안내하는 사이트입니다.
주소: https://kwhfree5005-web.github.io/allinone/

- `app.js` 기능
- `data/common.json` 전국 공통 안내(할 일, 신청, 알아두기)
- `data/regions/` 지역별 대표 연락처
- `data/geo/` 지역별 시·군·구, 읍·면·동, 특수교육지원센터와 관할
- `data/busan-own.json` 부산 자료(부산 생애길잡이와 같은 내용)
- `data/lang.json` 외국어 표
- `img/r/` 지역 풍경과 캐릭터

행정구역: vuski/admdongkor 2026년 10월 1일판(통계청 행정구역 경계 기반)
특수교육지원센터: 국립특수교육원 2026년 4월 1일 자료

울산 치료지원 제공기관 150곳: 울산교육청 치료지원카드 누리집 가맹점 조회(2026년 12월 30일, 울산 안에 있는 곳만). 다른 지역은 `data/regions/*.json`의 `card`에 교육청 공식 조회 주소를 넣음

행정구역 자료 출처: 통계청 통계지리정보서비스(SGIS) 행정동 경계(공공누리 제1유형), vuski/admdongkor(CC BY 4.0, https://github.com/vuski/admdongkor)를 가공
