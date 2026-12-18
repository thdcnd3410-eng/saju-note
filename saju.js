// 사주노트 만세력 계산 엔진
// - 음력 표: 한국천문연구원(KASI) 기준 데이터로 만든 1900~2049년 음력 표
// - 절기: 태양 황경을 천문 공식(Meeus)으로 직접 계산 (오차 약 15분 이내)
// - 시간 보정: 한국 표준시 변경(1908~1961), 서머타임, 출생지 경도(진태양시 근사)
(function (root) {
  'use strict';

  const LUNAR_BASE=1900, LUNAR_TABLE=[[-25537,8,2413],[-25153,0,1198],[-24799,0,2647],[-24444,5,2637],[-24061,0,3366],[-23707,0,3477],[-23352,4,3413],[-22968,0,1386],[-22614,0,2477],[-22259,2,2397],[-21875,0,1198],[-21521,6,5275],[-21137,0,2637],[-20783,0,3365],[-20429,5,6953],[-20045,0,2901],[-19690,0,1386],[-19336,2,4826],[-18952,0,2397],[-18597,7,2395],[-18213,0,1179],[-17859,0,2635],[-17505,5,5707],[-17121,0,1705],[-16767,0,2772],[-16413,4,5813],[-16028,0,694],[-15674,0,2395],[-15319,2,2359],[-14935,0,1175],[-14581,6,3222],[-14198,0,3658],[-13844,0,3749],[-13489,5,3497],[-13105,0,1461],[-12750,0,694],[-12396,3,4782],[-12012,0,2350],[-11658,7,6445],[-11274,0,3221],[-10920,0,3402],[-10566,6,6986],[-10182,0,2921],[-9827,0,1389],[-9472,4,1371],[-9088,0,605],[-8734,0,2349],[-8380,2,6443],[-7996,0,2709],[-7642,7,6805],[-7258,0,2890],[-6904,0,2901],[-6549,5,2773],[-6165,0,1243],[-5810,0,603],[-5456,3,4695],[-5072,0,1323],[-4718,8,5419],[-4334,0,1685],[-3980,0,1706],[-3626,6,5546],[-3242,0,2741],[-2887,0,1206],[-2533,4,5294],[-2149,0,2647],[-1794,0,1319],[-1440,3,3366],[-1057,0,3477],[-702,7,3413],[-318,0,1386],[36,0,2477],[391,5,2397],[775,0,1198],[1129,0,2638],[1483,4,6733],[1867,0,3365],[2221,8,6825],[2605,0,2900],[2959,0,3434],[3314,6,4826],[3698,0,2395],[4053,0,1179],[4407,4,5275],[4791,0,2635],[5145,10,5707],[5529,0,1701],[5883,0,1748],[6237,6,5813],[6622,0,694],[6976,0,2395],[7331,5,2359],[7715,0,1175],[8069,0,1611],[8423,3,3402],[8806,0,3749],[9161,8,3497],[9545,0,1453],[9900,0,694],[10254,5,4718],[10638,0,2350],[10992,0,3222],[11346,4,7317],[11730,0,3402],[12084,0,3493],[12439,2,2901],[12823,0,1388],[13177,7,5467],[13562,0,605],[13916,0,2349],[14270,5,6443],[14654,0,2709],[15008,0,2890],[15362,3,5962],[15746,0,2901],[16101,9,2741],[16485,0,1210],[16839,0,2651],[17194,5,2647],[17578,0,1323],[17932,0,2709],[18286,4,5781],[18670,0,1706],[19024,0,2773],[19379,2,2741],[19763,0,1206],[20117,6,5294],[20501,0,2647],[20856,0,1319],[21210,5,3366],[21593,0,3475],[21948,0,1450],[22302,3,5482],[22686,0,2413],[23041,11,2397],[23425,0,1198],[23779,0,2637],[24133,6,6733],[24517,0,3365],[24871,0,3410],[25225,5,6996],[25609,0,2922],[25964,0,2413],[26319,2,2395],[26703,0,1179],[27057,7,5271],[27441,0,2635],[27795,0,2853],[28149,5,5797],[28533,0,1748],[28887,0,2778]];

  const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const STEMS_KO = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const BRANCHES_KO = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  const ANIMALS = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
  // 오행: 0 목, 1 화, 2 토, 3 금, 4 수 (상생 순서)
  const ELEMENTS = ['목', '화', '토', '금', '수'];
  const ELEMENTS_HANJA = ['木', '火', '土', '金', '水'];
  const STEM_EL = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
  const BRANCH_EL = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4];
  // 지장간 (여기, 중기, 본기 순; 마지막이 본기)
  const HIDDEN = [[8, 9], [9, 7, 5], [4, 2, 0], [0, 1], [1, 9, 4], [4, 6, 2], [2, 5, 3], [3, 1, 5], [4, 8, 6], [6, 7], [7, 3, 4], [4, 0, 8]];
  const MAIN_HIDDEN = HIDDEN.map(h => h[h.length - 1]);
  const TEN_GODS = [['비견', '겁재'], ['식신', '상관'], ['편재', '정재'], ['편관', '정관'], ['편인', '정인']];
  const STAGES = ['장생', '목욕', '관대', '건록', '제왕', '쇠', '병', '사', '묘', '절', '태', '양'];
  const STAGE_START = [11, 6, 2, 9, 2, 9, 5, 0, 8, 3]; // 일간별 장생 지지
  const TERM_NAMES = { 315: '입춘', 345: '경칩', 15: '청명', 45: '입하', 75: '망종', 105: '소서', 135: '입추', 165: '백로', 195: '한로', 225: '입동', 255: '대설', 285: '소한' };

  const DAY_MS = 86400000;
  const mod = (a, n) => ((a % n) + n) % n;
  const dayNumber = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / DAY_MS); // 1970-01-01 = 0
  const fromDayNumber = n => { const dt = new Date(n * DAY_MS); return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() }; };

  // ---------- 음력 ----------
  function lunarYearInfo(y) {
    const row = LUNAR_TABLE[y - LUNAR_BASE];
    if (!row) return null;
    const [start, leap, bits] = row;
    const count = leap ? 13 : 12;
    const months = [];
    let day = start;
    for (let i = 0; i < count; i++) {
      const len = (bits >> (count - 1 - i)) & 1 ? 30 : 29;
      let month, isLeap = false;
      if (!leap || i < leap) month = i + 1;
      else if (i === leap) { month = leap; isLeap = true; }
      else month = i;
      months.push({ month, isLeap, start: day, len });
      day += len;
    }
    return { start, leap, months, end: day };
  }

  function lunarToSolar(y, m, d, isLeap) {
    const info = lunarYearInfo(y);
    if (!info) return null;
    const mo = info.months.find(x => x.month === m && x.isLeap === !!isLeap);
    if (!mo || d < 1 || d > mo.len) return null;
    return fromDayNumber(mo.start + d - 1);
  }

  function solarToLunar(y, m, d) {
    const n = dayNumber(y, m, d);
    for (let ly = y; ly >= y - 1; ly--) {
      const info = lunarYearInfo(ly);
      if (!info || n < info.start || n >= info.end) continue;
      for (const mo of info.months) {
        if (n < mo.start + mo.len) return { y: ly, m: mo.month, d: n - mo.start + 1, isLeap: mo.isLeap, monthLen: mo.len };
      }
    }
    return null;
  }

  function leapMonthOf(y) { const info = lunarYearInfo(y); return info ? info.leap : 0; }
  function lunarMonthLength(y, m, isLeap) {
    const info = lunarYearInfo(y); if (!info) return 0;
    const mo = info.months.find(x => x.month === m && x.isLeap === !!isLeap);
    return mo ? mo.len : 0;
  }

  // ---------- 태양 황경 / 절기 ----------
  function deltaTSeconds(year) {
    // 대략적인 지구 자전 보정 (분 단위 정확도면 충분)
    const t = year - 2000;
    if (year >= 2005) return 62.92 + 0.32217 * t + 0.005589 * t * t * (year < 2050 ? 1 : 0.3);
    if (year >= 1986) return 63.86 + 0.3345 * t - 0.060374 * t * t;
    if (year >= 1961) { const u = year - 1975; return 45.45 + 1.067 * u - u * u / 260 - u * u * u / 718; }
    if (year >= 1941) { const u = year - 1950; return 29.07 + 0.407 * u - u * u / 233 + u * u * u / 2547; }
    if (year >= 1920) { const u = year - 1920; return 21.2 + 0.84493 * u - 0.0761 * u * u + 0.0020936 * u * u * u; }
    return 0;
  }

  function sunLongitude(utcMs) {
    const year = new Date(utcMs).getUTCFullYear();
    const jde = utcMs / DAY_MS + 2440587.5 + deltaTSeconds(year) / 86400;
    const T = (jde - 2451545.0) / 36525;
    const rad = Math.PI / 180;
    const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
    const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
    const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M * rad)
      + (0.019993 - 0.000101 * T) * Math.sin(2 * M * rad) + 0.000289 * Math.sin(3 * M * rad);
    const omega = 125.04 - 1934.136 * T;
    return mod(L0 + C - 0.00569 - 0.00478 * Math.sin(omega * rad), 360);
  }

  // 주어진 시각 근처에서 태양 황경이 target 이 되는 시각(UTC ms)
  function findLongitudeTime(target, nearMs) {
    let t = nearMs;
    for (let i = 0; i < 30; i++) {
      let diff = mod(target - sunLongitude(t) + 180, 360) - 180;
      t += diff / 360 * 365.2422 * DAY_MS;
      if (Math.abs(diff) < 1e-6) break;
    }
    return t;
  }

  // 출생 시각 이후/이전의 가장 가까운 절(節) 시각
  function adjacentJeol(utcMs, forward) {
    const lon = sunLongitude(utcMs);
    const k = forward ? Math.floor((lon - 15) / 30) + 1 : Math.floor((lon - 15) / 30);
    const target = mod(15 + 30 * k, 360);
    let t = findLongitudeTime(target, utcMs + (forward ? 15 : -15) * DAY_MS);
    if (forward && t <= utcMs) t = findLongitudeTime(target, t + 30 * DAY_MS);
    if (!forward && t > utcMs) t = findLongitudeTime(target, t - 30 * DAY_MS);
    return { ms: t, name: TERM_NAMES[target] };
  }

  // ---------- 한국 시간대 ----------
  const DST = [ // [시작, 끝] 현지 시각, 서머타임(+1시간)
    ['1948-06-01T00', '1948-09-13T00'], ['1949-04-03T00', '1949-09-11T00'], ['1950-04-01T00', '1950-09-10T00'],
    ['1951-05-06T00', '1951-09-09T00'], ['1955-05-05T00', '1955-09-09T00'], ['1956-05-20T00', '1956-09-30T00'],
    ['1957-05-05T00', '1957-09-22T00'], ['1958-05-04T00', '1958-09-21T00'], ['1959-05-03T00', '1959-09-20T00'],
    ['1960-05-01T00', '1960-09-18T00'], ['1987-05-10T02', '1987-10-11T03'], ['1988-05-08T02', '1988-10-09T03']
  ];
  function koreaOffsetMinutes(y, m, d, hh, mi) {
    const key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T${String(hh).padStart(2, '0')}`;
    let base = 540;
    const ymd = y * 10000 + m * 100 + d;
    if ((ymd >= 19080401 && ymd <= 19111231) || (ymd >= 19540321 && ymd <= 19610809)) base = 510;
    let dst = 0;
    for (const [s, e] of DST) if (key >= s && key < e) dst = 60;
    return { base, dst };
  }

  // ---------- 간지 ----------
  const ganzhi = idx => ({ stem: mod(idx, 10), branch: mod(idx, 12), idx: mod(idx, 60) });
  const pillarFrom = (stem, branch) => { for (let i = 0; i < 60; i++) if (i % 10 === stem && i % 12 === branch) return ganzhi(i); return null; };
  const dayPillarOf = dn => ganzhi(dn + 17); // 1970-01-01 = 辛巳(17)
  const pillarName = p => STEMS_KO[p.stem] + BRANCHES_KO[p.branch];
  const pillarHanja = p => STEMS[p.stem] + BRANCHES[p.branch];

  function tenGod(dayStem, otherStem) {
    const rel = mod(STEM_EL[otherStem] - STEM_EL[dayStem], 5);
    const same = (dayStem % 2) === (otherStem % 2);
    return TEN_GODS[rel][same ? 0 : 1];
  }
  const tenGodOfBranch = (dayStem, branch) => tenGod(dayStem, MAIN_HIDDEN[branch]);
  function stageOf(dayStem, branch) {
    const s = STAGE_START[dayStem];
    return STAGES[dayStem % 2 === 0 ? mod(branch - s, 12) : mod(s - branch, 12)];
  }

  // ---------- 핵심 계산 ----------
  // input: { calendar:'solar'|'lunar', year, month, day, isLeap, hour, minute (null이면 시간 모름), gender:'M'|'F', longitude, correct:boolean }
  function calculate(input) {
    let { year, month, day } = input;
    if (input.calendar === 'lunar') {
      const s = lunarToSolar(year, month, day, input.isLeap);
      if (!s) throw new Error(year >= 2049 ? '음력 2049년 늦은 달은 계산 범위(양력 2049년까지)를 벗어나요.' : '존재하지 않는 음력 날짜예요. 윤달 여부와 날짜를 확인해 주세요.');
      ({ y: year, m: month, d: day } = s);
    }
    if (!dayNumber(year, month, day) && dayNumber(year, month, day) !== 0) throw new Error('날짜를 확인해 주세요.');
    const check = fromDayNumber(dayNumber(year, month, day));
    if (check.m !== month || check.d !== day) throw new Error('존재하지 않는 날짜예요.');
    if (year < 1900 || year > 2049) throw new Error('1900년부터 2049년 사이만 계산할 수 있어요.');

    const timeKnown = input.hour !== null && input.hour !== undefined && input.hour !== '';
    const hh = timeKnown ? +input.hour : 12;
    const mi = timeKnown ? +(input.minute || 0) : 0;
    const longitude = input.longitude || 127.0;
    let { base, dst } = koreaOffsetMinutes(year, month, day, hh, mi);
    // 1908년 4월 이전에는 표준시가 없고 각 지방의 평균태양시를 썼음
    if (year * 10000 + month * 100 + day < 19080401) base = Math.round(longitude * 4);
    const clockMs = Date.UTC(year, month - 1, day, hh, mi);
    const utcMs = clockMs - (base + dst) * 60000;
    // 사주에 쓰는 현지 시각: 보정 시 출생지 평균태양시, 아니면 시계 시각
    const localMs = input.correct === false ? clockMs : utcMs + longitude * 4 * 60000;
    const local = new Date(localMs);
    const lHour = local.getUTCHours(), lMin = local.getUTCMinutes();

    // 년주·월주: 태양 황경 기준 (입춘, 각 달의 절)
    const lon = sunLongitude(utcMs);
    const monthIdx = Math.floor(mod(lon - 315, 360) / 30); // 0 = 寅월
    const civilYear = new Date(utcMs + 540 * 60000).getUTCFullYear();
    const civilMonth = new Date(utcMs + 540 * 60000).getUTCMonth() + 1;
    const sajuYear = (civilMonth <= 2 && monthIdx >= 10) ? civilYear - 1 : civilYear;
    const yearP = ganzhi(sajuYear - 4);
    const monthStem = mod((yearP.stem % 5) * 2 + 2 + monthIdx, 10);
    const monthP = pillarFrom(monthStem, mod(2 + monthIdx, 12));

    // 일주: 현지 시각 기준, 23시(자시)부터 다음 날
    let dn = Math.floor(localMs / DAY_MS);
    if (timeKnown && lHour >= 23) dn += 1;
    const dayP = dayPillarOf(dn);

    let hourP = null;
    if (timeKnown) {
      const hb = Math.floor(mod(lHour * 60 + lMin + 60, 1440) / 120);
      hourP = pillarFrom(mod((dayP.stem % 5) * 2 + hb, 10), hb);
    }

    const pillars = { year: yearP, month: monthP, day: dayP, hour: hourP };
    const ds = dayP.stem;

    // 오행 분포 (천간·지지 각 1)
    const counts = [0, 0, 0, 0, 0];
    const godCounts = {};
    const add = g => { godCounts[g] = (godCounts[g] || 0) + 1; };
    for (const key of ['year', 'month', 'day', 'hour']) {
      const p = pillars[key]; if (!p) continue;
      counts[STEM_EL[p.stem]]++; counts[BRANCH_EL[p.branch]]++;
      if (key !== 'day') add(tenGod(ds, p.stem));
      add(tenGodOfBranch(ds, p.branch));
    }

    // 신강·신약 (월지 2배 가중)
    let support = 0, total = 0;
    const weigh = (el, w) => { total += w; const rel = mod(el - STEM_EL[ds], 5); if (rel === 0 || rel === 4) support += w; };
    for (const key of ['year', 'month', 'day', 'hour']) {
      const p = pillars[key]; if (!p) continue;
      if (key !== 'day') weigh(STEM_EL[p.stem], 1);
      weigh(BRANCH_EL[p.branch], key === 'month' ? 2 : 1);
    }
    const ratio = support / total;
    const strength = ratio >= 0.55 ? '신강' : ratio <= 0.38 ? '신약' : '중화';

    // 보완 오행: 신강이면 설기·극하는 쪽, 신약이면 돕는 쪽 중 가장 적은 오행
    const helpRel = strength === '신약' ? [4, 0] : strength === '신강' ? [1, 2, 3] : [0, 1, 2, 3, 4];
    const candidates = helpRel.map(r => mod(STEM_EL[ds] + r, 5));
    const luckyEl = candidates.reduce((a, b) => counts[b] < counts[a] ? b : a, candidates[0]);

    // 대운
    const forward = (yearP.stem % 2 === 0) === (input.gender === 'M');
    const jeol = adjacentJeol(utcMs, forward);
    const days = Math.abs(jeol.ms - utcMs) / DAY_MS;
    const startYears = Math.floor(days / 3);
    const startMonths = Math.round((days / 3 - startYears) * 12);
    let startAge = Math.max(1, startYears + (startMonths >= 6 ? 1 : 0));
    const daewoon = [];
    for (let i = 1; i <= 10; i++) {
      const p = ganzhi(monthP.idx + (forward ? i : -i));
      const age = startAge + (i - 1) * 10;
      daewoon.push({ ...p, age, fromYear: year + age - 1, stemGod: tenGod(ds, p.stem), branchGod: tenGodOfBranch(ds, p.branch) });
    }

    const lunar = solarToLunar(year, month, day);
    return {
      solar: { y: year, m: month, d: day },
      lunar,
      timeKnown,
      clock: { h: hh, m: mi },
      correctedTime: { h: lHour, m: lMin },
      offset: { base, dst },
      pillars,
      sajuYear,
      animal: ANIMALS[yearP.branch],
      counts,
      godCounts,
      strength,
      supportRatio: ratio,
      luckyEl,
      daewoon: { forward, startAge, startYears, startMonths, jeolName: jeol.name, list: daewoon },
      details: ['hour', 'day', 'month', 'year'].map(key => {
        const p = pillars[key];
        if (!p) return { key, empty: true };
        return {
          key,
          stem: p.stem, branch: p.branch,
          stemGod: key === 'day' ? '일간' : tenGod(ds, p.stem),
          branchGod: tenGodOfBranch(ds, p.branch),
          hidden: HIDDEN[p.branch],
          stage: stageOf(ds, p.branch)
        };
      })
    };
  }

  // 특정 날짜(양력)의 일진, 특정 해의 세운
  function dayPillarForDate(y, m, d) { return dayPillarOf(dayNumber(y, m, d)); }
  function yearPillarFor(y) { return ganzhi(y - 4); }

  // 지지 관계: 충, 육합
  function branchRelation(a, b) {
    if (mod(a - b, 12) === 6) return '충';
    if (mod(a + b, 12) === 1) return '합';
    return null;
  }

  root.Saju = {
    STEMS, STEMS_KO, BRANCHES, BRANCHES_KO, ELEMENTS, ELEMENTS_HANJA, STEM_EL, BRANCH_EL, ANIMALS,
    calculate, lunarToSolar, solarToLunar, leapMonthOf, lunarMonthLength,
    dayPillarForDate, yearPillarFor, pillarName, pillarHanja, tenGod, tenGodOfBranch, stageOf, branchRelation,
    sunLongitude, findLongitudeTime, koreaOffsetMinutes, ganzhi
  };
})(typeof window !== 'undefined' ? window : globalThis);
