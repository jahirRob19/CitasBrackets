/* ============================================================
   Mis Citas · Brackets — calendario con seguimiento de saldo
   Datos en localStorage. Sin dependencias.
   ============================================================ */
(function () {
  'use strict';

  // ---------- Config ----------
  var STORE_KEY = 'brackets_citas_v1';
  var TOTAL_KEY = 'brackets_total_v2';
  var THEME_KEY = 'brackets_theme_v1';
  var MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  var MESES_CORTO = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
  var DIAS = ['dom','lun','mar','mié','jue','vie','sáb'];
  var DIAS_LARGO = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
  // Semana inicia en lunes
  var WEEK_HEAD = ['lun','mar','mié','jue','vie','sáb','dom'];
  var MINI_HEAD = ['L','M','M','J','V','S','D'];

  // ---------- Estado ----------
  var citas = load(STORE_KEY, []);
  var total = load(TOTAL_KEY, 18000);
  var view = 'month';
  var ref = new Date(); ref.setHours(0, 0, 0, 0);

  // ---------- Utilidades de fecha ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function keyOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseKey(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function todayKey() { return keyOf(new Date()); }
  // índice de columna con lunes=0
  function mondayIndex(d) { return (d.getDay() + 6) % 7; }
  function fmtMoney(n) {
    n = Math.round(n || 0);
    return '$' + n.toLocaleString('es-MX');
  }

  // ---------- Persistencia ----------
  function load(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key)); return v === null ? fallback : v; }
    catch (e) { return fallback; }
  }
  function save() {
    localStorage.setItem(STORE_KEY, JSON.stringify(citas));
    localStorage.setItem(TOTAL_KEY, JSON.stringify(total));
  }

  // ---------- Cálculos ----------
  function citasOf(dateKey) {
    return citas.filter(function (c) { return c.date === dateKey; })
      .sort(function (a, b) { return (a.time || '').localeCompare(b.time || ''); });
  }
  function totalPagado() {
    return citas.reduce(function (s, c) { return s + (parseFloat(c.amount) || 0); }, 0);
  }
  function nextCita() {
    var now = new Date();
    var upcoming = citas.map(function (c) {
      var d = parseKey(c.date);
      if (c.time) { var t = c.time.split(':'); d.setHours(+t[0], +t[1]); }
      else { d.setHours(23, 59); }
      return { c: c, when: d };
    }).filter(function (o) { return o.when >= now; })
      .sort(function (a, b) { return a.when - b.when; });
    return upcoming.length ? upcoming[0] : null;
  }

  // ---------- DOM refs ----------
  var $ = function (id) { return document.getElementById(id); };
  var calEl = $('calendar');
  var periodLabel = $('periodLabel');

  // ============================================================
  //  RESUMEN
  // ============================================================
  function renderSummary() {
    var pagado = totalPagado();
    var saldo = Math.max(0, total - pagado);
    var pct = total > 0 ? Math.min(100, Math.round((pagado / total) * 100)) : 0;

    $('saldoAmount').textContent = fmtMoney(saldo);
    $('totalVal').textContent = fmtMoney(total);
    $('progressBar').style.width = pct + '%';
    $('pagadoText').textContent = 'Pagado ' + fmtMoney(pagado);
    $('percentText').textContent = pct + '%';

    var nx = nextCita();
    var box = $('nextAppt');
    if (nx) {
      box.hidden = false;
      var d = parseKey(nx.c.date);
      var txt = DIAS_LARGO[d.getDay()] + ' ' + d.getDate() + ' ' + MESES_CORTO[d.getMonth()];
      if (nx.c.time) txt += ' · ' + nx.c.time;
      var rel = relativeDay(d);
      if (rel) txt += ' (' + rel + ')';
      $('nextApptWhen').textContent = txt;
    } else {
      box.hidden = true;
    }
  }
  function relativeDay(d) {
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var dd = new Date(d); dd.setHours(0, 0, 0, 0);
    var diff = Math.round((dd - t) / 86400000);
    if (diff === 0) return 'hoy';
    if (diff === 1) return 'mañana';
    if (diff > 1 && diff < 7) return 'en ' + diff + ' días';
    return '';
  }

  // ============================================================
  //  VISTA MES
  // ============================================================
  function renderMonth() {
    periodLabel.textContent = MESES[ref.getMonth()] + ' ' + ref.getFullYear();
    var first = new Date(ref.getFullYear(), ref.getMonth(), 1);
    var start = mondayIndex(first);
    var daysInMonth = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate();
    var prevDays = new Date(ref.getFullYear(), ref.getMonth(), 0).getDate();

    var html = '<div class="weekdays">';
    WEEK_HEAD.forEach(function (d) { html += '<span>' + d + '</span>'; });
    html += '</div><div class="monthgrid">';

    var tKey = todayKey();
    var cells = 42;
    for (var i = 0; i < cells; i++) {
      var dayNum, mDate, out = false;
      if (i < start) { dayNum = prevDays - start + 1 + i; mDate = new Date(ref.getFullYear(), ref.getMonth() - 1, dayNum); out = true; }
      else if (i >= start + daysInMonth) { dayNum = i - start - daysInMonth + 1; mDate = new Date(ref.getFullYear(), ref.getMonth() + 1, dayNum); out = true; }
      else { dayNum = i - start + 1; mDate = new Date(ref.getFullYear(), ref.getMonth(), dayNum); }

      if (i >= start + daysInMonth && dayNum > 7) continue; // no fila extra innecesaria
      var k = keyOf(mDate);
      var dayCitas = citasOf(k);
      var cls = 'daycell';
      if (out) cls += ' is-out';
      if (k === tKey) cls += ' is-today';
      if (dayCitas.length) cls += ' has-cita';

      var dots = '';
      var paid = 0;
      dayCitas.slice(0, 4).forEach(function (c) {
        var isPay = (parseFloat(c.amount) || 0) > 0;
        dots += '<span class="dot' + (isPay ? ' dot--pay' : '') + '"></span>';
      });
      dayCitas.forEach(function (c) { paid += parseFloat(c.amount) || 0; });

      html += '<div class="' + cls + '" data-key="' + k + '">'
        + '<span class="daycell__num">' + dayNum + '</span>'
        + (dots ? '<span class="daycell__dots">' + dots + '</span>' : '')
        + (paid > 0 ? '<span class="daycell__amt">' + fmtMoney(paid) + '</span>' : '')
        + '</div>';
    }
    html += '</div>';
    calEl.innerHTML = html;
  }

  // ============================================================
  //  VISTA SEMANA
  // ============================================================
  function startOfWeek(d) {
    var s = new Date(d);
    s.setDate(d.getDate() - mondayIndex(d));
    s.setHours(0, 0, 0, 0);
    return s;
  }
  function renderWeek() {
    var s = startOfWeek(ref);
    var e = new Date(s); e.setDate(s.getDate() + 6);
    var lbl;
    if (s.getMonth() === e.getMonth()) lbl = s.getDate() + ' – ' + e.getDate() + ' ' + MESES[s.getMonth()];
    else lbl = s.getDate() + ' ' + MESES_CORTO[s.getMonth()] + ' – ' + e.getDate() + ' ' + MESES_CORTO[e.getMonth()];
    periodLabel.textContent = lbl;

    var tKey = todayKey();
    var html = '<div class="weeklist">';
    for (var i = 0; i < 7; i++) {
      var d = new Date(s); d.setDate(s.getDate() + i);
      var k = keyOf(d);
      var list = citasOf(k);
      var isToday = k === tKey;
      html += '<div class="weekday' + (isToday ? ' is-today' : '') + '">';
      html += '<div class="weekday__head" data-key="' + k + '">'
        + '<div class="weekday__date"><span class="weekday__dow">' + DIAS[d.getDay()] + '</span><span class="weekday__dnum">' + d.getDate() + '</span></div>'
        + '<div class="weekday__info"><span class="weekday__count' + (list.length ? '' : ' empty') + '">'
        + (list.length ? list.length + (list.length === 1 ? ' cita' : ' citas') : 'Sin citas') + '</span></div>'
        + '<span class="weekday__add">＋</span>'
        + '</div>';
      if (list.length) {
        html += '<div class="weekday__items">';
        list.forEach(function (c) {
          html += '<div class="wk-item" data-key="' + k + '" data-id="' + c.id + '">'
            + '<span class="wk-item__time">' + (c.time || '--:--') + '</span>'
            + '<span class="wk-item__notes">' + (esc(c.notes) || 'Cita') + '</span>'
            + ((parseFloat(c.amount) || 0) > 0 ? '<span class="wk-item__amt">' + fmtMoney(c.amount) + '</span>' : '')
            + '</div>';
        });
        html += '</div>';
      }
      html += '</div>';
    }
    html += '</div>';
    calEl.innerHTML = html;
  }

  // ============================================================
  //  VISTA AÑO
  // ============================================================
  function renderYear() {
    periodLabel.textContent = ref.getFullYear();
    var tKey = todayKey();
    var y = ref.getFullYear();
    var html = '<div class="yeargrid">';
    for (var m = 0; m < 12; m++) {
      html += '<div class="minimonth"><h3 class="minimonth__name">' + MESES[m] + '</h3>';
      html += '<div class="minimonth__grid">';
      MINI_HEAD.forEach(function (h) { html += '<div class="mini-day" style="color:var(--muted-2);font-weight:800;pointer-events:none">' + h + '</div>'; });
      var first = new Date(y, m, 1);
      var start = mondayIndex(first);
      var dim = new Date(y, m + 1, 0).getDate();
      for (var b = 0; b < start; b++) html += '<div class="mini-day is-out"></div>';
      for (var day = 1; day <= dim; day++) {
        var k = y + '-' + pad(m + 1) + '-' + pad(day);
        var cls = 'mini-day';
        if (k === tKey) cls += ' is-today';
        if (citasOf(k).length) cls += ' has-cita';
        html += '<div class="' + cls + '" data-key="' + k + '">' + day + '</div>';
      }
      html += '</div></div>';
    }
    html += '</div>';
    calEl.innerHTML = html;
  }

  function esc(s) {
    if (!s) return '';
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  // ============================================================
  //  RENDER PRINCIPAL
  // ============================================================
  function render() {
    renderSummary();
    if (view === 'month') renderMonth();
    else if (view === 'week') renderWeek();
    else renderYear();
  }

  // ============================================================
  //  MODAL DÍA
  // ============================================================
  var activeKey = null;
  var editingId = null;

  function openDay(key) {
    activeKey = key;
    editingId = null;
    var d = parseKey(key);
    $('modalDate').textContent = d.getDate() + ' de ' + MESES[d.getMonth()];
    $('modalDaySub').textContent = DIAS_LARGO[d.getDay()] + ' · ' + d.getFullYear();
    renderCitaList();
    resetForm();
    $('citaTime').value = '';
    var m = $('dayModal');
    m.hidden = false;
  }
  function closeDay() { $('dayModal').hidden = true; activeKey = null; editingId = null; }

  function renderCitaList() {
    var list = citasOf(activeKey);
    var el = $('citaList');
    if (!list.length) { el.innerHTML = '<p class="empty-hint">Aún no hay citas este día. Agrega una abajo ↓</p>'; return; }
    var html = '';
    list.forEach(function (c) {
      html += '<div class="cita-row">'
        + '<span class="cita-row__time">' + (c.time || '--:--') + '</span>'
        + '<div class="cita-row__body">'
        + ((parseFloat(c.amount) || 0) > 0 ? '<div class="cita-row__amt">' + fmtMoney(c.amount) + '</div>' : '<div class="cita-row__amt" style="color:var(--muted)">Sin abono</div>')
        + (c.notes ? '<div class="cita-row__notes">' + esc(c.notes) + '</div>' : '')
        + '</div>'
        + '<div class="cita-row__actions">'
        + '<button class="icon-btn" data-edit="' + c.id + '" type="button">✎</button>'
        + '<button class="icon-btn icon-btn--del" data-del="' + c.id + '" type="button">🗑</button>'
        + '</div></div>';
    });
    el.innerHTML = html;
  }

  function resetForm() {
    editingId = null;
    $('citaId').value = '';
    $('citaTime').value = '';
    $('citaAmount').value = '';
    $('citaNotes').value = '';
    $('citaFormTitle').textContent = 'Nueva cita';
    $('btnSaveCita').textContent = 'Guardar cita';
    $('btnCancelEdit').hidden = true;
  }
  function fillForm(c) {
    editingId = c.id;
    $('citaId').value = c.id;
    $('citaTime').value = c.time || '';
    $('citaAmount').value = c.amount || '';
    $('citaNotes').value = c.notes || '';
    $('citaFormTitle').textContent = 'Editar cita';
    $('btnSaveCita').textContent = 'Actualizar';
    $('btnCancelEdit').hidden = false;
  }

  function submitCita(e) {
    e.preventDefault();
    var payload = {
      time: $('citaTime').value,
      amount: $('citaAmount').value ? parseFloat($('citaAmount').value) : 0,
      notes: $('citaNotes').value.trim()
    };
    if (editingId) {
      var idx = citas.findIndex(function (c) { return c.id === editingId; });
      if (idx > -1) { citas[idx].time = payload.time; citas[idx].amount = payload.amount; citas[idx].notes = payload.notes; }
    } else {
      citas.push({ id: 'c' + Date.now() + Math.floor(Math.random() * 1000), date: activeKey, time: payload.time, amount: payload.amount, notes: payload.notes });
    }
    save();
    resetForm();
    renderCitaList();
    render();
  }

  function delCita(id) {
    if (!confirm('¿Eliminar esta cita?')) return;
    citas = citas.filter(function (c) { return c.id !== id; });
    save();
    if (editingId === id) resetForm();
    renderCitaList();
    render();
  }

  // ============================================================
  //  MODAL TOTAL
  // ============================================================
  function openTotal() { $('totalInput').value = total; $('totalModal').hidden = false; }
  function closeTotal() { $('totalModal').hidden = true; }
  function saveTotal() {
    var v = parseFloat($('totalInput').value);
    if (!isNaN(v) && v >= 0) { total = v; save(); render(); }
    closeTotal();
  }

  // ============================================================
  //  EVENTOS
  // ============================================================
  function goto(dir) {
    if (view === 'month') ref.setMonth(ref.getMonth() + dir);
    else if (view === 'week') ref.setDate(ref.getDate() + dir * 7);
    else ref.setFullYear(ref.getFullYear() + dir);
    render();
  }

  $('btnPrev').addEventListener('click', function () { goto(-1); });
  $('btnNext').addEventListener('click', function () { goto(1); });
  $('btnToday').addEventListener('click', function () { ref = new Date(); ref.setHours(0, 0, 0, 0); render(); });

  $('viewSwitch').addEventListener('click', function (e) {
    var btn = e.target.closest('.viewswitch__btn'); if (!btn) return;
    view = btn.dataset.view;
    [].forEach.call(this.querySelectorAll('.viewswitch__btn'), function (b) { b.classList.toggle('is-active', b === btn); });
    render();
  });

  // Delegación de clicks en el calendario
  calEl.addEventListener('click', function (e) {
    var wkItem = e.target.closest('.wk-item');
    if (wkItem) { openDay(wkItem.dataset.key); return; }
    var cell = e.target.closest('[data-key]');
    if (cell) openDay(cell.dataset.key);
  });

  // Modal día
  $('dayModal').addEventListener('click', function (e) {
    if (e.target.hasAttribute('data-close')) { closeDay(); return; }
    var ed = e.target.closest('[data-edit]');
    if (ed) { var c = citas.find(function (x) { return x.id === ed.dataset.edit; }); if (c) fillForm(c); return; }
    var dl = e.target.closest('[data-del]');
    if (dl) { delCita(dl.dataset.del); return; }
  });
  $('citaForm').addEventListener('submit', submitCita);
  $('btnCancelEdit').addEventListener('click', resetForm);

  // Modal total
  $('btnEditTotal').addEventListener('click', openTotal);
  $('btnSaveTotal').addEventListener('click', saveTotal);
  $('totalModal').addEventListener('click', function (e) {
    if (e.target.hasAttribute('data-close-total')) closeTotal();
  });

  // Cerrar con Escape
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeDay(); closeTotal(); }
  });

  // ---------- Tema ----------
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    var btn = $('btnTheme');
    if (btn) btn.textContent = t === 'dark' ? '☀' : '☾';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0a0f1c' : '#eef2f9');
  }
  var theme = load(THEME_KEY, 'dark');
  applyTheme(theme);
  $('btnTheme').addEventListener('click', function () {
    theme = theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(THEME_KEY, JSON.stringify(theme));
    applyTheme(theme);
  });

  // ---------- Init ----------
  render();
})();
