export const appMarkup = `
<header id="top-header">
  <div class="logo-bar">
    <div class="logo">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="logo-icon">
        <rect x="4" y="3" width="16" height="16" rx="2"></rect>
        <path d="M4 11h16"></path><path d="M12 3v8"></path><path d="M8 19l-2 3"></path><path d="M16 19l2 3"></path>
        <circle cx="8" cy="15" r="1"></circle><circle cx="16" cy="15" r="1"></circle>
      </svg>
      <span>TransPhoto <span class="logo-accent">Editor</span></span>
    </div>
    <div class="tagline">База данных городского транспорта</div>
    <div class="header-actions">
      <button class="btn-win primary" onclick="saveDB()">💾 Сохранить файл</button>
      <button class="btn-win" onclick="document.getElementById('file-upload').click()">📂 Загрузить файл</button>
      <input type="file" id="file-upload" accept=".sttst,.json" style="display:none" onchange="loadDB(event)">
      <button class="btn-win" onclick="openSettingsModal()">⚙️ Настройки</button>
    </div>
  </div>
</header>
<div id="nav-bar">
  <button class="nav-btn" onclick="showPage('home')">Главная</button>
  <button class="nav-btn" onclick="showPage('cities')">Все города</button>
  <button class="nav-btn" id="nav-city" style="display:none" onclick="showPage('city')">📍 <span id="nav-city-name">Город</span></button>
  <button class="nav-btn" id="nav-list" style="display:none" onclick="showPage('vehicleList')">📋 <span id="nav-list-name">Список</span></button>
  <button class="nav-btn" id="nav-vehicle" style="display:none" onclick="showPage('vehicle')">🚎 <span id="nav-vehicle-name">ТС</span></button>
</div>
<div id="breadcrumb"><span id="breadcrumb-content"><a onclick="showPage('home')">Главная</a></span></div>
<div id="main-layout">
  <aside id="sidebar">
    <div class="sidebar-section">
      <h3>Действия</h3>
      <ul class="sidebar-list">
        <li><button onclick="openModal('modal-city')">+ Создать город</button></li>
        <li id="sb-add-system" style="display:none"><button onclick="openModal('modal-system')">+ Добавить предприятие</button></li>
        <li id="sb-add-vehicle" style="display:none"><button onclick="openModal('modal-vehicle')">+ Добавить ТС</button></li>
      </ul>
    </div>
    <div class="sidebar-section">
      <h3>Мои города</h3>
      <ul class="sidebar-list" id="sidebar-cities"></ul>
    </div>
    <div class="sidebar-section" id="sb-systems-section" style="display:none">
      <h3>Предприятия</h3>
      <ul class="sidebar-list" id="sidebar-systems"></ul>
    </div>
    <div class="sidebar-section">
      <h3>Легенда статусов</h3>
      <div style="padding:5px 10px;" id="legend-container"></div>
    </div>
  </aside>
  <main id="content">
    <div class="page active" id="page-home">
      <div class="home-welcome card-block">
        <h1>Добро пожаловать в TransPhoto Editor</h1>
        <p>Ваша персональная база данных городского транспорта.</p>
        <p style="font-size:12px; color:var(--text-dim); margin-top:10px;">Все изменения сохраняются в памяти браузера. Для переноса базы используйте кнопки «Сохранить файл» и «Загрузить файл».</p>
      </div>
      <div class="home-stats">
        <div class="stat-box card-block"><div class="num" id="stat-cities">0</div><div class="lbl">Городов</div></div>
        <div class="stat-box card-block"><div class="num" id="stat-systems">0</div><div class="lbl">Предприятий</div></div>
        <div class="stat-box card-block"><div class="num" id="stat-vehicles">0</div><div class="lbl">ТС всего</div></div>
        <div class="stat-box card-block"><div class="num" id="stat-active">0</div><div class="lbl">Эксплуатируется</div></div>
      </div>
      <div class="section-title">Города</div>
      <div class="section-box card-block">
        <div id="home-cities-grouped" style="padding:10px;"></div>
      </div>
    </div>
    <div class="page" id="page-cities">
      <div class="section-title">Список всех городов <button class="btn-win" onclick="openModal('modal-city')">+ Добавить</button></div>
      <div class="section-box card-block">
        <div id="cities-grid" class="cities-grid" style="padding:10px;"></div>
      </div>
    </div>
    <div class="page" id="page-city">
      <div class="city-header-box card-block" style="margin-bottom:12px; padding:14px;">
        <div style="display:flex; gap:16px;">
          <div style="flex:1;">
            <h2 id="city-page-name" style="color:var(--acc); margin-bottom:6px;">—</h2>
            <div class="city-subtitle" id="city-page-subtitle" style="font-size:13px; color:var(--text-dim);"></div>
            <div class="city-editor-line" id="city-editor-line" style="font-size:11px; color:var(--text-dim); margin-bottom:6px;"></div>
            <table id="city-info-table" style="margin-top:10px; font-size:12px;"></table>
            <div style="margin-top:15px; display:flex; gap:8px; flex-wrap:wrap;">
              <button class="btn-win primary" onclick="openEditCityModal()">✏️ Редактировать</button>
              <button class="btn-win danger" onclick="deleteCurrentCity()">🗑 Удалить</button>
            </div>
          </div>
        </div>
      </div>
      <div class="section-box card-block" style="padding:14px; margin-bottom:12px;">
        <h3 style="font-size:14px; margin-bottom:10px;">🔍 Быстрый поиск ТС</h3>
        <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
          <input type="text" id="quick-search-num" placeholder="Бортовой номер" class="win-input" onkeydown="if(event.key==='Enter') quickSearchVehicle()">
          <select id="quick-search-type" class="win-input">
            <option value="">— все типы —</option>
            <option value="tram">Трамвай</option><option value="trolleybus">Троллейбус</option>
            <option value="bus">Автобус</option><option value="metro">Метро</option>
            <option value="ebus">Электробус</option><option value="monorail">Монорельс</option>
            <option value="funicular">Фуникулёр</option><option value="mover">Мувер</option>
            <option value="maglev">Маглев</option><option value="translor">Транслор</option>
          </select>
          <button class="btn-win primary" onclick="quickSearchVehicle()">Найти</button>
        </div>
      </div>
      <div class="section-box">
        <div class="section-title">
          <span>🚌 Предприятия</span>
          <button class="btn-win" onclick="openModal('modal-system')">+ Добавить</button>
        </div>
        <div id="systems-cards" class="card-block" style="padding:10px;"></div>
      </div>
      <div class="section-box">
        <div class="section-title">ℹ️ Информация</div>
        <div class="card-block" style="padding:16px; font-size:13px; white-space:pre-wrap;" id="city-info-text"></div>
      </div>
    </div>
    <div class="page" id="page-vehicleList">
      <div class="vehicle-list-header card-block">
        <h2 id="vlist-title">Список ТС</h2>
        <p id="vlist-subtitle">—</p>
      </div>
      <div style="margin-bottom:12px; display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
        <button class="btn-win primary" onclick="openModal('modal-vehicle')">+ Добавить ТС</button>
        <button class="btn-win" onclick="openSnapshotModal()">📸 Снапшот таблицы</button>
        <input type="text" id="vlist-filter" placeholder="Поиск по №, модели..." onkeyup="filterVehicleList()" class="win-input">
        <select id="vlist-status-filter" onchange="filterVehicleList()" class="win-input"></select>
      </div>
      <div class="card-block table-wrap">
        <table class="vehicle-table" id="vehicle-table-el">
          <thead>
            <tr id="vehicle-table-head">
              <th onclick="sortV('num')">Борт. №</th>
              <th onclick="sortV('extra_num')" class="col-extra" style="display:none;">Доп.№</th>
              <th onclick="sortV('gos_num')" class="col-gos" style="display:none;">Гос.№</th>
              <th onclick="sortV('model')">Модель</th>
              <th onclick="sortV('serial')" class="col-serial" style="display:none;">Зав.№</th>
              <th onclick="sortV('year')">Постр.</th>
              <th onclick="sortV('arrived')">С:</th>
              <th onclick="sortV('decommissioned')">До:</th>
              <th onclick="sortV('start_date')">Нач.раб.</th>
              <th onclick="sortV('status')">Статус</th>
              <th>Примечание</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody id="vehicle-list-tbody"></tbody>
        </table>
      </div>
      <div id="archive-section" style="margin-top:24px;">
        <div class="section-title archive-title">📦 Списанные и пр.</div>
        <div class="card-block table-wrap">
          <table class="vehicle-table" id="archive-table-el">
            <thead>
              <tr id="archive-table-head">
                <th>Борт. №</th>
                <th class="col-extra" style="display:none;">Доп.№</th>
                <th class="col-gos" style="display:none;">Гос.№</th>
                <th>Модель</th>
                <th class="col-serial" style="display:none;">Зав.№</th>
                <th>Постр.</th>
                <th>С:</th>
                <th>До:</th>
                <th>Нач.раб.</th>
                <th>Статус</th>
                <th>Примечание</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody id="archive-list-tbody"></tbody>
          </table>
        </div>
      </div>
    </div>
    <div class="page" id="page-vehicle">
      <div class="vehicle-profile-header card-block" style="margin-bottom:12px; overflow:hidden;">
        <div class="vehicle-profile-title" id="vehicle-profile-title">ТС</div>
        <div class="vehicle-profile-body" style="padding:14px;">
          <table class="vehicle-data-table" id="vehicle-data-table"></table>
          <div style="margin-top:15px; display:flex; gap:8px; flex-wrap:wrap;">
            <button class="btn-win primary" onclick="openEditVehicleModal()">✏️ Редактировать</button>
            <button class="btn-win" onclick="openDuplicateModal(state.currentVehicleId)">⧉ Дублировать</button>
            <button class="btn-win" onclick="openTransferModal(state.currentVehicleId)">🔀 Перевести</button>
            <button class="btn-win danger" onclick="deleteCurrentVehicle()">🗑 Удалить</button>
          </div>
        </div>
      </div>
    </div>
  </main>
</div>

<div class="modal-overlay" id="modal-city">
  <div class="modal" style="width:650px;">
    <div class="modal-title"><span id="modal-city-title">Город</span> <button class="close-btn" onclick="closeModal('modal-city')">✕</button></div>
    <div class="modal-body">
      <input type="hidden" id="city-edit-id">
      <div class="form-row-2">
        <div class="form-row"><label>Название *</label><input type="text" id="city-name"></div>
        <div class="form-row"><label>Страна *</label><input type="text" id="city-country"></div>
      </div>
      <div class="form-row-2">
        <div class="form-row"><label>Регион</label><input type="text" id="city-region"></div>
        <div class="form-row"><label>Население</label><input type="text" id="city-population"></div>
      </div>
      <div class="form-row-2">
        <div class="form-row"><label>Год основания</label><input type="number" id="city-year"></div>
        <div class="form-row"><label>Площадь (км²)</label><input type="text" id="city-area"></div>
      </div>
      <div class="form-row-2">
        <div class="form-row"><label>Подзаголовок 1</label><input type="text" id="city-subtitle"></div>
        <div class="form-row"><label>Подзаголовок 2</label><input type="text" id="city-subtitle2"></div>
      </div>
      <div class="form-row"><label>Редактор</label><input type="text" id="city-editor"></div>
      <div class="form-row"><label>Контакты автора</label><input type="text" id="city-website"></div>
      <div class="form-row">
        <label>Депо / Парки</label>
        <div id="city-depots-list" style="margin-bottom:6px;"></div>
        <button type="button" class="btn-win" onclick="addCityDepot()">+ Добавить депо</button>
      </div>
      <div class="form-row"><label>Описание</label><textarea id="city-desc" style="height:80px;"></textarea></div>
    </div>
    <div class="modal-footer">
      <button class="btn-win" onclick="closeModal('modal-city')">Отмена</button>
      <button class="btn-win primary" onclick="saveCity()">Сохранить</button>
    </div>
  </div>
</div>
<div class="modal-overlay" id="modal-system">
  <div class="modal" style="width:600px;">
    <div class="modal-title"><span id="modal-system-title">Предприятие</span> <button class="close-btn" onclick="closeModal('modal-system')">✕</button></div>
    <div class="modal-body">
      <input type="hidden" id="system-edit-id">
      <div class="form-row"><label>Название *</label><input type="text" id="system-name"></div>
      <div class="form-row">
        <label>Типы транспорта</label>
        <div class="type-checks" id="system-types-checks">
          <label><input type="checkbox" value="tram"> Трамвай</label>
          <label><input type="checkbox" value="trolleybus"> Троллейбус</label>
          <label><input type="checkbox" value="bus"> Автобус</label>
          <label><input type="checkbox" value="metro"> Метро</label>
          <label><input type="checkbox" value="ebus"> Электробус</label>
          <label><input type="checkbox" value="monorail"> Монорельс</label>
          <label><input type="checkbox" value="funicular"> Фуникулёр</label>
          <label><input type="checkbox" value="mover"> Мувер (АТН)</label>
          <label><input type="checkbox" value="maglev"> Маглев</label>
          <label><input type="checkbox" value="translor"> Транслор</label>
        </div>
      </div>
      <div class="form-row">
        <label>Статус предприятия</label>
        <select id="system-status">
          <option value="active">● — действующее</option>
          <option value="no_pass">○ — без пассажиров</option>
          <option value="factory">З — завод</option>
          <option value="museum">М — музей</option>
          <option value="building">С — строящееся</option>
          <option value="unreal">Н — нереализованный</option>
          <option value="closed">× — закрыто</option>
        </select>
      </div>
      <div class="form-row-2">
        <div class="form-row"><label>Год основания</label><input type="number" id="system-founded"></div>
        <div class="form-row"><label>Длина линий (км)</label><input type="text" id="system-length"></div>
      </div>
      <div class="form-row-2">
        <div class="form-row"><label>Кол-во маршрутов</label><input type="number" id="system-routes"></div>
        <div class="form-row"><label>Депо / Парки</label><input type="text" id="system-depots"></div>
      </div>
      <div class="form-row"><label>Примечание</label><textarea id="system-note" style="height:60px;"></textarea></div>
    </div>
    <div class="modal-footer">
      <button class="btn-win" onclick="closeModal('modal-system')">Отмена</button>
      <button class="btn-win primary" onclick="saveSystem()">Сохранить</button>
    </div>
  </div>
</div>
<div class="modal-overlay" id="modal-vehicle">
  <div class="modal" style="width:750px;">
    <div class="modal-title"><span id="modal-vehicle-title">ТС</span> <button class="close-btn" onclick="closeModal('modal-vehicle')">✕</button></div>
    <div class="modal-body">
      <input type="hidden" id="vehicle-edit-id">
      <div class="form-row-3">
        <div class="form-row"><label>Борт. № *</label><input type="text" id="v-num"></div>
        <div class="form-row"><label>Доп. №</label><input type="text" id="v-extra-num"></div>
        <div class="form-row"><label>Гос. №</label><input type="text" id="v-gos-num"></div>
      </div>
      <div class="form-row-3">
        <div class="form-row">
          <label>Тип ТС</label>
          <select id="v-type">
            <option value="tram">Трамвай</option><option value="trolleybus">Троллейбус</option>
            <option value="bus">Автобус</option><option value="metro">Метро</option>
            <option value="ebus">Электробус</option><option value="monorail">Монорельс</option>
            <option value="funicular">Фуникулёр</option><option value="mover">Мувер (АТН)</option>
            <option value="maglev">Маглев</option><option value="translor">Транслор</option>
          </select>
        </div>
        <div class="form-row"><label>Модель *</label><input type="text" id="v-model"></div>
        <div class="form-row"><label>Заводской №</label><input type="text" id="v-serial"></div>
      </div>
      <div class="form-row-3">
        <div class="form-row"><label>Год постройки</label><input type="number" id="v-year"></div>
        <div class="form-row"><label>VIN</label><input type="text" id="v-vin"></div>
        <div class="form-row"><label>Депо</label><input type="text" id="v-depot"></div>
      </div>
      <div class="form-row-3">
        <div class="form-row"><label>Начало работы</label><input type="text" id="v-start-date"></div>
        <div class="form-row"><label>Поступил (мм.гггг)</label><input type="text" id="v-arrived"></div>
        <div class="form-row"><label>Списан (мм.гггг)</label><input type="text" id="v-decommissioned"></div>
      </div>
      <div class="form-row">
        <label>Статус</label>
        <select id="v-status"></select>
      </div>
      <div class="form-row"><label>Маршруты</label><input type="text" id="v-routes"></div>
      <div class="form-row"><label>Примечание</label><textarea id="v-note" style="height:60px;"></textarea></div>
    </div>
    <div class="modal-footer">
      <button class="btn-win" onclick="closeModal('modal-vehicle')">Отмена</button>
      <button class="btn-win primary" onclick="saveVehicle()">Сохранить</button>
    </div>
  </div>
</div>
<div class="modal-overlay" id="modal-duplicate">
  <div class="modal" style="width:400px;">
    <div class="modal-title">Дублировать ТС <button class="close-btn" onclick="closeModal('modal-duplicate')">✕</button></div>
    <div class="modal-body">
      <div style="display:flex; gap:8px; margin-bottom:15px;">
        <button class="btn-win dup-dir-btn" id="dup-minus" onclick="setDupDir(-1)" style="flex:1;">− 1</button>
        <button class="btn-win dup-dir-btn" id="dup-same" onclick="setDupDir(0)" style="flex:1;">= тот же</button>
        <button class="btn-win dup-dir-btn" id="dup-plus" onclick="setDupDir(1)" style="flex:1;">+ 1</button>
      </div>
      <div class="form-row"><label>Количество копий</label><input type="number" id="dup-count" value="1" min="1" max="50" oninput="updateDupCount(this.value)"></div>
      <div class="form-row"><label>Итоговые номера</label><div id="dup-preview" style="padding:8px; border:1px solid var(--border); background:var(--bg-page);"></div></div>
    </div>
    <div class="modal-footer">
      <button class="btn-win" onclick="closeModal('modal-duplicate')">Отмена</button>
      <button class="btn-win primary" onclick="confirmDuplicate()">Создать</button>
    </div>
  </div>
</div>
<div class="modal-overlay" id="modal-transfer">
  <div class="modal" style="width:500px;">
    <div class="modal-title">Перевести ТС <button class="close-btn" onclick="closeModal('modal-transfer')">✕</button></div>
    <div class="modal-body" style="padding:0;">
      <div id="transfer-list" style="max-height:400px; overflow-y:auto;"></div>
    </div>
    <div class="modal-footer">
      <button class="btn-win" onclick="closeModal('modal-transfer')">Отмена</button>
    </div>
  </div>
</div>
<div class="modal-overlay" id="modal-snapshot">
  <div class="modal" style="width:95vw; max-width:1200px;">
    <div class="modal-title">📸 Снапшот таблицы <button class="close-btn" onclick="closeModal('modal-snapshot')">✕</button></div>
    <div class="modal-body" style="background:var(--bg-page); overflow:auto;">
      <div id="snap-status" style="font-size:13px; color:var(--text-dim); margin-bottom:10px;"></div>
      <div id="snap-parts" style="display:flex; flex-direction:column; gap:16px;"></div>
    </div>
    <div class="modal-footer">
      <button class="btn-win" onclick="closeModal('modal-snapshot')">Закрыть</button>
      <button class="btn-win primary" id="snap-download-all" style="display:none" onclick="downloadAllSnapshots()">⬇️ Скачать все части</button>
    </div>
  </div>
</div>
<div class="modal-overlay" id="modal-settings">
  <div class="modal" style="width:420px;">
    <div class="modal-title">Настройки <button class="close-btn" onclick="closeModal('modal-settings')">✕</button></div>
    <div class="modal-body">
      <div class="form-row">
        <label>Тема оформления</label>
        <select id="set-theme" class="win-input" style="width:100%;" onchange="changeTheme(this.value)">
          <option value="win10-light">Windows 10 (Светлая)</option>
          <option value="win10-dark">Windows 10 (Тёмная)</option>
          <option value="aero">Windows Aero</option>
          <option value="modern">Современный</option>
          <option value="gradient-light">Градиентная (светлая)</option>
          <option value="gradient-dark">Градиентная (тёмная)</option>
        </select>
      </div>
    </div>
  </div>
</div>
`;