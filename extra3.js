// 사주노트 추가 기능 3: 전문가 보기(합충형파해·공망·납음), 운세 달력·길일, AI 질문 문장
(function () {
  'use strict';
  const S = window.Saju, T = window.SajuTexts;
  const mod = (a, n) => ((a % n) + n) % n;
  const POS = { year: '년', month: '월', day: '일', hour: '시' };

  // ---------- 지지·천간 관계 ----------
  const HAP6 = [[0, 1, '토'], [2, 11, '목'], [3, 10, '화'], [4, 9, '금'], [5, 8, '수'], [6, 7, '화']];
  const PA = [[0, 9], [6, 3], [2, 11], [8, 5], [4, 1], [10, 7]];
  const HAE = [[0, 7], [1, 6], [2, 5], [3, 4], [8, 11], [9, 10]];
  const WONJIN = [[0, 7], [1, 6], [2, 9], [3, 8], [4, 11], [5, 10]];
  const SAMHAP = [[[8, 0, 4], '수'], [[11, 3, 7], '목'], [[2, 6, 10], '화'], [[5, 9, 1], '금']];
  const HYEONG3 = [[2, 5, 8], [1, 10, 7]];
  const STEM_HAP = { '0-5': '토', '1-6': '금', '2-7': '수', '3-8': '목', '4-9': '화' };
  const pairIn = (list, a, b) => list.find(([x, y]) => (x === a && y === b) || (x === b && y === a));
  function relations(r) {
    const P = r.pillars, keys = ['year', 'month', 'day', 'hour'].filter(k => P[k]);
    const out = [];
    for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) {
      const A = P[keys[i]], B = P[keys[j]], at = POS[keys[i]] + '·' + POS[keys[j]];
      const sk = [A.stem, B.stem].sort((x, y) => x - y).join('-');
      if (STEM_HAP[sk]) out.push({ kind: '천간합', where: at, text: `${S.STEMS[A.stem]}${S.STEMS[B.stem]} 합 → ${STEM_HAP[sk]}`, good: true });
      if (Math.abs(A.stem - B.stem) === 6 && Math.min(A.stem, B.stem) <= 3) out.push({ kind: '천간충', where: at, text: `${S.STEMS[A.stem]}${S.STEMS[B.stem]} 충`, good: false });
      const a = A.branch, b = B.branch, nm = `${S.BRANCHES[a]}${S.BRANCHES[b]}`;
      const h = pairIn(HAP6, a, b); if (h) out.push({ kind: '육합', where: at, text: `${nm} 합 → ${h[2]}`, good: true });
      if (mod(a - b, 12) === 6) out.push({ kind: '충', where: at, text: `${nm} 충`, good: false });
      if (pairIn(PA, a, b)) out.push({ kind: '파', where: at, text: `${nm} 파`, good: false });
      if (pairIn(HAE, a, b)) out.push({ kind: '해', where: at, text: `${nm} 해`, good: false });
      if (pairIn(WONJIN, a, b)) out.push({ kind: '원진', where: at, text: `${nm} 원진`, good: false });
      if ((a === 0 && b === 3) || (a === 3 && b === 0)) out.push({ kind: '형', where: at, text: `${nm} 무례지형`, good: false });
      if (a === b && [4, 6, 9, 11].includes(a)) out.push({ kind: '형', where: at, text: `${nm} 자형`, good: false });
      SAMHAP.forEach(([g, el]) => { if (g.includes(a) && g.includes(b) && a !== b && (a === g[1] || b === g[1])) out.push({ kind: '반합', where: at, text: `${nm} 반합 → ${el}`, good: true }); });
      HYEONG3.forEach(g => { if (g.includes(a) && g.includes(b) && a !== b) out.push({ kind: '형', where: at, text: `${nm} ${g[0] === 2 ? '무은지형' : '지세지형'}`, good: false }); });
    }
    const bs = keys.map(k => P[k].branch);
    SAMHAP.forEach(([g, el]) => { if (g.every(x => bs.includes(x))) out.push({ kind: '삼합', where: '원국', text: `${g.map(x => S.BRANCHES[x]).join('')} 삼합 → ${el}국`, good: true }); });
    return out;
  }
  const REL_TEXT = {
    '천간합': '두 기운이 끌어당겨 하나로 묶여요. 인연과 협력이 잘 맺어지지만 그 기운의 본래 성질은 묶여서 약해지기도 해요.',
    '천간충': '생각과 겉으로 드러나는 뜻이 부딪혀요. 결정할 때 갈등이 생기기 쉽지만 추진력의 원천이 되기도 해요.',
    '육합': '지지끼리 정답게 합을 이뤄요. 해당 자리(가족·배우자·자녀 등)와의 관계가 원만해요.',
    '삼합': '세 지지가 모여 한 오행의 큰 힘을 이뤄요. 그 오행의 분야에서 크게 쓰일 수 있어요.',
    '반합': '삼합의 일부가 모여 힘을 보태요.',
    '충': '정면으로 부딪히는 기운이에요. 변동·이동·변화가 많고, 해당 자리와 거리가 생기기 쉬워요.',
    '형': '서로를 조이는 기운이에요. 법·건강·관계에서 마찰이 생기기 쉬우니 원칙을 지키는 게 좋아요.',
    '파': '이루어진 것을 깨뜨리는 기운이에요. 계획이 틀어지기 쉬우니 중간 점검이 필요해요.',
    '해': '은근히 해를 끼치는 기운이에요. 가까운 사람과의 오해를 조심하세요.',
    '원진': '이유 없이 미워지고 서운한 기운이에요. 감정 표현을 부드럽게 하면 약해져요.'
  };
  // 공망: 일주가 속한 순(旬)에서 빠진 두 지지
  function gongmang(r) {
    const d = r.pillars.day, idx = d.idx !== undefined ? d.idx : mod(6 * d.stem - 5 * d.branch, 60);
    const startBranch = mod(idx - mod(idx, 10), 12);
    const g = [mod(startBranch + 10, 12), mod(startBranch + 11, 12)];
    const hit = ['year', 'month', 'hour'].filter(k => r.pillars[k] && g.includes(r.pillars[k].branch)).map(k => POS[k] + '지');
    return { branches: g, hit };
  }
  // 납음오행 (60갑자 두 개씩)
  const NAPEUM = ['해중금', '노중화', '대림목', '노방토', '검봉금', '산두화', '간하수', '성두토', '백랍금', '양류목', '천중수', '옥상토', '벽력화', '송백목', '장류수',
    '사중금', '산하화', '평지목', '벽상토', '금박금', '복등화', '천하수', '대역토', '차천금', '상자목', '대계수', '사중토', '천상화', '석류목', '대해수'];
  const idxOf = p => p.idx !== undefined ? p.idx : mod(6 * p.stem - 5 * p.branch, 60);
  function napeum(r) { return ['year', 'month', 'day', 'hour'].filter(k => r.pillars[k]).map(k => ({ pos: POS[k] + '주', name: NAPEUM[Math.floor(idxOf(r.pillars[k]) / 2)] })); }
  // 추가 신살
  const HONGYEOM = { 0: 6, 1: 6, 2: 2, 3: 7, 4: 4, 5: 4, 6: 10, 7: 9, 8: 0, 9: 8 };
  const HAKDANG = { 0: 11, 1: 6, 2: 2, 3: 9, 4: 2, 5: 9, 6: 5, 7: 0, 8: 8, 9: 3 };
  const GEUMYEO = { 0: 4, 1: 5, 2: 7, 3: 8, 4: 7, 5: 8, 6: 10, 7: 11, 8: 1, 9: 2 };
  const GWIMUN = [[0, 9], [1, 6], [2, 7], [3, 8], [4, 11], [5, 10]];
  function moreSinsal(r) {
    const P = r.pillars, ds = P.day.stem, keys = ['year', 'month', 'day', 'hour'].filter(k => P[k]);
    const out = [];
    const at = b => keys.filter(k => P[k].branch === b).map(k => POS[k] + '지');
    const add = (name, where, text) => { if (where.length) out.push({ name, where: where.join('·'), text }); };
    add('홍염살', at(HONGYEOM[ds]), '사람을 끄는 매력과 색기의 별이에요. 인기가 많고 예술·방송 쪽에 재능이 있어요.');
    add('학당귀인', at(HAKDANG[ds]), '배움의 별이에요. 공부 머리가 좋고 가르치는 일과 인연이 있어요.');
    add('금여록', at(GEUMYEO[ds]), '좋은 배우자와 안락한 생활을 뜻하는 별이에요. 주변의 도움으로 생활이 넉넉해져요.');
    const g = [];
    for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) if (pairIn(GWIMUN, P[keys[i]].branch, P[keys[j]].branch)) g.push(POS[keys[i]] + '·' + POS[keys[j]]);
    if (g.length) out.push({ name: '귀문관살', where: g.join(', '), text: '직관과 감수성이 아주 예민한 별이에요. 영감이 뛰어나지만 신경이 날카로워지기 쉬우니 충분한 휴식이 필요해요.' });
    return out;
  }

  // ---------- 운세 달력·길일 ----------
  const PURPOSE = {
    move: { name: '이사', good: ['정재', '정인', '정관', '식신'], text: '집과 문서의 기운이 안정된 날' },
    contract: { name: '계약', good: ['정인', '정재', '정관'], text: '문서와 약속이 순조로운 날' },
    date: { name: '데이트·고백', good: ['식신', '편재', '정재', '정관'], text: '마음이 부드럽고 표현이 잘 되는 날' },
    exam: { name: '시험·면접', good: ['정관', '정인', '편인'], text: '실력과 신뢰가 잘 드러나는 날' },
    trip: { name: '여행', good: ['편재', '식신', '상관', '비견'], text: '활동적이고 즐거움이 큰 날' },
    start: { name: '새 출발', good: ['비견', '식신', '편재', '정관'], text: '새로 시작하는 힘이 실리는 날' }
  };
  function dayScore(r, y, m, d) {
    const dp = S.dayPillarForDate(y, m, d), ds = r.pillars.day.stem;
    const god = S.tenGod(ds, dp.stem), rel = S.branchRelation(dp.branch, r.pillars.day.branch);
    let score = T.daily[god].score + (rel === '합' ? 6 : rel === '충' ? -10 : 0);
    if (S.STEM_EL[dp.stem] === r.luckyEl || S.BRANCH_EL[dp.branch] === r.luckyEl) score += 5;
    return { dp, god, rel, score: Math.max(40, Math.min(98, score)), title: T.daily[god].title };
  }
  function month(r, y, m, purpose) {
    const days = new Date(y, m, 0).getDate(), list = [];
    for (let d = 1; d <= days; d++) {
      const s = dayScore(r, y, m, d);
      let p = null;
      if (purpose) {
        const P = PURPOSE[purpose];
        p = s.score + (P.good.includes(s.god) ? 12 : 0) + (s.rel === '충' ? -20 : 0) + (s.rel === '합' ? 4 : 0);
      }
      list.push({ d, ...s, p });
    }
    if (purpose) {
      const best = list.slice().filter(x => x.rel !== '충').sort((a, b) => b.p - a.p || a.d - b.d).slice(0, 4).map(x => x.d);
      list.forEach(x => { x.best = best.includes(x.d); });
    }
    return list;
  }

  // ---------- AI에게 물어볼 문장 ----------
  function aiPrompt(p, r) {
    const P = r.pillars;
    const pill = ['hour', 'day', 'month', 'year'].map(k => P[k] ? `${POS[k]}주 ${S.pillarName(P[k])}(${S.pillarHanja(P[k])})` : `${POS[k]}주 모름`).join(', ');
    const counts = S.ELEMENTS.map((e, i) => `${e} ${r.counts[i]}`).join(', ');
    const gods = ['year', 'month', 'hour'].filter(k => P[k]).map(k => `${POS[k]}간 ${S.tenGod(P.day.stem, P[k].stem)}`).concat(['year', 'month', 'day', 'hour'].filter(k => P[k]).map(k => `${POS[k]}지 ${S.tenGodOfBranch(P.day.stem, P[k].branch)}`)).join(', ');
    const age = new Date().getFullYear() - r.solar.y + 1;
    let dw = null; for (const d of r.daewoon.list) if (age >= d.age) dw = d;
    const ss = window.SajuExtra.sinsal(r).map(s => s.name).concat(moreSinsal(r).map(s => s.name)).join(', ') || '없음';
    const rel = relations(r).map(x => x.text).join(', ') || '없음';
    return `아래 사주를 명리학적으로 풀이해 주세요. 성격, 적성과 직업, 재물, 연애·결혼, 건강, 올해(${new Date().getFullYear()}년)의 흐름을 항목별로 알려 주고, 근거가 되는 십성·오행을 함께 설명해 주세요.

- 성별: ${p.gender === 'M' ? '남성' : '여성'}
- 생년월일시: 양력 ${r.solar.y}년 ${r.solar.m}월 ${r.solar.d}일 ${r.timeKnown ? `${String(r.clock.h).padStart(2, '0')}:${String(r.clock.m).padStart(2, '0')}` : '(시간 모름)'}
- 사주팔자: ${pill}
- 일간: ${S.STEMS[P.day.stem]}(${S.STEMS_KO[P.day.stem]}${S.ELEMENTS[S.STEM_EL[P.day.stem]]})
- 오행 개수: ${counts}
- 십성: ${gods}
- 신강/신약: ${r.strength.label || r.strength}
- 합충형파해: ${rel}
- 신살: ${ss}
- 현재 대운: ${dw ? `${S.pillarName(dw)}(${dw.age}세~)` : '대운 전'}
- 대운수: ${r.daewoon.startAge} (${r.daewoon.forward ? '순행' : '역행'})

(사주노트 앱에서 계산한 만세력입니다.)`;
  }

  window.SajuExtra3 = { relations, REL_TEXT, gongmang, napeum, moreSinsal, PURPOSE, dayScore, month, aiPrompt };
})();
