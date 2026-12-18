# 사주노트

생년월일시로 보는 사주팔자 풀이와 매일의 운세. 홈 화면에 추가해 앱처럼 쓰는 PWA입니다.

- 주소: https://thdcnd3410-eng.github.io/saju-note/
- `saju.js`: 만세력 계산 (음력 표 1900~2049, 절기 천문 계산, 시간 보정)
- `app.js`: 화면 동작 (오늘, 사주, 궁합, 타로, 내 정보, 공유 이미지)
- `texts.js`: 기본 풀이·오늘의 운세 문장
- `fortune.js`: 분야별 운세(직장·연애·재물·건강·학업·인간관계)
- `extra.js`: 일주 풀이, 신살, 월별 운세, 오늘 운세 상세, 궁합, 별자리
- `tarot.js`: 타로 메이저 아르카나 22장과 풀이
- `regions.js`: 출생지 목록(시·도 → 시·군, 경도)
- 로그인/저장: 위렌트와 같은 Firebase 프로젝트(werental-db), 경로 `saju_users/{uid}/profiles/{id}`
- 앱을 수정해 올릴 때는 `sw.js`의 `CACHE` 버전 번호를 올려 주세요.

## Firestore 보안 규칙

규칙은 werental 저장소의 `firestore.rules`에서 관리합니다. 아래 블록이 들어 있어야 저장이 됩니다.

    match /saju_users/{uid}/profiles/{profileId} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
