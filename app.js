// 사주노트 화면 동작
(function () {
  'use strict';
  const S = window.Saju, T = window.SajuTexts, F = window.SajuFortune, X = window.SajuExtra, TAROT = window.SajuTarot, X2 = window.SajuExtra2;
  const $ = id => document.getElementById(id);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad = n => String(n).padStart(2, '0');
  const starStr = n => '★'.repeat(n) + '☆'.repeat(5 - n);
  const todayKey = (d = new Date()) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  const HOUR_LABEL = ['자', '축', '축', '인', '인', '묘', '묘', '진', '진', '사', '사', '오', '오', '미', '미', '신', '신', '유', '유', '술', '술', '해', '해', '자'];
  const REGIONS = window.SajuRegions;

  function resolveCity(name) {
    const key = (REGIONS.some(([sd, list]) => list.some(([c]) => name === sd + ' ' + c)) ? name : window.SajuRegionLegacy[name]) || '서울 서울';
    for (const [sd, list] of REGIONS) for (const [c, lon] of list) if (key === sd + ' ' + c) return [sd, c, lon];
    return ['서울', '서울', 126.98];
  }
  function cityLabel(name) { const [sd, c] = resolveCity(name); return sd === c ? sd : (sd === '해외·모름' ? c : sd + ' ' + c); }

  // ---------- 토스트 ----------
  let toastTimer;
  function toast(msg) {
    const el = $('toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2300);
  }
  window.toast = toast;

  // ---------- 저장소: 로그인 전에는 이 폰, 로그인 후에는 Firebase ----------
  const LOCAL_KEY = 'saju_profiles_v1', MAIN_KEY = 'saju_main_id';
  const Store = {
    cloudProfiles: null, user: null, cloudError: '',
    local() { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); } catch (e) { return []; } },
    setLocal(list) { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(list)); } catch (e) {} },
    list() {
      const l = (this.user && this.cloudProfiles) ? this.cloudProfiles : this.local();
      return l.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    },
    get(id) { return this.list().find(p => p.id === id); },
    async save(p) {
      if (this.user && this.cloudProfiles && window.SajuCloud) {
        try { await window.SajuCloud.save(p); return; } catch (e) { console.warn(e); toast('클라우드 저장에 실패해 이 폰에 저장했어요.'); }
      }
      const l = this.local().filter(x => x.id !== p.id); l.push(p); this.setLocal(l);
    },
    async remove(id) {
      if (this.user && window.SajuCloud) { try { await window.SajuCloud.remove(id); } catch (e) { console.warn(e); } }
      this.setLocal(this.local().filter(x => x.id !== id));
      if (this.mainId() === id) try { localStorage.removeItem(MAIN_KEY); } catch (e) {}
    },
    mainId() { try { return localStorage.getItem(MAIN_KEY); } catch (e) { return null; } },
    setMain(id) { try { localStorage.setItem(MAIN_KEY, id); } catch (e) {} },
    main() { const list = this.list(); return list.find(p => p.id === this.mainId()) || list[list.length - 1] || null; }
  };
  window.SajuStore = Store;

  window.onCloudChange = function (state) {
    Store.user = state.user; Store.cloudProfiles = state.profiles; Store.cloudError = state.error || '';
    $('header-user').textContent = state.user ? (state.user.email.split('@')[0] + ' 님') : '로그인';
    rerender();
  };

  // ---------- 계산 ----------
  function calcProfile(p) {
    return S.calculate({
      calendar: p.calendar === 'solar' ? 'solar' : 'lunar', isLeap: p.calendar === 'leap',
      year: +p.year, month: +p.month, day: +p.day,
      hour: p.hour === '' || p.hour === null || p.hour === undefined ? null : +p.hour,
      minute: +(p.minute || 0), gender: p.gender, longitude: resolveCity(p.city)[2], correct: p.correct !== false
    });
  }
  const cache = new Map();
  function calc(p) {
    const key = JSON.stringify([p.calendar, p.year, p.month, p.day, p.hour, p.minute, p.gender, p.city, p.correct]);
    if (!cache.has(key)) cache.set(key, calcProfile(p));
    return cache.get(key);
  }
  function birthText(p) {
    const cal = p.calendar === 'solar' ? '양력' : p.calendar === 'leap' ? '음력(윤)' : '음력';
    const time = (p.hour === '' || p.hour == null) ? '시간 모름' : `${pad(p.hour)}:${pad(p.minute || 0)}`;
    return `${cal} ${p.year}.${p.month}.${p.day} ${time}`;
  }
  function charBox(type, idx) {
    const el = type === 'stem' ? S.STEM_EL[idx] : S.BRANCH_EL[idx];
    const hanja = type === 'stem' ? S.STEMS[idx] : S.BRANCHES[idx];
    const ko = type === 'stem' ? S.STEMS_KO[idx] : S.BRANCHES_KO[idx];
    return `<div class="pchar el-${el}">${hanja}<small>${ko}·${S.ELEMENTS[el]}</small></div>`;
  }
  const miniPillars = r => ['hour', 'day', 'month', 'year'].map(k => r.pillars[k]
    ? `<div>${charBox('stem', r.pillars[k].stem)}${charBox('branch', r.pillars[k].branch)}</div>`
    : `<div><div class="pchar empty">?</div><div class="pchar empty">?</div></div>`).join('');

  // ---------- 화면 전환 ----------
  let currentView = 'home', currentResultId = null, draftProfile = null;
  window.switchView = function (name) {
    currentView = name;
    document.querySelectorAll('.page-view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
    const tab = (name === 'result' || name === 'input') ? 'saju' : ['newyear', 'tti', 'dream'].includes(name) ? 'home' : name;
    document.querySelectorAll('.bottom-nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    if (name === 'home') renderHome();
    if (name === 'saju') renderList();
    if (name === 'compat') renderCompat();
    if (name === 'tarot') renderTarot();
    if (name === 'my') renderMy();
    if (name === 'newyear') renderNewYear();
    if (name === 'tti') renderTti();
    if (name === 'dream') renderDream();
    window.scrollTo(0, 0);
  };
  function rerender() {
    if (currentView === 'home') renderHome();
    if (currentView === 'saju') renderList();
    if (currentView === 'compat') renderCompat();
    if (currentView === 'my') renderMy();
    if (currentView === 'newyear') renderNewYear();
    if (currentView === 'result' && currentResultId) { const p = Store.get(currentResultId); if (p) renderResult(p, true); }
  }
  const needProfile = (msg) => `<div class="card empty-state">${moonArt()}<h2 style="justify-content:center">${msg}</h2><p class="muted">생년월일시를 입력하면 사주 풀이와 함께<br>오늘의 운세, 궁합을 볼 수 있어요.</p><button class="btn" style="margin-top:12px" onclick="openNewForm()">사주 입력하기</button></div>`;
  function moonArt() {
    return `<svg class="moon-art" viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id="mg" cx=".4" cy=".35"><stop offset="0" stop-color="#fff6d6"/><stop offset=".6" stop-color="#e9c46a"/><stop offset="1" stop-color="#b8862f"/></radialGradient></defs><circle cx="60" cy="60" r="56" fill="rgba(233,196,106,.08)"/><path d="M74 18a42 42 0 1 0 28 72A36 36 0 0 1 74 18z" fill="url(#mg)"/><circle cx="96" cy="26" r="2.4" fill="#fff"/><circle cx="104" cy="44" r="1.4" fill="#fff"/><circle cx="22" cy="30" r="1.6" fill="#fff"/></svg>`;
  }

  // ---------- 입력 폼 ----------
  function fillOptions(sel, items, value) {
    sel.innerHTML = items.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
    if (value !== undefined && [...sel.options].some(o => o.value === String(value))) sel.value = String(value);
  }
  function setupForm() {
    const years = []; for (let y = 2049; y >= 1900; y--) years.push([y, y + '년']);
    fillOptions($('f-year'), years, 1990);
    fillOptions($('f-month'), Array.from({ length: 12 }, (_, i) => [i + 1, (i + 1) + '월']), 1);
    const hours = [['', '시간 모름']];
    for (let h = 0; h < 24; h++) hours.push([h, `${pad(h)}시 (${HOUR_LABEL[h]}시 무렵)`]);
    fillOptions($('f-hour'), hours, '');
    fillOptions($('f-minute'), Array.from({ length: 60 }, (_, i) => [i, pad(i) + '분']), 0);
    fillOptions($('f-sido'), REGIONS.map(([sd]) => [sd, sd]), '서울');
    $('f-sido').addEventListener('change', () => fillCities());
    fillCities();
    ['f-year', 'f-month'].forEach(id => $(id).addEventListener('change', updateDays));
    document.querySelectorAll('input[name=cal]').forEach(r => r.addEventListener('change', updateDays));
    $('f-day').addEventListener('change', updateHint);
    $('f-hour').addEventListener('change', () => { $('f-minute').disabled = $('f-hour').value === ''; });
    $('f-minute').disabled = true;
    updateDays();
    $('saju-form').addEventListener('submit', onSubmit);
  }
  function fillCities(value) {
    const list = (REGIONS.find(([sd]) => sd === $('f-sido').value) || REGIONS[0])[1];
    fillOptions($('f-city'), list.map(([c]) => [c, c]), value);
  }
  function setCity(name) { const [sd, c] = resolveCity(name); $('f-sido').value = sd; fillCities(c); }
  const calValue = () => document.querySelector('input[name=cal]:checked').value;
  function updateDays() {
    const y = +$('f-year').value, m = +$('f-month').value, cal = calValue();
    const max = cal === 'solar' ? new Date(y, m, 0).getDate() : (S.lunarMonthLength(y, m, cal === 'leap') || 30);
    const keep = Math.min(+$('f-day').value || 1, max);
    fillOptions($('f-day'), Array.from({ length: max }, (_, i) => [i + 1, (i + 1) + '일']), keep);
    updateHint();
  }
  function updateHint() {
    const y = +$('f-year').value, m = +$('f-month').value, d = +$('f-day').value, cal = calValue();
    const hint = $('f-date-hint');
    if (cal === 'solar') { const l = S.solarToLunar(y, m, d); hint.textContent = l ? `음력 ${l.y}년 ${l.isLeap ? '윤' : ''}${l.m}월 ${l.d}일` : ''; }
    else {
      const leap = S.leapMonthOf(y), s = S.lunarToSolar(y, m, d, cal === 'leap');
      if (cal === 'leap' && leap !== m) hint.textContent = leap ? `${y}년은 윤${leap}월만 있어요.` : `${y}년에는 윤달이 없어요.`;
      else hint.textContent = s ? `양력 ${s.y}년 ${s.m}월 ${s.d}일` : '';
    }
  }
  function setFormTitle(t, sub) { $('form-title').innerHTML = `${esc(t)}<small>${esc(sub)}</small>`; }
  window.openNewForm = function () {
    $('saju-form').reset(); $('f-id').value = '';
    setFormTitle('사주 입력', '생년월일시를 알려 주시면 사주팔자를 계산해요.');
    $('f-year').value = '1990'; $('f-month').value = '1'; setCity('서울 서울');
    $('f-hour').value = ''; $('f-minute').disabled = true;
    updateDays(); $('f-day').value = '1'; updateHint();
    $('f-error').textContent = '';
    switchView('input');
  };
  window.openEditForm = function (id) {
    const p = Store.get(id); if (!p) return;
    $('f-id').value = p.id; setFormTitle(p.name + ' 정보 수정', '바꾼 내용으로 사주를 다시 계산해요.');
    $('f-name').value = p.name;
    document.querySelector(`input[name=gender][value="${p.gender}"]`).checked = true;
    document.querySelector(`input[name=cal][value="${p.calendar}"]`).checked = true;
    $('f-year').value = p.year; $('f-month').value = p.month; updateDays(); $('f-day').value = p.day; updateHint();
    $('f-hour').value = p.hour === null || p.hour === undefined ? '' : p.hour;
    $('f-minute').value = p.minute || 0; $('f-minute').disabled = $('f-hour').value === '';
    setCity(p.city); $('f-correct').checked = p.correct !== false;
    $('f-error').textContent = '';
    switchView('input');
  };
  function onSubmit(e) {
    e.preventDefault();
    const p = {
      id: $('f-id').value || ('p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
      name: $('f-name').value.trim() || '이름 없음',
      gender: document.querySelector('input[name=gender]:checked').value,
      calendar: calValue(),
      year: +$('f-year').value, month: +$('f-month').value, day: +$('f-day').value,
      hour: $('f-hour').value === '' ? null : +$('f-hour').value,
      minute: $('f-hour').value === '' ? 0 : +$('f-minute').value,
      city: $('f-sido').value + ' ' + $('f-city').value,
      correct: $('f-correct').checked, createdAt: Date.now()
    };
    const existing = $('f-id').value ? Store.get($('f-id').value) : null;
    if (existing) p.createdAt = existing.createdAt || p.createdAt;
    try { calcProfile(p); } catch (err) { $('f-error').textContent = err.message; return; }
    if (existing) Store.save(p).then(() => { toast('수정했어요.'); renderResult(p, true); switchView('result'); });
    else { draftProfile = p; renderResult(p, false); switchView('result'); }
  }

  // ---------- 결과 화면 ----------
  const areaState = { profile: null, tab: 'work', year: new Date().getFullYear(), scrollTo: null };
  const monthState = { year: new Date().getFullYear() };
  let dwSelected = null;

  function currentDaewoon(r) {
    const age = new Date().getFullYear() - r.solar.y + 1;
    let cur = null; for (const d of r.daewoon.list) if (age >= d.age) cur = d;
    return { age, cur };
  }
  function yearCard(year, r) {
    const yp = S.yearPillarFor(year);
    const god = S.tenGod(r.pillars.day.stem, yp.stem), bgod = S.tenGodOfBranch(r.pillars.day.stem, yp.branch);
    const rel = S.branchRelation(yp.branch, r.pillars.day.branch);
    const relText = rel === '충' ? ' 일지와 충이 있어 이사·이직·관계 변화 등 움직임이 많을 수 있어요.' : rel === '합' ? ' 일지와 합이 들어 좋은 인연이나 협력이 생기기 쉬워요.' : '';
    return `<h3>${year}년 ${S.pillarName(yp)}(${S.pillarHanja(yp)})년 · ${S.ANIMALS[yp.branch]}띠 해 <span class="pill">${god}</span><span class="pill">${bgod}</span></h3><p>${T.yearly[god]}${relText}</p>`;
  }

  function renderResult(p, saved) {
    currentResultId = saved ? p.id : null;
    let r;
    try { r = calc(p); } catch (e) { $('view-result').innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p></div>`; return; }
    const ds = r.pillars.day.stem, dm = T.dayMaster[ds];
    const labels = { hour: '시주', day: '일주', month: '월주', year: '년주' };
    const cols = r.details.map(d => d.empty
      ? `<div class="pcol"><div class="plabel">${labels[d.key]}</div><div class="pgod">&nbsp;</div><div class="pchar empty">?</div><div class="pchar empty">?</div><div class="pgod">시간 모름</div></div>`
      : `<div class="pcol ${d.key === 'day' ? 'me' : ''}"><div class="plabel">${labels[d.key]}</div><div class="pgod">${d.stemGod}</div>${charBox('stem', d.stem)}${charBox('branch', d.branch)}<div class="pgod">${d.branchGod}</div><div class="phidden">${d.hidden.map(h => S.STEMS[h]).join(' ')}</div><div class="pstage">${d.stage}</div></div>`).join('');

    const max = Math.max(...r.counts, 1);
    const bars = r.counts.map((c, i) => `<div class="el-bar"><span class="t-${i}"><b>${S.ELEMENTS_HANJA[i]}</b> ${S.ELEMENTS[i]}</span><div class="el-track"><div class="el-fill el-${i}" style="width:${c / max * 100}%"></div></div><b>${c}</b></div>`).join('');
    const elNotes = [];
    r.counts.forEach((c, i) => { if (c >= 3) elNotes.push(T.elementExcess[i]); if (c === 0) elNotes.push(T.elementLack[i]); });
    if (!elNotes.length) elNotes.push('다섯 가지 기운이 고르게 퍼져 있어 어느 한쪽으로 치우치지 않는 편이에요.');
    const godsSorted = Object.entries(r.godCounts).sort((a, b) => b[1] - a[1]);
    const lk = T.lucky[r.luckyEl];
    const lunarText = r.lunar ? `음력 ${r.lunar.y}.${r.lunar.isLeap ? '윤' : ''}${r.lunar.m}.${r.lunar.d}` : '';
    const timeNote = !r.timeKnown ? '시간 모름 (시주 제외)' :
      (p.correct !== false ? `${pad(r.clock.h)}:${pad(r.clock.m)} → 보정 ${pad(r.correctedTime.h)}:${pad(r.correctedTime.m)}${r.offset.dst ? ' (서머타임 반영)' : ''}` : `${pad(r.clock.h)}:${pad(r.clock.m)} (보정 안 함)`);
    const { age, cur } = currentDaewoon(r);
    if (!dwSelected || dwSelected.pid !== p.id) dwSelected = { pid: p.id, age: cur ? cur.age : r.daewoon.list[0].age };
    const ij = X.ilju(r), ss = X.sinsal(r);
    const thisYear = new Date().getFullYear(), showNext = new Date().getMonth() >= 10;

    $('view-result').innerHTML = `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <h2 style="margin:0">${esc(p.name)}님의 사주</h2>
          <button class="btn sm ghost" onclick="${saved ? `openEditForm('${p.id}')` : `switchView('input')`}">${saved ? '수정' : '다시 입력'}</button>
        </div>
        <dl class="info-grid">
          <dt>생년월일</dt><dd>양력 ${r.solar.y}.${r.solar.m}.${r.solar.d} · ${lunarText}</dd>
          <dt>태어난 시간</dt><dd>${timeNote}</dd>
          <dt>태어난 곳</dt><dd>${esc(cityLabel(p.city))}</dd>
          <dt>띠 · 별자리</dt><dd>${S.pillarName(r.pillars.year)}년 ${r.animal}띠 · ${X.zodiac(r.solar.m, r.solar.d)} · ${p.gender === 'M' ? '남성' : '여성'}</dd>
        </dl>
        <div class="pillar-table">${cols}</div>
        <p class="muted small" style="margin-top:10px">위: 천간 · 아래: 지지 · 작은 글씨: 십성, 지장간, 12운성. 금색 테두리가 <b style="color:var(--gold)">나(일간)</b>예요.</p>
        <div class="row" style="margin-top:12px">
          ${saved ? '' : `<button class="btn" onclick="saveDraft()">저장하기</button>`}
          <button class="btn ${saved ? '' : 'line'}" onclick="shareSaju()">이미지로 공유</button>
        </div>
      </div>

      <div class="card">
        <h2>타고난 성격<span class="hz">${dm.title}</span></h2>
        <p>${dm.body}</p>
        <div class="kv"><b>강점</b><span>${dm.good}</span><b>조심할 점</b><span>${dm.care}</span></div>
        <h3 style="font-family:var(--serif);color:var(--gold2)">${ij.name}</h3>
        <p>${ij.scene} ${ij.harmony}</p>
        <p>${ij.stageText}</p>
        <p>배우자 자리이기도 한 일지에는 <b>${ij.god}</b>의 기운이 있어요. ${ij.godText}</p>
      </div>

      <div class="card" id="areas-card"><h2>분야별 운세</h2><div id="areas"></div></div>

      <div class="card">
        <h2>신살<span class="hz">사주에 깃든 특별한 별</span></h2>
        ${ss.length ? `<div class="ss-list">${ss.map(s => `<div class="ss"><b>${s.name}</b><em>${s.where}</em><p>${s.text}</p></div>`).join('')}</div>` : '<p>눈에 띄는 신살이 없는 담백한 사주예요. 특별한 굴곡 없이 내 노력만큼 결과가 나오는 편이에요.</p>'}
      </div>

      <div class="card">
        <h2>오행 분포</h2>
        <div class="el-bars">${bars}</div>
        ${elNotes.map(t => `<p>${t}</p>`).join('')}
      </div>

      <div class="card">
        <h2>사주의 힘<span class="hz">${r.strength}</span></h2>
        <p>${T.strength[r.strength]}</p>
        <h3>나에게 힘이 되는 기운 · <span class="t-${r.luckyEl}">${S.ELEMENTS[r.luckyEl]}(${S.ELEMENTS_HANJA[r.luckyEl]})</span></h3>
        <div class="kv"><b>행운의 색</b><span>${lk.color}</span><b>좋은 방향</b><span>${lk.direction}</span><b>행운 숫자</b><span>${lk.numbers}</span><b>음식</b><span>${lk.taste}</span><b>추천 활동</b><span>${lk.action}</span></div>
        <p class="muted small" style="margin-top:10px">사주의 강약과 부족한 오행으로 간단히 고른 기운이에요. 정밀한 용신 판단과는 다를 수 있어요.</p>
      </div>

      <div class="card">
        <h2>내 안의 두드러진 기운</h2>
        ${godsSorted.slice(0, 2).map(([g]) => `<h3>${g} <span class="muted small">· ${T.tenGod[g].short}</span></h3><p>${T.tenGod[g].body} <span class="muted">${T.tenGod[g].care}</span></p>`).join('')}
        <div style="margin-top:10px">${godsSorted.map(([g, c]) => `<span class="pill">${g} ${c}</span>`).join('')}</div>
      </div>

      <div class="card">
        <h2>대운<span class="hz">10년마다 바뀌는 큰 흐름</span></h2>
        <p class="muted small">${r.daewoon.forward ? '순행' : '역행'} · ${r.daewoon.startAge}세부터 시작 · 지금 한국 나이 ${age}세 · 카드를 누르면 풀이가 바뀌어요</p>
        <div class="dw-scroll">${r.daewoon.list.map(d => `<button class="dw ${cur && cur.age === d.age ? 'now' : ''} ${dwSelected.age === d.age ? 'sel' : ''}" onclick="selectDaewoon(${d.age})"><div class="age">${d.age}세~</div><div class="ch"><span class="t-${S.STEM_EL[d.stem]}">${S.STEMS[d.stem]}</span><span class="t-${S.BRANCH_EL[d.branch]}">${S.BRANCHES[d.branch]}</span></div><div class="gd">${d.stemGod}<br>${d.branchGod}</div></button>`).join('')}</div>
        <div class="detail-box" id="dw-detail"></div>
      </div>

      <div class="card"><h2>해마다의 운세</h2>${yearCard(thisYear, r)}${showNext ? yearCard(thisYear + 1, r) : ''}</div>

      <div class="card" id="month-card"><h2>월별 운세</h2><div id="months"></div></div>

      ${saved ? `<div class="row" style="margin-bottom:12px">
        <button class="btn line" onclick="setMainProfile('${p.id}')">${Store.mainId() === p.id ? '★ 대표 사주' : '☆ 대표로 설정'}</button>
        <button class="btn danger" onclick="deleteProfile('${p.id}')">삭제</button>
      </div>` : ''}
    `;
    areaState.profile = p;
    drawAreas(); drawDaewoon(); drawMonths();
    const now = $('view-result').querySelector('.dw.now');
    requestAnimationFrame(() => {
      if (now) now.parentElement.scrollLeft = Math.max(0, now.offsetLeft - now.parentElement.offsetLeft - 8);
      if (areaState.scrollTo) { const t = $(areaState.scrollTo); areaState.scrollTo = null; if (t) t.scrollIntoView({ block: 'start' }); }
    });
  }

  function drawAreas() {
    const p = areaState.profile, box = $('areas'); if (!p || !box) return;
    const thisYear = new Date().getFullYear(), showNext = new Date().getMonth() >= 10;
    if (!showNext) areaState.year = thisYear;
    const areas = F.analyze(calc(p), p.gender, areaState.year);
    const a = areas.find(x => x.key === areaState.tab) || areas[0];
    box.innerHTML = `
      ${showNext ? `<div class="tabs">${[thisYear, thisYear + 1].map(y => `<button class="tab ${y === areaState.year ? 'active' : ''}" onclick="setAreaYear(${y})">${y}년</button>`).join('')}</div>` : ''}
      <div class="tabs">${areas.map(x => `<button class="tab ${x.key === a.key ? 'active' : ''}" onclick="setAreaTab('${x.key}')">${x.icon} ${x.title.split('·')[0].replace('운', '')}</button>`).join('')}</div>
      <div class="area-head"><h3 style="margin:2px 0">${a.icon} ${a.title}</h3><span class="stars">${starStr(a.stars)}</span></div>
      <p class="muted small" style="margin:4px 0 6px">타고난 성향</p>
      ${a.nature.map(t => `<p>${t}</p>`).join('')}
      <div class="area-year"><b>${areaState.year}년 흐름</b><p style="margin:4px 0 0">${a.year}</p></div>
      ${a.note ? `<p class="muted small" style="margin-top:8px">${a.note}</p>` : ''}`;
  }
  window.setAreaTab = k => { areaState.tab = k; drawAreas(); };
  window.setAreaYear = y => { areaState.year = y; drawAreas(); };
  window.selectDaewoon = age => {
    dwSelected.age = age;
    document.querySelectorAll('.dw').forEach(b => b.classList.toggle('sel', b.querySelector('.age').textContent === age + '세~'));
    drawDaewoon();
  };
  function drawDaewoon() {
    const p = areaState.profile, box = $('dw-detail'); if (!p || !box) return;
    const r = calc(p), d = r.daewoon.list.find(x => x.age === dwSelected.age) || r.daewoon.list[0];
    box.innerHTML = `<p style="color:var(--gold2);font-weight:700">${T.daewoonShort[d.stemGod]}</p>` + X.daewoonDetail(r, d).map(t => `<p>${t}</p>`).join('');
  }
  function drawMonths() {
    const p = areaState.profile, box = $('months'); if (!p || !box) return;
    const r = calc(p), thisYear = new Date().getFullYear(), showNext = new Date().getMonth() >= 10;
    if (!showNext) monthState.year = thisYear;
    const nowM = new Date().getMonth() + 1, list = X.monthly(r, monthState.year);
    box.innerHTML = `
      ${showNext ? `<div class="tabs">${[thisYear, thisYear + 1].map(y => `<button class="tab ${y === monthState.year ? 'active' : ''}" onclick="setMonthYear(${y})">${y}년</button>`).join('')}</div>` : ''}
      <p class="muted small" style="margin-top:0">사주의 달은 절기로 바뀌어요. 각 달은 그달 초 절입일(4~8일 무렵)부터예요.</p>
      <div class="month-list">${list.map(m => `<div class="month ${monthState.year === thisYear && +m.label.replace('월', '') === nowM && !m.nextYear ? 'now' : ''}"><div class="m">${m.nextYear ? '다음해 ' : ''}${m.label}<small>${m.sub}</small></div><div class="t">${m.text}</div><span class="stars">${starStr(m.stars)}</span></div>`).join('')}</div>`;
  }
  window.setMonthYear = y => { monthState.year = y; drawMonths(); };
  window.openArea = function (id, key) {
    const p = Store.get(id); if (!p) return;
    areaState.tab = key; areaState.scrollTo = 'areas-card';
    switchView('result'); renderResult(p, true);
  };
  window.openMonths = function (id) {
    const p = Store.get(id); if (!p) return;
    areaState.scrollTo = 'month-card';
    switchView('result'); renderResult(p, true);
  };
  window.saveDraft = async function () {
    if (!draftProfile) return;
    const p = draftProfile; draftProfile = null;
    const first = Store.list().length === 0;
    await Store.save(p);
    if (first) Store.setMain(p.id);
    toast(Store.user ? '저장했어요. 다른 기기에서도 볼 수 있어요.' : '이 폰에 저장했어요.');
    renderResult(p, true);
  };
  window.showProfile = function (id) { const p = Store.get(id); if (!p) return; renderResult(p, true); switchView('result'); };
  window.setMainProfile = function (id) {
    Store.setMain(id); toast('대표 사주로 정했어요. 오늘 탭에 표시돼요.');
    rerender(); if (currentView === 'result') { const p = Store.get(id); if (p) renderResult(p, true); }
  };
  window.deleteProfile = async function (id) {
    const p = Store.get(id); if (!p) return;
    if (!confirm(`${p.name}님의 사주를 삭제할까요?`)) return;
    await Store.remove(id); toast('삭제했어요.'); switchView('saju');
  };

  // ---------- 오늘 ----------
  let dayOffset = 0;
  window.shiftDay = n => { dayOffset = n === 0 ? 0 : dayOffset + n; renderHome(); };
  window.pickMain = id => { Store.setMain(id); renderHome(); };
  function todayData(main) {
    const r = calc(main);
    const now = new Date(); now.setDate(now.getDate() + dayOffset);
    const y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
    const dp = S.dayPillarForDate(y, m, d), ds = r.pillars.day.stem;
    const god = S.tenGod(ds, dp.stem), info = T.daily[god];
    const rel = S.branchRelation(dp.branch, r.pillars.day.branch);
    let score = info.score + (rel === '합' ? 6 : rel === '충' ? -10 : 0);
    if (S.STEM_EL[dp.stem] === r.luckyEl || S.BRANCH_EL[dp.branch] === r.luckyEl) score += 5;
    score = Math.max(40, Math.min(98, score));
    const more = X.dailyMore(r, dp, god, dp.idx);
    return { r, now, y, m, d, dp, god, info, rel, score, more };
  }
  function renderHome() {
    const el = $('view-home');
    const list = Store.list(), main = Store.main();
    if (!main) {
      el.innerHTML = needProfile('내 사주를 먼저 입력해 주세요') + (Store.user ? '' : `<div class="card"><p class="muted small" style="margin:0">이미 저장한 사주가 있다면 <a href="#" onclick="switchView('my');return false">로그인</a>해서 불러오세요.</p></div>`) +
        `<div class="quick-grid"><button class="quick" onclick="switchView('tarot')"><div class="q-ic">🃏</div><b>오늘의 타로</b><span>사주 없이도 볼 수 있어요</span></button><button class="quick" onclick="switchView('tti')"><div class="q-ic">🐯</div><b>띠별 운세</b><span>오늘 내 띠의 운세</span></button><button class="quick" onclick="switchView('dream')"><div class="q-ic">💭</div><b>꿈해몽</b><span>어젯밤 꿈 찾아보기</span></button><button class="quick" onclick="openNewForm()"><div class="q-ic">✍️</div><b>사주 입력</b><span>1분이면 충분해요</span></button></div>`;
      return;
    }
    let t; try { t = todayData(main); } catch (e) { el.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p></div>`; return; }
    const { r, now, y, m, d, dp, god, info, rel, score, more } = t;
    const week = ['일', '월', '화', '수', '목', '금', '토'][now.getDay()];
    const dayLabel = dayOffset === 0 ? '오늘' : dayOffset === 1 ? '내일' : dayOffset === -1 ? '어제' : `${m}월 ${d}일`;
    const lk = T.lucky[r.luckyEl];
    const tarotToday = loadTarotToday();
    syncMainToSW(main);
    el.innerHTML = `
      <div class="today-hero">
        <div class="date-nav">
          <button onclick="shiftDay(-1)" aria-label="이전 날">‹</button>
          <span onclick="shiftDay(0)">${y}.${pad(m)}.${pad(d)} (${week})<br><b style="font-family:var(--serif);color:var(--gold2)">${S.pillarName(dp)}(${S.pillarHanja(dp)})일</b></span>
          <button onclick="shiftDay(1)" aria-label="다음 날">›</button>
        </div>
        <div class="who">${esc(main.name)}님의 ${dayLabel} 운세</div>
        <div class="ttl">${info.title}</div>
        <div class="score-row">
          <div class="ring" style="--p:${score}"><div>${score}</div></div>
          <div><div class="stars" style="font-size:18px">${starStr(Math.round(score / 20))}</div><div class="chip-row" style="margin-top:6px">${more.keywords.map(k => `<span class="chip gold">#${k}</span>`).join('')}</div></div>
        </div>
        <p style="margin-top:12px">${info.body}</p>
        ${rel ? `<p>${T.relation[rel]}</p>` : ''}
        <div class="chip-row"><span class="chip">오늘의 기운 · ${god}</span><span class="chip">행운의 색 · ${lk.color.split(' · ')[0]}</span><span class="chip">행운 아이템 · ${more.item}</span></div>
      </div>

      <div class="card">
        <h2>${dayLabel}의 조언<span class="hz"><button class="btn sm ghost" onclick="shareToday()">공유</button></span></h2>
        <div class="area-lines">
          <div class="area-line"><b>일</b><span>${more.work}</span></div>
          <div class="area-line"><b>돈</b><span>${more.money}</span></div>
          <div class="area-line"><b>사랑</b><span>${more.love}</span></div>
          ${more.goodHours.length ? `<div class="area-line"><b>좋은 때</b><span>${more.goodHours.join(', ')}</span></div>` : ''}
          ${more.badHours.length ? `<div class="area-line"><b>조심</b><span>${more.badHours.join(', ')}에는 서두르지 마세요.</span></div>` : ''}
          <div class="area-line"><b>숫자</b><span>${lk.numbers} · 방향 ${lk.direction}</span></div>
        </div>
      </div>

      <div class="quick-grid" style="margin-bottom:12px">
        <button class="quick" onclick="switchView('tarot')"><div class="q-ic">🃏</div><b>오늘의 타로</b><span>${tarotToday ? TAROT.CARDS[tarotToday.i].name + ' 카드를 뽑았어요' : '카드 한 장으로 보는 하루'}</span></button>
        <button class="quick" onclick="switchView('compat')"><div class="q-ic">💞</div><b>궁합 보기</b><span>저장한 사람끼리 비교</span></button>
        <button class="quick" onclick="switchView('newyear')"><div class="q-ic">🎊</div><b>신년운세</b><span>${new Date().getMonth() >= 10 ? new Date().getFullYear() + 1 : new Date().getFullYear()}년 한 해 흐름</span></button>
        <button class="quick" onclick="openMonths('${main.id}')"><div class="q-ic">🗓️</div><b>월별 운세</b><span>올해 12달 흐름</span></button>
        <button class="quick" onclick="switchView('tti')"><div class="q-ic">🐯</div><b>띠별 운세</b><span>오늘 12띠 운세</span></button>
        <button class="quick" onclick="switchView('dream')"><div class="q-ic">💭</div><b>꿈해몽</b><span>어젯밤 꿈 찾아보기</span></button>
      </div>

      <div class="card">
        <h2>${esc(main.name)}님 한눈에 보기</h2>
        <p style="margin:0 0 8px"><b style="color:var(--gold2)">${T.dayMaster[r.pillars.day.stem].title}</b> · ${r.strength} · ${r.animal}띠</p>
        <div style="display:flex;gap:6px;justify-content:center;margin:10px 0">${miniPillars(r)}</div>
        <p class="muted small" style="margin:12px 0 8px">${new Date().getFullYear()}년 분야별 운세</p>
        <div class="mini-areas">${F.analyze(r, main.gender, new Date().getFullYear()).map(a => `<button class="mini-area" onclick="openArea('${main.id}','${a.key}')">${a.icon} ${a.title.split('·')[0].replace('운', '')}<span class="stars">${starStr(a.stars)}</span></button>`).join('')}</div>
        <button class="btn block ghost" style="margin-top:12px" onclick="showProfile('${main.id}')">전체 사주 풀이 보기</button>
      </div>
      ${list.length > 1 ? `<div class="card"><h2>다른 사람 운세</h2><div>${list.map(p => `<button class="btn sm ${p.id === main.id ? '' : 'ghost'}" style="margin:0 6px 6px 0" onclick="pickMain('${p.id}')">${esc(p.name)}</button>`).join('')}</div></div>` : ''}
    `;
  }

  // ---------- 사주 목록 ----------
  function renderList() {
    const el = $('view-saju'), list = Store.list();
    const note = Store.user
      ? (Store.cloudError ? `<div class="sync-note warn">⚠️ ${esc(Store.cloudError)}</div>` : `<div class="sync-note">☁️ ${esc(Store.user.email)} 계정에 저장돼요. 다른 기기에서도 같은 목록이 보여요.</div>`)
      : `<div class="sync-note">📱 지금은 이 폰에만 저장돼요. <a href="#" onclick="switchView('my');return false">로그인</a>하면 계정에 보관돼요.</div>`;
    const head = `<h2 class="page-title">사주 목록<small>나와 소중한 사람들의 사주를 모아 보세요.</small></h2>`;
    if (!list.length) { el.innerHTML = head + `<div class="card">${note}<div class="empty-state">${moonArt()}<p class="muted">저장한 사주가 없어요.<br>가족, 친구의 사주도 저장해 두고 볼 수 있어요.</p><button class="btn" onclick="openNewForm()">사주 추가하기</button></div></div>`; return; }
    const mainId = (Store.main() || {}).id;
    el.innerHTML = head + `<div class="card">${note}
      <div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">저장한 사주 ${list.length}</h2><button class="btn sm" onclick="openNewForm()">+ 추가</button></div>
      <div style="margin-top:6px">${list.map(p => {
        let r = null; try { r = calc(p); } catch (e) {}
        const ds = r ? r.pillars.day.stem : 0;
        return `<div class="person" onclick="showProfile('${p.id}')">
          <div class="avatar el-${S.STEM_EL[ds]}">${r ? S.STEMS[ds] : '?'}</div>
          <div class="meta"><div class="nm">${esc(p.name)}</div><div class="sub">${birthText(p)}${r ? ' · ' + S.pillarName(r.pillars.day) + '일주 · ' + r.animal + '띠' : ''}</div></div>
          <button class="star-btn ${p.id === mainId ? 'on' : ''}" title="대표 사주" aria-label="대표 사주로 설정" onclick="event.stopPropagation();setMainProfile('${p.id}')">★</button>
        </div>`;
      }).join('')}</div>
      <p class="muted small" style="margin-bottom:0">★ 대표 사주는 '오늘' 탭에 운세가 표시돼요.</p></div>`;
  }

  // ---------- 궁합 ----------
  const compatState = { a: null, b: null, temp: null, last: null };
  const compatGet = id => id === '__temp' ? compatState.temp : Store.get(id);
  function compatForm() {
    const y = compatState.temp || { name: '', gender: 'M', calendar: 'solar', year: 1990, month: 1, day: 1, hour: null };
    const opt = (n, from, to, sel, suf) => { let h = ''; for (let i = from; i <= to; i++) h += `<option value="${i}" ${i === +sel ? 'selected' : ''}>${i}${suf}</option>`; return h; };
    let years = ''; for (let i = 2049; i >= 1900; i--) years += `<option value="${i}" ${i === +y.year ? 'selected' : ''}>${i}년</option>`;
    let hours = `<option value="">시간 모름</option>`; for (let i = 0; i < 24; i++) hours += `<option value="${i}" ${y.hour !== null && i === +y.hour ? 'selected' : ''}>${pad(i)}시</option>`;
    return `<div class="card"><h2>상대 직접 입력<span class="hz">저장되지 않아요</span></h2>
      <form onsubmit="submitCompatTemp(event)">
        <div class="field"><label class="lbl" for="c-name">이름</label><input type="text" id="c-name" maxlength="20" placeholder="예: 그 사람" value="${esc(y.name)}" /></div>
        <div class="field"><div class="seg"><label><input type="radio" name="c-gender" value="F" ${y.gender === 'F' ? 'checked' : ''} /><span>여성</span></label><label><input type="radio" name="c-gender" value="M" ${y.gender === 'M' ? 'checked' : ''} /><span>남성</span></label></div></div>
        <div class="field"><select class="sel" id="c-cal" aria-label="양력 음력"><option value="solar" ${y.calendar === 'solar' ? 'selected' : ''}>양력</option><option value="lunar" ${y.calendar === 'lunar' ? 'selected' : ''}>음력</option><option value="leap" ${y.calendar === 'leap' ? 'selected' : ''}>음력 윤달</option></select></div>
        <div class="field row"><select class="sel" id="c-year" aria-label="년">${years}</select><select class="sel" id="c-month" aria-label="월">${opt(0, 1, 12, y.month, '월')}</select><select class="sel" id="c-day" aria-label="일">${opt(0, 1, 31, y.day, '일')}</select></div>
        <div class="field"><select class="sel" id="c-hour" aria-label="태어난 시">${hours}</select></div>
        <button class="btn block" type="submit">궁합 보기</button>
        <p class="err" id="c-error"></p>
      </form></div>`;
  }
  window.submitCompatTemp = function (e) {
    e.preventDefault();
    const hv = $('c-hour').value;
    const p = { id: '__temp', name: $('c-name').value.trim() || '상대', gender: document.querySelector('input[name=c-gender]:checked').value, calendar: $('c-cal').value,
      year: +$('c-year').value, month: +$('c-month').value, day: +$('c-day').value, hour: hv === '' ? null : +hv, minute: 0, city: '서울 서울', correct: true };
    try { calcProfile(p); } catch (err) { $('c-error').textContent = err.message; return; }
    compatState.temp = p; compatState.b = '__temp';
    renderCompat();
  };
  function renderCompat() {
    const el = $('view-compat'), list = Store.list();
    const head = `<h2 class="page-title">궁합<small>두 사람의 일간, 일지, 띠, 오행으로 보는 인연</small></h2>`;
    if (!list.length) { el.innerHTML = head + needProfile('내 사주를 먼저 입력해 주세요'); return; }
    const ids = list.map(p => p.id);
    if (!ids.includes(compatState.a)) compatState.a = (Store.main() || list[0]).id;
    const validB = id => (id === '__temp' && compatState.temp) || id === '__new' || (ids.includes(id) && id !== compatState.a);
    if (!validB(compatState.b)) compatState.b = ids.find(i => i !== compatState.a) || '__new';
    const optsA = list.map(p => `<option value="${p.id}" ${p.id === compatState.a ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
    const optsB = list.filter(p => p.id !== compatState.a).map(p => `<option value="${p.id}" ${p.id === compatState.b ? 'selected' : ''}>${esc(p.name)}</option>`).join('')
      + (compatState.temp ? `<option value="__temp" ${compatState.b === '__temp' ? 'selected' : ''}>${esc(compatState.temp.name)} (직접 입력)</option>` : '')
      + `<option value="__new" ${compatState.b === '__new' ? 'selected' : ''}>+ 생일 직접 입력</option>`;
    const picker = `<div class="card"><div class="compat-pick">
        <select class="sel" aria-label="첫 번째 사람" onchange="setCompat('a', this.value)">${optsA}</select>
        <div class="heart">♥</div>
        <select class="sel" aria-label="두 번째 사람" onchange="setCompat('b', this.value)">${optsB}</select>
      </div>${compatState.b === '__temp' ? `<p style="text-align:right;margin:8px 0 0"><button class="btn sm ghost" onclick="setCompat('b','__new')">입력 내용 고치기</button></p>` : ''}</div>`;
    if (compatState.b === '__new') { el.innerHTML = head + picker + compatForm(); return; }
    const pa = compatGet(compatState.a), pb = compatGet(compatState.b);
    const ra = calc(pa), rb = calc(pb);
    const c = X.compat(ra, pa, rb, pb);
    el.innerHTML = head + picker + `
      <div class="card">
        <div class="duo">
          <div class="who2">${charBox('stem', ra.pillars.day.stem)}${esc(pa.name)}</div>
          <div class="compat-score"><div class="big">${c.score}</div><div class="lbl">${c.title}</div></div>
          <div class="who2">${charBox('stem', rb.pillars.day.stem)}${esc(pb.name)}</div>
        </div>
        <p style="text-align:center">${c.summary}</p>
        <button class="btn block ghost" style="margin-top:8px" onclick="shareCompat()">궁합 결과 공유</button>
      </div>
      ${c.parts.map(x => `<div class="card"><h2>${x.title}</h2><p>${x.text}</p></div>`).join('')}
      <div class="card"><h2>두 사람에게 드리는 조언</h2><p>${c.tip}</p></div>`;
    compatState.last = { c, pa, pb };
  }
  window.setCompat = (k, v) => {
    compatState[k] = v;
    if (k === 'a' && compatState.b === v) compatState.b = null;
    renderCompat();
  };

  // ---------- 타로 ----------
  const tarotState = { mode: 'today', deck: null, picks: [], topic: 'all', revealed: false };
  function loadTarotToday() { try { const v = JSON.parse(localStorage.getItem('saju_tarot_' + todayKey()) || 'null'); return v; } catch (e) { return null; } }
  function cardFace(card, reversed, size) {
    const c = TAROT.CARDS[card];
    return `<div class="flip ${size || ''} open ${reversed ? 'rev' : ''}"><div class="inner"><div class="face back"></div><div class="face front"><span class="tno">${c.no}</span><span class="tsym">${c.sym}</span><span class="tname">${c.name}</span><span class="ten">${c.en}${reversed ? ' · 역방향' : ''}</span></div></div></div>`;
  }
  function renderTarot() {
    const el = $('view-tarot');
    const head = `<h2 class="page-title">타로<small>마음을 가라앉히고 끌리는 카드를 골라 보세요.</small></h2>
      <div class="tabs"><button class="tab ${tarotState.mode === 'today' ? 'active' : ''}" onclick="setTarotMode('today')">오늘의 카드</button><button class="tab ${tarotState.mode === 'spread' ? 'active' : ''}" onclick="setTarotMode('spread')">과거·현재·미래 3장</button></div>`;
    if (tarotState.mode === 'today') {
      const saved = loadTarotToday();
      if (saved) {
        const c = TAROT.CARDS[saved.i];
        el.innerHTML = head + `<div class="card" style="text-align:center">
            <p class="muted small" style="margin-top:0">${new Date().getMonth() + 1}월 ${new Date().getDate()}일, 오늘의 카드</p>
            <div style="display:flex;justify-content:center;margin:8px 0 14px">${cardFace(saved.i, saved.reversed, 'big')}</div>
            <h2 style="justify-content:center;margin-bottom:4px">${c.name}${saved.reversed ? ' (역방향)' : ''}</h2>
            <p class="muted">${c.key}</p>
          </div>
          <div class="card">
            <h2>오늘의 메시지</h2><p>${saved.reversed ? c.rev : c.up}</p>
            <div class="area-lines" style="margin-top:10px">
              <div class="area-line"><b>사랑</b><span>${c.love}</span></div><div class="area-line"><b>일</b><span>${c.work}</span></div>
              <div class="area-line"><b>돈</b><span>${c.money}</span></div><div class="area-line"><b>조언</b><span>${c.advice}</span></div>
            </div>
            <div class="row" style="margin-top:14px"><button class="btn ghost" onclick="shareTarot()">카드 공유</button><button class="btn line" onclick="setTarotMode('spread')">3장 더 뽑기</button></div>
            <p class="muted small" style="margin-bottom:0">오늘의 카드는 하루에 한 번만 뽑을 수 있어요. 내일 다시 만나요.</p>
          </div>`;
        return;
      }
      if (!tarotState.deck) tarotState.deck = TAROT.shuffle().slice(0, 7);
      el.innerHTML = head + `<div class="card" style="text-align:center"><p>오늘 하루를 떠올리며<br>마음이 가는 카드 한 장을 눌러 주세요.</p>
        <div class="tarot-table">${tarotState.deck.map((c, k) => `<button class="flip" aria-label="${k + 1}번째 카드" onclick="pickToday(${k}, this)"><div class="inner"><div class="face back"></div><div class="face front"><span class="tno">${TAROT.CARDS[c.i].no}</span><span class="tsym">${TAROT.CARDS[c.i].sym}</span><span class="tname">${TAROT.CARDS[c.i].name}</span><span class="ten">${TAROT.CARDS[c.i].en}</span></div></div></button>`).join('')}</div></div>`;
      return;
    }
    // 3장 스프레드
    const topics = [['all', '전체 흐름'], ['love', '연애'], ['work', '일·진로'], ['money', '재물']];
    const slots = ['과거', '현재', '미래'];
    if (!tarotState.deck || tarotState.deck.length < 9) { tarotState.deck = TAROT.shuffle().slice(0, 9); tarotState.picks = []; }
    const picks = tarotState.picks;
    const done = picks.length === 3;
    el.innerHTML = head + `<div class="card">
        <div class="tabs">${topics.map(([k, t]) => `<button class="tab ${tarotState.topic === k ? 'active' : ''}" onclick="setTarotTopic('${k}')">${t}</button>`).join('')}</div>
        <div class="spread">${slots.map((s, k) => `<div><div class="slot-lbl">${s}</div>${picks[k] ? cardFace(picks[k].i, picks[k].reversed, 'mid') : `<div class="flip mid"><div class="inner"><div class="face back" style="opacity:.35"></div></div></div>`}</div>`).join('')}</div>
        ${done ? '' : `<p style="text-align:center;margin-top:14px">${['과거', '현재', '미래'][picks.length]}를 나타낼 카드를 골라 주세요 (${picks.length}/3)</p>
        <div class="tarot-table">${tarotState.deck.map((c, k) => picks.some(p => p.k === k) ? '' : `<button class="flip" aria-label="${k + 1}번째 카드" onclick="pickSpread(${k})"><div class="inner"><div class="face back"></div></div></button>`).join('')}</div>`}
      </div>
      ${done ? `<div class="card">${picks.map((p, k) => { const c = TAROT.CARDS[p.i]; const topicLine = tarotState.topic === 'all' ? c.advice : c[tarotState.topic]; return `<div class="reading" style="${k === 0 ? 'border:none;margin-top:0;padding-top:0' : ''}"><h3>${slots[k]} · ${c.name}${p.reversed ? ' (역방향)' : ''}</h3><p class="muted small" style="margin:0">${c.key}</p><p>${p.reversed ? c.rev : c.up}</p><p><b style="color:var(--gold2)">${topics.find(t => t[0] === tarotState.topic)[1]}</b> · ${topicLine}</p></div>`; }).join('')}
        <div class="reading"><h3>종합</h3><p>${spreadSummary(picks)}</p></div>
        <button class="btn block ghost" style="margin-top:10px" onclick="resetSpread()">다시 섞어서 뽑기</button></div>` : ''}`;
  }
  function spreadSummary(picks) {
    const c = picks.map(p => TAROT.CARDS[p.i]);
    const revCount = picks.filter(p => p.reversed).length;
    const tone = revCount === 0 ? '세 장 모두 정방향이라 흐름이 순조로워요.' : revCount === 3 ? '세 장 모두 역방향이라 지금은 멈춰서 점검할 때예요. 서두르지 않으면 흐름은 다시 돌아와요.' : '정방향과 역방향이 섞여 있어 좋은 흐름 속에 조심할 부분이 함께 있어요.';
    return `${c[0].name} 카드가 보여 주는 지난 시간을 지나, 지금은 ${c[1].name} 카드처럼 "${c[1].key.split(' · ')[0]}"의 시기를 지나고 있어요. 앞으로는 ${c[2].name} 카드가 말하는 "${c[2].key.split(' · ')[0]}"의 흐름이 기다려요. ${tone} 오늘의 실천: ${c[2].advice}.`;
  }
  window.setTarotMode = m => { tarotState.mode = m; tarotState.deck = null; tarotState.picks = []; renderTarot(); window.scrollTo(0, 0); };
  window.setTarotTopic = k => { tarotState.topic = k; renderTarot(); };
  window.resetSpread = () => { tarotState.deck = null; tarotState.picks = []; renderTarot(); };
  window.pickToday = function (k, btn) {
    const c = tarotState.deck[k];
    try { localStorage.setItem('saju_tarot_' + todayKey(), JSON.stringify({ i: c.i, reversed: c.reversed })); } catch (e) {}
    if (c.reversed) btn.classList.add('rev');
    btn.classList.add('open');
    document.querySelectorAll('#view-tarot .tarot-table .flip').forEach(b => { if (b !== btn) b.style.opacity = '.25'; b.disabled = true; });
    setTimeout(() => { tarotState.deck = null; renderTarot(); }, 1300);
  };
  window.pickSpread = function (k) {
    if (tarotState.picks.length >= 3) return;
    const c = tarotState.deck[k];
    tarotState.picks.push({ k, i: c.i, reversed: c.reversed });
    renderTarot();
  };

  // ---------- 공유 이미지 ----------
  let shareBlob = null;
  function wrapText(ctx, text, x, y, maxW, lh, maxLines) {
    const words = text.split(''); let line = '', lines = [];
    for (const ch of words) { const t = line + ch; if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = ch; } else line = t; }
    if (line) lines.push(line);
    if (maxLines && lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…'; }
    lines.forEach((l, i) => ctx.fillText(l, x, y + i * lh));
    return y + lines.length * lh;
  }
  async function makeCard(draw) {
    try { await document.fonts.ready; } catch (e) {}
    const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2a1763'); g.addColorStop(.55, '#140f33'); g.addColorStop(1, '#0d0a22');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    let s = 7; const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    for (let i = 0; i < 120; i++) { ctx.fillStyle = `rgba(255,255,255,${.2 + rnd() * .6})`; ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H, rnd() * 2.2 + .4, 0, 7); ctx.fill(); }
    const mg = ctx.createRadialGradient(880, 170, 10, 880, 170, 190); mg.addColorStop(0, 'rgba(255,246,214,.9)'); mg.addColorStop(.35, 'rgba(233,196,106,.55)'); mg.addColorStop(1, 'rgba(233,196,106,0)');
    ctx.fillStyle = mg; ctx.fillRect(600, 0, 480, 420);
    ctx.strokeStyle = 'rgba(233,196,106,.5)'; ctx.lineWidth = 3; ctx.strokeRect(40, 40, W - 80, H - 80);
    const serif = '"Gowun Batang", "Nanum Myeongjo", serif', sans = '-apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4dc9c'; ctx.font = `700 40px ${serif}`; ctx.fillText('☾ 사주노트', W / 2, 120);
    draw(ctx, { W, H, serif, sans, wrap: wrapText });
    ctx.fillStyle = 'rgba(244,220,156,.75)'; ctx.font = `28px ${sans}`; ctx.fillText('thdcnd3410-eng.github.io/saju-note', W / 2, H - 80);
    return new Promise(res => cv.toBlob(b => res(b), 'image/png'));
  }
  async function openShare(draw, title) {
    shareBlob = await makeCard(draw);
    shareBlob.title = title;
    $('share-img').src = URL.createObjectURL(shareBlob);
    $('share-modal').classList.add('show');
  }
  window.closeShare = () => $('share-modal').classList.remove('show');
  window.doShare = async function () {
    if (!shareBlob) return;
    const file = new File([shareBlob], 'saju-note.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: shareBlob.title || '사주노트' }); return; } catch (e) { if (e.name === 'AbortError') return; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(shareBlob); a.download = 'saju-note.png'; document.body.appendChild(a); a.click(); a.remove();
    toast('이미지를 저장했어요.');
  };
  const drawPillars = (ctx, r, y, o) => {
    const keys = ['hour', 'day', 'month', 'year'], size = 150, gap = 24, x0 = (o.W - (size * 4 + gap * 3)) / 2;
    const col = ['#1f8a55', '#d9454a', '#b7791f', '#6b7a90', '#2f5bd3'];
    keys.forEach((k, i) => {
      const p = r.pillars[k], x = x0 + i * (size + gap);
      [['stem', 0], ['branch', 1]].forEach(([t, row]) => {
        const yy = y + row * (size + 16);
        ctx.fillStyle = p ? col[t === 'stem' ? S.STEM_EL[p.stem] : S.BRANCH_EL[p.branch]] : 'rgba(255,255,255,.08)';
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, yy, size, size, 26) : ctx.rect(x, yy, size, size); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = `700 84px ${o.serif}`;
        ctx.fillText(p ? (t === 'stem' ? S.STEMS[p.stem] : S.BRANCHES[p.branch]) : '?', x + size / 2, yy + 104);
      });
      ctx.fillStyle = '#a8a1c6'; ctx.font = `28px ${o.sans}`; ctx.fillText({ hour: '시주', day: '일주', month: '월주', year: '년주' }[k], x + size / 2, y - 18);
    });
  };
  window.shareToday = function () {
    const main = Store.main(); if (!main) return;
    const t = todayData(main);
    openShare((ctx, o) => {
      ctx.fillStyle = '#cfc6ee'; ctx.font = `34px ${o.sans}`; ctx.fillText(`${t.y}.${pad(t.m)}.${pad(t.d)} · ${S.pillarName(t.dp)}일 · ${main.name}님`, o.W / 2, 250);
      ctx.fillStyle = '#fff8e6'; ctx.font = `700 76px ${o.serif}`; ctx.fillText(t.info.title, o.W / 2, 380);
      ctx.fillStyle = '#e9c46a'; ctx.font = `700 150px ${o.serif}`; ctx.fillText(String(t.score), o.W / 2, 580);
      ctx.font = `46px ${o.sans}`; ctx.fillText(starStr(Math.round(t.score / 20)), o.W / 2, 650);
      ctx.fillStyle = '#ece6fb'; ctx.font = `38px ${o.sans}`; o.wrap(ctx, t.info.body, o.W / 2, 760, 860, 60, 5);
      ctx.fillStyle = '#f4dc9c'; ctx.font = `700 38px ${o.sans}`; ctx.fillText(t.more.keywords.map(k => '#' + k).join('  '), o.W / 2, 1130);
    }, '오늘의 운세');
  };
  window.shareSaju = function () {
    const p = areaState.profile; if (!p) return;
    const r = calc(p), dm = T.dayMaster[r.pillars.day.stem];
    openShare((ctx, o) => {
      ctx.fillStyle = '#fff8e6'; ctx.font = `700 64px ${o.serif}`; ctx.fillText(`${p.name}님의 사주팔자`, o.W / 2, 260);
      drawPillars(ctx, r, 360, o);
      ctx.fillStyle = '#f4dc9c'; ctx.font = `700 50px ${o.serif}`; ctx.fillText(dm.title, o.W / 2, 800);
      ctx.fillStyle = '#ece6fb'; ctx.font = `36px ${o.sans}`; o.wrap(ctx, dm.body, o.W / 2, 880, 860, 58, 4);
      ctx.fillStyle = '#cfc6ee'; ctx.font = `34px ${o.sans}`; ctx.fillText(`${r.strength} · ${r.animal}띠 · 힘이 되는 기운 ${S.ELEMENTS[r.luckyEl]}(${S.ELEMENTS_HANJA[r.luckyEl]})`, o.W / 2, 1150);
    }, '나의 사주팔자');
  };
  window.shareCompat = function () {
    const l = compatState.last; if (!l) return;
    openShare((ctx, o) => {
      ctx.fillStyle = '#fff8e6'; ctx.font = `700 64px ${o.serif}`; ctx.fillText(`${l.pa.name} ♥ ${l.pb.name}`, o.W / 2, 300);
      ctx.fillStyle = '#e9c46a'; ctx.font = `700 210px ${o.serif}`; ctx.fillText(String(l.c.score), o.W / 2, 600);
      ctx.fillStyle = '#f0a6ca'; ctx.font = `700 64px ${o.serif}`; ctx.fillText(l.c.title, o.W / 2, 720);
      ctx.fillStyle = '#ece6fb'; ctx.font = `38px ${o.sans}`; o.wrap(ctx, l.c.summary + ' ' + l.c.tip, o.W / 2, 840, 860, 60, 6);
    }, '궁합 결과');
  };
  window.shareTarot = function () {
    const t = loadTarotToday(); if (!t) return;
    const c = TAROT.CARDS[t.i];
    openShare((ctx, o) => {
      ctx.fillStyle = '#cfc6ee'; ctx.font = `34px ${o.sans}`; ctx.fillText('오늘의 타로', o.W / 2, 230);
      const cw = 360, ch = 560, cx = (o.W - cw) / 2, cy = 280;
      const cg = ctx.createLinearGradient(0, cy, 0, cy + ch); cg.addColorStop(0, '#fbf3dc'); cg.addColorStop(1, '#ecd9a8');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(cx, cy, cw, ch, 28) : ctx.rect(cx, cy, cw, ch); ctx.fill();
      ctx.strokeStyle = '#c79a3e'; ctx.lineWidth = 6; ctx.stroke();
      ctx.fillStyle = '#8a6420'; ctx.font = `700 44px ${o.serif}`; ctx.fillText(c.no, o.W / 2, cy + 70);
      ctx.save(); ctx.translate(o.W / 2, cy + 300); if (t.reversed) ctx.rotate(Math.PI); ctx.font = `170px ${o.sans}`; ctx.fillText(c.sym, 0, 60); ctx.restore();
      ctx.fillStyle = '#2a1d4d'; ctx.font = `700 52px ${o.serif}`; ctx.fillText(c.name, o.W / 2, cy + ch - 60);
      ctx.fillStyle = '#f4dc9c'; ctx.font = `700 40px ${o.sans}`; ctx.fillText(c.key + (t.reversed ? ' · 역방향' : ''), o.W / 2, 940);
      ctx.fillStyle = '#ece6fb'; ctx.font = `36px ${o.sans}`; o.wrap(ctx, t.reversed ? c.rev : c.up, o.W / 2, 1020, 860, 58, 3);
    }, '오늘의 타로');
  };

  // ---------- 신년운세 ----------
  const nyState = { year: null, pid: null };
  function renderNewYear() {
    const el = $('view-newyear'), list = Store.list();
    const back = `<button class="back-link" onclick="switchView('home')">‹ 오늘로 돌아가기</button>`;
    if (!list.length) { el.innerHTML = back + needProfile('신년운세를 보려면 사주가 필요해요'); return; }
    const thisYear = new Date().getFullYear(), late = new Date().getMonth() >= 10;
    if (!nyState.year) nyState.year = late ? thisYear + 1 : thisYear;
    const p = (nyState.pid && Store.get(nyState.pid)) || Store.main();
    const r = calc(p), d = X2.newYear(r, nyState.year, p.gender);
    const years = late ? [thisYear, thisYear + 1] : [thisYear, thisYear + 1];
    el.innerHTML = back + `
      <h2 class="page-title">${d.year}년 신년운세<small>${esc(p.name)}님 · ${S.pillarName(d.yp)}(${S.pillarHanja(d.yp)})년 ${S.ANIMALS[d.yp.branch]}띠 해</small></h2>
      <div class="tabs">${years.map(y => `<button class="tab ${y === nyState.year ? 'active' : ''}" onclick="setNyYear(${y})">${y}년</button>`).join('')}${list.length > 1 ? list.map(x => `<button class="tab ${x.id === p.id ? 'active' : ''}" onclick="setNyPerson('${x.id}')">${esc(x.name)}</button>`).join('') : ''}</div>
      <div class="today-hero">
        <div class="who">${d.year}년 총운</div>
        <div class="ttl">${T.daewoonShort[d.god].replace('의 시기', '의 해')}</div>
        <div class="score-row">
          <div class="ring" style="--p:${d.score}"><div>${d.score}</div></div>
          <div><div class="stars" style="font-size:18px">${starStr(Math.round(d.score / 20))}</div><div class="chip-row" style="margin-top:6px">${d.keywords.map(k => `<span class="chip gold">#${k}</span>`).join('')}</div></div>
        </div>
        <p style="margin-top:12px">${d.advice}</p>
      </div>
      <div class="card"><h2>한 해의 흐름</h2>${d.overall.map(t => `<p>${t}</p>`).join('')}</div>
      <div class="card"><h2>계절별 운세</h2>${d.seasons.map(s => `<div class="season"><b>${s.name}<small>${s.range}</small></b><div><span class="stars" style="font-size:13px">${starStr(s.stars)}</span><p>${s.text}</p></div></div>`).join('')}</div>
      <div class="card"><h2>좋은 달 · 조심할 달</h2>
        <div class="kv"><b>좋은 달</b><span style="color:#86efac">${d.good.join(', ')}</span><b>조심할 달</b><span style="color:#fdba74">${d.bad.join(', ')}</span></div>
        <p class="muted small" style="margin-top:10px">좋은 달에는 중요한 시작·계약·고백을, 조심할 달에는 무리한 결정을 피하고 건강을 챙기세요.</p>
      </div>
      <div class="card"><h2>분야별 한 해</h2>${d.areas.map(a => `<div class="season"><b style="font-size:15px">${a.icon} ${a.title.split('·')[0]}<small>${starStr(a.stars)}</small></b><p>${a.year}</p></div>`).join('')}</div>
      <div class="card"><h2>올해의 행운</h2><div class="kv"><b>행운의 색</b><span>${d.lucky.color}</span><b>행운 숫자</b><span>${d.lucky.numbers}</span><b>좋은 방향</b><span>${d.lucky.direction}</span><b>추천 활동</b><span>${d.lucky.action}</span></div>
        <button class="btn block ghost" style="margin-top:14px" onclick="shareNewYear()">신년운세 공유</button></div>`;
    nyState.last = { d, p };
  }
  window.setNyYear = y => { nyState.year = y; renderNewYear(); };
  window.setNyPerson = id => { nyState.pid = id; renderNewYear(); };
  window.shareNewYear = function () {
    const l = nyState.last; if (!l) return;
    openShare((ctx, o) => {
      ctx.fillStyle = '#cfc6ee'; ctx.font = `34px ${o.sans}`; ctx.fillText(`${l.p.name}님의 ${l.d.year}년 신년운세`, o.W / 2, 250);
      ctx.fillStyle = '#fff8e6'; ctx.font = `700 70px ${o.serif}`; ctx.fillText(T.daewoonShort[l.d.god].replace('의 시기', '의 해'), o.W / 2, 380);
      ctx.fillStyle = '#e9c46a'; ctx.font = `700 150px ${o.serif}`; ctx.fillText(String(l.d.score), o.W / 2, 580);
      ctx.font = `46px ${o.sans}`; ctx.fillText(starStr(Math.round(l.d.score / 20)), o.W / 2, 650);
      ctx.fillStyle = '#ece6fb'; ctx.font = `38px ${o.sans}`; o.wrap(ctx, l.d.advice, o.W / 2, 760, 860, 60, 3);
      ctx.fillStyle = '#cfc6ee'; ctx.font = `34px ${o.sans}`; ctx.fillText(`좋은 달 ${l.d.good.join(', ')} · 행운 숫자 ${l.d.lucky.numbers}`, o.W / 2, 1000);
      ctx.fillStyle = '#f4dc9c'; ctx.font = `700 38px ${o.sans}`; ctx.fillText(l.d.keywords.map(k => '#' + k).join('  '), o.W / 2, 1130);
    }, '신년운세');
  };

  // ---------- 띠별 오늘의 운세 ----------
  const ANIMAL_EMOJI = ['🐭', '🐮', '🐯', '🐰', '🐲', '🐍', '🐴', '🐑', '🐵', '🐔', '🐶', '🐷'];
  let ttiOffset = 0;
  window.shiftTti = n => { ttiOffset = n === 0 ? 0 : ttiOffset + n; renderTti(); };
  function renderTti() {
    const el = $('view-tti');
    const now = new Date(); now.setDate(now.getDate() + ttiOffset);
    const y = now.getFullYear(), m = now.getMonth() + 1, d = now.getDate();
    const dp = S.dayPillarForDate(y, m, d);
    const main = Store.main();
    let mine = -1; try { if (main) mine = calc(main).pillars.year.branch; } catch (e) {}
    const list = X2.tti(y, m, d);
    if (mine >= 0) list.sort((a, b) => (b.b === mine) - (a.b === mine));
    const label = ttiOffset === 0 ? '오늘' : ttiOffset === 1 ? '내일' : ttiOffset === -1 ? '어제' : `${m}월 ${d}일`;
    el.innerHTML = `<button class="back-link" onclick="switchView('home')">‹ 오늘로 돌아가기</button>
      <h2 class="page-title">띠별 ${label}의 운세<small>${y}.${pad(m)}.${pad(d)} · ${S.pillarName(dp)}(${S.pillarHanja(dp)})일 · 일진과 띠의 어울림으로 봐요</small></h2>
      <div class="row" style="margin-bottom:12px"><button class="btn line sm" onclick="shiftTti(-1)">‹ 어제</button><button class="btn line sm" onclick="shiftTti(0)">오늘</button><button class="btn line sm" onclick="shiftTti(1)">내일 ›</button></div>
      <div class="tti-list">${list.map(t => `<div class="tti ${t.b === mine ? 'mine' : ''}">
        <div class="ani">${ANIMAL_EMOJI[t.b]}<small>${t.animal}띠</small></div>
        <div><div class="hd"><b>${t.animal}띠${t.b === mine ? ' <span class="pill gold">내 띠</span>' : ''}</b><span class="stars" style="font-size:13px">${starStr(t.stars)}</span></div>
        <div class="yrs">${t.years.map(v => v + '년생').join(' · ')}</div>
        <p>${t.text}</p><div class="yrs" style="margin-top:4px">행운의 색 · ${t.color}</div></div>
      </div>`).join('')}</div>`;
  }

  // ---------- 꿈해몽 ----------
  const dreamState = { q: '', cat: '전체' };
  function renderDream() {
    const el = $('view-dream');
    el.innerHTML = `<button class="back-link" onclick="switchView('home')">‹ 오늘로 돌아가기</button>
      <h2 class="page-title">꿈해몽<small>꿈에 나온 것을 검색해 보세요. 자주 꾸는 꿈 ${X2.dreamCount}가지를 담았어요.</small></h2>
      <div class="card">
        <input class="search" id="dream-q" type="search" placeholder="예: 돼지, 이빨, 물, 날다" value="${esc(dreamState.q)}" autocomplete="off" />
        <div class="tabs" style="margin:12px 0 0">${X2.DREAM_CATS.map(c => `<button class="tab ${c === dreamState.cat ? 'active' : ''}" onclick="setDreamCat('${c}')">${c}</button>`).join('')}</div>
      </div>
      <div class="card" id="dream-results"></div>`;
    $('dream-q').addEventListener('input', e => { dreamState.q = e.target.value; drawDreams(); });
    drawDreams();
  }
  function drawDreams() {
    const box = $('dream-results'); if (!box) return;
    const res = X2.searchDreams(dreamState.q, dreamState.cat);
    const luck = { 1: ['l1', '길몽'], 0: ['l0', '보통'], '-1': ['l-1', '주의'] };
    box.innerHTML = res.length ? res.map(d => `<div class="dream"><div class="hd"><b>${d.k}</b><span class="alt">${esc(d.alt)}</span><span class="luck ${luck[d.luck][0]}">${luck[d.luck][1]}</span></div><p>${d.text}</p></div>`).join('')
      : `<p class="muted" style="text-align:center">"${esc(dreamState.q)}"에 맞는 꿈을 찾지 못했어요.<br>비슷한 다른 낱말로 검색해 보세요.</p>`;
  }
  window.setDreamCat = c => { dreamState.cat = c; renderDream(); };

  // ---------- 매일 아침 운세 알림 ----------
  function syncMainToSW(main) {
    if (!('caches' in window) || !main) return;
    return caches.open('saju-data').then(c => c.put('./__main.json', new Response(JSON.stringify(main), { headers: { 'Content-Type': 'application/json' } }))).catch(() => {});
  }
  const notifyOn = () => { try { return localStorage.getItem('saju_notify') === '1'; } catch (e) { return false; } };
  function notifyCard() {
    const supported = 'Notification' in window && 'serviceWorker' in navigator;
    if (!supported) return `<div class="card"><h2>매일 아침 운세 알림</h2><p class="muted">이 브라우저는 알림을 지원하지 않아요. 홈 화면에 추가한 앱에서 다시 열어 보세요.</p></div>`;
    const perm = Notification.permission, on = notifyOn() && perm === 'granted';
    return `<div class="card"><h2>매일 아침 운세 알림<span class="hz">${on ? '켜짐' : '꺼짐'}</span></h2>
      <p class="small muted" style="margin-top:0">대표 사주의 오늘 운세를 하루 한 번 알림으로 보내 드려요.</p>
      <p class="small muted">· 안드로이드 크롬에서 홈 화면에 추가한 앱이면 자동으로 와요. 다만 보내는 시각은 폰이 배터리 상황을 보고 정해서 매일 조금씩 달라요.<br>· 아이폰은 웹앱의 자동 알림을 막고 있어서, 앱을 열 때 오늘 운세가 바로 보이는 방식으로 대신해요.</p>
      ${perm === 'denied' ? `<div class="sync-note warn">알림이 차단되어 있어요. 폰 설정 → 앱(또는 브라우저) → 알림에서 허용해 주세요.</div>` : ''}
      <div class="row" style="margin-top:8px">
        ${on ? `<button class="btn line" onclick="notifyOff()">알림 끄기</button>` : `<button class="btn" onclick="notifyOnClick()" ${perm === 'denied' ? 'disabled' : ''}>알림 켜기</button>`}
        <button class="btn ghost" onclick="notifyTest()" ${perm !== 'granted' ? 'disabled' : ''}>지금 한 번 받아 보기</button>
      </div>
      <p class="err" id="n-msg" style="color:var(--muted)"></p></div>`;
  }
  window.notifyOnClick = async function () {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { renderMy(); return; }
    try { localStorage.setItem('saju_notify', '1'); } catch (e) {}
    let msg = '알림을 켰어요.';
    try {
      const reg = await navigator.serviceWorker.ready;
      if ('periodicSync' in reg) {
        const st = await navigator.permissions.query({ name: 'periodic-background-sync' }).catch(() => ({ state: 'denied' }));
        if (st.state === 'granted') { await reg.periodicSync.register('daily-fortune', { minInterval: 12 * 60 * 60 * 1000 }); msg = '알림을 켰어요. 하루 한 번 운세가 도착해요.'; }
        else msg = '알림을 켰어요. 자동 알림은 홈 화면에 추가한 앱에서만 동작해요.';
      } else msg = '알림을 켰어요. 이 폰은 자동 알림을 지원하지 않아 앱을 열 때 운세를 보여 드려요.';
      await syncMainToSW(Store.main());
    } catch (e) { console.warn(e); }
    renderMy(); const m = $('n-msg'); if (m) m.textContent = msg;
  };
  window.notifyOff = async function () {
    try { localStorage.setItem('saju_notify', '0'); } catch (e) {}
    try { const reg = await navigator.serviceWorker.ready; if ('periodicSync' in reg) await reg.periodicSync.unregister('daily-fortune'); } catch (e) {}
    renderMy(); toast('알림을 껐어요.');
  };
  window.notifyTest = async function () {
    const main = Store.main();
    if (!main) { toast('대표 사주를 먼저 저장해 주세요.'); return; }
    const saveOffset = dayOffset; dayOffset = 0;
    const t = todayData(main); dayOffset = saveOffset;
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(`${main.name}님 오늘의 운세 · ${t.score}점`, { body: `${t.info.title} — ${t.info.body}`, icon: './icons/icon-192.png', badge: './icons/icon-192.png', tag: 'daily-fortune' });
    } catch (e) {
      try { new Notification(`${main.name}님 오늘의 운세 · ${t.score}점`, { body: t.info.title, icon: './icons/icon-192.png' }); } catch (e2) { toast('알림을 보내지 못했어요.'); }
    }
  };

  // ---------- 내 정보 / 로그인 ----------
  let authMode = 'login';
  window.setAuthMode = m => { authMode = m; renderMy(); };
  function renderMy() {
    const el = $('view-my'), cloud = window.SajuCloud;
    const head = `<h2 class="page-title">내 정보</h2>` + notifyCard();
    if (!cloud) { el.innerHTML = head + `<div class="card"><p class="muted">로그인 기능을 불러오는 중이에요. 인터넷 연결을 확인해 주세요. 로그인 없이도 사주 보기와 저장은 이 폰에서 쓸 수 있어요.</p></div>`; return; }
    if (Store.user) {
      el.innerHTML = head + `<div class="card"><p><b>${esc(Store.user.email)}</b></p><p class="muted">저장한 사주 ${Store.list().length}개가 계정에 보관되어 있어요.</p>
        ${Store.cloudError ? `<div class="sync-note warn">⚠️ ${esc(Store.cloudError)}</div>` : ''}
        <button class="btn line block" onclick="doLogout()">로그아웃</button></div>`;
      return;
    }
    const isSignup = authMode === 'signup';
    el.innerHTML = head + `<div class="card">
      <h2>${isSignup ? '회원가입' : '로그인'}</h2>
      <p class="muted small">로그인하면 저장한 사주를 계정에 보관하고 다른 기기에서도 볼 수 있어요. 위렌트 계정으로도 로그인돼요. 이 폰에 저장해 둔 사주는 로그인할 때 계정으로 옮겨져요.</p>
      <form onsubmit="doAuth(event)">
        <div class="field"><label class="lbl" for="a-email">이메일</label><input type="email" id="a-email" required autocomplete="email" /></div>
        <div class="field"><label class="lbl" for="a-pw">비밀번호${isSignup ? ' (6자 이상)' : ''}</label><input type="password" id="a-pw" required minlength="6" autocomplete="${isSignup ? 'new-password' : 'current-password'}" /></div>
        <button class="btn block" type="submit">${isSignup ? '가입하기' : '로그인'}</button>
        <p class="err" id="a-error"></p>
      </form>
      <div class="row" style="margin-top:4px">
        <button class="btn line sm" onclick="setAuthMode('${isSignup ? 'login' : 'signup'}')">${isSignup ? '이미 계정이 있어요' : '처음이에요 (회원가입)'}</button>
        ${isSignup ? '' : `<button class="btn line sm" onclick="doReset()">비밀번호 찾기</button>`}
      </div></div>`;
  }
  window.doAuth = async function (e) {
    e.preventDefault();
    const email = $('a-email').value.trim(), pw = $('a-pw').value;
    $('a-error').textContent = '';
    try {
      if (authMode === 'signup') await window.SajuCloud.signUp(email, pw); else await window.SajuCloud.signIn(email, pw);
      toast('로그인했어요.'); switchView('home');
    } catch (err) { $('a-error').textContent = window.SajuCloud.errorMessage(err); }
  };
  window.doReset = async function () {
    const email = ($('a-email') || {}).value;
    if (!email) { $('a-error').textContent = '이메일을 먼저 입력해 주세요.'; return; }
    try { await window.SajuCloud.reset(email.trim()); toast('비밀번호 재설정 메일을 보냈어요.'); } catch (err) { $('a-error').textContent = window.SajuCloud.errorMessage(err); }
  };
  window.doLogout = async function () { await window.SajuCloud.signOut(); toast('로그아웃했어요.'); };
  window.addEventListener('cloud-ready', () => { if (currentView === 'my') renderMy(); });

  // ---------- 홈 화면 추가 안내 ----------
  const standalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  window.dismissIosTip = () => { $('ios-install-tip').style.display = 'none'; try { localStorage.setItem('saju_ios_tip_dismissed', '1'); } catch (e) {} };
  window.dismissAndroidTip = () => { $('android-install-tip').style.display = 'none'; try { localStorage.setItem('saju_android_tip_dismissed', '1'); } catch (e) {} };
  try {
    const ua = navigator.userAgent || '';
    const isIos = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//.test(ua);
    if (isIos && isSafari && !standalone && localStorage.getItem('saju_ios_tip_dismissed') !== '1') $('ios-install-tip').style.display = 'block';
  } catch (e) {}
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferredPrompt = e;
    try { if (localStorage.getItem('saju_android_tip_dismissed') !== '1') $('android-install-tip').style.display = 'block'; } catch (err) {}
  });
  window.installApp = async function () {
    if (!deferredPrompt) return;
    deferredPrompt.prompt(); await deferredPrompt.userChoice.catch(() => null);
    deferredPrompt = null; $('android-install-tip').style.display = 'none';
  };
  window.addEventListener('appinstalled', () => { $('android-install-tip').style.display = 'none'; });

  // ---------- 시작 ----------
  setupForm();
  renderHome();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { scope: './' })
        .then(reg => console.log('[PWA] 서비스 워커 등록 완료:', reg.scope))
        .catch(err => console.warn('[PWA] 서비스 워커 등록 실패:', err));
    });
  }
})();
