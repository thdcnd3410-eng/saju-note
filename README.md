# 사주노트

생년월일시로 보는 사주팔자 풀이와 매일의 운세. 홈 화면에 추가해 앱처럼 쓰는 PWA입니다.

- 주소: https://thdcnd3410-eng.github.io/saju-note/
- `saju.js`: 만세력 계산 (음력 표 1900~2049, 절기 천문 계산, 시간 보정)
- `texts.js`: 풀이 문장 모음 — 문장을 고치려면 이 파일만 수정
- 로그인/저장: 위렌트와 같은 Firebase 프로젝트(werental-db), 경로 `saju_users/{uid}/profiles/{id}`
- 앱을 수정해 올릴 때는 `sw.js`의 `CACHE` 버전 번호를 올려 주세요.

## Firestore 보안 규칙

규칙은 werental 저장소의 `firestore.rules`에서 관리합니다. 아래 블록이 들어 있어야 저장이 됩니다.

    match /saju_users/{uid}/profiles/{profileId} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
