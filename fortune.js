// 사주노트 분야별 운세: 직장·연애·재물·건강·학업·인간관계
// 원국(타고난 사주)의 십성 분포 + 올해 세운으로 규칙에 따라 문장을 고릅니다. 문장은 이 파일에서 고치면 돼요.
(function () {
  'use strict';
  const S = window.Saju;
  const bat = w => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 !== 0; };
  const iga = w => w + (bat(w) ? '이' : '가'), gwa = w => w + (bat(w) ? '과' : '와');

  // 십성 → 다섯 갈래
  const GROUP = { '비견': 'bi', '겁재': 'bi', '식신': 'sik', '상관': 'sik', '편재': 'jae', '정재': 'jae', '편관': 'gwan', '정관': 'gwan', '편인': 'in', '정인': 'in' };
  const ORGANS = ['간·담낭, 눈, 근육과 힘줄', '심장·소장, 혈압과 혈액순환', '위장·비장, 소화기', '폐·대장, 호흡기와 피부', '신장·방광, 허리와 생식기'];
  const ORGAN_TIP = ['스트레칭과 충분한 수면, 눈의 피로 관리', '과로를 피하고 유산소 운동, 혈압 체크', '규칙적인 식사와 과식 피하기', '건조함 관리, 호흡기 보호와 보습', '몸을 따뜻하게, 물을 자주 마시고 허리 관리'];
  const JOBS = [
    '교육, 출판, 디자인, 의류, 원예·환경',
    '방송·미디어, IT, 뷰티, 요식업, 공연·예술',
    '부동산, 건설, 중개·컨설팅, 농업, 공공 행정',
    '금융, 법률, 기계·자동차, 의료, 군·경찰',
    '무역·유통, 연구, 관광·운송, 수산, 상담·심리'
  ];
  const DOHWA = [0, 3, 6, 9]; // 子卯午酉

  function stars(score) { return Math.max(1, Math.min(5, Math.round(score))); }

  function analyze(r, gender, year) {
    const ds = r.pillars.day.stem;
    const g = { bi: 0, sik: 0, jae: 0, gwan: 0, in: 0 };
    const raw = r.godCounts;
    for (const k in raw) g[GROUP[k]] += raw[k];
    const has = name => (raw[name] || 0) > 0;
    const branches = ['year', 'month', 'day', 'hour'].map(k => r.pillars[k]).filter(Boolean).map(p => p.branch);
    const dayBranch = r.pillars.day.branch;
    const dayBranchGod = S.tenGodOfBranch(ds, dayBranch);
    const strong = r.strength === '신강', weak = r.strength === '신약';

    const yp = S.yearPillarFor(year);
    const yGod = S.tenGod(ds, yp.stem), yGroup = GROUP[yGod];
    const yBranchGod = S.tenGodOfBranch(ds, yp.branch), yBranchGroup = GROUP[yBranchGod];
    const yRel = S.branchRelation(yp.branch, dayBranch);
    const yearIs = grp => yGroup === grp || yBranchGroup === grp;
    const yLabel = `${year}년 ${S.pillarName(yp)}년`;

    const areas = [];

    // ---------- 직장운 ----------
    {
      const t = [];
      let sc = 3;
      if (has('정관') && has('편관')) { t.push('정관과 편관이 함께 있어 책임감과 추진력을 모두 갖췄어요. 조직에서 중요한 자리를 맡기 쉽지만, 일이 몰려 이직이나 직무 변화가 잦을 수 있어요.'); }
      else if (has('정관')) { t.push('정관이 있어 원칙을 지키고 신뢰를 쌓는 조직형이에요. 공무원, 대기업, 공공기관처럼 체계가 분명한 곳에서 인정받기 쉬워요.'); sc += 0.5; }
      else if (has('편관')) { t.push('편관이 있어 압박 속에서 더 강해지는 승부사형이에요. 리더, 현장 책임자, 위기 대응이 필요한 일에서 실력이 드러나요.'); sc += 0.3; }
      else { t.push('관성이 드러나 있지 않아 틀에 매이기보다 자유롭게 일할 때 능력이 살아나요. 전문직, 프리랜서, 창업처럼 내 방식으로 일하는 길이 잘 맞아요.'); }
      if (g.gwan >= 3) { t.push('관성이 많은 편이라 책임과 스트레스를 혼자 떠안기 쉬워요. 맡을 일과 거절할 일을 구분하세요.'); sc -= 0.3; }
      const top = Object.entries(g).filter(([k]) => k !== 'gwan').sort((a, b) => b[1] - a[1])[0];
      const style = {
        bi: '비겁이 강해 독립심이 크고 남 밑에서 오래 있기보다 내 사업이나 팀을 이끄는 쪽이 잘 맞아요. 스포츠, 영업 리더, 창업에 힘이 있어요.',
        sik: '식상이 강해 말·글·기획·손재주로 결과를 만드는 사람이에요. 강의, 마케팅, 콘텐츠, 디자인, 요리처럼 표현하는 일이 잘 맞아요.',
        jae: '재성이 강해 숫자 감각과 현실 판단이 좋아요. 영업, 금융, 유통, 사업 관리처럼 성과가 돈으로 보이는 일에서 빛나요.',
        in: '인성이 강해 배우고 연구하는 힘이 좋아요. 교육, 연구, 자격증이 필요한 전문직, 상담처럼 지식을 쓰는 일이 잘 맞아요.'
      }[top[0]];
      if (top[1] >= 2) t.push(style);
      if (has('정관') && g.in > 0) { t.push('관성과 인성이 함께 있어(관인상생) 시험·승진·자격으로 차근차근 올라가는 길이 잘 열려요.'); sc += 0.5; }
      if (g.sik > 0 && g.jae > 0) t.push('재능이 성과와 수입으로 이어지는 구조(식상생재)라 실력을 키울수록 대우가 따라와요.');
      t.push(`잘 맞는 분야: ${JOBS[r.luckyEl]} 쪽이 기운을 보태 줘요.`);
      let yr;
      if (yGroup === 'gwan') { yr = `${yLabel}에는 관성이 들어와 승진·발령·책임 있는 자리 같은 변화가 생기기 쉬워요. 맡은 일을 끝까지 해내면 크게 인정받아요.`; sc += has('정관') ? 0.5 : 0.3; }
      else if (yGroup === 'sik') { yr = `${yLabel}에는 식상이 들어와 새로운 일을 해 보고 싶은 마음이 커져요. 이직·부업·창작에 좋은 흐름이지만 윗사람과의 말다툼은 조심하세요.`; }
      else if (yGroup === 'in') { yr = `${yLabel}에는 인성이 들어와 공부·자격증·교육으로 경력을 다지기 좋아요. 도와주는 윗사람도 생겨요.`; sc += 0.4; }
      else if (yGroup === 'jae') { yr = `${yLabel}에는 재성이 들어와 성과와 보상이 눈에 보이는 해예요. 실적을 숫자로 정리해 두면 평가에 유리해요.`; sc += 0.3; }
      else { yr = `${yLabel}에는 비겁이 들어와 동료와의 경쟁이 생기거나 독립하고 싶은 마음이 커져요. 협력할 사람과 경쟁할 사람을 구분하세요.`; sc -= 0.2; }
      if (yRel === '충') yr += ' 일지와 충이 들어 근무지 이동, 부서 변경 같은 움직임이 생기기 쉬워요.';
      areas.push({ key: 'work', icon: '💼', title: '직장·진로운', stars: stars(sc), nature: t, year: yr });
    }

    // ---------- 연애·결혼운 ----------
    {
      const t = [];
      let sc = 3;
      const male = gender === 'M';
      const spouseGroup = male ? 'jae' : 'gwan';
      const spouseName = male ? '재성' : '관성';
      const main = male ? '정재' : '정관', sub = male ? '편재' : '편관';
      const n = g[spouseGroup];
      if (n === 0) { t.push(`${male ? '남성' : '여성'}에게 연인·배우자를 뜻하는 ${spouseName}이 원국에 드러나 있지 않아요. 인연이 저절로 오기보다 내가 움직일 때 만나는 편이니 모임이나 소개에 적극적으로 나서 보세요. 늦게 만난 인연이 오래가요.`); sc -= 0.5; }
      else if (n >= 3) { t.push(`연인·배우자를 뜻하는 ${spouseName}이 많아 이성에게 인기가 많고 인연도 자주 와요. 다만 선택지가 많은 만큼 마음이 흔들리기 쉬우니 한 사람에게 집중할 때 운이 좋아져요.`); sc += 0.3; }
      else if (has(main) && has(sub)) { t.push(`${gwa(main)} ${iga(sub)} 함께 있어 안정적인 만남과 설레는 만남이 모두 찾아와요. 결혼 상대는 편안한 쪽을 고를수록 좋아요.`); }
      else if (has(main)) { t.push(`${iga(main)} 있어 진지하고 안정적인 연애를 해요. 한번 마음을 주면 오래가고 결혼으로 이어지기 쉬운 사주예요.`); sc += 0.5; }
      else { t.push(`${iga(sub)} 있어 끌림이 강하고 설레는 연애를 즐겨요. 열정적인 만큼 서로의 생활 방식을 맞추는 노력이 필요해요.`); }
      const partner = {
        '비견': '배우자 자리(일지)에 비견이 있어 친구 같은 편안한 관계를 원해요. 대등하게 존중해 주는 사람이 잘 맞아요.',
        '겁재': '배우자 자리에 겁재가 있어 서로 자존심이 부딪히기 쉬워요. 돈 문제는 미리 분명히 하면 관계가 오래가요.',
        '식신': '배우자 자리에 식신이 있어 다정하고 함께 즐길 줄 아는 사람을 만나요. 맛집·여행 같은 소소한 즐거움이 사랑을 키워요.',
        '상관': '배우자 자리에 상관이 있어 감정 표현이 솔직하고 연애에 재미를 중시해요. 서운한 말은 한 번 걸러서 하세요.',
        '편재': '배우자 자리에 편재가 있어 활동적이고 사교적인 사람에게 끌려요. 함께하는 활동이 많을수록 좋아요.',
        '정재': '배우자 자리에 정재가 있어 성실하고 살림을 잘 꾸리는 사람과 인연이 깊어요. 안정적인 가정을 이루기 좋아요.',
        '편관': '배우자 자리에 편관이 있어 카리스마 있는 사람에게 끌려요. 다투더라도 금방 화해하는 규칙을 만들어 두세요.',
        '정관': '배우자 자리에 정관이 있어 믿음직하고 반듯한 사람을 만나요. 서로를 존중하는 모범적인 관계를 만들어요.',
        '편인': '배우자 자리에 편인이 있어 생각이 깊고 개성 있는 사람과 잘 맞아요. 혼자만의 시간을 서로 인정해 주세요.',
        '정인': '배우자 자리에 정인이 있어 나를 아껴 주고 챙겨 주는 사람을 만나요. 받은 만큼 표현하면 더 깊어져요.'
      }[dayBranchGod];
      t.push(partner);
      const dohwa = branches.filter(b => DOHWA.includes(b)).length;
      if (dohwa >= 2) { t.push('도화(子·卯·午·酉)가 여럿 있어 사람을 끄는 매력이 강해요. 첫인상이 좋아 인연이 쉽게 생겨요.'); sc += 0.3; }
      else if (dohwa === 1) t.push('도화(子·卯·午·酉)가 하나 있어 은근한 매력으로 호감을 얻어요.');
      if (r.pillars.month && S.branchRelation(r.pillars.month.branch, dayBranch) === '충') { t.push('월지와 일지가 부딪혀(충) 연애나 결혼 생활에 변화가 생기기 쉬워요. 충분히 알아본 뒤 결혼하는 편이 좋아요.'); sc -= 0.3; }
      let yr;
      const yearSpouse = yGroup === spouseGroup || yBranchGroup === spouseGroup;
      if (yearSpouse) { yr = `${yLabel}에는 연인·배우자의 기운(${spouseName})이 들어와 새로운 인연이나 관계의 진전이 생기기 좋아요. 솔로라면 소개를 받아 보고, 커플이라면 결혼 이야기가 나올 수 있어요.`; sc += 0.8; }
      else if (!male && yGroup === 'sik') { yr = `${yLabel}에는 식상이 들어와 매력과 표현력이 올라가요. 다만 상대에게 말로 상처 주기 쉬우니 부드럽게 표현하세요.`; }
      else if (male && yGroup === 'bi') { yr = `${yLabel}에는 비겁이 들어와 연애에서 경쟁자가 생기거나 친구 문제로 다툴 수 있어요. 둘만의 시간을 늘리세요.`; sc -= 0.3; }
      else if (yGroup === 'in') { yr = `${yLabel}에는 인성이 들어와 연애보다 나를 돌보는 데 마음이 가요. 편안하고 따뜻한 사람과 천천히 가까워지기 좋아요.`; }
      else { yr = `${yLabel}의 연애운은 무난해요. 큰 변화보다 지금의 관계를 단단하게 다지기 좋은 해예요.`; }
      if (yRel === '합') { yr += ' 올해 기운이 일지와 합을 이뤄 마음이 잘 통하는 사람을 만나기 쉬워요.'; sc += 0.4; }
      if (yRel === '충') { yr += ' 일지와 충이 들어 관계에 변화가 생기기 쉬워요. 감정적인 결정은 하루 미뤄 보세요.'; sc -= 0.4; }
      areas.push({ key: 'love', icon: '💗', title: '연애·결혼운', stars: stars(sc), nature: t, year: yr });
    }

    // ---------- 재물운 ----------
    {
      const t = [];
      let sc = 3;
      if (g.jae === 0) { t.push('재성이 드러나 있지 않아 돈을 직접 쫓기보다 실력·명예·전문성을 쌓을 때 돈이 따라오는 사주예요. 큰 투자보다 꾸준한 수입이 맞아요.'); sc -= 0.3; }
      else if (g.jae >= 3 && weak) { t.push('재성은 많은데 나를 돕는 기운이 약해 돈이 들어와도 쉽게 나가거나 부담이 될 수 있어요. 버는 것보다 지키는 것이 먼저예요. 자동 저축을 만들어 두세요.'); }
      else if (g.jae >= 3) { t.push('재성이 많고 나도 힘이 있어 돈을 버는 감각과 기회가 풍부해요. 사업이나 투자에서 성과를 내기 좋은 사주예요.'); sc += 0.8; }
      else { t.push('재성이 적당히 있어 일한 만큼 안정적으로 재물을 모아요.'); sc += 0.3; }
      if (has('편재') && !has('정재')) t.push('편재가 중심이라 월급보다 사업·영업·투자처럼 크게 움직이는 돈에 강해요. 대신 기복이 있으니 비상금을 따로 두세요.');
      else if (has('정재') && !has('편재')) t.push('정재가 중심이라 월급·적금·부동산처럼 차곡차곡 모으는 돈에 강해요. 무리한 투자보다 꾸준함이 부자로 가는 길이에요.');
      if (g.sik > 0 && g.jae > 0) { t.push('식상이 재성을 돕는 구조라 재능·기술로 돈을 벌 수 있어요. 부업이나 전문 기술이 수입원이 돼요.'); sc += 0.4; }
      if (g.bi >= 3 && g.jae > 0) { t.push('비겁이 많아 돈을 두고 경쟁하는 모양이에요. 동업·보증·돈 빌려주기는 특히 조심하세요.'); sc -= 0.4; }
      let yr;
      if (yGroup === 'jae') { yr = `${yLabel}에는 재성이 들어와 수입이 늘거나 돈 될 기회가 생겨요. ${weak ? '다만 기운이 약한 사주라 욕심내면 지치니 감당할 만큼만 잡으세요.' : '적극적으로 움직일수록 결과가 좋아요.'}`; sc += weak ? 0.3 : 0.8; }
      else if (yGroup === 'bi') { yr = `${yLabel}에는 비겁이 들어와 돈이 나가기 쉬운 해예요. 지인과의 돈거래, 충동구매, 투기성 투자를 피하고 지출 계획을 세우세요.`; sc -= 0.6; }
      else if (yGroup === 'sik') { yr = `${yLabel}에는 식상이 들어와 재능과 아이디어가 수입으로 이어지기 좋아요. 부업이나 새로운 수입원을 시도해 보세요.`; sc += 0.4; }
      else if (yGroup === 'gwan') { yr = `${yLabel}에는 관성이 들어와 지출보다 책임이 늘어요. 세금·보험·고정비를 점검하면 새는 돈을 막을 수 있어요.`; }
      else { yr = `${yLabel}에는 인성이 들어와 돈보다 문서·계약이 중요해요. 집·계약 관련 일은 꼼꼼히 확인하면 이득이 돼요.`; }
      areas.push({ key: 'money', icon: '💰', title: '재물운', stars: stars(sc), nature: t, year: yr });
    }

    // ---------- 건강운 ----------
    {
      const t = [];
      let sc = 3.5;
      const over = [], lack = [];
      r.counts.forEach((c, i) => { if (c >= 3) over.push(i); if (c === 0) lack.push(i); });
      over.forEach(i => { t.push(`${S.ELEMENTS[i]} 기운이 많아 ${ORGANS[i]} 쪽이 과로하기 쉬워요. ${ORGAN_TIP[i]}에 신경 쓰세요.`); sc -= 0.3; });
      lack.forEach(i => { t.push(`${S.ELEMENTS[i]} 기운이 없어 ${ORGANS[i]} 쪽이 약해지기 쉬워요. ${iga(ORGAN_TIP[i])} 도움이 돼요.`); sc -= 0.3; });
      if (!over.length && !lack.length) {
        const weakest = r.counts.indexOf(Math.min(...r.counts));
        t.push(`오행이 고르게 있어 타고난 체질이 비교적 무난해요. 가장 적은 ${S.ELEMENTS[weakest]} 기운과 관련된 ${ORGANS[weakest]} 쪽만 챙기면 좋아요.`);
        sc += 0.5;
      }
      if (weak) t.push('신약한 사주라 무리하면 쉽게 지쳐요. 일과 휴식의 균형, 충분한 수면이 가장 좋은 보약이에요.');
      if (strong) t.push('신강한 사주라 체력은 좋은 편이지만 쌓인 에너지를 풀지 않으면 스트레스성 증상이 와요. 땀 흘리는 운동이 잘 맞아요.');
      const yEls = [S.STEM_EL[yp.stem], S.BRANCH_EL[yp.branch]];
      let yr;
      const hitOver = over.find(i => yEls.includes(i));
      if (hitOver !== undefined) { yr = `${yLabel}은 이미 많은 ${S.ELEMENTS[hitOver]} 기운이 더 들어와요. ${ORGANS[hitOver]} 쪽 정기 검진을 챙기세요.`; sc -= 0.5; }
      else if (yEls.includes(r.luckyEl)) { yr = `${yLabel}은 나에게 필요한 ${S.ELEMENTS[r.luckyEl]} 기운이 들어와 컨디션 회복에 좋은 해예요. 새 운동 습관을 들이기 좋아요.`; sc += 0.5; }
      else if (yGroup === 'gwan') { yr = `${yLabel}에는 관성이 들어와 스트레스가 몸으로 오기 쉬워요. 수면 부족과 과로를 특히 조심하세요.`; sc -= 0.3; }
      else { yr = `${yLabel}의 건강운은 무난해요. 계절이 바뀔 때 컨디션 관리만 잘하면 돼요.`; }
      if (yRel === '충') yr += ' 일지와 충이 들어 이동 중 사고나 부상을 조심하세요.';
      areas.push({ key: 'health', icon: '🌿', title: '건강운', stars: stars(sc), nature: t, year: yr, note: '건강운은 오행으로 본 참고용 경향이에요. 증상이 있으면 꼭 진료를 받으세요.' });
    }

    // ---------- 학업·시험운 ----------
    {
      const t = [];
      let sc = 3;
      if (has('정인') && has('편인')) { t.push('정인과 편인이 함께 있어 꾸준한 공부와 번뜩이는 직관을 모두 갖췄어요. 폭넓게 배우되 한 분야를 깊게 파면 크게 성장해요.'); sc += 0.5; }
      else if (has('정인')) { t.push('정인이 있어 차분히 앉아 공부하는 힘이 좋고 선생님·윗사람의 도움을 잘 받아요. 시험과 자격증에 강한 사주예요.'); sc += 0.7; }
      else if (has('편인')) { t.push('편인이 있어 남다른 직관과 독창적인 생각이 강점이에요. 정해진 교과보다 관심 있는 특수 분야에서 실력을 발휘해요.'); sc += 0.3; }
      else { t.push('인성이 드러나 있지 않아 책상 공부보다 직접 해 보며 배우는 편이 잘 맞아요. 실습·현장 경험으로 익히면 오래 남아요.'); sc -= 0.3; }
      if (g.sik >= 2) t.push('식상이 강해 이해한 것을 말과 글로 풀어내는 능력이 좋아요. 발표, 실기, 논술형 시험에 유리해요.');
      if (g.gwan > 0 && g.in > 0) { t.push('관성과 인성이 이어져(관인상생) 공부한 만큼 합격·자격으로 결실을 맺기 쉬워요.'); sc += 0.4; }
      if (g.jae >= 3 && g.in > 0) { t.push('재성이 많아 공부 중에도 현실적인 일에 마음이 흩어지기 쉬워요. 공부 시간과 장소를 정해 두세요.'); sc -= 0.3; }
      let yr;
      if (yGroup === 'in') { yr = `${yLabel}에는 인성이 들어와 공부와 시험운이 좋아요. 자격증, 진학, 새로운 배움을 시작하기 좋은 해예요.`; sc += 0.8; }
      else if (yGroup === 'gwan') { yr = `${yLabel}에는 관성이 들어와 합격·승진 시험에 좋은 기운이 있어요. 목표를 분명히 정하고 준비하세요.`; sc += 0.5; }
      else if (yGroup === 'jae') { yr = `${yLabel}에는 재성이 들어와 공부보다 돈과 일에 마음이 가요. 집중이 흐트러지기 쉬우니 짧게라도 매일 하는 습관이 중요해요.`; sc -= 0.4; }
      else if (yGroup === 'sik') { yr = `${yLabel}에는 식상이 들어와 창의적인 공부, 실기, 발표에 좋아요. 배운 것을 직접 만들어 보면 실력이 빨리 늘어요.`; }
      else { yr = `${yLabel}에는 비겁이 들어와 함께 공부하는 동료가 힘이 돼요. 스터디 모임이 효과적이에요.`; }
      areas.push({ key: 'study', icon: '📚', title: '학업·시험운', stars: stars(sc), nature: t, year: yr });
    }

    // ---------- 인간관계운 ----------
    {
      const t = [];
      let sc = 3;
      if (g.bi >= 3) { t.push('비겁이 많아 친구와 동료가 많고 의리가 강해요. 다만 경쟁심도 커서 가까운 사이에서 부딪히기 쉬우니 양보하는 연습이 필요해요.'); }
      else if (g.bi === 0) { t.push('비겁이 드러나 있지 않아 넓은 인맥보다 소수의 깊은 관계를 선호해요. 혼자 해결하려 하기보다 도움을 요청해 보세요.'); sc -= 0.2; }
      else { t.push('비겁이 적당해 친구와 동료 사이에서 균형을 잘 잡아요.'); sc += 0.3; }
      if (g.in > 0) { t.push('인성이 있어 윗사람·선배의 도움을 받는 귀인운이 있어요.'); sc += 0.3; }
      if (g.sik > 0) t.push('식상이 있어 후배·아랫사람을 잘 챙기고 분위기를 부드럽게 만들어요.');
      if (g.jae >= 2) t.push('재성이 있어 사교적이고 사람을 다루는 감각이 좋아요.');
      if (g.gwan >= 2) t.push('관성이 있어 조직 안에서 예의와 질서를 지켜 신뢰를 얻어요.');
      let yr;
      if (yGroup === 'bi') { yr = `${yLabel}에는 비겁이 들어와 새 친구와 모임이 늘어요. 협력자를 만나기 좋지만 돈이 얽히는 부탁은 거절하세요.`; }
      else if (yGroup === 'in') { yr = `${yLabel}에는 인성이 들어와 도와주는 귀인이 나타나요. 윗사람과의 관계에 신경 쓰면 좋은 기회로 이어져요.`; sc += 0.6; }
      else if (yGroup === 'sik') { yr = `${yLabel}에는 식상이 들어와 표현이 늘고 인기가 올라가요. 말실수만 조심하면 관계가 넓어져요.`; sc += 0.3; }
      else if (yGroup === 'gwan') { yr = `${yLabel}에는 관성이 들어와 사람 사이의 위계와 책임이 중요해져요. 공과 사를 구분하면 신뢰를 얻어요.`; }
      else { yr = `${yLabel}에는 재성이 들어와 활동 범위가 넓어지고 새로운 사람을 많이 만나요. 실속 있는 인맥을 골라 가꾸세요.`; sc += 0.3; }
      if (yRel === '합') { yr += ' 일지와 합이 들어 좋은 협력 관계가 생기기 쉬워요.'; sc += 0.3; }
      if (yRel === '충') { yr += ' 일지와 충이 들어 가까운 사람과 의견 차이가 생길 수 있어요.'; sc -= 0.3; }
      areas.push({ key: 'people', icon: '🤝', title: '인간관계운', stars: stars(sc), nature: t, year: yr });
    }

    return areas;
  }

  window.SajuFortune = { analyze };
})();
