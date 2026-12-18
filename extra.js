// 사주노트 추가 풀이: 일주 상세, 신살, 월별 운세, 오늘 운세 상세, 궁합, 별자리
(function () {
  'use strict';
  const S = window.Saju, T = window.SajuTexts;
  const mod = (a, n) => ((a % n) + n) % n;
  const hasBatchim = w => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 !== 0; };
  const iga = w => w + (hasBatchim(w) ? '이' : '가');
  const eulreul = w => w + (hasBatchim(w) ? '을' : '를');
  const GROUP = { '비견': 'bi', '겁재': 'bi', '식신': 'sik', '상관': 'sik', '편재': 'jae', '정재': 'jae', '편관': 'gwan', '정관': 'gwan', '편인': 'in', '정인': 'in' };

  // ---------- 일주 (60가지) ----------
  const STEM_IMAGE = ['큰 나무', '꽃과 덩굴', '태양', '촛불', '큰 산', '기름진 논밭', '단단한 바위', '빛나는 보석', '넓은 바다', '촉촉한 이슬비'];
  const BRANCH_SCENE = ['한겨울의 깊은 물', '얼어붙은 겨울 흙', '이른 봄의 숲', '봄꽃 핀 들판', '봄비 머금은 땅', '초여름의 햇살', '한여름의 한낮', '뜨거운 여름 흙', '초가을의 바위산', '가을의 결실', '늦가을의 마른 땅', '초겨울의 강물'];
  const STAGE_TEXT = {
    '장생': '일지가 장생이라 갓 태어난 기운처럼 순수하고 성장 가능성이 커요. 주변의 사랑과 도움을 잘 받고, 나이가 들수록 더 단단해져요.',
    '목욕': '일지가 목욕이라 꾸미고 드러내는 매력이 있어요. 호기심이 많고 감정이 풍부해 새로운 경험을 즐기지만, 마음이 자주 바뀔 수 있어요.',
    '관대': '일지가 관대라 사회로 나가는 청년처럼 자신감과 의욕이 넘쳐요. 하고 싶은 것이 분명하고 도전을 두려워하지 않아요.',
    '건록': '일지가 건록이라 스스로 일어서는 힘이 강해요. 남에게 기대지 않고 실력으로 자리를 잡는 자수성가형이에요.',
    '제왕': '일지가 제왕이라 기운이 가장 왕성한 자리예요. 리더십과 자존심이 강하고 어디서든 중심이 되지만, 굽히는 법도 배워야 해요.',
    '쇠': '일지가 쇠라 한창때를 지난 어른처럼 노련하고 신중해요. 무리하지 않고 경험으로 판단하는 지혜가 있어요.',
    '병': '일지가 병이라 감수성이 섬세하고 남의 아픔을 잘 알아줘요. 배려심이 깊고 예술적 감각이 좋아요.',
    '사': '일지가 사라 겉으로 드러나기보다 안으로 깊어지는 기운이에요. 생각이 깊고 정신적인 분야, 연구에 강해요.',
    '묘': '일지가 묘라 곳간처럼 모으고 저장하는 힘이 있어요. 알뜰하고 내실을 다지지만, 한번 붙잡으면 놓지 못할 때가 있어요.',
    '절': '일지가 절이라 끊고 새로 시작하는 기운이에요. 결단이 빠르고 변화에 강하지만, 마음이 쉽게 바뀌지 않게 중심을 잡으세요.',
    '태': '일지가 태라 새 생명을 품은 기운이에요. 아이디어가 많고 낙천적이며, 사람을 편하게 해 주는 순한 매력이 있어요.',
    '양': '일지가 양이라 보살핌 속에서 자라는 기운이에요. 온화하고 안정감이 있으며, 가족과 주변의 지원을 잘 받아요.'
  };
  function ilju(r) {
    const d = r.pillars.day;
    const stage = S.stageOf(d.stem, d.branch);
    const god = S.tenGodOfBranch(d.stem, d.branch);
    const name = `${S.pillarName(d)}(${S.pillarHanja(d)})일주`;
    const scene = `${iga(STEM_IMAGE[d.stem])} ${BRANCH_SCENE[d.branch]} 위에 놓인 모습이에요.`;
    const rel = mod(S.BRANCH_EL[d.branch] - S.STEM_EL[d.stem], 5);
    const harmony = [
      '나와 같은 기운 위에 앉아 뿌리가 단단해요. 주관이 뚜렷하고 쉽게 흔들리지 않아요.',
      '내가 기운을 내보내는 자리에 앉아 표현력과 재능이 자연스럽게 흘러나와요.',
      '내가 다스리는 기운 위에 앉아 현실 감각이 좋고 원하는 것을 손에 넣는 힘이 있어요.',
      '나를 다스리는 기운 위에 앉아 스스로에게 엄격하고 책임감이 강해요. 압박 속에서 성장해요.',
      '나를 도와주는 기운 위에 앉아 마음이 넉넉하고 주변의 도움을 잘 받아요.'
    ][rel];
    return { name, scene, harmony, stage, stageText: STAGE_TEXT[stage], god, godText: window.SajuTexts2.spouse[god], animal: S.ANIMALS[d.branch] };
  }

  // ---------- 신살 ----------
  const GWIIN = [[1, 7], [0, 8], [11, 9], [11, 9], [1, 7], [0, 8], [1, 7], [2, 6], [3, 5], [3, 5]];
  const MUNCHANG = [5, 6, 8, 9, 8, 9, 11, 0, 2, 3];
  const YANGIN = { 0: 3, 2: 6, 4: 6, 6: 9, 8: 0 };
  const SAMHAP = b => [8, 0, 4].includes(b) ? 0 : [2, 6, 10].includes(b) ? 1 : [5, 9, 1].includes(b) ? 2 : 3; // 申子辰, 寅午戌, 巳酉丑, 亥卯未
  const YEOKMA = [2, 8, 11, 5], DOHWA = [9, 3, 6, 0], HWAGAE = [4, 10, 1, 7];
  const GOEGANG = ['경진', '경술', '임진', '임술', '무술'];
  const BAEKHO = ['갑진', '을미', '병술', '정축', '무진', '임술', '계축'];
  const SINSAL_TEXT = {
    '천을귀인': { good: true, text: '가장 좋은 길신이에요. 어려울 때마다 도와주는 사람이 나타나고 위기를 기회로 바꾸는 복이 있어요.' },
    '문창귀인': { good: true, text: '총명함과 글재주의 별이에요. 배움이 빠르고 말과 글로 인정받기 쉬워요.' },
    '역마살': { good: null, text: '움직임의 별이에요. 이동·출장·이사·해외와 인연이 많고, 한곳에 머무르기보다 활동적으로 움직일 때 운이 열려요.' },
    '도화살': { good: null, text: '매력과 인기의 별이에요. 사람을 끄는 힘이 있어 연예·예술·서비스 분야에 유리해요. 이성 관계는 분명하게!' },
    '화개살': { good: null, text: '예술과 사색의 별이에요. 종교·철학·예술에 감각이 있고 혼자만의 시간에서 힘을 얻어요.' },
    '양인살': { good: null, text: '칼날 같은 강한 기운이에요. 결단력과 추진력이 대단하지만 성급함과 다툼은 조심하세요. 전문직·리더에게 오히려 힘이 돼요.' },
    '괴강살': { good: null, text: '강한 카리스마의 별이에요. 큰일을 해내는 우두머리 기질이 있지만, 극단으로 치닫지 않게 균형을 잡으세요.' },
    '백호살': { good: null, text: '호랑이처럼 강한 에너지의 별이에요. 추진력이 뛰어난 대신 몸을 다치기 쉬우니 운전·운동할 때 안전을 챙기세요.' }
  };
  function sinsal(r) {
    const P = r.pillars, ds = P.day.stem;
    const pos = { year: '년지', month: '월지', day: '일지', hour: '시지' };
    const keys = ['year', 'month', 'day', 'hour'].filter(k => P[k]);
    const found = {};
    const add = (name, where) => { (found[name] = found[name] || new Set()).add(where); };
    keys.forEach(k => {
      const b = P[k].branch;
      if (GWIIN[ds].includes(b)) add('천을귀인', pos[k]);
      if (MUNCHANG[ds] === b) add('문창귀인', pos[k]);
      if (YANGIN[ds] === b) add('양인살', pos[k]);
      for (const base of [P.year.branch, P.day.branch]) {
        const g = SAMHAP(base);
        if (b === YEOKMA[g] && k !== (base === P.year.branch ? 'year' : 'day')) add('역마살', pos[k]);
        if (b === DOHWA[g] && k !== (base === P.year.branch ? 'year' : 'day')) add('도화살', pos[k]);
        if (b === HWAGAE[g] && k !== (base === P.year.branch ? 'year' : 'day')) add('화개살', pos[k]);
      }
      if (BAEKHO.includes(S.pillarName(P[k]))) add('백호살', { year: '년주', month: '월주', day: '일주', hour: '시주' }[k]);
    });
    if (GOEGANG.includes(S.pillarName(P.day))) add('괴강살', '일주');
    return Object.keys(SINSAL_TEXT).filter(n => found[n]).map(n => ({ name: n, where: [...found[n]].join('·'), ...SINSAL_TEXT[n] }));
  }

  // ---------- 오늘 운세 상세 ----------
  const KEYWORDS = {
    '비견': ['자립', '동료', '내 페이스'], '겁재': ['경쟁', '절제', '승부'], '식신': ['여유', '맛집', '아이디어'], '상관': ['표현', '재치', '말조심'],
    '편재': ['기회', '활동', '사교'], '정재': ['성실', '저축', '계획'], '편관': ['인내', '휴식', '책임'], '정관': ['인정', '신뢰', '원칙'],
    '편인': ['직감', '사색', '공부'], '정인': ['도움', '배움', '계약']
  };
  const DAILY_AREA = {
    '비견': ['스스로 결정한 일을 밀고 나가기 좋아요.', '나눠 내는 자리에서 내 몫을 분명히 하세요.', '친구 같은 편안한 대화가 마음을 열어요.'],
    '겁재': ['경쟁자가 보이면 실력으로 승부하세요.', '충동구매와 돈거래는 오늘은 참으세요.', '자존심 싸움보다 먼저 웃어 주세요.'],
    '식신': ['아이디어를 메모해 두면 쓸모가 있어요.', '맛있는 한 끼는 아끼지 마세요. 복이 돼요.', '함께 맛있는 걸 먹으면 사이가 가까워져요.'],
    '상관': ['기획·발표에 강한 날, 단 상사 앞 말조심.', '재능을 보여 줄 기회가 수입으로 이어져요.', '솔직함은 좋지만 한 번 걸러서 말하세요.'],
    '편재': ['새 거래처, 새 사람을 만나기 좋아요.', '뜻밖의 수입 기회, 단 큰 지출은 보류.', '활동적인 데이트가 잘 어울리는 날이에요.'],
    '정재': ['밀린 일을 차근차근 정리하기 좋아요.', '가계부·저축 계획을 세우면 돈이 모여요.', '작은 약속을 지키는 것이 큰 신뢰가 돼요.'],
    '편관': ['일이 몰리면 우선순위부터 정하세요.', '보험·고정비처럼 지킬 돈을 점검하세요.', '예민해지기 쉬우니 짧게라도 쉬세요.'],
    '정관': ['보고·면접·공식 일정에 좋은 날이에요.', '정직하게 처리한 일이 보상으로 돌아와요.', '예의 바른 모습이 호감을 사요.'],
    '편인': ['조사·연구·공부에 집중이 잘 돼요.', '정보는 모으되 투자 결정은 미루세요.', '혼자만의 시간도 존중해 달라고 말해 보세요.'],
    '정인': ['윗사람의 조언이 큰 힘이 돼요.', '계약·서류 일은 오늘 처리하면 좋아요.', '챙겨 주는 마음에 고맙다고 표현하세요.']
  };
  const HOUR_RANGE = ['23~01시', '01~03시', '03~05시', '05~07시', '07~09시', '09~11시', '11~13시', '13~15시', '15~17시', '17~19시', '19~21시', '21~23시'];
  const LUCKY_ITEMS = [
    ['초록 식물', '나무 소품', '녹차', '산책'], ['빨간 소품', '향초', '따뜻한 차', '햇볕'], ['노란 손수건', '도자기', '고구마', '정리정돈'],
    ['은색 액세서리', '흰 셔츠', '견과류', '손거울'], ['물 한 잔', '검정 소품', '해조류', '반신욕']
  ];
  function dailyMore(r, dp, god, dayIndex) {
    const db = r.pillars.day.branch;
    const good = [], bad = [];
    for (let b = 0; b < 12; b++) {
      const rel = S.branchRelation(b, db);
      if (rel === '합' || S.BRANCH_EL[b] === r.luckyEl && b !== mod(db + 6, 12)) good.push(b);
      if (rel === '충') bad.push(b);
    }
    const goodHours = good.filter(b => b >= 3 && b <= 11).slice(0, 2).map(b => `${HOUR_RANGE[b]}(${S.BRANCHES_KO[b]}시)`);
    const badHours = bad.map(b => `${HOUR_RANGE[b]}(${S.BRANCHES_KO[b]}시)`);
    const items = LUCKY_ITEMS[r.luckyEl];
    const T2 = window.SajuTexts2, ds = r.pillars.day.stem;
    const bgod = S.tenGodOfBranch(ds, dp.branch), stage = S.stageOf(ds, dp.branch);
    // 일·돈·사랑은 날마다 천간 기준과 지지 기준을 번갈아 써서 반복을 줄임
    const area = mod(dayIndex, 2) === 0 ? DAILY_AREA[god] : T2.dailyArea2[bgod];
    const kw = KEYWORDS[god].slice(0, 2).concat(KEYWORDS[bgod].find(k => !KEYWORDS[god].includes(k)) || KEYWORDS[bgod][2]);
    return {
      keywords: kw, flow: `${T2.dailyStage[stage]} ${T2.dailyBranch[bgod]}`, bgod, stage,
      work: area[0], money: area[1], love: area[2],
      goodHours, badHours, item: items[mod(dayIndex, items.length)]
    };
  }

  // ---------- 월별 운세 ----------
  const MONTH_LINE = {
    '비견': '내 힘으로 밀고 나가는 달. 협력자도 경쟁자도 생겨요.', '겁재': '지출과 경쟁에 주의하는 달. 계획한 일에만 돈을 쓰세요.',
    '식신': '여유롭고 즐거운 달. 취미·재능이 빛나요.', '상관': '변화를 원하는 달. 말과 글은 신중하게.',
    '편재': '활동과 기회가 많은 달. 움직이면 돈이 돼요.', '정재': '차곡차곡 모이는 달. 성실함이 보상받아요.',
    '편관': '책임과 부담이 큰 달. 건강을 먼저 챙기세요.', '정관': '인정받는 달. 공식적인 일에 좋아요.',
    '편인': '생각이 깊어지는 달. 공부·준비에 좋아요.', '정인': '도움과 문서운의 달. 계약·시험에 좋아요.'
  };
  function monthly(r, year) {
    const ds = r.pillars.day.stem, db = r.pillars.day.branch;
    const ys = S.yearPillarFor(year).stem;
    const out = [];
    for (let i = 0; i < 12; i++) {
      const stem = mod((ys % 5) * 2 + 2 + i, 10), branch = mod(2 + i, 12);
      const god = S.tenGod(ds, stem);
      const rel = S.branchRelation(branch, db);
      let score = T.daily[god].score + (rel === '합' ? 6 : rel === '충' ? -10 : 0);
      if (S.STEM_EL[stem] === r.luckyEl || S.BRANCH_EL[branch] === r.luckyEl) score += 5;
      const solarMonth = i === 11 ? 1 : i + 2;
      out.push({
        label: `${solarMonth}월`, sub: `${S.STEMS_KO[stem]}${S.BRANCHES_KO[branch]}월`,
        god, stars: Math.max(1, Math.min(5, Math.round(score / 20))),
        text: MONTH_LINE[god] + ' ' + window.SajuTexts2.monthBranch[S.tenGodOfBranch(ds, branch)] + (rel === '충' ? ' 일지와 충이 있어 변동이 많아요.' : rel === '합' ? ' 일지와 합이라 사람 운이 좋아요.' : ''),
        nextYear: i === 11
      });
    }
    return out;
  }

  // ---------- 대운 상세 ----------
  function daewoonDetail(r, d) {
    const db = r.pillars.day.branch;
    const rel = S.branchRelation(d.branch, db);
    const lines = [
      `${d.age}세부터 10년(${d.fromYear}~${d.fromYear + 9}년)은 ${S.pillarName(d)}(${S.pillarHanja(d)}) 대운이에요.`,
      `앞의 5년은 천간 ${S.STEMS[d.stem]}의 ${d.stemGod} 기운이 강해요. ${window.SajuTexts2.periodEarly[d.stemGod]}`,
      `뒤의 5년은 지지 ${S.BRANCHES[d.branch]}의 ${d.branchGod} 기운이 강해요. ${window.SajuTexts2.periodLate[d.branchGod]}`
    ];
    if (rel === '충') lines.push('대운의 지지가 일지와 충을 이뤄 이사·이직·관계 변화 같은 큰 움직임이 생기기 쉬운 시기예요.');
    if (rel === '합') lines.push('대운의 지지가 일지와 합을 이뤄 좋은 인연과 협력이 따르는 시기예요.');
    if (S.STEM_EL[d.stem] === r.luckyEl || S.BRANCH_EL[d.branch] === r.luckyEl) lines.push(`나에게 필요한 ${S.ELEMENTS[r.luckyEl]} 기운이 들어오는 대운이라 전반적으로 힘이 실려요.`);
    return lines;
  }

  // ---------- 궁합 ----------
  const WONJIN = [[0, 7], [1, 6], [2, 9], [3, 8], [4, 11], [5, 10]];
  const isWonjin = (a, b) => WONJIN.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
  const sameSamhap = (a, b) => a !== b && SAMHAP(a) === SAMHAP(b);
  function compat(ra, pa, rb, pb) {
    const A = ra.pillars, B = rb.pillars;
    let score = 62;
    const parts = [];
    const sa = A.day.stem, sb = B.day.stem;
    const safe = n => String(n || '').replace(/[<>&"'`\\]/g, '');
    const nameA = safe(pa.name), nameB = safe(pb.name);

    // 1) 일간: 성격 궁합
    let mind;
    if (mod(sa - sb, 10) === 5) { score += 18; mind = `두 사람의 일간이 ${S.STEMS[sa]}·${S.STEMS[sb]} 천간합을 이뤄요. 처음 만나도 오래 안 사이처럼 끌리는, 궁합에서 가장 좋게 보는 인연이에요.`; }
    else {
      const ea = S.STEM_EL[sa], eb = S.STEM_EL[sb], rel = mod(eb - ea, 5);
      if (rel === 0) { score += 6; mind = `두 사람 모두 ${S.ELEMENTS[ea]} 기운의 일간이라 생각과 가치관이 비슷해요. 친구처럼 편하지만 둘 다 고집을 부리면 평행선을 달릴 수 있어요.`; }
      else if (rel === 1) { score += 10; mind = `${iga(nameA + '님')} ${eulreul(nameB + '님')} 자연스럽게 키워 주는 관계(${S.ELEMENTS[ea]}→${S.ELEMENTS[eb]})예요. ${nameA}님이 많이 베풀고 ${nameB}님은 그 안에서 편안함을 느껴요.`; }
      else if (rel === 4) { score += 10; mind = `${iga(nameB + '님')} ${eulreul(nameA + '님')} 자연스럽게 키워 주는 관계(${S.ELEMENTS[eb]}→${S.ELEMENTS[ea]})예요. ${nameB}님이 든든한 버팀목이 되어 줘요.`; }
      else if (rel === 2) { score -= 2; mind = `${iga(nameA + '님')} ${eulreul(nameB + '님')} 이끄는 관계(${iga(S.ELEMENTS[ea])} ${eulreul(S.ELEMENTS[eb])} 다스림)예요. 끌림과 긴장이 함께 있어 설레지만, 한쪽이 주도권을 너무 쥐지 않게 조심하세요.`; }
      else { score -= 2; mind = `${iga(nameB + '님')} ${eulreul(nameA + '님')} 이끄는 관계(${iga(S.ELEMENTS[eb])} ${eulreul(S.ELEMENTS[ea])} 다스림)예요. 강한 끌림이 있지만 서로의 방식을 존중하는 노력이 필요해요.`; }
    }
    parts.push({ title: '성격 궁합 (일간)', text: mind });

    // 2) 일지: 생활·속궁합
    const da = A.day.branch, dbb = B.day.branch;
    let life;
    if (S.branchRelation(da, dbb) === '합') { score += 12; life = `배우자 자리인 일지가 ${S.BRANCHES[da]}·${S.BRANCHES[dbb]} 육합이에요. 함께 생활할 때 손발이 잘 맞고 정이 깊어지는 사이예요.`; }
    else if (S.branchRelation(da, dbb) === '충') { score -= 12; life = `일지가 ${S.BRANCHES[da]}·${S.BRANCHES[dbb]} 충이에요. 생활 습관과 속도가 달라 부딪히기 쉬워요. 각자의 공간과 시간을 인정하면 오히려 서로를 자극하는 좋은 짝이 돼요.`; }
    else if (sameSamhap(da, dbb)) { score += 8; life = `일지가 같은 삼합 무리(${S.BRANCHES[da]}·${S.BRANCHES[dbb]})에 속해 목표와 방향이 잘 맞아요. 같이 무언가를 이뤄 가기 좋은 사이예요.`; }
    else if (isWonjin(da, dbb)) { score -= 6; life = `일지가 원진(${S.BRANCHES[da]}·${S.BRANCHES[dbb]}) 관계라 이유 없이 서운함이 쌓이기 쉬워요. 작은 불만도 그때그때 말로 푸는 습관이 중요해요.`; }
    else if (da === dbb) { score += 3; life = `일지가 같아(${S.BRANCHES[da]}) 생활 리듬이 비슷해요. 편하지만 새로움을 주려는 노력이 있으면 더 좋아요.`; }
    else { life = '일지 사이에 특별한 충돌이 없어 무난하게 맞춰 가는 사이예요.'; }
    parts.push({ title: '생활 궁합 (일지)', text: life });

    // 3) 띠
    const ya = A.year.branch, yb = B.year.branch;
    let tti;
    const ta = S.ANIMALS[ya] + '띠', tb = S.ANIMALS[yb] + '띠';
    if (S.branchRelation(ya, yb) === '합') { score += 6; tti = `${ta}와 ${tb}는 육합으로 잘 어울리는 띠 궁합이에요.`; }
    else if (sameSamhap(ya, yb)) { score += 6; tti = `${ta}와 ${tb}는 삼합으로 서로 힘이 되는 띠 궁합이에요.`; }
    else if (S.branchRelation(ya, yb) === '충') { score -= 6; tti = `${ta}와 ${tb}는 서로 마주 보는 충의 띠예요. 성향 차이가 크지만 그만큼 서로에게 없는 것을 채워 줘요.`; }
    else if (isWonjin(ya, yb)) { score -= 4; tti = `${ta}와 ${tb}는 원진 관계라 사소한 오해를 조심하면 좋아요.`; }
    else if (ya === yb) { score += 2; tti = `둘 다 ${ta}라 공감대가 넓어요.`; }
    else { tti = `${ta}와 ${tb}는 무난한 띠 궁합이에요.`; }
    parts.push({ title: '띠 궁합', text: tti });

    // 4) 오행 보완
    const fill = [];
    for (let i = 0; i < 5; i++) {
      if (ra.counts[i] === 0 && rb.counts[i] >= 2) fill.push(`${nameB}님의 ${S.ELEMENTS[i]} 기운이 ${nameA}님에게 없는 부분을 채워 줘요.`);
      if (rb.counts[i] === 0 && ra.counts[i] >= 2) fill.push(`${nameA}님의 ${S.ELEMENTS[i]} 기운이 ${nameB}님에게 없는 부분을 채워 줘요.`);
    }
    if (ra.luckyEl === S.STEM_EL[sb]) fill.push(`${nameB}님의 일간이 ${nameA}님에게 필요한 ${S.ELEMENTS[ra.luckyEl]} 기운이라 곁에 있으면 힘이 나요.`);
    if (rb.luckyEl === S.STEM_EL[sa]) fill.push(`${nameA}님의 일간이 ${nameB}님에게 필요한 ${S.ELEMENTS[rb.luckyEl]} 기운이라 곁에 있으면 힘이 나요.`);
    score += Math.min(fill.length, 3) * 4;
    parts.push({ title: '서로 채워 주는 점', text: fill.length ? fill.join(' ') : '오행으로 크게 채워 주는 부분은 없지만, 비슷한 기운끼리 편안한 관계예요.' });

    score = Math.max(38, Math.min(98, score));
    const band = score >= 88 ? ['천생연분', '서로를 빛나게 하는 최고의 인연이에요.'] : score >= 76 ? ['잘 맞는 인연', '노력하지 않아도 편안하게 어울리는 좋은 궁합이에요.'] :
      score >= 64 ? ['무난한 인연', '큰 충돌 없이 맞춰 가는 궁합이에요. 서로에 대한 관심이 관계를 키워요.'] : score >= 52 ? ['노력하는 인연', '다른 점이 많은 만큼 대화와 배려가 필요한 궁합이에요.'] :
        ['자극을 주는 인연', '부딪힘이 있지만 서로를 성장시키는 관계예요. 존중의 규칙을 정해 두세요.'];
    const tip = score >= 76 ? '좋은 궁합일수록 익숙함에 소홀해지기 쉬워요. 고맙다는 말을 자주 해 주세요.' :
      score >= 60 ? '서로 다른 점을 장점으로 보면 관계가 단단해져요. 한 달에 한 번은 둘만의 시간을 가져 보세요.' :
        '다툼이 생기면 바로 결론 내기보다 하루 쉬고 이야기하세요. 상대의 방식을 인정하는 것이 이 궁합의 열쇠예요.';
    return { score, title: band[0], summary: band[1], parts, tip };
  }

  // ---------- 별자리 ----------
  const ZODIAC = [['염소자리', 1, 19], ['물병자리', 2, 18], ['물고기자리', 3, 20], ['양자리', 4, 19], ['황소자리', 5, 20], ['쌍둥이자리', 6, 21], ['게자리', 7, 22], ['사자자리', 8, 22], ['처녀자리', 9, 22], ['천칭자리', 10, 23], ['전갈자리', 11, 22], ['사수자리', 12, 21], ['염소자리', 12, 31]];
  function zodiac(m, d) { for (const [n, mm, dd] of ZODIAC) if (m < mm || (m === mm && d <= dd)) return n; return '염소자리'; }

  window.SajuExtra = { ilju, sinsal, dailyMore, monthly, daewoonDetail, compat, zodiac, GROUP };
})();
