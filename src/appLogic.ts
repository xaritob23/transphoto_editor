import { appMarkup } from './appMarkup';

let _initialized = false;

export function initApp() {
  if (_initialized) return;
  const root = document.getElementById('root');
  if (!root) return;
  _initialized = true;
  root.innerHTML = appMarkup;

  // ================= ДАННЫЕ =================
  let localDb: any = { cities: [], systems: [], vehicles: [], vehicleModels: {} };
  const state: any = { currentCityId: null, currentSystemId: null, currentVehicleId: null, currentPage: 'home', sortKey: 'num', sortDir: 1 };
  let _dupSourceId: string | null = null;
  let _dupDir = 1;
  let _dupCount = 1;
  let _snapParts: { dataUrl: string; name: string }[] = [];

  const STATUS_MAP: Record<string, { label: string; color: string }> = {
    active: { label: 'Эксплуатируется', color: 'var(--st-active)' },
    notactive: { label: 'Не эксплуатируется', color: 'var(--st-notactive)' },
    withdrawn: { label: 'Выведен / ожидание', color: 'var(--st-withdrawn)' },
    retired: { label: 'Списан', color: 'var(--st-retired)' },
    unknown: { label: 'Местон. неизвестно', color: 'var(--st-unknown)' },
    rebuild: { label: 'КВР / модернизация', color: 'var(--st-rebuild)' },
    renumbered: { label: 'Перенумерован', color: 'var(--st-renumbered)' },
    transferred: { label: 'Передан в др. город', color: 'var(--st-transferred)' },
    replate: { label: 'Смена госномера', color: 'var(--st-replate)' },
    notcity: { label: 'Не экспл. в городе', color: 'var(--st-notcity)' }
  };
  const STATUS_HEX: Record<string, string> = {
    active: '#ffffff',
    notactive: '#fff59d',
    withdrawn: '#cfd8dc',
    retired: '#ffccbc',
    unknown: '#ffe0b2',
    rebuild: '#b3e5fc',
    renumbered: '#d1c4e9',
    transferred: '#f8bbd0',
    replate: '#bbdefb',
    notcity: '#c8e6c9'
  };
  const ARCHIVE_STATUSES = ['retired', 'transferred', 'unknown', 'rebuild', 'renumbered'];
  const TYPE_MAP: Record<string, string> = { tram: 'Трамвай', trolleybus: 'Троллейбус', bus: 'Автобус', metro: 'Метро', ebus: 'Электробус', monorail: 'Монорельс', funicular: 'Фуникулёр', mover: 'Мувер (АТН)', maglev: 'Маглев', translor: 'Транслор' };
  const SYS_STATUS_MAP: Record<string, { symbol: string; label: string }> = {
    active: { symbol: '●', label: 'действующее предприятие' },
    no_pass: { symbol: '○', label: 'предприятие без пассажирского движения' },
    factory: { symbol: 'З', label: 'завод' },
    museum: { symbol: 'М', label: 'музей' },
    building: { symbol: 'С', label: 'строящееся предприятие' },
    unreal: { symbol: 'Н', label: 'нереализованный проект' },
    closed: { symbol: '×', label: 'предприятие закрыто' }
  };

  const $ = (id: string) => document.getElementById(id) as any;

  // ================= ТЕМЫ =================
  function applyTheme(theme: string) {
    const allowed = ['win10-light', 'win10-dark', 'aero', 'modern', 'gradient-light', 'gradient-dark'];
    const t = allowed.includes(theme) ? theme : 'gradient-light';
    document.body.setAttribute('data-theme', t);
    const sel = $('set-theme');
    if (sel) sel.value = t;
  }
  function changeTheme(theme: string) {
    applyTheme(theme);
    try { localStorage.setItem('tp_theme', theme); } catch (e) {}
  }
  function openSettingsModal() {
    let savedTheme = 'gradient-light';
    try { savedTheme = localStorage.getItem('tp_theme') || 'gradient-light'; } catch (e) {}
    applyTheme(savedTheme);
    openModal('modal-settings');
  }

  // ================= СОХРАНЕНИЕ И ЗАГРУЗКА =================
  function saveDB() {
    const data = { __format: 'transphoto_sttst_v1', savedAt: new Date().toISOString(), ...localDb };
    const content = JSON.stringify(data, null, 2);
    const blob = new Blob([content], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'database.sttst';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function loadDB(event: any) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e: any) => {
      try {
        const data = JSON.parse(e.target.result);
        if (confirm('Заменить текущие данные загруженными?')) {
          localDb = {
            cities: data.cities || (data.city ? [data.city] : []),
            systems: data.systems || [],
            vehicles: data.vehicles || [],
            vehicleModels: data.vehicleModels || {}
          };
          saveToLocalStorage();
          showPage('home');
          alert('База загружена!');
        }
      } catch (err: any) {
        alert('Ошибка JSON: ' + err.message);
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  }
  function loadFromLocalStorage() {
    try {
      const saved = localStorage.getItem('tp_local_db');
      if (saved) localDb = JSON.parse(saved);
      if (!localDb.cities) localDb.cities = [];
      if (!localDb.systems) localDb.systems = [];
      if (!localDb.vehicles) localDb.vehicles = [];
    } catch (e) {}
  }
  function saveToLocalStorage() {
    try { localStorage.setItem('tp_local_db', JSON.stringify(localDb)); } catch (e) {}
  }

  // ================= НАВИГАЦИЯ =================
  function showPage(page: string) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const el = document.getElementById(`page-${page}`);
    if (el) el.classList.add('active');
    state.currentPage = page;

    if (page === 'home') renderHome();
    if (page === 'cities') renderCitiesPage();
    if (page === 'city') renderCityPage();
    if (page === 'vehicleList') renderVehicleList();
    if (page === 'vehicle') renderVehiclePage();
    updateSidebar();
    updateNavButtons();
  }
  function updateNavButtons() {
    const city = localDb.cities.find((c: any) => c.id === state.currentCityId);
    const sys = localDb.systems.find((s: any) => s.id === state.currentSystemId);
    const veh = localDb.vehicles.find((v: any) => v.id === state.currentVehicleId);

    $('nav-city').style.display = city ? '' : 'none';
    $('nav-list').style.display = sys ? '' : 'none';
    $('nav-vehicle').style.display = veh ? '' : 'none';

    if (city) $('nav-city-name').textContent = city.name;
    if (sys) $('nav-list-name').textContent = sys.name;
    if (veh) $('nav-vehicle-name').textContent = '#' + (veh.num || 'б/н');

    const bc = $('breadcrumb-content');
    let p = ['<a onclick="showPage(\'home\')">Главная</a>'];
    if (state.currentPage === 'cities') p.push('Все города');
    if (city && ['city', 'vehicleList', 'vehicle'].includes(state.currentPage)) p.push(`<a onclick="showPage('city')">${esc(city.name)}</a>`);
    if (sys && ['vehicleList', 'vehicle'].includes(state.currentPage)) p.push(`<a onclick="showPage('vehicleList')">${esc(sys.name)}</a>`);
    if (veh && state.currentPage === 'vehicle') p.push(`#${esc(veh.num || 'б/н')}`);
    bc.innerHTML = p.join(' &rsaquo; ');
  }
  function updateSidebar() {
    const ul = $('sidebar-cities');
    ul.innerHTML = localDb.cities.map((c: any) => `<li><button class="${state.currentCityId === c.id ? 'active' : ''}" onclick="openCity('${c.id}')">🏙 ${esc(c.name)}</button></li>`).join('');

    const ssec = $('sb-systems-section');
    const sul = $('sidebar-systems');
    if (state.currentCityId) {
      ssec.style.display = 'block';
      const systems = localDb.systems.filter((s: any) => s.cityId === state.currentCityId);
      sul.innerHTML = systems.map((s: any) => {
        const sym = SYS_STATUS_MAP[s.sysStatus]?.symbol || '●';
        return `<li><button class="${state.currentSystemId === s.id ? 'active' : ''}" onclick="openSystem('${s.id}')">${sym} ${esc(s.name)}</button></li>`;
      }).join('');
    } else ssec.style.display = 'none';

    $('sb-add-system').style.display = state.currentCityId ? 'block' : 'none';
    $('sb-add-vehicle').style.display = state.currentSystemId ? 'block' : 'none';
  }

  function esc(s: any) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ================= ГЛАВНАЯ И ГОРОДА =================
  function renderHome() {
    $('stat-cities').textContent = localDb.cities.length;
    $('stat-systems').textContent = localDb.systems.length;
    $('stat-vehicles').textContent = localDb.vehicles.length;
    $('stat-active').textContent = localDb.vehicles.filter((v: any) => v.status === 'active').length;

    const groups: Record<string, any[]> = {};
    localDb.cities.forEach((c: any) => {
      const country = (c.country || '— без страны —').trim() || '— без страны —';
      if (!groups[country]) groups[country] = [];
      groups[country].push(c);
    });
    const sortedCountries = Object.keys(groups).sort((a, b) => a.localeCompare(b, 'ru'));

    $('home-cities-grouped').innerHTML = sortedCountries.map(country => {
      const cities = groups[country].sort((a: any, b: any) => (a.name || '').localeCompare(b.name || '', 'ru'));
      return `<div style="margin-bottom:12px; border-bottom:1px solid var(--border); padding-bottom:8px;">
        <div style="font-weight:bold; font-size:14px; margin-bottom:8px; color:var(--acc);">🌍 ${esc(country)} <span style="font-size:11px; color:var(--text-dim); font-weight:normal;">(${cities.length})</span></div>
        <div class="cities-grid">
          ${cities.map((c: any) => `
            <div class="city-card" onclick="openCity('${c.id}')">
              <div class="city-card-name">🏙 ${esc(c.name)}</div>
              <div class="city-card-meta">${esc(c.region || '')}</div>
            </div>
          `).join('')}
        </div>
      </div>`;
    }).join('') || '<p style="color:var(--text-dim)">Нет городов</p>';
  }

  function renderCitiesPage() {
    $('cities-grid').innerHTML = localDb.cities.map((c: any) => `
      <div class="city-card" onclick="openCity('${c.id}')">
        <div class="city-card-name">🏙 ${esc(c.name)}</div>
        <div class="city-card-meta">${esc(c.country || '')}</div>
      </div>
    `).join('') || '<p style="color:var(--text-dim)">Нет городов</p>';
  }

  // ================= ГОРОД =================
  function openCity(id: string) { state.currentCityId = id; state.currentSystemId = null; state.currentVehicleId = null; showPage('city'); }
  function renderCityPage() {
    const c = localDb.cities.find((x: any) => x.id === state.currentCityId);
    if (!c) return;
    $('city-page-name').textContent = '🏙 ' + c.name;
    $('city-page-subtitle').textContent = c.subtitle || '';
    $('city-editor-line').textContent = c.editor ? 'Редактор: ' + c.editor : '';

    $('city-info-table').innerHTML = `
      <tr><th>Страна</th><td>${esc(c.country || '—')}</td></tr>
      <tr><th>Регион</th><td>${esc(c.region || '—')}</td></tr>
      <tr><th>Население</th><td>${esc(c.population || '—')}</td></tr>
      <tr><th>Площадь</th><td>${c.area ? esc(c.area) + ' км²' : '—'}</td></tr>
      <tr><th>Основан</th><td>${esc(c.year || '—')}</td></tr>
      <tr><th>Контакты</th><td>${esc(c.website || '—')}</td></tr>
    `;
    $('city-info-text').textContent = c.desc || 'Нет описания';

    const systems = localDb.systems.filter((s: any) => s.cityId === c.id);
    $('systems-cards').innerHTML = systems.map((s: any) => `
      <div class="city-card" style="margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:8px;" onclick="openSystem('${s.id}')">
        <div>
          <div class="city-card-name">${SYS_STATUS_MAP[s.sysStatus]?.symbol || '●'} ${esc(s.name)}</div>
          <div class="city-card-meta" style="font-size:11px;">${(s.types || []).map((t: string) => TYPE_MAP[t] || t).join(', ')}</div>
        </div>
        <div style="display:flex; gap:6px; flex-shrink:0;">
          <button class="btn-win" style="padding:2px 8px; font-size:11px;" onclick="event.stopPropagation(); openEditSystemModal('${s.id}')">✏️</button>
          <button class="btn-win danger" style="padding:2px 8px; font-size:11px;" onclick="event.stopPropagation(); deleteSystem('${s.id}')">🗑</button>
        </div>
      </div>
    `).join('') || '<p style="color:var(--text-dim)">Нет предприятий</p>';
  }

  function quickSearchVehicle() {
    const num = ($('quick-search-num').value || '').trim();
    const type = $('quick-search-type').value;
    if (!num && !type) { alert('Введите номер или выберите тип'); return; }

    const matches = localDb.vehicles.filter((v: any) => {
      if (num && (v.num || '') !== num && (v.serial || '') !== num && (v.extra_num || '') !== num && (v.gos_num || '') !== num) return false;
      if (type && v.type !== type) return false;
      return true;
    });

    if (!matches.length) { alert('Ничего не найдено'); return; }

    const firstMatch = matches[0];
    state.currentCityId = firstMatch.cityId;
    state.currentSystemId = firstMatch.systemId;

    if (matches.length === 1) {
      state.currentVehicleId = firstMatch.id;
      showPage('vehicle');
    } else {
      showPage('vehicleList');
      setTimeout(() => {
        $('vlist-filter').value = num;
        filterVehicleList();
      }, 100);
    }
  }

  // ================= ГОРОДА И ПРЕДПРИЯТИЯ CRUD =================
  function addCityDepot(label = '') {
    const list = $('city-depots-list');
    if (!list) return;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex; gap:6px; align-items:center; margin-bottom:6px;';
    row.innerHTML = `<input type="text" class="city-depot-label win-input" style="flex:1;" value="${esc(label)}" placeholder="Название депо...">
                     <button type="button" class="btn-win danger" onclick="this.parentElement.remove()">✕</button>`;
    list.appendChild(row);
  }
  function getCityDepots() {
    const list = $('city-depots-list');
    if (!list) return [];
    return Array.from(list.querySelectorAll('.city-depot-label')).map((inp: any) => inp.value.trim()).filter(Boolean);
  }
  function openEditCityModal() {
    const c = localDb.cities.find((x: any) => x.id === state.currentCityId);
    if (!c) return;
    $('modal-city-title').textContent = 'Редактировать город';
    $('city-edit-id').value = c.id;
    $('city-name').value = c.name || '';
    $('city-country').value = c.country || '';
    $('city-region').value = c.region || '';
    $('city-population').value = c.population || '';
    $('city-year').value = c.year || '';
    $('city-area').value = c.area || '';
    $('city-subtitle').value = c.subtitle || '';
    $('city-subtitle2').value = c.subtitle2 || '';
    $('city-editor').value = c.editor || '';
    $('city-website').value = c.website || '';
    $('city-desc').value = c.desc || '';

    const dl = $('city-depots-list');
    dl.innerHTML = '';
    (c.depots || []).forEach((d: string) => addCityDepot(d));

    openModal('modal-city');
  }
  function saveCity() {
    const id = $('city-edit-id').value;
    const name = $('city-name').value.trim();
    if (!name) return alert('Введите название');
    const data = {
      id: id || Date.now().toString(),
      name,
      country: $('city-country').value,
      region: $('city-region').value,
      population: $('city-population').value,
      year: $('city-year').value,
      area: $('city-area').value,
      subtitle: $('city-subtitle').value,
      subtitle2: $('city-subtitle2').value,
      editor: $('city-editor').value,
      website: $('city-website').value,
      desc: $('city-desc').value,
      depots: getCityDepots()
    };
    if (id) {
      const idx = localDb.cities.findIndex((x: any) => x.id === id);
      if (idx >= 0) localDb.cities[idx] = { ...localDb.cities[idx], ...data };
    } else {
      localDb.cities.push(data);
      state.currentCityId = data.id;
    }
    saveToLocalStorage();
    closeModal('modal-city');
    showPage('city');
  }
  function deleteCurrentCity() {
    if (!confirm('Удалить город и все данные?')) return;
    localDb.cities = localDb.cities.filter((c: any) => c.id !== state.currentCityId);
    localDb.systems = localDb.systems.filter((s: any) => s.cityId !== state.currentCityId);
    localDb.vehicles = localDb.vehicles.filter((v: any) => v.cityId !== state.currentCityId);
    saveToLocalStorage();
    state.currentCityId = null; state.currentSystemId = null; state.currentVehicleId = null;
    showPage('home');
  }

  function openSystem(id: string) { state.currentSystemId = id; state.currentVehicleId = null; showPage('vehicleList'); }
  function openEditSystemModal(id: string) {
    const s = localDb.systems.find((x: any) => x.id === id);
    if (!s) return;
    $('modal-system-title').textContent = 'Редактировать предприятие';
    $('system-edit-id').value = s.id;
    $('system-name').value = s.name || '';
    $('system-status').value = s.sysStatus || 'active';
    $('system-founded').value = s.founded || '';
    $('system-length').value = s.length || '';
    $('system-routes').value = s.routes || '';
    $('system-depots').value = s.depots || '';
    $('system-note').value = s.note || '';

    const checks = document.querySelectorAll('#system-types-checks input') as any;
    checks.forEach((cb: any) => cb.checked = (s.types || []).includes(cb.value));
    openModal('modal-system');
  }
  function openModal(id: string) {
    if (id === 'modal-system' && !$('system-edit-id').value) {
      $('modal-system-title').textContent = 'Добавить предприятие';
      ['system-name', 'system-founded', 'system-length', 'system-routes', 'system-depots', 'system-note'].forEach(f => $(f).value = '');
      $('system-status').value = 'active';
      document.querySelectorAll('#system-types-checks input').forEach((cb: any) => cb.checked = false);
    }
    if (id === 'modal-vehicle' && !$('vehicle-edit-id').value) {
      $('modal-vehicle-title').textContent = 'Добавить ТС';
      ['v-num', 'v-extra-num', 'v-gos-num', 'v-model', 'v-serial', 'v-year', 'v-vin', 'v-depot', 'v-start-date', 'v-arrived', 'v-decommissioned', 'v-routes', 'v-note'].forEach(f => $(f).value = '');
      $('v-status').value = 'active';
      $('v-type').value = 'tram';
    }
    if (id === 'modal-city' && !$('city-edit-id').value) {
      $('modal-city-title').textContent = 'Создать город';
      ['city-name', 'city-country', 'city-region', 'city-population', 'city-year', 'city-area', 'city-subtitle', 'city-subtitle2', 'city-editor', 'city-website', 'city-desc'].forEach(f => $(f).value = '');
      $('city-depots-list').innerHTML = '';
    }
    $(id).classList.add('open');
  }
  function closeModal(id: string) {
    $(id).classList.remove('open');
    if (id === 'modal-city') $('city-edit-id').value = '';
    if (id === 'modal-system') $('system-edit-id').value = '';
    if (id === 'modal-vehicle') $('vehicle-edit-id').value = '';
  }
  function saveSystem() {
    const id = $('system-edit-id').value;
    const name = $('system-name').value.trim();
    if (!name) return alert('Введите название');
    if (!state.currentCityId) return alert('Сначала выберите город');

    const types: string[] = [];
    document.querySelectorAll('#system-types-checks input:checked').forEach((cb: any) => types.push(cb.value));
    const data = {
      id: id || Date.now().toString(),
      cityId: state.currentCityId,
      name, types,
      sysStatus: $('system-status').value,
      founded: $('system-founded').value,
      length: $('system-length').value,
      routes: $('system-routes').value,
      depots: $('system-depots').value,
      note: $('system-note').value
    };
    if (id) {
      const idx = localDb.systems.findIndex((x: any) => x.id === id);
      if (idx >= 0) localDb.systems[idx] = { ...localDb.systems[idx], ...data };
    } else {
      localDb.systems.push(data);
      state.currentSystemId = data.id;
    }
    saveToLocalStorage();
    closeModal('modal-system');
    showPage('city');
  }
  function deleteSystem(id: string) {
    if (!confirm('Удалить предприятие и все ТС?')) return;
    localDb.systems = localDb.systems.filter((s: any) => s.id !== id);
    localDb.vehicles = localDb.vehicles.filter((v: any) => v.systemId !== id);
    if (state.currentSystemId === id) { state.currentSystemId = null; showPage('city'); }
    else showPage('city');
    saveToLocalStorage();
  }

  // ================= СПИСОК ТС =================
  function renderVehicleList() {
    const sys = localDb.systems.find((s: any) => s.id === state.currentSystemId);
    if (!sys) return;
    $('vlist-title').textContent = sys.name;
    $('vlist-subtitle').textContent = (sys.types || []).map((t: string) => TYPE_MAP[t] || t).join(' / ');

    // Populate status filter if empty
    const sf = $('vlist-status-filter');
    if (sf && sf.options.length <= 1) {
      sf.innerHTML = '<option value="">Все статусы</option>' + Object.entries(STATUS_MAP).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
    }

    const vs = localDb.vehicles.filter((v: any) => v.systemId === sys.id);
    const hasExtra = vs.some((v: any) => v.extra_num && String(v.extra_num).trim());
    const hasGos = vs.some((v: any) => v.gos_num && String(v.gos_num).trim());
    const hasSerial = vs.some((v: any) => v.serial && String(v.serial).trim());

    document.querySelectorAll('.col-extra').forEach((el: any) => el.style.display = hasExtra ? '' : 'none');
    document.querySelectorAll('.col-gos').forEach((el: any) => el.style.display = hasGos ? '' : 'none');
    document.querySelectorAll('.col-serial').forEach((el: any) => el.style.display = hasSerial ? '' : 'none');

    filterVehicleList();
  }

  function filterVehicleList() {
    const filter = ($('vlist-filter').value || '').toLowerCase();
    const statusFilter = $('vlist-status-filter').value;

    let all = localDb.vehicles.filter((v: any) => v.systemId === state.currentSystemId);
    if (filter) all = all.filter((v: any) => (v.num || '').toLowerCase().includes(filter) || (v.model || '').toLowerCase().includes(filter) || (v.serial || '').toLowerCase().includes(filter) || (v.extra_num || '').toLowerCase().includes(filter) || (v.gos_num || '').toLowerCase().includes(filter));
    if (statusFilter) all = all.filter((v: any) => v.status === statusFilter);

    const sortFn = (a: any, b: any) => {
      let av = a[state.sortKey] ?? '';
      let bv = b[state.sortKey] ?? '';
      const an = Number(av), bn = Number(bv);
      if (!isNaN(an) && !isNaN(bn) && av !== '' && bv !== '' && String(av).trim() !== '' && String(bv).trim() !== '') { av = an; bv = bn; }
      else { av = String(av).toLowerCase(); bv = String(bv).toLowerCase(); }
      return av < bv ? -state.sortDir : (av > bv ? state.sortDir : 0);
    };

    let main = all.filter((v: any) => !ARCHIVE_STATUSES.includes(v.status)).sort(sortFn);
    let arch = all.filter((v: any) => ARCHIVE_STATUSES.includes(v.status)).sort(sortFn);

    const vsAll = localDb.vehicles.filter((v: any) => v.systemId === state.currentSystemId);
    const hasExtra = vsAll.some((v: any) => v.extra_num && String(v.extra_num).trim());
    const hasGos = vsAll.some((v: any) => v.gos_num && String(v.gos_num).trim());
    const hasSerial = vsAll.some((v: any) => v.serial && String(v.serial).trim());

    const renderRow = (v: any) => `
      <tr style="background: ${STATUS_HEX[v.status] || STATUS_HEX.active}">
        <td><a onclick="openVehicle('${v.id}')">${esc(v.num || 'б/н')}</a></td>
        ${hasExtra ? `<td>${esc(v.extra_num || '—')}</td>` : ''}
        ${hasGos ? `<td>${esc(v.gos_num || '—')}</td>` : ''}
        <td>${esc(v.model || '—')}</td>
        ${hasSerial ? `<td>${esc(v.serial || '—')}</td>` : ''}
        <td>${esc(v.year || '—')}</td>
        <td>${esc(v.arrived || '—')}</td>
        <td>${esc(v.decommissioned || '—')}</td>
        <td>${esc(v.start_date || '—')}</td>
        <td>
          <select onchange="quickStatus('${v.id}', this.value)" style="font-size:11px; padding:2px 4px; max-width:170px; background:rgba(255,255,255,0.6); color:#222; border:1px solid #bbb;">
            ${Object.entries(STATUS_MAP).map(([k, s]) => `<option value="${k}"${k === v.status ? ' selected' : ''}>${s.label}</option>`).join('')}
          </select>
        </td>
        <td title="${esc(v.note || '')}" style="max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(v.note || '—')}</td>
        <td style="white-space:nowrap;">
          <button class="btn-win" style="padding:2px 6px; font-size:11px;" onclick="openVehicle('${v.id}')">👁</button>
          <button class="btn-win" style="padding:2px 6px; font-size:11px;" onclick="openEditVehicleModal('${v.id}')">✏️</button>
          <button class="btn-win" style="padding:2px 6px; font-size:11px;" onclick="openDuplicateModal('${v.id}')">⧉</button>
          <button class="btn-win danger" style="padding:2px 6px; font-size:11px;" onclick="deleteVehicleById('${v.id}')">🗑</button>
        </td>
      </tr>
    `;

    const colCount = 9 + (hasExtra ? 1 : 0) + (hasGos ? 1 : 0) + (hasSerial ? 1 : 0);
    $('vehicle-list-tbody').innerHTML = main.map(renderRow).join('') || `<tr><td colspan="${colCount}" style="text-align:center; padding:20px; color:#666;">Нет действующих ТС</td></tr>`;
    $('archive-list-tbody').innerHTML = arch.map(renderRow).join('') || `<tr><td colspan="${colCount}" style="text-align:center; padding:20px; color:#666;">Нет списанных ТС</td></tr>`;
  }

  function quickStatus(vId: string, newStatus: string) {
    const v = localDb.vehicles.find((x: any) => x.id === vId);
    if (v) { v.status = newStatus; saveToLocalStorage(); filterVehicleList(); }
  }
  function sortV(key: string) {
    if (state.sortKey === key) state.sortDir *= -1;
    else { state.sortKey = key; state.sortDir = 1; }
    filterVehicleList();
  }

  // ================= ПРОФИЛЬ ТС =================
  function openVehicle(id: string) { state.currentVehicleId = id; showPage('vehicle'); }
  function renderVehiclePage() {
    const v = localDb.vehicles.find((x: any) => x.id === state.currentVehicleId);
    if (!v) return;
    $('vehicle-profile-title').textContent = `${v.num || 'б/н'} — ${v.model || 'без модели'}`;
    $('vehicle-data-table').innerHTML = `
      <tr><th>Борт. №</th><td><b>${esc(v.num || '—')}</b></td></tr>
      <tr><th>Доп. №</th><td>${esc(v.extra_num || '—')}</td></tr>
      <tr><th>Гос. №</th><td>${esc(v.gos_num || '—')}</td></tr>
      <tr><th>Тип</th><td>${esc(TYPE_MAP[v.type] || v.type || '—')}</td></tr>
      <tr><th>Модель</th><td>${esc(v.model || '—')}</td></tr>
      <tr><th>Заводской №</th><td>${esc(v.serial || '—')}</td></tr>
      <tr><th>Год постройки</th><td>${esc(v.year || '—')}</td></tr>
      <tr><th>VIN</th><td>${esc(v.vin || '—')}</td></tr>
      <tr><th>Депо</th><td>${esc(v.depot || '—')}</td></tr>
      <tr><th>Начало работы</th><td>${esc(v.start_date || '—')}</td></tr>
      <tr><th>Статус</th><td>${esc(STATUS_MAP[v.status]?.label || v.status || '—')}</td></tr>
      <tr><th>Поступил</th><td>${esc(v.arrived || '—')}</td></tr>
      <tr><th>Списан</th><td>${esc(v.decommissioned || '—')}</td></tr>
      <tr><th>Маршруты</th><td>${esc(v.routes || '—')}</td></tr>
      <tr><th>Примечание</th><td>${esc(v.note || '—')}</td></tr>
    `;
  }
  function openEditVehicleModal(vId?: string) {
    const v = localDb.vehicles.find((x: any) => x.id === (vId || state.currentVehicleId));
    if (!v) return;
    $('modal-vehicle-title').textContent = 'Редактировать ТС';
    $('vehicle-edit-id').value = v.id;
    $('v-num').value = v.num || '';
    $('v-extra-num').value = v.extra_num || '';
    $('v-gos-num').value = v.gos_num || '';
    $('v-model').value = v.model || '';
    $('v-serial').value = v.serial || '';
    $('v-year').value = v.year || '';
    $('v-vin').value = v.vin || '';
    $('v-depot').value = v.depot || '';
    $('v-start-date').value = v.start_date || '';
    $('v-status').value = v.status || 'active';
    $('v-type').value = v.type || 'tram';
    $('v-arrived').value = v.arrived || '';
    $('v-decommissioned').value = v.decommissioned || '';
    $('v-routes').value = v.routes || '';
    $('v-note').value = v.note || '';
    openModal('modal-vehicle');
  }
  function saveVehicle() {
    const id = $('vehicle-edit-id').value;
    const num = $('v-num').value.trim();
    const model = $('v-model').value.trim();
    if (!num || !model) return alert('Заполните борт. номер и модель');
    if (!state.currentCityId || !state.currentSystemId) return alert('Выберите город и предприятие');

    const data = {
      id: id || Date.now().toString(),
      cityId: state.currentCityId,
      systemId: state.currentSystemId,
      num, model,
      extra_num: $('v-extra-num').value,
      gos_num: $('v-gos-num').value,
      serial: $('v-serial').value,
      year: $('v-year').value,
      vin: $('v-vin').value,
      depot: $('v-depot').value,
      start_date: $('v-start-date').value,
      status: $('v-status').value,
      type: $('v-type').value,
      arrived: $('v-arrived').value,
      decommissioned: $('v-decommissioned').value,
      routes: $('v-routes').value,
      note: $('v-note').value
    };
    if (id) {
      const idx = localDb.vehicles.findIndex((x: any) => x.id === id);
      if (idx >= 0) localDb.vehicles[idx] = { ...localDb.vehicles[idx], ...data };
    } else {
      localDb.vehicles.push(data);
    }
    saveToLocalStorage();
    closeModal('modal-vehicle');
    showPage('vehicleList');
  }
  function deleteCurrentVehicle() {
    if (!confirm('Удалить ТС?')) return;
    localDb.vehicles = localDb.vehicles.filter((v: any) => v.id !== state.currentVehicleId);
    saveToLocalStorage();
    state.currentVehicleId = null;
    showPage('vehicleList');
  }
  function deleteVehicleById(id: string) {
    if (!confirm('Удалить ТС?')) return;
    localDb.vehicles = localDb.vehicles.filter((v: any) => v.id !== id);
    if (state.currentVehicleId === id) state.currentVehicleId = null;
    saveToLocalStorage();
    filterVehicleList();
  }

  // ================= ДУБЛИРОВАНИЕ =================
  function openDuplicateModal(vId: string) {
    _dupSourceId = vId; _dupDir = 1; _dupCount = 1;
    $('dup-count').value = '1';
    setDupDir(1);
    openModal('modal-duplicate');
  }
  function setDupDir(dir: number) {
    _dupDir = dir;
    ['dup-minus', 'dup-same', 'dup-plus'].forEach(id => $(id).classList.remove('primary'));
    if (dir === -1) $('dup-minus').classList.add('primary');
    if (dir === 0) $('dup-same').classList.add('primary');
    if (dir === 1) $('dup-plus').classList.add('primary');
    updateDupPreview();
  }
  function updateDupCount(val: string) { _dupCount = Math.max(1, Math.min(50, parseInt(val) || 1)); updateDupPreview(); }
  function updateDupPreview() {
    const v = localDb.vehicles.find((x: any) => x.id === _dupSourceId);
    if (!v) return;
    const baseNum = v.num || '';
    const parsed = parseInt(baseNum, 10);
    const isNumeric = /^\d+$/.test(baseNum);
    const previews: string[] = [];
    for (let i = 1; i <= _dupCount; i++) {
      if (isNumeric && !isNaN(parsed)) {
        const delta = _dupDir === 0 ? 0 : _dupDir * i;
        previews.push(String(parsed + delta).padStart(baseNum.length, '0'));
      } else {
        previews.push(baseNum + (_dupDir !== 0 ? (_dupDir > 0 ? `+${_dupDir * i}` : `${_dupDir * i}`) : ''));
      }
    }
    $('dup-preview').textContent = previews.join(', ');
  }
  function confirmDuplicate() {
    const v = localDb.vehicles.find((x: any) => x.id === _dupSourceId);
    if (!v) return;
    const baseNum = v.num || '';
    const parsed = parseInt(baseNum, 10);
    const isNumeric = /^\d+$/.test(baseNum);
    for (let i = 1; i <= _dupCount; i++) {
      const copy = JSON.parse(JSON.stringify(v));
      copy.id = Date.now().toString() + '_' + i + '_' + Math.random().toString(36).slice(2, 6);
      if (isNumeric && !isNaN(parsed)) {
        const delta = _dupDir === 0 ? 0 : _dupDir * i;
        copy.num = String(parsed + delta).padStart(baseNum.length, '0');
      } else {
        copy.num = baseNum; // non-numeric: keep same
      }
      localDb.vehicles.push(copy);
    }
    saveToLocalStorage();
    closeModal('modal-duplicate');
    filterVehicleList();
  }

  // ================= ПЕРЕВОД =================
  function openTransferModal(vId: string) {
    const ids = vId ? [vId] : [];
    if (!ids.length) return alert('Ничего не выбрано');
    (state as any)._transferIds = ids;

    const byCity: Record<string, any[]> = {};
    localDb.systems.forEach((s: any) => {
      if (!byCity[s.cityId]) byCity[s.cityId] = [];
      byCity[s.cityId].push(s);
    });
    let html = '';
    localDb.cities.forEach((c: any) => {
      if (!byCity[c.id]) return;
      html += `<div style="background:var(--bg-page); padding:6px 12px; font-weight:bold; font-size:12px;">🏙 ${esc(c.name)}</div>`;
      byCity[c.id].forEach((s: any) => {
        html += `<div style="padding:10px 16px; border-bottom:1px solid var(--border); cursor:pointer;" onmouseover="this.style.background='rgba(127,127,127,0.08)'" onmouseout="this.style.background='transparent'" onclick="confirmTransfer('${s.id}')">🚌 ${esc(s.name)}</div>`;
      });
    });
    $('transfer-list').innerHTML = html || '<div style="padding:16px; color:var(--text-dim)">Нет доступных предприятий</div>';
    openModal('modal-transfer');
  }
  function confirmTransfer(sysId: string) {
    const sys = localDb.systems.find((s: any) => s.id === sysId);
    if (!sys) return;
    ((state as any)._transferIds || []).forEach((id: string) => {
      const v = localDb.vehicles.find((x: any) => x.id === id);
      if (v) { v.systemId = sys.id; v.cityId = sys.cityId; }
    });
    saveToLocalStorage();
    closeModal('modal-transfer');
    filterVehicleList();
  }

  // ================= СНАПШОТ (TransPhoto style, split into parts) =================
  function openSnapshotModal() {
    const modal = $('modal-snapshot');
    const statusEl = $('snap-status');
    const partsWrap = $('snap-parts');
    const dlAllBtn = $('snap-download-all');
    modal.classList.add('open');
    partsWrap.innerHTML = '';
    dlAllBtn.style.display = 'none';
    _snapParts = [];

    try {
      const sys = state.currentSystemId ? localDb.systems.find((s: any) => s.id === state.currentSystemId) : null;
      if (!sys) { alert('Откройте список ТС какого-либо предприятия'); modal.classList.remove('open'); return; }
      const city = state.currentCityId ? localDb.cities.find((c: any) => c.id === state.currentCityId) : null;

      let all = localDb.vehicles.filter((v: any) => v.systemId === state.currentSystemId);
      const f = ($('vlist-filter').value || '').toLowerCase();
      const sf = $('vlist-status-filter').value;
      if (f) all = all.filter((v: any) => (v.num || '').toLowerCase().includes(f) || (v.model || '').toLowerCase().includes(f) || (v.serial || '').toLowerCase().includes(f) || (v.extra_num || '').toLowerCase().includes(f) || (v.gos_num || '').toLowerCase().includes(f));
      if (sf) all = all.filter((v: any) => v.status === sf);

      let main = all.filter((v: any) => !ARCHIVE_STATUSES.includes(v.status));
      let arch = all.filter((v: any) => ARCHIVE_STATUSES.includes(v.status));
      const sortFn = (a: any, b: any) => {
        let av = a[state.sortKey] ?? '';
        let bv = b[state.sortKey] ?? '';
        const an = Number(av), bn = Number(bv);
        if (!isNaN(an) && !isNaN(bn) && av !== '' && bv !== '' && String(av).trim() !== '' && String(bv).trim() !== '') { av = an; bv = bn; }
        else { av = String(av).toLowerCase(); bv = String(bv).toLowerCase(); }
        return av < bv ? -state.sortDir : (av > bv ? state.sortDir : 0);
      };
      main.sort(sortFn); arch.sort(sortFn);

      if (!main.length && !arch.length) { alert('Нет ТС для отображения'); modal.classList.remove('open'); return; }

      // Build items sequence
      type Item = { kind: 'row'; v: any } | { kind: 'section'; title: string };
      const items: Item[] = [];
      main.forEach((v: any) => items.push({ kind: 'row', v }));
      if (arch.length) {
        items.push({ kind: 'section', title: 'Списанные и прочие' });
        arch.forEach((v: any) => items.push({ kind: 'row', v }));
      }

      const MAX_ITEMS_PER_PART = 60;
      const chunks: Item[][] = [];
      for (let i = 0; i < items.length; i += MAX_ITEMS_PER_PART) chunks.push(items.slice(i, i + MAX_ITEMS_PER_PART));

      statusEl.textContent = chunks.length > 1
        ? `Таблица большая (${items.length} строк). Она будет разделена на ${chunks.length} части для сохранения.`
        : `Готовится изображение (${items.length} строк)…`;

      // Columns config (TransPhoto-like)
      const vsAll = localDb.vehicles.filter((v: any) => v.systemId === state.currentSystemId);
      const hasExtra = vsAll.some((v: any) => v.extra_num && String(v.extra_num).trim());
      const hasGos = vsAll.some((v: any) => v.gos_num && String(v.gos_num).trim());
      const hasSerial = vsAll.some((v: any) => v.serial && String(v.serial).trim());
      const isFactory = sys.sysStatus === 'factory';

      const cols: { title: string; w: number; align?: 'left' | 'center' | 'right'; get: (v: any) => string; numCol?: boolean }[] = [];
      cols.push({ title: isFactory ? 'Зав. №' : '№', w: 70, align: 'right', get: v => isFactory ? (v.serial || 'б/н') : (v.num || 'б/н'), numCol: true });
      if (hasExtra) cols.push({ title: 'Доп. №', w: 80, align: 'right', get: v => v.extra_num || '' });
      if (hasGos) cols.push({ title: 'Гос. №', w: 110, get: v => v.gos_num || '' });
      cols.push({ title: 'Модель', w: 240, get: v => v.model || '' });
      if (hasSerial) cols.push({ title: 'Зав. №', w: 90, get: v => v.serial || '' });
      cols.push({ title: 'Вып.', w: 55, align: 'center', get: v => v.year || '' });
      cols.push({ title: 'С', w: 80, align: 'center', get: v => v.arrived || '' });
      cols.push({ title: 'По', w: 80, align: 'center', get: v => v.decommissioned || '' });
      cols.push({ title: 'Состояние', w: 170, get: v => STATUS_MAP[v.status]?.label || v.status || '' });
      cols.push({ title: 'Примечание', w: 220, get: v => v.note || '' });

      const parts = chunks.map((chunk, idx) => renderSnapshotPart(chunk, idx + 1, chunks.length, cols, sys, city, main.length, arch.length));
      _snapParts = parts;

      parts.forEach((p, i) => {
        const div = document.createElement('div');
        div.className = 'snap-part';
        div.innerHTML = `
          <div class="snap-part-header">
            <span><b>Часть ${i + 1} из ${parts.length}</b> — ${p.name}</span>
            <div style="display:flex; gap:6px;">
              <button class="btn-win" onclick="copySnapshotPart(${i})">📋 Копировать</button>
              <button class="btn-win primary" onclick="downloadSnapshotPart(${i})">⬇️ Скачать PNG</button>
            </div>
          </div>
          <img src="${p.dataUrl}" alt="Часть ${i + 1}">
        `;
        partsWrap.appendChild(div);
      });

      if (parts.length > 1) dlAllBtn.style.display = '';
      statusEl.textContent = chunks.length > 1
        ? `Готово: ${items.length} строк разделены на ${chunks.length} части. Сохраните каждую часть отдельно или нажмите «Скачать все части».`
        : `Готово: ${items.length} строк.`;

    } catch (e: any) {
      console.error('[snapshot]', e);
      statusEl.textContent = 'Ошибка: ' + (e?.message || e);
    }
  }

  function renderSnapshotPart(
    chunk: Array<{ kind: 'row'; v: any } | { kind: 'section'; title: string }>,
    partNum: number, partTotal: number,
    cols: { title: string; w: number; align?: string; get: (v: any) => string; numCol?: boolean }[],
    sys: any, city: any, mainCount: number, archCount: number
  ) {
    const pad = 14;
    const titleH = 28;
    const subH = 18;
    const headerRowH = 24;
    const rowH = 22;
    const sectionH = 22;
    const topArea = pad + titleH + subH + 6;
    const tableW = cols.reduce((s, c) => s + c.w, 0);
    const totalW = pad * 2 + tableW;
    let tableH = headerRowH;
    chunk.forEach((it) => { tableH += it.kind === 'section' ? sectionH : rowH; });
    const totalH = topArea + tableH + pad;

    const canvas = document.createElement('canvas');
    const scale = 2;
    canvas.width = Math.ceil(totalW * scale);
    canvas.height = Math.ceil(totalH * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);

    // Background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, totalW, totalH);

    // Title (TransPhoto-like simple header)
    ctx.fillStyle = '#222222';
    ctx.font = 'bold 15px Tahoma, Verdana, Arial, sans-serif';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    const cityName = city ? city.name : '';
    const titleText = `Список подвижного состава: ${cityName ? cityName + ', ' : ''}${sys.name}`;
    ctx.fillText(titleText, pad, pad);

    ctx.fillStyle = '#555555';
    ctx.font = '11px Tahoma, Verdana, Arial, sans-serif';
    const sysTypes = (sys.types || []).map((t: string) => TYPE_MAP[t] || t).join(', ');
    let sub = `${sysTypes ? sysTypes + ' · ' : ''}Всего: ${mainCount}${archCount ? `, списанные и пр.: ${archCount}` : ''}`;
    if (partTotal > 1) sub += ` · Часть ${partNum}/${partTotal}`;
    ctx.fillText(sub, pad, pad + titleH);

    // Table
    let y = topArea;
    const tableX = pad;

    // Header row
    ctx.fillStyle = '#e3edf7';
    ctx.fillRect(tableX, y, tableW, headerRowH);
    ctx.strokeStyle = '#9eb6cc';
    ctx.lineWidth = 1;
    ctx.strokeRect(tableX + 0.5, y + 0.5, tableW - 1, headerRowH - 1);

    // Header vertical lines & text
    let x = tableX;
    ctx.font = 'bold 12px Tahoma, Verdana, Arial, sans-serif';
    ctx.fillStyle = '#000000';
    ctx.textBaseline = 'middle';
    cols.forEach((c, i) => {
      ctx.textAlign = (c.align as any) || 'left';
      const tx = c.align === 'right' ? x + c.w - 5 : c.align === 'center' ? x + c.w / 2 : x + 5;
      ctx.fillText(c.title, tx, y + headerRowH / 2);
      if (i > 0) {
        ctx.beginPath();
        ctx.strokeStyle = '#9eb6cc';
        ctx.moveTo(x + 0.5, y);
        ctx.lineTo(x + 0.5, y + headerRowH);
        ctx.stroke();
      }
      x += c.w;
    });
    y += headerRowH;

    // Rows
    ctx.font = '12px Tahoma, Verdana, Arial, sans-serif';
    chunk.forEach((it) => {
      if (it.kind === 'section') {
        ctx.fillStyle = '#eef2f6';
        ctx.fillRect(tableX, y, tableW, sectionH);
        ctx.strokeStyle = '#b8c8d8';
        ctx.strokeRect(tableX + 0.5, y + 0.5, tableW - 1, sectionH - 1);
        ctx.fillStyle = '#333333';
        ctx.font = 'bold 12px Tahoma, Verdana, Arial, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(it.title, tableX + 6, y + sectionH / 2);
        ctx.font = '12px Tahoma, Verdana, Arial, sans-serif';
        y += sectionH;
        return;
      }
      const v = it.v;
      const bg = STATUS_HEX[v.status] || '#ffffff';
      ctx.fillStyle = bg;
      ctx.fillRect(tableX, y, tableW, rowH);
      // borders
      ctx.strokeStyle = '#b8c8d8';
      ctx.lineWidth = 1;
      ctx.strokeRect(tableX + 0.5, y + 0.5, tableW - 1, rowH - 1);

      let cx = tableX;
      cols.forEach((c, i) => {
        // vertical separator
        if (i > 0) {
          ctx.beginPath();
          ctx.strokeStyle = '#b8c8d8';
          ctx.moveTo(cx + 0.5, y);
          ctx.lineTo(cx + 0.5, y + rowH);
          ctx.stroke();
        }
        const raw = String(c.get(v) || '');
        let txt = raw;
        ctx.textAlign = (c.align as any) || 'left';
        ctx.textBaseline = 'middle';
        // number column styled like link
        if (c.numCol) {
          ctx.fillStyle = '#0645ad';
          ctx.font = 'bold 12px Tahoma, Verdana, Arial, sans-serif';
        } else {
          ctx.fillStyle = '#111111';
          ctx.font = '12px Tahoma, Verdana, Arial, sans-serif';
        }
        const maxW = c.w - 10;
        while (ctx.measureText(txt).width > maxW && txt.length > 1) txt = txt.slice(0, -2) + '…';
        const tx = c.align === 'right' ? cx + c.w - 5 : c.align === 'center' ? cx + c.w / 2 : cx + 5;
        ctx.fillText(txt, tx, y + rowH / 2);
        cx += c.w;
      });
      y += rowH;
    });

    // Outer border emphasize
    ctx.strokeStyle = '#9eb6cc';
    ctx.lineWidth = 1;
    ctx.strokeRect(tableX + 0.5, topArea + 0.5, tableW - 1, tableH - 1);

    const dataUrl = canvas.toDataURL('image/png');
    const safeName = (sys.name || 'list').replace(/[^\wа-яА-ЯёЁ\- ]+/g, '').slice(0, 40).trim() || 'list';
    return { dataUrl, name: partTotal > 1 ? `${safeName}_part${partNum}of${partTotal}.png` : `${safeName}.png` };
  }

  function downloadSnapshotPart(i: number) {
    const p = _snapParts[i];
    if (!p) return;
    const a = document.createElement('a');
    a.href = p.dataUrl;
    a.download = p.name;
    a.click();
  }
  function downloadAllSnapshots() {
    _snapParts.forEach((p, i) => {
      setTimeout(() => {
        const a = document.createElement('a');
        a.href = p.dataUrl;
        a.download = p.name;
        a.click();
      }, i * 350);
    });
  }
  async function copySnapshotPart(i: number) {
    const p = _snapParts[i];
    if (!p) return;
    const statusEl = $('snap-status');
    try {
      const res = await fetch(p.dataUrl);
      const blob = await res.blob();
      if (navigator.clipboard && (window as any).ClipboardItem) {
        await navigator.clipboard.write([(window as any).ClipboardItem ? new (window as any).ClipboardItem({ 'image/png': blob }) : null].filter(Boolean));
        statusEl.textContent = `✓ Часть ${i + 1} скопирована в буфер обмена`;
        return;
      }
      throw new Error('Clipboard API недоступен');
    } catch (e) {
      statusEl.textContent = '⚠ Не удалось скопировать. Используйте кнопку «Скачать PNG».';
    }
  }

  // ================= ИНИЦИАЛИЗАЦИЯ =================
  function initDataUI() {
    let savedTheme = 'gradient-light';
    try { savedTheme = localStorage.getItem('tp_theme') || 'gradient-light'; } catch (e) {}
    // migrate removed themes
    if (savedTheme === 'old' || savedTheme === 'win95') savedTheme = 'gradient-light';
    applyTheme(savedTheme);

    loadFromLocalStorage();

    const vStatus = $('v-status');
    if (vStatus) vStatus.innerHTML = Object.entries(STATUS_MAP).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
    const filterStatus = $('vlist-status-filter');
    if (filterStatus) filterStatus.innerHTML = '<option value="">Все статусы</option>' + Object.entries(STATUS_MAP).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');

    const cont = $('legend-container');
    if (cont) cont.innerHTML = Object.entries(STATUS_MAP).map(([k, v]) => `
      <div style="display:flex; align-items:center; gap:6px; font-size:11px; margin-bottom:6px;">
        <div style="width:14px; height:14px; border:1px solid #999; background:${STATUS_HEX[k]}"></div> ${v.label}
      </div>
    `).join('');

    showPage('home');
  }

  // Expose to window for inline handlers
  const api: any = {
    state,
    saveDB, loadDB, openSettingsModal, changeTheme, applyTheme,
    showPage, openCity, openSystem, quickSearchVehicle,
    addCityDepot, openEditCityModal, saveCity, deleteCurrentCity,
    openEditSystemModal, openModal, closeModal, saveSystem, deleteSystem,
    renderVehicleList, filterVehicleList, quickStatus, sortV,
    openVehicle, renderVehiclePage, openEditVehicleModal, saveVehicle, deleteCurrentVehicle, deleteVehicleById,
    openDuplicateModal, setDupDir, updateDupCount, confirmDuplicate,
    openTransferModal, confirmTransfer,
    openSnapshotModal, downloadSnapshotPart, downloadAllSnapshots, copySnapshotPart
  };
  Object.assign(window as any, api);

  initDataUI();
}
