/**
 * ═══════════════════════════════════════════════════════
 *  RAS Tilápia — Sistema de Gestão de Piscicultura
 *  script.js — Lógica principal da aplicação
 * ═══════════════════════════════════════════════════════
 *
 *  Estrutura:
 *  1. Estado e armazenamento (localStorage)
 *  2. Navegação entre abas
 *  3. CRUD de cada módulo
 *  4. Cálculos automáticos (biomassa, FCR, mortalidade%)
 *  5. Dashboard e KPIs
 *  6. Gráficos (Chart.js)
 *  7. Exportação (XLSX, CSV, JSON)
 *  8. Importação de backup
 *  9. Utilitários (toast, modal, formatação)
 */

'use strict';

/* ═══════════════════════════════════════════
   1. ESTADO E ARMAZENAMENTO
═══════════════════════════════════════════ */

/** Chaves do localStorage */
const LS = {
  biometria:    'ras_biometria',
  alimentacao:  'ras_alimentacao',
  agua:         'ras_agua',
  mortalidade:  'ras_mortalidade',
  purga:        'ras_purga',
};

/** Carrega ou inicializa um array do localStorage */
function loadData(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch { return []; }
}

/** Salva array no localStorage */
function saveData(key, arr) {
  localStorage.setItem(key, JSON.stringify(arr));
}

/** Gera ID único */
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* ═══════════════════════════════════════════
   2. NAVEGAÇÃO
═══════════════════════════════════════════ */

let activeTab = 'dashboard';

/** Inicializa o sistema de navegação */
function initNav() {
  const navBtns = document.querySelectorAll('.nav-btn');
  const subnavMais = document.getElementById('subnavMais');
  const subnavBtns = document.querySelectorAll('.subnav-btn');

  navBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;

      if (tab === 'mais') {
        // Alterna sub-menu
        const isOpen = subnavMais.style.display !== 'none';
        subnavMais.style.display = isOpen ? 'none' : 'flex';
        navBtns.forEach(b => b.classList.toggle('active', b === btn && !isOpen));
        return;
      }

      subnavMais.style.display = 'none';
      navigateTo(tab);
    });
  });

  subnavBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      subnavMais.style.display = 'none';
      subnavBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      navigateTo(tab);
    });
  });

  // Fecha sub-menu ao clicar fora
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.bottom-nav') && !e.target.closest('.subnav')) {
      subnavMais.style.display = 'none';
    }
  });
}

/** Ativa aba específica */
function navigateTo(tab) {
  activeTab = tab;

  // Atualiza botões de navegação
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  // Sub-tabs (mortalidade, purga) — marca "mais" como ativo
  if (['mortalidade', 'purga'].includes(tab)) {
    document.querySelectorAll('.nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === 'mais');
    });
  }

  // Mostra/oculta seções
  document.querySelectorAll('.tab-section').forEach(sec => {
    sec.classList.toggle('active', sec.id === `tab-${tab}`);
  });

  // Fecha dropdown de exportação
  document.getElementById('exportDropdown').classList.remove('open');

  // Renderiza o conteúdo da aba
  if (tab === 'dashboard') renderDashboard();
  else renderList(tab);
}

/* ═══════════════════════════════════════════
   3. CRUD GENÉRICO + MÓDULOS
═══════════════════════════════════════════ */

/**
 * Configurações de cada módulo:
 * formId, listId, fields, addBtnId, cancelBtnId, saveBtnId
 */
const MODULE_CONFIG = {
  biometria: {
    lsKey:    LS.biometria,
    formId:   'formBiometria',
    listId:   'listBiometria',
    titleId:  'formBiometriaTitle',
    editId:   'biometriaEditId',
    addBtnId: 'btnAddBiometria',
    cancelId: 'btnCancelBiometria',
    saveId:   'btnSaveBiometria',
    fields: [
      { id: 'biometriaData',   key: 'data',    label: 'Data',           type: 'date', required: true },
      { id: 'biometriaPeso',   key: 'peso',    label: 'Peso Médio (g)', type: 'num',  required: true },
      { id: 'biometriaQtd',    key: 'qtd',     label: 'Qtd Amostrada',  type: 'num',  required: true },
      { id: 'biometriaTotal',  key: 'total',   label: 'Qtd Total',      type: 'num',  required: false },
      { id: 'biometriaObs',    key: 'obs',     label: 'Observações',    type: 'text', required: false },
    ],
    primaryFields: ['peso', 'qtd', 'total'],
    primaryLabels: { peso: 'Peso Médio (g)', qtd: 'Amostrados', total: 'Total Peixes' },
    badgeField: 'peso',
    badgeLabel: (r) => `${r.peso} g`,
    badgeIcon: '⚖️',
  },
  alimentacao: {
    lsKey:    LS.alimentacao,
    formId:   'formAlimentacao',
    listId:   'listAlimentacao',
    titleId:  'formAlimentacaoTitle',
    editId:   'alimentacaoEditId',
    addBtnId: 'btnAddAlimentacao',
    cancelId: 'btnCancelAlimentacao',
    saveId:   'btnSaveAlimentacao',
    fields: [
      { id: 'alimentacaoData', key: 'data',    label: 'Data',        type: 'date', required: true },
      { id: 'alimentacaoQtd',  key: 'qtd',     label: 'Qtd (kg)',    type: 'num',  required: true },
      { id: 'alimentacaoTipo', key: 'tipo',    label: 'Tipo Ração',  type: 'text', required: false },
      { id: 'alimentacaoObs',  key: 'obs',     label: 'Obs',         type: 'text', required: false },
    ],
    primaryFields: ['qtd', 'tipo'],
    primaryLabels: { qtd: 'Quantidade (kg)', tipo: 'Tipo' },
    badgeField: 'qtd',
    badgeLabel: (r) => `${r.qtd} kg`,
    badgeIcon: '🌾',
  },
  agua: {
    lsKey:    LS.agua,
    formId:   'formAgua',
    listId:   'listAgua',
    titleId:  'formAguaTitle',
    editId:   'aguaEditId',
    addBtnId: 'btnAddAgua',
    cancelId: 'btnCancelAgua',
    saveId:   'btnSaveAgua',
    fields: [
      { id: 'aguaData',    key: 'data',     label: 'Data',       type: 'date', required: true },
      { id: 'aguaPH',      key: 'ph',       label: 'pH',         type: 'num',  required: false },
      { id: 'aguaAmonia',  key: 'amonia',   label: 'Amônia',     type: 'num',  required: false },
      { id: 'aguaNitrito', key: 'nitrito',  label: 'Nitrito',    type: 'num',  required: false },
      { id: 'aguaTemp',    key: 'temp',     label: 'Temp (°C)',  type: 'num',  required: false },
      { id: 'aguaOD',      key: 'od',       label: 'O.D.',       type: 'num',  required: false },
      { id: 'aguaObs',     key: 'obs',      label: 'Obs',        type: 'text', required: false },
    ],
    primaryFields: ['ph', 'temp', 'amonia', 'nitrito', 'od'],
    primaryLabels: { ph: 'pH', temp: 'Temp (°C)', amonia: 'Amônia', nitrito: 'Nitrito', od: 'O.D.' },
    badgeField: 'ph',
    badgeLabel: (r) => `pH ${r.ph || '—'}`,
    badgeIcon: '💧',
  },
  mortalidade: {
    lsKey:    LS.mortalidade,
    formId:   'formMortalidade',
    listId:   'listMortalidade',
    titleId:  'formMortalidadeTitle',
    editId:   'mortalidadeEditId',
    addBtnId: 'btnAddMortalidade',
    cancelId: 'btnCancelMortalidade',
    saveId:   'btnSaveMortalidade',
    fields: [
      { id: 'mortalidadeData',  key: 'data',   label: 'Data',    type: 'date', required: true },
      { id: 'mortalidadeQtd',   key: 'qtd',    label: 'Qtd',     type: 'num',  required: true },
      { id: 'mortalidadeCausa', key: 'causa',  label: 'Causa',   type: 'text', required: false },
      { id: 'mortalidadeObs',   key: 'obs',    label: 'Obs',     type: 'text', required: false },
    ],
    primaryFields: ['qtd', 'causa'],
    primaryLabels: { qtd: 'Qtd Morta', causa: 'Causa' },
    badgeField: 'qtd',
    badgeLabel: (r) => `${r.qtd} peixes`,
    badgeIcon: '⚠️',
  },
  purga: {
    lsKey:    LS.purga,
    formId:   'formPurga',
    listId:   'listPurga',
    titleId:  'formPurgaTitle',
    editId:   'purgaEditId',
    addBtnId: 'btnAddPurga',
    cancelId: 'btnCancelPurga',
    saveId:   'btnSavePurga',
    fields: [
      { id: 'purgaData',   key: 'data',    label: 'Data',    type: 'date', required: true },
      { id: 'purgaBaldes', key: 'baldes',  label: 'Baldes',  type: 'num',  required: true },
      { id: 'purgaObs',    key: 'obs',     label: 'Obs',     type: 'text', required: false },
    ],
    primaryFields: ['baldes'],
    primaryLabels: { baldes: 'Baldes Descartados' },
    badgeField: 'baldes',
    badgeLabel: (r) => `${r.baldes} baldes`,
    badgeIcon: '🪣',
  },
};

/** Inicializa os eventos CRUD de todos os módulos */
function initModules() {
  Object.keys(MODULE_CONFIG).forEach(mod => {
    const cfg = MODULE_CONFIG[mod];

    // Botão adicionar
    document.getElementById(cfg.addBtnId).addEventListener('click', () => {
      openForm(mod);
    });

    // Botão cancelar
    document.getElementById(cfg.cancelId).addEventListener('click', () => {
      closeForm(mod);
    });

    // Botão salvar
    document.getElementById(cfg.saveId).addEventListener('click', () => {
      saveRecord(mod);
    });
  });
}

/** Abre o formulário do módulo (novo ou edição) */
function openForm(mod, record = null) {
  const cfg = MODULE_CONFIG[mod];
  const formEl = document.getElementById(cfg.formId);
  const titleEl = document.getElementById(cfg.titleId);
  const editIdEl = document.getElementById(cfg.editId);

  formEl.classList.remove('hidden');
  titleEl.textContent = record ? 'Editar Registro' : `Novo Registro`;
  editIdEl.value = record ? record.id : '';

  // Preenche campos
  cfg.fields.forEach(f => {
    const el = document.getElementById(f.id);
    if (!el) return;
    el.value = record ? (record[f.key] ?? '') : (f.type === 'date' ? today() : '');
  });

  // Scroll até o formulário
  formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** Fecha o formulário do módulo */
function closeForm(mod) {
  const cfg = MODULE_CONFIG[mod];
  document.getElementById(cfg.formId).classList.add('hidden');
}

/** Salva (cria ou atualiza) um registro */
function saveRecord(mod) {
  const cfg = MODULE_CONFIG[mod];
  const editIdEl = document.getElementById(cfg.editId);

  // Coleta valores dos campos
  const record = {};
  for (const f of cfg.fields) {
    const el = document.getElementById(f.id);
    if (!el) continue;
    const val = el.value.trim();
    if (f.required && !val) {
      showToast(`Campo "${f.label}" é obrigatório.`, 'error');
      el.focus();
      return;
    }
    record[f.key] = f.type === 'num' ? (val === '' ? null : parseFloat(val)) : val;
  }

  const data = loadData(cfg.lsKey);
  const existingId = editIdEl.value;

  if (existingId) {
    // Atualiza
    const idx = data.findIndex(r => r.id === existingId);
    if (idx >= 0) {
      data[idx] = { ...data[idx], ...record };
      showToast('Registro atualizado com sucesso!', 'success');
    }
  } else {
    // Cria novo
    record.id = genId();
    data.unshift(record);
    showToast('Registro salvo com sucesso!', 'success');
  }

  saveData(cfg.lsKey, data);
  closeForm(mod);
  renderList(mod);

  // Atualiza dashboard se estiver visível
  if (activeTab === 'dashboard') renderDashboard();
}

/** Exclui um registro */
function deleteRecord(mod, id) {
  confirmDelete(() => {
    const cfg = MODULE_CONFIG[mod];
    const data = loadData(cfg.lsKey).filter(r => r.id !== id);
    saveData(cfg.lsKey, data);
    renderList(mod);
    showToast('Registro excluído.', 'info');
    if (activeTab === 'dashboard') renderDashboard();
  });
}

/* ═══════════════════════════════════════════
   4. RENDERIZAÇÃO DE LISTAS
═══════════════════════════════════════════ */

/** Renderiza a lista de registros de um módulo */
function renderList(mod) {
  const cfg = MODULE_CONFIG[mod];
  const data = loadData(cfg.lsKey);
  const container = document.getElementById(cfg.listId);
  if (!container) return;

  if (!data.length) {
    container.innerHTML = `
      <div class="empty-state">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <circle cx="12" cy="12" r="10"/>
          <path d="M8 15h8M9 9h.01M15 9h.01"/>
        </svg>
        <p>Nenhum registro encontrado.<br>Clique em "+ Novo Registro" para começar.</p>
      </div>`;
    return;
  }

  // Ordenar por data (mais recente primeiro)
  const sorted = [...data].sort((a, b) => b.data.localeCompare(a.data));

  container.innerHTML = sorted.map(r => {
    const fields = cfg.primaryFields
      .filter(k => r[k] !== null && r[k] !== undefined && r[k] !== '')
      .map(k => `
        <div class="record-field">
          <span class="record-field-label">${cfg.primaryLabels[k]}</span>
          <span class="record-field-value">${r[k]}</span>
        </div>`)
      .join('');

    const obs = r.obs ? `<div class="record-obs">${escapeHtml(r.obs)}</div>` : '';

    return `
      <div class="record-card" data-id="${r.id}">
        <div class="record-main">
          <div class="record-date">
            <span>${formatDate(r.data)}</span>
            <span class="badge">${cfg.badgeIcon} ${cfg.badgeLabel(r)}</span>
          </div>
          <div class="record-fields">${fields}</div>
          ${obs}
        </div>
        <div class="record-actions">
          <button class="btn-record-action edit" title="Editar"
            onclick="editRecord('${mod}', '${r.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button class="btn-record-action del" title="Excluir"
            onclick="deleteRecord('${mod}', '${r.id}')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              <path d="M10 11v6M14 11v6"/>
            </svg>
          </button>
        </div>
      </div>`;
  }).join('');

  // Alertas de qualidade da água
  if (mod === 'agua') renderAguaAlertas();
}

/** Abre formulário de edição para um registro existente */
function editRecord(mod, id) {
  const cfg = MODULE_CONFIG[mod];
  const data = loadData(cfg.lsKey);
  const record = data.find(r => r.id === id);
  if (record) openForm(mod, record);
}

/* ═══════════════════════════════════════════
   5. CÁLCULOS AUTOMÁTICOS
═══════════════════════════════════════════ */

/**
 * Calcula a quantidade atual de peixes vivos:
 * Pega o último registro de biometria que tenha total,
 * ou subtrai mortalidades do total mais recente.
 */
function calcPeixesVivos() {
  const bio = loadData(LS.biometria)
    .filter(r => r.total)
    .sort((a, b) => b.data.localeCompare(a.data));

  if (!bio.length) return null;

  const ultimoBio = bio[0];
  const dataRef = ultimoBio.data;

  // Soma mortalidades após a última biometria com total
  const mortes = loadData(LS.mortalidade)
    .filter(r => r.data >= dataRef)
    .reduce((s, r) => s + (r.qtd || 0), 0);

  return Math.max(0, ultimoBio.total - mortes);
}

/**
 * Biomassa estimada = peixes vivos × peso médio mais recente / 1000 (para kg)
 */
function calcBiomassa() {
  const peixes = calcPeixesVivos();
  const bio = loadData(LS.biometria)
    .filter(r => r.peso)
    .sort((a, b) => b.data.localeCompare(a.data));

  if (!bio.length || !peixes) return null;

  const pesoMedio = bio[0].peso; // gramas
  return (peixes * pesoMedio) / 1000; // kg
}

/**
 * FCR = total ração consumida / ganho de biomassa
 * Ganho de biomassa = biomassa atual - biomassa inicial (no período)
 */
function calcFCR(dias = 30) {
  const dataCorte = diasAtras(dias);

  const racaoTotal = loadData(LS.alimentacao)
    .filter(r => r.data >= dataCorte)
    .reduce((s, r) => s + (r.qtd || 0), 0);

  const bioArray = loadData(LS.biometria)
    .filter(r => r.peso && r.total)
    .sort((a, b) => a.data.localeCompare(b.data));

  if (bioArray.length < 2 || racaoTotal === 0) return null;

  const bioInicial = bioArray[0];
  const bioFinal   = bioArray[bioArray.length - 1];

  const ganhoKg = ((bioFinal.peso * (bioFinal.total || bioInicial.total)) -
                   (bioInicial.peso * bioInicial.total)) / 1000;

  if (ganhoKg <= 0) return null;
  return racaoTotal / ganhoKg;
}

/**
 * Mortalidade acumulada % desde a primeira biometria com total
 */
function calcMortalidadePct() {
  const bio = loadData(LS.biometria)
    .filter(r => r.total)
    .sort((a, b) => a.data.localeCompare(b.data));

  if (!bio.length) return null;

  const totalInicial = bio[0].total;
  const totalMortos  = loadData(LS.mortalidade)
    .reduce((s, r) => s + (r.qtd || 0), 0);

  if (!totalInicial) return null;
  return (totalMortos / totalInicial) * 100;
}

/* ═══════════════════════════════════════════
   6. DASHBOARD
═══════════════════════════════════════════ */

let chartInstances = {}; // Guarda instâncias dos gráficos

/** Renderiza o dashboard completo */
function renderDashboard() {
  updateKPIs();
  updateCharts();
  populateMonthSelector();
}

/** Atualiza os KPI cards */
function updateKPIs() {
  const peixes    = calcPeixesVivos();
  const biomassa  = calcBiomassa();
  const mortalPct = calcMortalidadePct();
  const fcr       = calcFCR(30);

  // Ração do dia (hoje)
  const racaoHoje = loadData(LS.alimentacao)
    .filter(r => r.data === today())
    .reduce((s, r) => s + (r.qtd || 0), 0);

  // Último registro de qualidade da água
  const aguaRecente = loadData(LS.agua)
    .sort((a, b) => b.data.localeCompare(a.data))[0];

  setText('kpiPeixes',    peixes    !== null ? peixes.toLocaleString('pt-BR') : '—');
  setText('kpiBiomassa',  biomassa  !== null ? biomassa.toFixed(1) : '—');
  setText('kpiFCR',       fcr       !== null ? fcr.toFixed(2) : '—');
  setText('kpiRacao',     racaoHoje > 0 ? racaoHoje.toFixed(1) : '0');

  const mortEl = document.getElementById('kpiMortalidade');
  if (mortalPct !== null) {
    mortEl.textContent = mortalPct.toFixed(1);
    mortEl.className = 'kpi-value ' + (mortalPct > 5 ? 'critical' : mortalPct > 2 ? 'warning' : 'good');
  } else {
    mortEl.textContent = '—';
    mortEl.className = 'kpi-value';
  }

  if (aguaRecente) {
    const phEl = document.getElementById('kpiPH');
    const phVal = aguaRecente.ph;
    if (phVal) {
      phEl.textContent = phVal;
      phEl.className = 'kpi-value ' + (phVal < 6.5 || phVal > 8.5 ? 'critical' : phVal < 7 || phVal > 8 ? 'warning' : 'good');
    }

    const tempEl = document.getElementById('kpiTemp');
    const tempVal = aguaRecente.temp;
    if (tempVal) {
      tempEl.textContent = tempVal;
      tempEl.className = 'kpi-value ' + (tempVal < 24 || tempVal > 30 ? 'warning' : 'good');
    }

    const amoniaEl = document.getElementById('kpiAmonia');
    const amoniaVal = aguaRecente.amonia;
    if (amoniaVal !== null && amoniaVal !== undefined) {
      amoniaEl.textContent = amoniaVal;
      amoniaEl.className = 'kpi-value ' + (amoniaVal > 0.5 ? 'critical' : amoniaVal > 0.25 ? 'warning' : 'good');
    }
  }
}

/** Atualiza todos os gráficos */
function updateCharts() {
  const dias = parseInt(document.getElementById('dashboardPeriod').value) || 9999;
  const dataCorte = dias === 9999 ? '0000-00-00' : diasAtras(dias);

  updateChartBiomassa(dataCorte);
  updateChartAgua(dataCorte);
  updateChartRacao(dataCorte);
  updateChartMortalidade(dataCorte);
}

/** Destrói e recria um gráfico Chart.js */
function makeChart(canvasId, config) {
  if (chartInstances[canvasId]) {
    chartInstances[canvasId].destroy();
  }
  const ctx = document.getElementById(canvasId).getContext('2d');
  chartInstances[canvasId] = new Chart(ctx, config);
}

/** Cores padrão para gráficos */
const C = {
  green:  '#00e5c3',
  blue:   '#0090ff',
  orange: '#f97316',
  red:    '#ef4444',
  yellow: '#f59e0b',
  purple: '#a855f7',
  grid:   'rgba(255,255,255,0.05)',
  text:   '#8aa3b8',
};

/** Configuração base de escala para gráficos */
function baseScales(yLabel = '') {
  return {
    x: {
      ticks: { color: C.text, font: { size: 10, family: 'JetBrains Mono' }, maxRotation: 45 },
      grid: { color: C.grid },
    },
    y: {
      ticks: { color: C.text, font: { size: 10, family: 'JetBrains Mono' } },
      grid: { color: C.grid },
      title: yLabel ? { display: true, text: yLabel, color: C.text, font: { size: 10 } } : {},
    },
  };
}

/** Configuração base de plugins */
function basePlugins(legendDisplay = false) {
  return {
    legend: { display: legendDisplay, labels: { color: C.text, font: { size: 11 } } },
    tooltip: {
      backgroundColor: '#111d2e',
      borderColor: 'rgba(0,229,195,0.3)',
      borderWidth: 1,
      titleColor: '#00e5c3',
      bodyColor: '#e8f4f1',
      padding: 10,
    },
  };
}

/** Gráfico: Biomassa ao longo do tempo */
function updateChartBiomassa(dataCorte) {
  const bio = loadData(LS.biometria)
    .filter(r => r.peso && r.data >= dataCorte)
    .sort((a, b) => a.data.localeCompare(b.data));

  const mes = document.getElementById('chartBiomassaMonth').value;

  const filtered = mes === 'all' ? bio : bio.filter(r => r.data.slice(0, 7) === mes);

  const labels = filtered.map(r => formatDate(r.data, true));
  const valores = filtered.map(r => {
    const total = r.total || (calcPeixesVivos() || 0);
    return ((total * r.peso) / 1000).toFixed(2);
  });

  makeChart('chartBiomassa', {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Biomassa (kg)',
        data: valores,
        borderColor: C.green,
        backgroundColor: 'rgba(0,229,195,0.08)',
        fill: true,
        tension: 0.4,
        pointBackgroundColor: C.green,
        pointRadius: 4,
        pointHoverRadius: 6,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: baseScales('kg'),
      plugins: basePlugins(false),
    },
  });
}

/** Gráfico: Qualidade da Água (pH e Temperatura) */
function updateChartAgua(dataCorte) {
  const agua = loadData(LS.agua)
    .filter(r => r.data >= dataCorte)
    .sort((a, b) => a.data.localeCompare(b.data));

  const labels  = agua.map(r => formatDate(r.data, true));
  const phData  = agua.map(r => r.ph || null);
  const tempData = agua.map(r => r.temp || null);

  makeChart('chartAgua', {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'pH',
          data: phData,
          borderColor: C.green,
          backgroundColor: 'transparent',
          tension: 0.3,
          pointRadius: 3,
          yAxisID: 'y',
        },
        {
          label: 'Temp (°C)',
          data: tempData,
          borderColor: C.orange,
          backgroundColor: 'transparent',
          tension: 0.3,
          pointRadius: 3,
          yAxisID: 'y1',
        },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: {
        x: baseScales().x,
        y: {
          type: 'linear', position: 'left',
          ticks: { color: C.green, font: { size: 10 } },
          grid: { color: C.grid },
          title: { display: true, text: 'pH', color: C.green, font: { size: 10 } },
        },
        y1: {
          type: 'linear', position: 'right',
          ticks: { color: C.orange, font: { size: 10 } },
          grid: { drawOnChartArea: false },
          title: { display: true, text: '°C', color: C.orange, font: { size: 10 } },
        },
      },
      plugins: basePlugins(true),
    },
  });
}

/** Gráfico: Consumo de Ração por período */
function updateChartRacao(dataCorte) {
  const ali = loadData(LS.alimentacao)
    .filter(r => r.data >= dataCorte)
    .sort((a, b) => a.data.localeCompare(b.data));

  // Agrupa por mês
  const byMonth = {};
  ali.forEach(r => {
    const mes = r.data.slice(0, 7);
    byMonth[mes] = (byMonth[mes] || 0) + (r.qtd || 0);
  });

  const labels  = Object.keys(byMonth).map(m => m);
  const valores = Object.values(byMonth);

  makeChart('chartRacao', {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Ração (kg)',
        data: valores,
        backgroundColor: 'rgba(0,144,255,0.5)',
        borderColor: C.blue,
        borderWidth: 1,
        borderRadius: 4,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: baseScales('kg'),
      plugins: basePlugins(false),
    },
  });
}

/** Gráfico: Mortalidade acumulada */
function updateChartMortalidade(dataCorte) {
  const mort = loadData(LS.mortalidade)
    .filter(r => r.data >= dataCorte)
    .sort((a, b) => a.data.localeCompare(b.data));

  let acum = 0;
  const labels  = mort.map(r => formatDate(r.data, true));
  const valores = mort.map(r => { acum += (r.qtd || 0); return acum; });

  makeChart('chartMortalidade', {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Mortalidade Acum.',
        data: valores,
        borderColor: C.red,
        backgroundColor: 'rgba(239,68,68,0.08)',
        fill: true,
        tension: 0.3,
        pointBackgroundColor: C.red,
        pointRadius: 3,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      scales: baseScales('peixes'),
      plugins: basePlugins(false),
    },
  });
}

/** Popula o seletor de mês no gráfico de biomassa */
function populateMonthSelector() {
  const sel = document.getElementById('chartBiomassaMonth');
  const bio = loadData(LS.biometria).filter(r => r.data);
  const meses = [...new Set(bio.map(r => r.data.slice(0, 7)))].sort().reverse();

  // Remove antigas opções exceto "Todos os meses"
  while (sel.options.length > 1) sel.remove(1);

  meses.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = formatMonth(m);
    sel.appendChild(opt);
  });
}

/* ═══════════════════════════════════════════
   7. ALERTAS QUALIDADE DA ÁGUA
═══════════════════════════════════════════ */

/**
 * Parâmetros ideais para tilápia em RAS:
 * pH: 6.5 – 8.5 (ideal 7 – 8)
 * Amônia: < 0.5 mg/L
 * Nitrito: < 0.5 mg/L
 * Temperatura: 26 – 30 °C
 * O.D.: > 5 mg/L
 */
function renderAguaAlertas() {
  const container = document.getElementById('aguaAlertas');
  if (!container) return;

  const recente = loadData(LS.agua)
    .sort((a, b) => b.data.localeCompare(a.data))[0];

  if (!recente) { container.innerHTML = ''; return; }

  const alertas = [];

  const check = (val, label, cond_danger, cond_warn, unit = '') => {
    if (val === null || val === undefined || val === '') return;
    if (cond_danger(val)) alertas.push({ tipo: 'danger', msg: `⚠️ ${label}: ${val}${unit} — NÍVEL CRÍTICO` });
    else if (cond_warn(val)) alertas.push({ tipo: 'warn', msg: `⚠️ ${label}: ${val}${unit} — Atenção necessária` });
    else alertas.push({ tipo: 'ok', msg: `✓ ${label}: ${val}${unit} — Normal` });
  };

  check(recente.ph, 'pH', v => v < 6 || v > 9, v => v < 6.5 || v > 8.5);
  check(recente.amonia, 'Amônia', v => v > 1, v => v > 0.5, ' mg/L');
  check(recente.nitrito, 'Nitrito', v => v > 1, v => v > 0.5, ' mg/L');
  check(recente.temp, 'Temperatura', v => v < 22 || v > 32, v => v < 24 || v > 30, '°C');
  check(recente.od, 'O.D.', v => v < 4, v => v < 5, ' mg/L');

  container.innerHTML = alertas.map(a =>
    `<div class="alerta-card alerta-${a.tipo}">${a.msg}</div>`
  ).join('');
}

/* ═══════════════════════════════════════════
   8. EXPORTAÇÃO
═══════════════════════════════════════════ */

/** Exporta todos os dados como XLSX com abas */
function exportXLSX() {
  if (typeof XLSX === 'undefined') {
    showToast('Biblioteca XLSX não carregada.', 'error');
    return;
  }

  const wb = XLSX.utils.book_new();

  const addSheet = (key, name, headers) => {
    const data = loadData(key);
    if (!data.length) return;
    const rows = data.map(r => headers.map(h => r[h.key] ?? ''));
    const ws = XLSX.utils.aoa_to_sheet([headers.map(h => h.label), ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, name);
  };

  addSheet(LS.biometria, 'Biometria', [
    { key: 'data', label: 'Data' }, { key: 'peso', label: 'Peso Médio (g)' },
    { key: 'qtd', label: 'Qtd Amostrada' }, { key: 'total', label: 'Qtd Total' },
    { key: 'obs', label: 'Observações' },
  ]);

  addSheet(LS.alimentacao, 'Alimentação', [
    { key: 'data', label: 'Data' }, { key: 'qtd', label: 'Qtd Ração (kg)' },
    { key: 'tipo', label: 'Tipo Ração' }, { key: 'obs', label: 'Observações' },
  ]);

  addSheet(LS.agua, 'Água', [
    { key: 'data', label: 'Data' }, { key: 'ph', label: 'pH' },
    { key: 'amonia', label: 'Amônia (mg/L)' }, { key: 'nitrito', label: 'Nitrito (mg/L)' },
    { key: 'temp', label: 'Temp (°C)' }, { key: 'od', label: 'O.D. (mg/L)' },
    { key: 'obs', label: 'Observações' },
  ]);

  addSheet(LS.mortalidade, 'Mortalidade', [
    { key: 'data', label: 'Data' }, { key: 'qtd', label: 'Qtd Morta' },
    { key: 'causa', label: 'Causa' }, { key: 'obs', label: 'Observações' },
  ]);

  addSheet(LS.purga, 'Purga', [
    { key: 'data', label: 'Data' }, { key: 'baldes', label: 'Baldes' },
    { key: 'obs', label: 'Observações' },
  ]);

  const filename = `RAS_Tilapia_${today()}.xlsx`;
  XLSX.writeFile(wb, filename);
  showToast('Excel exportado com sucesso!', 'success');
}

/** Exporta dados como CSV (uma aba por vez, começa pela biometria) */
function exportCSV() {
  const allData = {};
  const keys = Object.keys(LS);

  keys.forEach(mod => {
    allData[mod] = loadData(LS[mod]);
  });

  const csvParts = [];

  const addCSV = (key, name, headers) => {
    const data = loadData(key);
    if (!data.length) return;
    csvParts.push(`\n=== ${name} ===`);
    csvParts.push(headers.map(h => h.label).join(','));
    data.forEach(r => {
      csvParts.push(headers.map(h => `"${(r[h.key] ?? '').toString().replace(/"/g, '""')}"`).join(','));
    });
  };

  addCSV(LS.biometria, 'Biometria', [
    { key: 'data', label: 'Data' }, { key: 'peso', label: 'Peso Medio g' },
    { key: 'qtd', label: 'Qtd Amostrada' }, { key: 'total', label: 'Qtd Total' },
    { key: 'obs', label: 'Observacoes' },
  ]);

  addCSV(LS.alimentacao, 'Alimentacao', [
    { key: 'data', label: 'Data' }, { key: 'qtd', label: 'Qtd Racao kg' },
    { key: 'tipo', label: 'Tipo' }, { key: 'obs', label: 'Observacoes' },
  ]);

  addCSV(LS.agua, 'Agua', [
    { key: 'data', label: 'Data' }, { key: 'ph', label: 'pH' },
    { key: 'amonia', label: 'Amonia mgL' }, { key: 'nitrito', label: 'Nitrito mgL' },
    { key: 'temp', label: 'Temp C' }, { key: 'od', label: 'OD mgL' },
    { key: 'obs', label: 'Observacoes' },
  ]);

  addCSV(LS.mortalidade, 'Mortalidade', [
    { key: 'data', label: 'Data' }, { key: 'qtd', label: 'Qtd Morta' },
    { key: 'causa', label: 'Causa' }, { key: 'obs', label: 'Observacoes' },
  ]);

  addCSV(LS.purga, 'Purga', [
    { key: 'data', label: 'Data' }, { key: 'baldes', label: 'Baldes' },
    { key: 'obs', label: 'Observacoes' },
  ]);

  downloadFile(csvParts.join('\n'), `RAS_Tilapia_${today()}.csv`, 'text/csv;charset=utf-8;');
  showToast('CSV exportado com sucesso!', 'success');
}

/** Exporta backup completo em JSON */
function exportJSON() {
  const backup = {
    versao: '1.0',
    exportado_em: new Date().toISOString(),
    biometria:    loadData(LS.biometria),
    alimentacao:  loadData(LS.alimentacao),
    agua:         loadData(LS.agua),
    mortalidade:  loadData(LS.mortalidade),
    purga:        loadData(LS.purga),
  };

  downloadFile(JSON.stringify(backup, null, 2), `RAS_Backup_${today()}.json`, 'application/json');
  showToast('Backup JSON exportado!', 'success');
}

/** Importa backup a partir de arquivo JSON */
function importJSON(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const backup = JSON.parse(e.target.result);

      if (backup.biometria)   saveData(LS.biometria,   backup.biometria);
      if (backup.alimentacao) saveData(LS.alimentacao, backup.alimentacao);
      if (backup.agua)        saveData(LS.agua,        backup.agua);
      if (backup.mortalidade) saveData(LS.mortalidade, backup.mortalidade);
      if (backup.purga)       saveData(LS.purga,       backup.purga);

      showToast('Backup importado com sucesso!', 'success');
      renderDashboard();
      renderList(activeTab !== 'dashboard' ? activeTab : 'biometria');
    } catch {
      showToast('Erro ao importar: arquivo inválido.', 'error');
    }
  };
  reader.readAsText(file);
}

/* ═══════════════════════════════════════════
   9. UTILITÁRIOS
═══════════════════════════════════════════ */

/** Data de hoje no formato YYYY-MM-DD */
function today() {
  return new Date().toISOString().slice(0, 10);
}

/** Data N dias atrás em YYYY-MM-DD */
function diasAtras(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

/** Formata data YYYY-MM-DD → DD/MM/AAAA */
function formatDate(dateStr, short = false) {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  return short ? `${d}/${m}` : `${d}/${m}/${y}`;
}

/** Formata mês YYYY-MM → Mês/Ano */
function formatMonth(yyyyMM) {
  const meses = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  const [y, m] = yyyyMM.split('-');
  return `${meses[parseInt(m) - 1]}/${y}`;
}

/** Define o texto de um elemento pelo ID */
function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

/** Escapa HTML para evitar XSS */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Download de arquivo pelo browser */
function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ── Toast ── */
let toastTimer = null;

function showToast(msg, type = 'info') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3000);
}

/* ── Modal de confirmação ── */
let deleteCallback = null;

function confirmDelete(callback) {
  deleteCallback = callback;
  document.getElementById('deleteModal').classList.add('open');
}

function initDeleteModal() {
  document.getElementById('btnDeleteCancel').addEventListener('click', () => {
    document.getElementById('deleteModal').classList.remove('open');
    deleteCallback = null;
  });

  document.getElementById('btnDeleteConfirm').addEventListener('click', () => {
    if (deleteCallback) deleteCallback();
    document.getElementById('deleteModal').classList.remove('open');
    deleteCallback = null;
  });

  // Fecha ao clicar no overlay
  document.getElementById('deleteModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      e.currentTarget.classList.remove('open');
      deleteCallback = null;
    }
  });
}

/* ── Dropdown de exportação ── */
function initExportMenu() {
  const btn = document.getElementById('btnExportMenu');
  const dd  = document.getElementById('exportDropdown');

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    dd.classList.toggle('open');
  });

  document.addEventListener('click', () => dd.classList.remove('open'));
  dd.addEventListener('click', (e) => e.stopPropagation());

  document.getElementById('btnExportXLSX').addEventListener('click', () => {
    dd.classList.remove('open');
    exportXLSX();
  });

  document.getElementById('btnExportCSV').addEventListener('click', () => {
    dd.classList.remove('open');
    exportCSV();
  });

  document.getElementById('btnExportJSON').addEventListener('click', () => {
    dd.classList.remove('open');
    exportJSON();
  });
}

/* ── Importação de backup ── */
function initImport() {
  document.getElementById('btnImport').addEventListener('click', () => {
    document.getElementById('fileImport').click();
  });

  document.getElementById('fileImport').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      importJSON(file);
      e.target.value = ''; // Reset para permitir re-importação
    }
  });
}

/* ── Período do Dashboard ── */
function initDashboardControls() {
  document.getElementById('dashboardPeriod').addEventListener('change', () => {
    updateCharts();
  });

  document.getElementById('chartBiomassaMonth').addEventListener('change', () => {
    const dias = parseInt(document.getElementById('dashboardPeriod').value) || 9999;
    const dataCorte = dias === 9999 ? '0000-00-00' : diasAtras(dias);
    updateChartBiomassa(dataCorte);
  });
}

/* ═══════════════════════════════════════════
   10. DADOS DE DEMONSTRAÇÃO
═══════════════════════════════════════════ */

/**
 * Insere dados de demonstração se o sistema estiver vazio.
 * Permite ver o sistema funcionando de imediato.
 */
function loadDemoData() {
  const hasBio = loadData(LS.biometria).length > 0;
  if (hasBio) return; // Já tem dados reais

  const today30 = (offset) => {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    return d.toISOString().slice(0, 10);
  };

  // Biometrias
  const biometrias = [
    { id: genId(), data: today30(60), peso: 80,  qtd: 30, total: 5000, obs: 'Alevinagem inicial' },
    { id: genId(), data: today30(45), peso: 180, qtd: 30, total: 4940, obs: '' },
    { id: genId(), data: today30(30), peso: 310, qtd: 30, total: 4880, obs: 'Crescimento regular' },
    { id: genId(), data: today30(15), peso: 450, qtd: 30, total: 4820, obs: '' },
    { id: genId(), data: today30(2),  peso: 590, qtd: 30, total: 4780, obs: 'Peixes em bom estado' },
  ];
  saveData(LS.biometria, biometrias);

  // Alimentações (últimos 7 dias)
  const alimentacoes = [];
  for (let i = 6; i >= 0; i--) {
    alimentacoes.push({
      id: genId(), data: today30(i),
      qtd: 18 + Math.round(Math.random() * 4),
      tipo: 'Extrusada 36% PB, 4mm', obs: '',
    });
  }
  saveData(LS.alimentacao, alimentacoes);

  // Qualidade da água (últimos 10 dias)
  const aguaData = [];
  for (let i = 9; i >= 0; i--) {
    aguaData.push({
      id: genId(), data: today30(i),
      ph: (7.2 + Math.random() * 0.4).toFixed(2),
      amonia: (0.1 + Math.random() * 0.15).toFixed(2),
      nitrito: (0.05 + Math.random() * 0.1).toFixed(2),
      temp: (27 + Math.random() * 1.5).toFixed(1),
      od: (6 + Math.random() * 0.8).toFixed(1),
      obs: '',
    });
  }
  saveData(LS.agua, aguaData);

  // Mortalidades
  const mortalidades = [
    { id: genId(), data: today30(55), qtd: 20, causa: 'Natural', obs: '' },
    { id: genId(), data: today30(40), qtd: 25, causa: 'Stress', obs: 'Manejo de classificação' },
    { id: genId(), data: today30(25), qtd: 35, causa: 'Amônia elevada', obs: 'Pico breve de amônia' },
    { id: genId(), data: today30(10), qtd: 22, causa: 'Natural', obs: '' },
  ];
  saveData(LS.mortalidade, mortalidades);

  // Purgas
  const purgas = [
    { id: genId(), data: today30(45), baldes: 4, obs: 'Purga de rotina' },
    { id: genId(), data: today30(15), baldes: 3, obs: '' },
  ];
  saveData(LS.purga, purgas);

  showToast('Dados de demonstração carregados!', 'info');
}

/* ═══════════════════════════════════════════
   INICIALIZAÇÃO
═══════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
  loadDemoData();    // Carrega demo se vazio
  initNav();         // Navegação
  initModules();     // CRUD dos módulos
  initDeleteModal(); // Modal de confirmação
  initExportMenu();  // Dropdown de exportação
  initImport();      // Importação de backup
  initDashboardControls(); // Controles do dashboard

  // Renderiza a tela inicial
  renderDashboard();

  // Atualiza dashboard ao retornar a ele
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.dataset.tab === 'dashboard') renderDashboard();
    });
  });
});

// Expõe funções necessárias globalmente (usadas em onclick inline)
window.editRecord   = editRecord;
window.deleteRecord = deleteRecord;
