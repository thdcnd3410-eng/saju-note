// 사주노트 화면 동작
(function () {
  'use strict';
  const S = window.Saju, T = window.SajuTexts, F = window.SajuFortune, X = window.SajuExtra, TAROT = window.SajuTarot, X2 = window.SajuExtra2, X3 = window.SajuExtra3;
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

  // ---------- 저장소: 로그인 전에는 메모리에만(앱을 닫으면 사라짐), 로그인 후에는 Firebase ----------
  const LOCAL_KEY = 'saju_profiles_v1', MAIN_KEY = 'saju_main_id', CLOUD_CACHE = 'saju_cloud_cache';
  // 이름에 들어간 HTML 특수문자는 저장·표시 전에 모두 제거 (화면에 코드가 끼어드는 것 방지)
  const cleanName = n => String(n || '').replace(/[<>&"'`\\]/g, '').trim().slice(0, 20) || '이름 없음';
  const cleanP = p => (p && p.name === cleanName(p.name)) ? p : { ...p, name: cleanName(p && p.name) };
  window.cleanName = cleanName;
  const readJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
  const writeJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const Store = {
    // user: undefined = 아직 로그인 상태 확인 전, null = 로그아웃, 객체 = 로그인
    cloudProfiles: null, user: undefined, cloudError: '',
    mem: [], // 로그인 전에 입력한 사주: 폰에 저장하지 않고 이번 실행 동안만 보관
    local() { return readJSON(LOCAL_KEY, []); },
    setLocal(list) { writeJSON(LOCAL_KEY, list); },
    cache() { return readJSON(CLOUD_CACHE, null); },
    list() {
      let l;
      if (this.user && this.cloudProfiles) {
        // 클라우드 목록 + 클라우드 저장에 실패해 이 폰에 남은 사주
        const ids = new Set(this.cloudProfiles.map(p => p.id));
        l = this.cloudProfiles.concat(this.local().filter(p => !ids.has(p.id)));
      } else if (this.user === undefined || (this.user && !this.cloudProfiles && !this.cloudError)) {
        // 로그인 확인 중이거나 오프라인: 마지막으로 본 계정 목록을 먼저 보여 줌
        const c = this.cache();
        l = (c ? c.profiles : []).concat(this.mem);
      } else if (this.user) l = this.local(); // 로그인했지만 클라우드 연결 오류
      else l = this.mem;
      return l.map(cleanP).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    },
    get(id) { return this.list().find(p => p.id === id); },
    saveLocal(p) { const l = this.local().filter(x => x.id !== p.id); l.push(p); this.setLocal(l); },
    async save(p) {
      p = cleanP(p);
      if (this.user && this.cloudProfiles && window.SajuCloud) {
        // 서버 응답을 기다리지 않고 바로 화면에 반영 (오프라인이면 연결될 때 전송)
        this.cloudProfiles = this.cloudProfiles.filter(x => x.id !== p.id).concat(p);
        window.SajuCloud.save(p).catch(e => {
          console.warn(e); this.saveLocal(p);
          toast('클라우드 저장에 실패해 이 폰에 보관했어요. 다음 로그인 때 다시 올려요.');
        });
        return;
      }
      if (this.user) { this.saveLocal(p); return; }
      this.mem = this.mem.filter(x => x.id !== p.id).concat(p);
    },
    async remove(id) {
      let ok = true;
      if (this.user && this.cloudProfiles && window.SajuCloud && this.cloudProfiles.some(p => p.id === id)) {
        this.cloudProfiles = this.cloudProfiles.filter(p => p.id !== id);
        window.SajuCloud.remove(id).catch(e => { console.warn(e); toast('클라우드에서 삭제하지 못했어요. 연결을 확인해 주세요.'); });
      }
      this.mem = this.mem.filter(x => x.id !== id);
      this.setLocal(this.local().filter(x => x.id !== id));
      if (this.mainId() === id) try { localStorage.removeItem(MAIN_KEY); } catch (e) {}
      return ok;
    },
    mainId() { try { return localStorage.getItem(MAIN_KEY); } catch (e) { return null; } },
    setMain(id) { try { localStorage.setItem(MAIN_KEY, id); } catch (e) {} },
    main() { const list = this.list(); return list.find(p => p.id === this.mainId()) || list[list.length - 1] || null; }
  };
  window.SajuStore = Store;

  window.onCloudChange = function (state) {
    Store.user = state.user; Store.cloudProfiles = state.profiles; Store.cloudError = state.error || '';
    if (state.user && state.profiles && state.fromServer !== false) writeJSON(CLOUD_CACHE, { uid: state.user.uid, profiles: state.profiles });
    if (!state.user) {
      try { localStorage.removeItem(CLOUD_CACHE); } catch (e) {}
      // 예전 버전에서 폰에 저장해 둔 사주는 이번 실행 동안만 보여 주고 폰에서는 지움
      const legacy = Store.local();
      if (legacy.length) { Store.mem = Store.mem.concat(legacy.filter(p => !Store.mem.some(x => x.id === p.id))); Store.setLocal([]); }
      clearSWData(); // 알림은 로그인한 사람만 (생년월일을 폰에 남기지 않기 위해)
    }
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
    const tab = (name === 'result' || name === 'input') ? 'saju' : ['newyear', 'tti', 'dream', 'calendar'].includes(name) ? 'home' : name;
    document.querySelectorAll('.bottom-nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    if (name === 'home') renderHome();
    if (name === 'saju') renderList();
    if (name === 'compat') renderCompat();
    if (name === 'tarot') renderTarot();
    if (name === 'my') renderMy();
    if (name === 'newyear') renderNewYear();
    if (name === 'tti') renderTti();
    if (name === 'dream') renderDream();
    if (name === 'calendar') renderCalendar();
    window.scrollTo(0, 0);
  };
  // 앱을 다시 열었을 때 날짜가 바뀌었으면 오늘 화면을 새로 그림
  let lastDay = new Date().toDateString();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    const d = new Date().toDateString();
    if (d !== lastDay) { lastDay = d; dayOffset = 0; ttiOffset = 0; tarotState.picks = []; rerender(); if (currentView === 'tarot') renderTarot(); if (currentView === 'tti') renderTti(); }
  });
  function rerender() {
    if (currentView === 'home') renderHome();
    if (currentView === 'saju') renderList();
    if (currentView === 'compat') renderCompat();
    if (currentView === 'my') renderMy();
    if (currentView === 'newyear') renderNewYear();
    if (currentView === 'calendar') renderCalendar();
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
    const y = +$('f-year').value, cal = calValue();
    if (cal === 'leap') { const lp = S.leapMonthOf(y); if (lp && +$('f-month').value !== lp) $('f-month').value = String(lp); }
    const m = +$('f-month').value;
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
          <dt>생년월일</dt><dd>양력 ${r.solar.y}.${r.solar.m}.${r.solar.d}${lunarText ? ' · ' + lunarText : ''}</dd>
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

      <div class="card"><h2>전문가 보기<span class="hz">합충형파해 · 공망 · 납음</span></h2>
        <button class="btn block line" onclick="toggleExpert(this)" aria-expanded="false">펼쳐 보기</button>
        <div class="expert" hidden>${expertHtml(r)}</div></div>

      <div class="card"><h2>AI에게 더 물어보기</h2>
        <p class="small muted" style="margin-top:0">이 사주의 만세력 요약을 복사해 ChatGPT, Claude 같은 AI에 붙여 넣으면 더 자유롭게 질문할 수 있어요. 사주노트는 내용을 어디에도 보내지 않아요.</p>
        <button class="btn block ghost" onclick="copyAiPrompt('${p.id}')">AI 질문 문장 복사</button></div>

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
      <div class="area-head"><h3 style="margin:2px 0">${a.icon} ${areaState.year}년 ${a.title}</h3><span class="stars">${starStr(a.yearStars || a.stars)}</span></div>
      <div class="area-year" style="margin-top:6px"><b>${areaState.year}년 ${S.pillarName(S.yearPillarFor(areaState.year))}년의 흐름</b>${(a.yearLines || [a.year]).map(t => `<p style="margin:6px 0 0">${t}</p>`).join('')}</div>
      <details class="nature"><summary>타고난 성향 보기 <span class="muted small">· 해마다 같은 내용 · ${starStr(a.stars)}</span></summary>${a.nature.map(t => `<p>${t}</p>`).join('')}</details>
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
    const list = X.monthly(r, monthState.year), cur = currentSajuMonth();
    box.innerHTML = `
      ${showNext ? `<div class="tabs">${[thisYear, thisYear + 1].map(y => `<button class="tab ${y === monthState.year ? 'active' : ''}" onclick="setMonthYear(${y})">${y}년</button>`).join('')}</div>` : ''}
      <p class="muted small" style="margin-top:0">사주의 달은 절기로 바뀌어요. 각 달은 그달 초 절입일(4~8일 무렵)부터예요.</p>
      <div class="month-list">${list.map((m, i) => `<div class="month ${monthState.year === cur.year && i === cur.idx ? 'now' : ''}"><div class="m">${m.nextYear ? '다음해 ' : ''}${m.label}<small>${m.sub}</small></div><div class="t">${m.text}</div><span class="stars">${starStr(m.stars)}</span></div>`).join('')}</div>`;
  }
  // 오늘이 속한 사주 달 (절기 기준): year = 그 달이 속한 사주 해, idx = 0(寅월)~11(丑월)
  function currentSajuMonth() {
    const n = new Date();
    const r = S.calculate({ calendar: 'solar', year: n.getFullYear(), month: n.getMonth() + 1, day: n.getDate(), hour: n.getHours(), minute: n.getMinutes(), longitude: 135, correct: false, gender: 'M' });
    const y = r.pillars.year.idx === S.yearPillarFor(n.getFullYear()).idx ? n.getFullYear() : n.getFullYear() - 1;
    return { year: y, idx: ((r.pillars.month.branch - 2) % 12 + 12) % 12 };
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
    toast(Store.user ? '저장했어요. 다른 기기에서도 볼 수 있어요.' : '이번에만 보관해요. 앱을 닫으면 사라지니 남기려면 로그인하세요.');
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
  let homePick = null; // 홈에서 잠깐 보는 다른 사람 (대표 사주는 그대로)
  window.pickMain = id => { homePick = id === Store.main()?.id ? null : id; renderHome(); };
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
    const list = Store.list(), main = (homePick && Store.get(homePick)) || Store.main();
    if (!main) {
      el.innerHTML = needProfile('내 사주를 먼저 입력해 주세요') + `<div class="promise"><span>🚫 광고 없음</span><span>💸 결제 없음</span><span>📐 규칙 기반 풀이</span></div>` + (Store.user ? '' : `<div class="card"><p class="muted small" style="margin:0">이미 저장한 사주가 있다면 <a href="#" onclick="switchView('my');return false">로그인</a>해서 불러오세요.</p></div>`) +
        `<div class="quick-grid"><button class="quick" onclick="switchView('tarot')"><div class="q-ic">🃏</div><b>오늘의 타로</b><span>사주 없이도 볼 수 있어요</span></button><button class="quick" onclick="switchView('tti')"><div class="q-ic">🐯</div><b>띠별 운세</b><span>오늘 내 띠의 운세</span></button><button class="quick" onclick="switchView('dream')"><div class="q-ic">💭</div><b>꿈해몽</b><span>어젯밤 꿈 찾아보기</span></button><button class="quick" onclick="openNewForm()"><div class="q-ic">✍️</div><b>사주 입력</b><span>1분이면 충분해요</span></button></div>`;
      return;
    }
    let t; try { t = todayData(main); } catch (e) { el.innerHTML = `<div class="card"><p class="err">${esc(e.message)}</p></div>`; return; }
    const { r, now, y, m, d, dp, god, info, rel, score, more } = t;
    const week = ['일', '월', '화', '수', '목', '금', '토'][now.getDay()];
    const dayLabel = dayOffset === 0 ? '오늘' : dayOffset === 1 ? '내일' : dayOffset === -1 ? '어제' : `${m}월 ${d}일`;
    const lk = T.lucky[r.luckyEl];
    const tarotToday = loadTarotToday();
    syncMainToSW(Store.main());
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
        <p style="margin-top:12px">${info.body} ${more.flow}</p>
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

      ${attendCard()}
      <div class="quick-grid" style="margin-bottom:12px">
        <button class="quick" onclick="switchView('calendar')"><div class="q-ic">📅</div><b>운세 달력</b><span>이달의 좋은 날 · 길일</span></button>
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
      : `<div class="sync-note">🔒 로그인하지 않아 폰에 저장하지 않아요. 앱을 닫으면 목록이 사라져요. <a href="#" onclick="switchView('my');return false">로그인</a>하면 계정에 보관돼요.</div>`;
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
    const p = { id: '__temp', name: cleanName($('c-name').value) === '이름 없음' ? '상대' : cleanName($('c-name').value), gender: document.querySelector('input[name=c-gender]:checked').value, calendar: $('c-cal').value,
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
      <div class="card"><h2>두 사람에게 드리는 조언</h2><p>${c.tip}</p></div>
      ${compareCard(pa, ra)}`;
    compatState.last = { c, pa, pb };
  }
  window.setCompat = (k, v) => {
    compatState[k] = v;
    if (k === 'a' && compatState.b === v) compatState.b = null;
    renderCompat();
  };

  // ---------- 타로 ----------
  const SPREADS = {
    three: { name: '과거·현재·미래', short: '3장', slots: ['과거', '현재', '미래'] },
    yesno: { name: '예/아니오', short: '원카드', slots: ['답'] },
    choice: { name: 'A·B 선택', short: '양자택일', slots: ['A를 고르면', 'B를 고르면', '조언'] },
    love: { name: '연애 5장', short: '연애', slots: ['나의 마음', '상대의 마음', '지금 관계', '걸림돌', '조언'] },
    celtic: { name: '켈틱 크로스', short: '10장', slots: ['현재 상황', '가로막는 것', '근본 원인', '지나간 일', '바라는 목표', '가까운 미래', '나의 태도', '주변 환경', '희망과 두려움', '최종 결과'] }
  };
  const SLOT_HINT = {
    '과거': '지나온 흐름', '현재': '지금의 모습', '미래': '앞으로의 흐름', '답': '질문에 대한 답',
    'A를 고르면': 'A를 선택했을 때', 'B를 고르면': 'B를 선택했을 때', '조언': '선택을 위한 조언',
    '나의 마음': '내가 품은 감정', '상대의 마음': '상대가 품은 감정', '지금 관계': '두 사람 사이의 현재', '걸림돌': '관계를 막는 것',
    '현재 상황': '지금 질문의 중심', '가로막는 것': '넘어야 할 장애', '근본 원인': '문제의 뿌리', '지나간 일': '최근 지나간 영향',
    '바라는 목표': '의식하고 있는 목표', '가까운 미래': '곧 다가올 일', '나의 태도': '내가 대하는 방식', '주변 환경': '주변 사람과 상황',
    '희망과 두려움': '마음속 기대와 걱정', '최종 결과': '이대로 갈 때의 결과'
  };
  // 정방향이어도 조심을 뜻하는 카드 (예/아니오 판단용)
  const HARD = new Set([12, 13, 15, 16, 18, 22 + 4, 22 + 9, 14 + 22 + 4, 14 + 22 + 7, 28 + 22 + 2, 28 + 22 + 4, 28 + 22 + 7, 28 + 22 + 8, 28 + 22 + 9, 42 + 22 + 4]);
  const TOPICS = [['all', '전체'], ['love', '연애'], ['work', '일·진로'], ['money', '재물']];
  const JOURNAL_KEY = 'saju_tarot_journal';
  const tarotState = { mode: 'today', spread: 'three', topic: 'all', question: '', deck: null, picks: [], stage: 'setup', open: null, dexOpen: null, quiz: null };
  const loadJournal = () => readJSON(JOURNAL_KEY, []);
  const saveJournal = j => writeJSON(JOURNAL_KEY, j.slice(0, 150));
  function loadTarotToday() { try { return JSON.parse(localStorage.getItem('saju_tarot_' + todayKey()) || 'null'); } catch (e) { return null; } }
  function cardFace(card, reversed, size) {
    const c = TAROT.CARDS[card];
    return `<div class="flip ${size || ''} open ${reversed ? 'rev' : ''} ${c.minor ? 'suit-' + c.suit : 'major'}"><div class="inner"><div class="face back"></div><div class="face front"><span class="tno">${c.no}</span><span class="tsym">${c.sym}</span><span class="tname">${c.name}</span><span class="ten">${c.en}${reversed ? ' · 역방향' : ''}</span></div></div></div>`;
  }
  const backCard = (k, onclick, size) => `<button class="flip ${size || ''}" aria-label="${k + 1}번째 카드" onclick="${onclick}"><div class="inner"><div class="face back"></div></div></button>`;
  function cardReading(p, slot, topic) {
    const c = TAROT.CARDS[p.i];
    const topicLine = topic === 'all' ? c.advice : c[topic];
    return `<div class="reading">
      <div class="reading-row">${cardFace(p.i, p.reversed, 'mini')}
        <div><h3>${slot ? `<span class="slot-tag">${slot}</span>` : ''}${c.name}${p.reversed ? ' <span class="muted small">(역방향)</span>' : ''}</h3>
        <p class="muted small" style="margin:2px 0">${c.key}${slot && SLOT_HINT[slot] ? ` · ${SLOT_HINT[slot]}` : ''}</p></div></div>
      ${c.img ? `<p class="card-img">🖼 ${c.img}</p>` : ''}
      <p>${p.reversed ? c.rev : c.up}</p>
      <p><b style="color:var(--gold2)">${TOPICS.find(t => t[0] === topic)[1] === '전체' ? '조언' : TOPICS.find(t => t[0] === topic)[1]}</b> · ${topicLine}</p>
    </div>`;
  }
  const bat = w => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 !== 0; };
  const qi = w => `"${w}"` + (bat(w) ? '이' : '가');
  const goodness = p => (p.reversed ? -1 : 1) * (HARD.has(p.i) ? -1 : 1) + (p.i === 19 || p.i === 17 || p.i === 21 ? 1 : 0);
  function spreadSummary(spread, picks) {
    const cs = picks.map(p => TAROT.CARDS[p.i]);
    const kw = c => c.key.split(' · ')[0];
    const revCount = picks.filter(p => p.reversed).length;
    const majors = picks.filter(p => p.i < 22).length;
    const extra = majors >= Math.ceil(picks.length / 2) && picks.length > 1 ? ' 메이저 카드가 많이 나와 지금은 인생의 큰 흐름이 움직이는 시기예요.' : '';
    if (spread === 'yesno') {
      const g = goodness(picks[0]);
      return g > 0 ? `<b class="yes">예</b> — ${cs[0].name} 카드가 밝은 쪽을 가리켜요. 망설이지 말고 진행해도 좋아요.`
        : g === 0 ? `<b class="maybe">조건부 예</b> — 가능은 하지만 "${cs[0].advice}"부터 챙기세요.`
          : `<b class="no">아직은 아니에요</b> — ${cs[0].name}${picks[0].reversed ? '(역방향)' : ''} 카드는 지금 서두르지 말라고 말해요. 때를 기다리거나 방법을 바꿔 보세요.`;
    }
    if (spread === 'choice') {
      const a = goodness(picks[0]), b = goodness(picks[1]);
      const pick = a > b ? 'A' : b > a ? 'B' : '';
      return (pick ? `카드는 <b class="yes">${pick}</b> 쪽에 더 밝은 기운을 보여요. ` : '두 선택지의 기운이 비슷해요. 결과보다 내가 더 오래 즐겁게 할 수 있는 쪽을 고르세요. ')
        + `A는 "${kw(cs[0])}", B는 "${kw(cs[1])}"의 흐름이에요. 조언 카드 ${cs[2].name}: ${cs[2].advice}.`;
    }
    if (spread === 'love') {
      const me = goodness(picks[0]), you = goodness(picks[1]);
      const mood = me > 0 && you > 0 ? '두 사람 모두 마음이 열려 있어요.' : me > 0 ? '내 마음은 열려 있지만 상대는 아직 조심스러워요.' : you > 0 ? '상대의 마음이 생각보다 가까이 와 있어요. 내 쪽의 망설임을 돌아보세요.' : '지금은 둘 다 마음의 여유가 부족해요. 서두르지 말고 천천히 다가가세요.';
      return `${mood} 관계의 현재는 "${kw(cs[2])}", 걸림돌은 "${kw(cs[3])}"이에요. 조언: ${cs[4].advice}.${extra}`;
    }
    if (spread === 'celtic') {
      const fin = goodness(picks[9]);
      return `중심 문제는 "${kw(cs[0])}", ${qi(kw(cs[1]))} 가로막고 있어요. 뿌리에는 ${qi(kw(cs[2]))} 있고, 곧 "${kw(cs[5])}"의 흐름이 다가와요. 최종 결과 ${cs[9].name} 카드는 ${fin > 0 ? '지금 방향을 지키면 좋은 결말을 맞는다' : '방식을 바꾸면 결과도 달라진다'}고 말해요. ${revCount >= 5 ? '역방향이 많아 지금은 점검과 정리가 먼저예요.' : ''}${extra}`;
    }
    const tone = revCount === 0 ? '세 장 모두 정방향이라 흐름이 순조로워요.' : revCount === 3 ? '세 장 모두 역방향이라 지금은 멈춰서 점검할 때예요. 서두르지 않으면 흐름은 다시 돌아와요.' : '정방향과 역방향이 섞여 있어 좋은 흐름 속에 조심할 부분이 함께 있어요.';
    return `${cs[0].name} 카드가 보여 주는 지난 시간을 지나, 지금은 "${kw(cs[1])}"의 시기예요. 앞으로는 ${cs[2].name} 카드가 말하는 "${kw(cs[2])}"의 흐름이 기다려요. ${tone}${extra} 오늘의 실천: ${cs[2].advice}.`;
  }
  function seenCards() {
    const s = new Set(); loadJournal().forEach(e => e.picks.forEach(p => s.add(p.i)));
    const t = loadTarotToday(); if (t) s.add(t.i); return s;
  }
  function renderTarot() {
    const el = $('view-tarot');
    const modes = [['today', '오늘의 카드'], ['spread', '질문하고 뽑기'], ['journal', '기록'], ['dex', '도감·퀴즈']];
    const head = `<h2 class="page-title">타로<small>마음을 가라앉히고 끌리는 카드를 골라 보세요.</small></h2>
      <div class="tabs">${modes.map(([k, t]) => `<button class="tab ${tarotState.mode === k ? 'active' : ''}" onclick="setTarotMode('${k}')">${t}</button>`).join('')}</div>`;
    if (tarotState.mode === 'today') el.innerHTML = head + tarotToday();
    else if (tarotState.mode === 'spread') el.innerHTML = head + tarotSpread();
    else if (tarotState.mode === 'journal') el.innerHTML = head + tarotJournal();
    else el.innerHTML = head + tarotDex();
    const fan = el.querySelector('.fan'); if (fan) fan.scrollLeft = (fan.scrollWidth - fan.clientWidth) / 2;
  }
  function tarotToday() {
    const saved = loadTarotToday();
    if (saved) {
      const c = TAROT.CARDS[saved.i];
      return `<div class="card" style="text-align:center">
          <p class="muted small" style="margin-top:0">${new Date().getMonth() + 1}월 ${new Date().getDate()}일, 오늘의 카드</p>
          <div style="display:flex;justify-content:center;margin:8px 0 14px">${cardFace(saved.i, saved.reversed, 'big')}</div>
          <h2 style="justify-content:center;margin-bottom:4px">${c.name}${saved.reversed ? ' (역방향)' : ''}</h2>
          <p class="muted">${c.key}</p>${c.img ? `<p class="card-img">🖼 ${c.img}</p>` : ''}
        </div>
        <div class="card">
          <h2>오늘의 메시지</h2><p>${saved.reversed ? c.rev : c.up}</p>
          <div class="area-lines" style="margin-top:10px">
            <div class="area-line"><b>사랑</b><span>${c.love}</span></div><div class="area-line"><b>일</b><span>${c.work}</span></div>
            <div class="area-line"><b>돈</b><span>${c.money}</span></div><div class="area-line"><b>조언</b><span>${c.advice}</span></div>
          </div>
          <div class="row" style="margin-top:14px"><button class="btn ghost" onclick="shareTarot()">카드 공유</button><button class="btn line" onclick="setTarotMode('spread')">질문하고 뽑기</button></div>
          <p class="muted small" style="margin-bottom:0">오늘의 카드는 하루에 한 번만 뽑을 수 있어요. 내일 다시 만나요.</p>
        </div>`;
    }
    if (!tarotState.deck) tarotState.deck = TAROT.shuffle().slice(0, 21);
    return `<div class="card" style="text-align:center"><p>오늘 하루를 떠올리며<br>펼쳐진 카드 중 마음이 가는 한 장을 눌러 주세요.</p>
      <div class="fan">${tarotState.deck.map((c, k) => backCard(k, `pickToday(${k}, this)`, 'fan-card')).join('')}</div>
      <p class="muted small">← 옆으로 밀어서 더 볼 수 있어요 →</p></div>`;
  }
  function tarotSpread() {
    const sp = SPREADS[tarotState.spread];
    if (tarotState.stage === 'setup') {
      return `<div class="card">
          <h2>어떤 방식으로 볼까요?</h2>
          <div class="spread-pick">${Object.entries(SPREADS).map(([k, s]) => `<button class="sp ${k === tarotState.spread ? 'on' : ''}" onclick="setSpread('${k}')"><b>${s.name}</b><span>${s.slots.length}장</span></button>`).join('')}</div>
          ${tarotState.spread !== 'love' && tarotState.spread !== 'yesno' ? `<h3 style="margin-top:14px">주제</h3><div class="tabs">${TOPICS.map(([k, t]) => `<button class="tab ${tarotState.topic === k ? 'active' : ''}" onclick="setTarotTopic('${k}')">${t}</button>`).join('')}</div>` : ''}
          <h3 style="margin-top:12px">질문 (선택)</h3>
          <input class="search" id="t-question" maxlength="60" placeholder="${tarotState.spread === 'yesno' ? '예: 이번 주에 연락해도 될까?' : tarotState.spread === 'choice' ? '예: A회사와 B회사 중 어디로 갈까?' : '예: 요즘 일이 잘 풀릴까?'}" value="${esc(tarotState.question)}" />
          <p class="muted small">${tarotState.spread === 'yesno' ? '예·아니오로 답할 수 있게 질문해 주세요.' : tarotState.spread === 'choice' ? '두 선택지를 마음속에 정해 두고 뽑아 주세요.' : '질문을 구체적으로 떠올릴수록 풀이가 와닿아요.'}</p>
          <button class="btn block" style="margin-top:8px" onclick="startSpread()">카드 섞기</button>
        </div>`;
    }
    const picks = tarotState.picks, need = sp.slots.length, done = picks.length >= need;
    const q = tarotState.question ? `<p class="q-line">“${esc(tarotState.question)}”</p>` : '';
    if (!done) {
      return `<div class="card" style="text-align:center">${q}
          <p><b style="color:var(--gold2)">${sp.slots[picks.length]}</b> 카드를 골라 주세요 <span class="muted">(${picks.length}/${need})</span></p>
          <div class="picked-row">${sp.slots.map((s, k) => picks[k] ? cardFace(picks[k].i, picks[k].reversed, 'tiny') : `<div class="slot-empty ${k === picks.length ? 'next' : ''}">${k + 1}</div>`).join('')}</div>
          <div class="fan">${tarotState.deck.map((c, k) => picks.some(p => p.k === k) ? '' : backCard(k, `pickSpread(${k})`, 'fan-card')).join('')}</div>
          <p class="muted small">← 옆으로 밀어서 더 볼 수 있어요 →</p>
          <button class="btn sm ghost" onclick="resetSpread()">처음으로</button>
        </div>`;
    }
    const topic = tarotState.spread === 'love' ? 'love' : tarotState.spread === 'yesno' ? 'all' : tarotState.topic;
    const layout = tarotState.spread === 'celtic' ? 'celtic' : '';
    return `<div class="card">${q}
        <div class="spread ${layout}">${picks.map((p, k) => `<div><div class="slot-lbl">${sp.slots[k]}</div>${cardFace(p.i, p.reversed, need > 5 ? 'tiny' : need > 3 ? 'small' : 'mid')}</div>`).join('')}</div>
        <div class="reading summary"><h3>종합</h3><p>${spreadSummary(tarotState.spread, picks)}</p></div>
      </div>
      <div class="card">${picks.map((p, k) => cardReading(p, sp.slots[k], topic)).join('')}</div>
      <div class="card"><p class="muted small" style="margin-top:0">이 리딩은 기록 탭에 자동으로 저장됐어요. 메모를 남겨 두면 나중에 맞았는지 돌아볼 수 있어요.</p>
        <div class="row"><button class="btn ghost" onclick="setTarotMode('journal')">기록 보기</button><button class="btn line" onclick="resetSpread()">새로 뽑기</button></div></div>`;
  }
  function tarotJournal() {
    const j = loadJournal();
    if (!j.length) return `<div class="card empty-state"><h2 style="justify-content:center">아직 기록이 없어요</h2><p class="muted">오늘의 카드나 질문 타로를 보면 여기에 자동으로 쌓여요.</p><button class="btn" onclick="setTarotMode('spread')">질문하고 뽑기</button></div>`;
    const freq = {}; j.forEach(e => e.picks.forEach(p => freq[p.i] = (freq[p.i] || 0) + 1));
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return `<div class="card"><h2>자주 나온 카드</h2><div class="picked-row" style="justify-content:flex-start">${top.map(([i, n]) => `<div style="text-align:center">${cardFace(+i, false, 'tiny')}<div class="muted small">${n}번</div></div>`).join('')}</div>
        <p class="muted small" style="margin-bottom:0">지금까지 ${j.length}번의 리딩을 기록했어요. ${top[0] ? `가장 많이 만난 카드는 ${TAROT.CARDS[top[0][0]].name}, 키워드는 "${TAROT.CARDS[top[0][0]].key}"예요.` : ''}</p></div>
      <div class="card">${j.map((e, n) => {
        const sp = e.spread === 'today' ? { name: '오늘의 카드', slots: ['오늘'] } : SPREADS[e.spread];
        const open = tarotState.open === e.id;
        return `<div class="journal ${open ? 'open' : ''}">
          <button class="j-head" onclick="toggleJournal('${e.id}')"><span class="j-date">${e.date}</span><b>${sp.name}</b><span class="j-cards">${e.picks.map(p => TAROT.CARDS[p.i].name + (p.reversed ? '↓' : '')).join(' · ')}</span>${e.q ? `<span class="j-q">“${esc(e.q)}”</span>` : ''}</button>
          ${open ? `<div class="j-body">${e.picks.map((p, k) => cardReading(p, sp.slots[k], e.topic || 'all')).join('')}
            ${e.spread !== 'today' ? `<div class="reading summary"><h3>종합</h3><p>${spreadSummary(e.spread, e.picks)}</p></div>` : ''}
            <label class="lbl" for="memo-${e.id}" style="margin-top:10px">메모</label>
            <textarea class="search memo" id="memo-${e.id}" rows="3" maxlength="300" placeholder="실제로 어땠는지 적어 두세요" oninput="saveMemo('${e.id}', this.value)">${esc(e.memo || '')}</textarea>
            <button class="btn sm line" style="margin-top:8px" onclick="deleteJournal('${e.id}')">이 기록 삭제</button></div>` : ''}
        </div>`;
      }).join('')}</div>`;
  }
  const DEX_GROUPS = [['메이저 아르카나', 0, 22], ['완드 · 열정', 22, 36], ['컵 · 감정', 36, 50], ['소드 · 생각', 50, 64], ['펜타클 · 현실', 64, 78]];
  function tarotDex() {
    const seen = seenCards();
    const qz = tarotState.quiz;
    const quiz = qz ? `<div class="card quiz"><h2>카드 퀴즈<span class="hz">${qz.score}/${qz.total}</span></h2>
        <p>이 키워드에 맞는 카드는 무엇일까요?</p><p class="q-line">“${TAROT.CARDS[qz.answer].key}”</p>
        <div class="quiz-opts">${qz.options.map(i => `<button class="btn line ${qz.picked !== null ? (i === qz.answer ? 'right' : i === qz.picked ? 'wrong' : '') : ''}" onclick="answerQuiz(${i})" ${qz.picked !== null ? 'disabled' : ''}>${TAROT.CARDS[i].name}</button>`).join('')}</div>
        ${qz.picked !== null ? `<p class="small">${qz.picked === qz.answer ? '정답이에요! 🎉' : `아쉬워요. 정답은 ${TAROT.CARDS[qz.answer].name}이에요.`} ${TAROT.CARDS[qz.answer].up}</p><button class="btn block" onclick="nextQuiz()">다음 문제</button>` : ''}
      </div>` : `<div class="card"><h2>카드 퀴즈</h2><p class="muted">키워드를 보고 카드를 맞혀 보세요. 카드 의미를 자연스럽게 외울 수 있어요.</p><button class="btn block" onclick="nextQuiz()">퀴즈 시작</button></div>`;
    const d = tarotState.dexOpen;
    const detail = d !== null ? (() => { const c = TAROT.CARDS[d]; return `<div class="card" id="dex-detail"><div class="reading-row">${cardFace(d, false, 'small')}<div><h2 style="margin:0">${c.name}</h2><p class="muted small" style="margin:2px 0">${c.en}</p><p class="small" style="margin:4px 0">${c.key}</p></div></div>
        ${c.img ? `<p class="card-img">🖼 ${c.img}</p>` : ''}
        <p><b style="color:var(--gold2)">정방향</b> · ${c.up}</p><p><b style="color:var(--gold2)">역방향</b> · ${c.rev}</p>
        <div class="area-lines"><div class="area-line"><b>사랑</b><span>${c.love}</span></div><div class="area-line"><b>일</b><span>${c.work}</span></div><div class="area-line"><b>돈</b><span>${c.money}</span></div><div class="area-line"><b>조언</b><span>${c.advice}</span></div></div></div>`; })() : '';
    return quiz + detail + `<div class="card"><h2>카드 도감<span class="hz">만난 카드 ${seen.size}/78</span></h2>
        <p class="muted small" style="margin-top:0">리딩에서 만난 카드는 금색으로 표시돼요. 카드를 누르면 뜻을 볼 수 있어요.</p>
        ${DEX_GROUPS.map(([t, a, b]) => `<h3>${t}</h3><div class="dex">${TAROT.CARDS.slice(a, b).map((c, k) => `<button class="dex-item ${seen.has(a + k) ? 'seen' : ''} ${d === a + k ? 'on' : ''}" onclick="openDex(${a + k})"><span>${c.sym}</span>${c.name.replace(/^(완드|컵|소드|펜타클) /, '')}</button>`).join('')}</div>`).join('')}
      </div>`;
  }
  function addJournal(entry) {
    const j = loadJournal();
    j.unshift({ id: 'j' + Date.now().toString(36), date: `${new Date().getFullYear()}.${pad(new Date().getMonth() + 1)}.${pad(new Date().getDate())}`, memo: '', ...entry });
    saveJournal(j);
  }
  window.setTarotMode = m => { tarotState.mode = m; tarotState.deck = null; tarotState.picks = []; tarotState.stage = 'setup'; renderTarot(); window.scrollTo(0, 0); };
  window.setTarotTopic = k => { const q = $('t-question'); if (q) tarotState.question = q.value; tarotState.topic = k; renderTarot(); };
  window.setSpread = k => { const q = $('t-question'); if (q) tarotState.question = q.value; tarotState.spread = k; renderTarot(); };
  window.startSpread = () => {
    tarotState.question = ($('t-question') || {}).value || '';
    tarotState.deck = TAROT.shuffle().slice(0, SPREADS[tarotState.spread].slots.length > 5 ? 30 : 22);
    tarotState.picks = []; tarotState.stage = 'pick'; renderTarot();
  };
  window.resetSpread = () => { tarotState.deck = null; tarotState.picks = []; tarotState.stage = 'setup'; renderTarot(); window.scrollTo(0, 0); };
  window.pickToday = function (k, btn) {
    const c = tarotState.deck[k];
    try {
      Object.keys(localStorage).filter(x => x.startsWith('saju_tarot_2') && x !== 'saju_tarot_' + todayKey()).forEach(x => localStorage.removeItem(x));
      localStorage.setItem('saju_tarot_' + todayKey(), JSON.stringify({ i: c.i, reversed: c.reversed }));
    } catch (e) {}
    addJournal({ spread: 'today', topic: 'all', q: '', picks: [{ i: c.i, reversed: c.reversed }] });
    const card = TAROT.CARDS[c.i];
    btn.querySelector('.inner').insertAdjacentHTML('beforeend', `<div class="face front"><span class="tno">${card.no}</span><span class="tsym">${card.sym}</span><span class="tname">${card.name}</span></div>`);
    if (c.reversed) btn.classList.add('rev');
    btn.classList.add('open', 'chosen');
    document.querySelectorAll('#view-tarot .fan .flip').forEach(b => { if (b !== btn) b.style.opacity = '.2'; b.disabled = true; });
    setTimeout(() => { tarotState.deck = null; renderTarot(); }, 1400);
  };
  window.pickSpread = function (k) {
    const sp = SPREADS[tarotState.spread];
    if (tarotState.picks.length >= sp.slots.length) return;
    const c = tarotState.deck[k];
    tarotState.picks.push({ k, i: c.i, reversed: c.reversed });
    if (tarotState.picks.length === sp.slots.length) {
      tarotState.stage = 'done';
      addJournal({ spread: tarotState.spread, topic: tarotState.spread === 'love' ? 'love' : tarotState.topic, q: tarotState.question, picks: tarotState.picks.map(p => ({ i: p.i, reversed: p.reversed })) });
      renderTarot(); window.scrollTo(0, 0); return;
    }
    const fan = $('view-tarot').querySelector('.fan'), x = fan ? fan.scrollLeft : 0;
    renderTarot();
    const f2 = $('view-tarot').querySelector('.fan'); if (f2) f2.scrollLeft = x;
  };
  window.toggleJournal = id => { tarotState.open = tarotState.open === id ? null : id; renderTarot(); };
  let memoTimer;
  window.saveMemo = (id, v) => { clearTimeout(memoTimer); memoTimer = setTimeout(() => { const j = loadJournal(); const e = j.find(x => x.id === id); if (e) { e.memo = v; saveJournal(j); } }, 400); };
  window.deleteJournal = id => { if (!confirm('이 기록을 삭제할까요?')) return; saveJournal(loadJournal().filter(e => e.id !== id)); tarotState.open = null; renderTarot(); };
  window.openDex = i => { tarotState.dexOpen = tarotState.dexOpen === i ? null : i; renderTarot(); const d = $('dex-detail'); if (d) d.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  window.nextQuiz = () => {
    const prev = tarotState.quiz || { score: 0, total: 0 };
    const answer = Math.floor(Math.random() * 78);
    const opts = new Set([answer]); while (opts.size < 4) opts.add(Math.floor(Math.random() * 78));
    tarotState.quiz = { answer, options: [...opts].sort(() => Math.random() - .5), picked: null, score: prev.score, total: prev.total };
    renderTarot();
  };
  window.answerQuiz = i => { const q = tarotState.quiz; q.picked = i; q.total++; if (i === q.answer) q.score++; renderTarot(); };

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
    if ($('share-img').src.startsWith('blob:')) URL.revokeObjectURL($('share-img').src);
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
  function clearSWData() {
    try { localStorage.setItem('saju_notify', '0'); } catch (e) {}
    if ('caches' in window) caches.delete('saju-data').catch(() => {});
    if ('serviceWorker' in navigator) navigator.serviceWorker.ready.then(r => r.periodicSync && r.periodicSync.unregister('daily-fortune')).catch(() => {});
  }
  function syncMainToSW(main) {
    if (!('caches' in window) || !main || !notifyOn() || !Store.user) return;
    return caches.open('saju-data').then(c => c.put('./__main.json', new Response(JSON.stringify(main), { headers: { 'Content-Type': 'application/json' } }))).catch(() => {});
  }
  const notifyOn = () => { try { return localStorage.getItem('saju_notify') === '1'; } catch (e) { return false; } };
  function notifyCard() {
    const supported = 'Notification' in window && 'serviceWorker' in navigator;
    if (!supported) return `<div class="card"><h2>매일 아침 운세 알림</h2><p class="muted">이 브라우저는 알림을 지원하지 않아요. 홈 화면에 추가한 앱에서 다시 열어 보세요.</p></div>`;
    if (!Store.user) return `<div class="card"><h2>매일 아침 운세 알림</h2><p class="muted" style="margin-bottom:0">알림을 보내려면 생년월일을 폰에 보관해야 해서, 로그인한 경우에만 켤 수 있어요.</p></div>`;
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

  // ---------- 전문가 보기 ----------
  function expertHtml(r) {
    const rel = X3.relations(r), gm = X3.gongmang(r), np = X3.napeum(r), more = X3.moreSinsal(r);
    const kinds = [...new Set(rel.map(x => x.kind))];
    return `<h3>합 · 충 · 형 · 파 · 해</h3>
      ${rel.length ? `<div class="chip-row">${rel.map(x => `<span class="chip ${x.good ? 'gold' : ''}">${x.where} ${x.text}</span>`).join('')}</div>
        ${kinds.map(k => `<p class="small"><b style="color:var(--gold2)">${k}</b> · ${X3.REL_TEXT[k]}</p>`).join('')}` : '<p class="small">원국 안에 뚜렷한 합·충·형·파·해가 없어 기운의 흐름이 비교적 잔잔해요.</p>'}
      <h3>공망</h3>
      <p class="small">일주 기준 공망은 <b>${gm.branches.map(b => S.BRANCHES[b] + '(' + S.BRANCHES_KO[b] + ')').join(' · ')}</b>이에요. ${gm.hit.length ? `${gm.hit.join('·')}에 공망이 들어 있어 그 자리의 인연(${gm.hit.map(h => ({ '년지': '조상·어린 시절', '월지': '부모·형제·사회', '시지': '자녀·노년' })[h]).join(', ')})이 마음만큼 채워지지 않는 느낌을 받기 쉬워요. 대신 정신적인 분야에서는 오히려 힘이 돼요.` : '원국의 다른 자리에는 공망이 없어요.'}</p>
      <h3>납음오행</h3>
      <div class="kv">${np.map(n => `<b>${n.pos}</b><span>${n.name}</span>`).join('')}</div>
      <h3>추가 신살</h3>
      ${more.length ? more.map(s => `<p class="small"><b style="color:var(--gold2)">${s.name}</b> <span class="muted">${s.where}</span><br>${s.text}</p>`).join('') : '<p class="small">홍염·학당·금여·귀문관 신살은 없어요.</p>'}`;
  }
  window.toggleExpert = btn => {
    const box = btn.nextElementSibling, open = box.hidden;
    box.hidden = !open; btn.textContent = open ? '접기' : '펼쳐 보기'; btn.setAttribute('aria-expanded', String(open));
  };
  window.copyAiPrompt = async id => {
    const p = Store.get(id) || draftProfile; if (!p) return;
    const text = X3.aiPrompt(p, calc(p));
    try { await navigator.clipboard.writeText(text); toast('복사했어요. AI 채팅창에 붙여 넣어 보세요.'); }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('복사했어요. AI 채팅창에 붙여 넣어 보세요.'); } catch (e2) { toast('복사하지 못했어요.'); }
      ta.remove();
    }
  };

  // ---------- 운세 달력 · 길일 ----------
  const calState = { y: null, m: null, purpose: '', sel: null };
  function renderCalendar() {
    const el = $('view-calendar'), main = Store.main();
    const back = `<button class="back-link" onclick="switchView('home')">‹ 오늘로 돌아가기</button>`;
    if (!main) { el.innerHTML = back + needProfile('운세 달력을 보려면 사주가 필요해요'); return; }
    const now = new Date();
    if (!calState.y) { calState.y = now.getFullYear(); calState.m = now.getMonth() + 1; }
    const { y, m } = calState, r = calc(main);
    const list = X3.month(r, y, m, calState.purpose);
    const first = new Date(y, m - 1, 1).getDay();
    const isToday = d => y === now.getFullYear() && m === now.getMonth() + 1 && d === now.getDate();
    const lv = s => s >= 85 ? 4 : s >= 76 ? 3 : s >= 66 ? 2 : s >= 58 ? 1 : 0;
    const sel = calState.sel && list[calState.sel - 1];
    const best = list.filter(x => x.best);
    el.innerHTML = back + `<h2 class="page-title">운세 달력<small>${esc(main.name)}님의 날마다 운세 점수</small></h2>
      <div class="card">
        <div class="cal-nav"><button class="btn sm line" onclick="shiftCal(-1)" aria-label="이전 달">‹</button><b>${y}년 ${m}월</b><button class="btn sm line" onclick="shiftCal(1)" aria-label="다음 달">›</button></div>
        <div class="tabs" style="margin-top:10px"><button class="tab ${!calState.purpose ? 'active' : ''}" onclick="setPurpose('')">점수만</button>${Object.entries(X3.PURPOSE).map(([k, p]) => `<button class="tab ${calState.purpose === k ? 'active' : ''}" onclick="setPurpose('${k}')">${p.name}</button>`).join('')}</div>
        <div class="cal">${['일', '월', '화', '수', '목', '금', '토'].map(w => `<div class="cal-w">${w}</div>`).join('')}${'<div></div>'.repeat(first)}${list.map(x => `<button class="cal-d lv${lv(x.score)} ${isToday(x.d) ? 'today' : ''} ${x.best ? 'best' : ''} ${calState.sel === x.d ? 'sel' : ''}" onclick="selCal(${x.d})"><span>${x.d}</span><small>${x.score}</small>${x.best ? '<i>★</i>' : ''}</button>`).join('')}</div>
        <div class="cal-legend"><span class="lv0"></span>조심 <span class="lv2"></span>보통 <span class="lv4"></span>좋음 ${calState.purpose ? '<b style="color:var(--gold2)">★</b> 길일' : ''}</div>
      </div>
      ${calState.purpose ? `<div class="card"><h2>${X3.PURPOSE[calState.purpose].name} 길일</h2>
        ${best.length ? `<p>${m}월에는 <b style="color:var(--gold2)">${best.map(x => x.d + '일').join(', ')}</b>이 좋아요. ${X3.PURPOSE[calState.purpose].text}이에요.</p>` : '<p>이달에는 특별히 좋은 날이 적어요. 다음 달도 살펴보세요.</p>'}
        <p class="muted small" style="margin-bottom:0">내 일간과 그날 일진의 관계, 일지와의 충·합으로 고른 날이에요. 일지와 충인 날은 제외했어요.</p></div>` : ''}
      ${sel ? `<div class="card"><h2>${m}월 ${sel.d}일 · ${S.pillarName(sel.dp)}일<span class="hz">${sel.score}점</span></h2>
        <p><b style="color:var(--gold2)">${sel.title}</b> · ${T.daily[sel.god].body}</p>
        ${sel.rel === '충' ? '<p class="small" style="color:#fdba74">일지와 충이 드는 날이라 이동·계약은 신중하게.</p>' : sel.rel === '합' ? '<p class="small" style="color:#86efac">일지와 합이 드는 날이라 사람 운이 좋아요.</p>' : ''}
        <button class="btn block ghost" onclick="openDay(${sel.d})">이날 운세 자세히 보기</button></div>` : '<p class="muted small" style="text-align:center">날짜를 누르면 그날 운세를 볼 수 있어요.</p>'}`;
  }
  window.shiftCal = n => { calState.m += n; if (calState.m < 1) { calState.m = 12; calState.y--; } if (calState.m > 12) { calState.m = 1; calState.y++; } calState.y = Math.max(1901, Math.min(2049, calState.y)); calState.sel = null; renderCalendar(); };
  window.setPurpose = k => { calState.purpose = k; renderCalendar(); };
  window.selCal = d => { calState.sel = calState.sel === d ? null : d; renderCalendar(); };
  window.openDay = d => {
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const target = new Date(calState.y, calState.m - 1, d);
    dayOffset = Math.round((target - t) / 86400000); homePick = null;
    switchView('home');
  };

  // ---------- 여러 사람과 궁합 비교 ----------
  function compareCard(pa, ra) {
    const others = Store.list().filter(p => p.id !== pa.id);
    if (others.length < 2) return '';
    const rows = others.map(p => { try { return { p, c: X.compat(ra, pa, calc(p), p) }; } catch (e) { return null; } }).filter(Boolean).sort((a, b) => b.c.score - a.c.score);
    return `<div class="card"><h2>${esc(pa.name)}님과 모두의 궁합<span class="hz">높은 순</span></h2>
      ${rows.map((x, k) => `<button class="cmp-row" onclick="setCompat('b','${x.p.id}');window.scrollTo(0,0)"><span class="cmp-rank">${k + 1}</span><b>${esc(x.p.name)}</b><span class="cmp-bar"><i style="width:${x.c.score}%"></i></span><span class="cmp-score">${x.c.score}</span></button>`).join('')}</div>`;
  }

  // ---------- 출석 도장 ----------
  const ATTEND_KEY = 'saju_attend';
  function attend() {
    const days = readJSON(ATTEND_KEY, []), k = todayKey();
    if (!days.includes(k)) { days.push(k); writeJSON(ATTEND_KEY, days.slice(-400)); }
    const set = new Set(days);
    let streak = 0; const d = new Date();
    while (set.has(todayKey(d))) { streak++; d.setDate(d.getDate() - 1); }
    return { streak, total: set.size, set };
  }
  const BADGES = [[3, '🌱', '새싹'], [7, '🌙', '초승달'], [30, '🌕', '보름달'], [100, '⭐', '별자리']];
  function attendCard() {
    const a = attend(), week = [];
    const d = new Date(); d.setDate(d.getDate() - 6);
    for (let i = 0; i < 7; i++) { week.push({ k: todayKey(d), w: '일월화수목금토'[d.getDay()], today: i === 6 }); d.setDate(d.getDate() + 1); }
    const got = BADGES.filter(b => a.total >= b[0]), next = BADGES.find(b => a.total < b[0]);
    return `<div class="card attend"><h2>출석 도장<span class="hz">${a.streak >= 2 ? `🔥 ${a.streak}일 연속` : `총 ${a.total}일`}</span></h2>
      <div class="stamps">${week.map(x => `<div class="stamp ${a.set.has(x.k) ? 'on' : ''} ${x.today ? 'today' : ''}"><i>${a.set.has(x.k) ? '☾' : ''}</i><small>${x.w}</small></div>`).join('')}</div>
      <p class="small muted" style="margin:8px 0 0">${got.length ? `배지 ${got.map(b => b[1] + b[2]).join(' ')}` : '매일 들러서 운세를 확인하면 배지를 모을 수 있어요.'}${next ? ` · ${next[1]} ${next[2]} 배지까지 ${next[0] - a.total}일` : ''}</p></div>`;
  }

  // ---------- 내 정보 / 로그인 ----------
  let authMode = 'login';
  window.setAuthMode = m => { authMode = m; renderMy(); };
  function renderMy() {
    const el = $('view-my'), cloud = window.SajuCloud;
    const head = `<h2 class="page-title">내 정보</h2>` + notifyCard();
    if (!cloud) { el.innerHTML = head + `<div class="card"><p class="muted">로그인 기능을 불러오는 중이에요. 인터넷 연결을 확인해 주세요. 로그인 없이도 사주는 볼 수 있지만, 앱을 닫으면 사라져요.</p></div>`; return; }
    if (Store.user) {
      el.innerHTML = head + `<div class="card"><p><b>${esc(Store.user.email)}</b></p><p class="muted">저장한 사주 ${Store.list().length}개가 계정에 보관되어 있어요.</p>
        ${Store.cloudError ? `<div class="sync-note warn">⚠️ ${esc(Store.cloudError)}</div>` : ''}
        <button class="btn line block" onclick="doLogout()">로그아웃</button></div>`;
      return;
    }
    const isSignup = authMode === 'signup';
    el.innerHTML = head + `<div class="card">
      <h2>${isSignup ? '회원가입' : '로그인'}</h2>
      <p class="muted small">로그인하면 저장한 사주를 계정에 보관하고 다른 기기에서도 볼 수 있어요. 위렌트 계정으로도 로그인돼요. 로그인하지 않으면 사주를 폰에 저장하지 않아요. 지금 보고 있는 사주는 로그인할 때 계정으로 옮겨져요.</p>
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
  window.doLogout = async function () { await window.SajuCloud.signOut(); clearSWData(); toast('로그아웃했어요.'); };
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
