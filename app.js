

// ==================== Haptic ====================
function haptic(ms) {
  if (!state.haptic) return;
  try { if (navigator.vibrate) navigator.vibrate(ms || 15); } catch (e) {}
}

function applyHapticToggle() {
  var btn = document.getElementById('toggle-haptic');
  var knob = document.getElementById('toggle-haptic-knob');
  if (!btn || !knob) return;
  var on = !!state.haptic;
  btn.style.background = on ? '#38bdf8' : '#94a3b8';
  knob.style.left = on ? 'calc(100% - 1.625rem)' : '0.125rem';
}


// ==================== Calculator keypad ====================
var calcExpr = '';

function openCalcKeypad() {
  var kp = document.getElementById('calc-keypad');
  if (!kp) return;
  var inp = document.getElementById('input-amount');
  calcExpr = inp ? (inp.value || '') : '';
  updateCalcDisplay();
  kp.classList.remove('hidden');
  kp.style.pointerEvents = 'auto';
}

function closeCalcKeypad() {
  var kp = document.getElementById('calc-keypad');
  if (kp) { kp.classList.add('hidden'); kp.style.pointerEvents = 'none'; }
}

function updateCalcDisplay() {
  var inp = document.getElementById('input-amount');
  var expr = document.getElementById('calc-expression');
  if (inp) inp.value = calcExpr || '';
  if (expr) expr.textContent = calcExpr || '';
}

function calcEval() {
  try {
    var s = calcExpr.replace(/,/g, '.').replace(/[^0-9.+\-*/]/g, '');
    if (!s) return;
    var result = Function('"use strict"; return (' + s + ')')();
    if (typeof result === 'number' && isFinite(result)) {
      calcExpr = String(Math.round(result * 100) / 100).replace('.', ',');
      updateCalcDisplay();
    }
  } catch (e) {}
}

function calcPress(key) {
  if (key === 'back') {
    calcExpr = calcExpr.slice(0, -1);
  } else if (key === '=') {
    calcEval();
    return;
  } else if (key === ',') {
    // only one comma in current number
    var parts = calcExpr.split(/[+\-*/]/);
    var last = parts[parts.length - 1] || '';
    if (last.indexOf(',') >= 0) return;
    if (!last) calcExpr += '0';
    calcExpr += ',';
  } else if ('+-*/'.indexOf(key) >= 0) {
    if (!calcExpr) return;
    var lastCh = calcExpr.slice(-1);
    if ('+-*/'.indexOf(lastCh) >= 0) calcExpr = calcExpr.slice(0, -1);
    calcExpr += key;
  } else {
    calcExpr += key;
  }
  updateCalcDisplay();
}


const CAT_ICONS = [
  // Еда и напитки
  '🍔','🍕','🥗','🍣','🍜','🍞','🥩','🧁','☕','🍺','🍷','🧃','🥛','🛒',
  // Транспорт
  '🚗','🚕','🚌','🚇','🚲','🛵','⛽','🅿️','✈️','🚢','🚂',
  // Дом и коммуналка
  '🏠','🔑','💡','💧','⚡','❄️','🔥','🧹','🧺','🗑️','🛋️','🪴','🔧','🛠️',
  // Здоровье
  '💊','🏥','💉','🦷','👓','🩹','🧘','🏋️','⚽',
  // Красота и стиль
  '💇','🧴','👔','👗','👕','👟','💍','🕶️',
  // Развлечения и связь
  '🎬','🎮','🎵','🎸','📷','🎭','📱','💻','🖥️','📺','📶','📞',
  // Образование и дети
  '📚','🎓','👶','🧸','✏️',
  // Животные
  '🐶','🐱','🐾',
  // Подарки и события
  '🎁','🎂','🎉','🎄','🧧',
  // Финансы и проценты
  '💰','💵','💳','💸','🪙','💎','📈','📉','💹','🏦','🏢','🧾','%','💲',
  // Вредные привычки / прочее
  '🚬','🍺','❤️','⭐','📌','✅','🏷️','📦','🎯','📅','🛡️','⚖️','🔁','🌐','🗺️','🧳','🏨','🌴'
];

// ==================== Фино v2 — Учёт финансов со счетами ====================

const STORAGE_KEY = 'fino_data_v3';

function budgetProgressColor(pct) {
  pct = Number(pct) || 0;
  if (pct >= 90) return '#f43f5e';
  if (pct >= 70) return '#f97316';
  return '#22c55e';
}


const DEFAULT_CATEGORIES = {
  expense: [
    { id: 'food', name: 'Еда', emoji: '🍔', color: '#f97316' },
    { id: 'transport', name: 'Транспорт', emoji: '🚗', color: '#3b82f6' },
    { id: 'home', name: 'Дом', emoji: '🏠', color: '#8b5cf6' },
    { id: 'health', name: 'Здоровье', emoji: '💊', color: '#ef4444' },
    { id: 'entertainment', name: 'Развлечения', emoji: '🎬', color: '#ec4899' },
    { id: 'shopping', name: 'Покупки', emoji: '🛍️', color: '#14b8a6' },
    { id: 'education', name: 'Образование', emoji: '📚', color: '#6366f1' },
    { id: 'other_exp', name: 'Другое', emoji: '📦', color: '#64748b' },
  ],
  income: [
    { id: 'salary', name: 'Зарплата', emoji: '💰', color: '#22c55e' },
    { id: 'freelance', name: 'Фриланс', emoji: '💻', color: '#06b6d4' },
    { id: 'invest', name: 'Инвестиции', emoji: '📈', color: '#a855f7' },
    { id: 'gift', name: 'Подарок', emoji: '🎁', color: '#f43f5e' },
    { id: 'other_inc', name: 'Другое', emoji: '💵', color: '#64748b' },
  ]
};

const DEFAULT_ACCOUNTS = [
  { id: 'cash', name: 'Наличные', icon: '💵', balance: 0, initialBalance: 0 },
  { id: 'card', name: 'Карта', icon: '💳', balance: 0, initialBalance: 0 },
];

let state = {
  accounts: [],
  folders: [],
  accountsOrder: [],
  expandedFolders: {},
  transactions: [],
  categories: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)),
  selectedAccountId: null,
  currentAction: null,
  selectedCategoryId: null,
  selectedSubcategoryId: null,
  selectedIcon: '💵',
  txFilter: 'all',
  budgets: [],
  debts: [],
  editingDebtId: null,
  _debtKind: 'lent',
  _repayMode: 'full',
  editingBudgetId: null,
  blockOrder: ['budgetsExpense', 'budgetsIncome', 'accounts', 'debts', 'operations'],
  actionOrder: ['expense', 'income', 'transfer'],
  editingCategoryId: null,
  editingCategoryIcon: '📦',
  editingCategorySubs: [],
  analyticsPeriod: 'month',
  autoSaveTx: false,
  analyticsCustomFrom: '',
  analyticsCustomTo: '',
  analyticsExpanded: {},
  editingTxId: null,
  categorySortMode: { expense: 'alpha', income: 'alpha' },
  editingAccountId: null,
  catTab: 'expense',
  theme: 'dark',
  fontScale: 'md',
  budgetCols: 2,
  wallpaper: null, // dataURL
  wallpaperBlur: 0,
  cardOpacity: 0.55,
  colorScheme: null, // id of color scheme when no wallpaper
  haptic: false,
  summarySecondary: 'year',
  summaryOrder: 'month_first',
  showTotalBalance: true,
  hiddenBlocks: [],
  hideBalances: false,
  userName: 'друг',
  greeting: 'Фино',
  summaryExpanded: false,
};

// ==================== Storage ====================



function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      state.accounts = data.accounts || JSON.parse(JSON.stringify(DEFAULT_ACCOUNTS));
      if (data.folders) state.folders = data.folders;
      if (data.accountsOrder) state.accountsOrder = data.accountsOrder;
      state.transactions = data.transactions || [];
      if (data.categories) state.categories = data.categories;
      if (data.debts) state.debts = data.debts;
      if (data.budgets) {
        state.budgets = data.budgets.map(function(b) {
          if (!b.kind) b.kind = 'expense';
          if (!b.period) b.period = 'month';
          // autoCarry сохраняется как есть — не включаем принудительно
          return b;
        });
      }
      if (data.blockOrder) state.blockOrder = normalizeBlockOrder(data.blockOrder);
      else state.blockOrder = normalizeBlockOrder(state.blockOrder);
      if (Array.isArray(data.actionOrder) && data.actionOrder.length) {
        const allowed = ['expense','income','transfer'];
        const cleaned = data.actionOrder.filter(x => allowed.includes(x));
        allowed.forEach(a => { if (!cleaned.includes(a)) cleaned.push(a); });
        state.actionOrder = cleaned;
      }
      if (data.theme) state.theme = data.theme;
      if (data.fontScale) state.fontScale = data.fontScale === 'xs' ? 'sm' : data.fontScale;
      if (data.budgetCols) state.budgetCols = data.budgetCols;
      // Wallpaper stored separately — only load if key exists
      var wpKey = localStorage.getItem(STORAGE_KEY + '_wp');
      state.wallpaper = wpKey || null;
      if (data.wallpaperBlur !== undefined) state.wallpaperBlur = data.wallpaperBlur;
      if (data.cardOpacity !== undefined) state.cardOpacity = data.cardOpacity;
      if (data.colorScheme !== undefined) state.colorScheme = data.colorScheme;
      if (data.haptic !== undefined) state.haptic = !!data.haptic;
      try { var hRaw = localStorage.getItem('fino-haptic'); if (hRaw === '1') state.haptic = true; else if (hRaw === '0') state.haptic = false; } catch (e) {}
      try {
        var opRaw = localStorage.getItem('fino-card-opacity');
        if (opRaw !== null && opRaw !== '') {
          var opN = Number(opRaw);
          if (Number.isFinite(opN)) state.cardOpacity = opN;
        }
      } catch (e) {}
      if (data.summarySecondary === 'prev_month' || data.summarySecondary === 'year') state.summarySecondary = data.summarySecondary;
      if (data.summaryOrder === 'secondary_first' || data.summaryOrder === 'month_first') state.summaryOrder = data.summaryOrder;
      if (data.showTotalBalance !== undefined) state.showTotalBalance = !!data.showTotalBalance;
      if (Array.isArray(data.hiddenBlocks)) state.hiddenBlocks = data.hiddenBlocks;
      if (data.hideBalances !== undefined) state.hideBalances = !!data.hideBalances;
      if (data.userName !== undefined) state.userName = String(data.userName).slice(0, 20);
      if (data.greeting && !data.userName) {
        // migrate old greeting "Привет, Name" or plain name
        var g = String(data.greeting);
        var m = g.match(/^Привет,\s*(.+)$/i);
        state.userName = (m ? m[1] : g).slice(0, 20) || 'друг';
      }
      if (data.greeting !== undefined) state.greeting = String(data.greeting).slice(0, 24);
      if (data.summaryExpanded !== undefined) state.summaryExpanded = !!data.summaryExpanded;
      if (data.autoSaveTx !== undefined) state.autoSaveTx = !!data.autoSaveTx;
    } else {
      state.accounts = JSON.parse(JSON.stringify(DEFAULT_ACCOUNTS));
    }
  } catch (e) {
    console.error(e);
    state.accounts = JSON.parse(JSON.stringify(DEFAULT_ACCOUNTS));
  }
  applyTheme();
  applyFontScale();
  applyBudgetCols();
  applyCardOpacity();
  applyWallpaper();
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      accounts: state.accounts,
      folders: state.folders,
      accountsOrder: state.accountsOrder,
      transactions: state.transactions,
      categories: state.categories,
      budgets: state.budgets,
      debts: state.debts,
      blockOrder: state.blockOrder,
      actionOrder: state.actionOrder,
      theme: state.theme,
      fontScale: state.fontScale,
      budgetCols: state.budgetCols,
      wallpaperBlur: state.wallpaperBlur,
      cardOpacity: state.cardOpacity,
      colorScheme: state.colorScheme,
      haptic: !!state.haptic,
      summarySecondary: state.summarySecondary || 'year',
      summaryOrder: state.summaryOrder || 'month_first',
      showTotalBalance: state.showTotalBalance !== false,
      hiddenBlocks: state.hiddenBlocks || [],
      hideBalances: !!state.hideBalances,
      userName: state.userName,
      greeting: state.greeting,
      summaryExpanded: state.summaryExpanded,
      autoSaveTx: !!state.autoSaveTx,
    }));
    // wallpaper separately (can be large)
    if (state.wallpaper) {
      try { localStorage.setItem(STORAGE_KEY + '_wp', state.wallpaper); }
      catch (e) { console.warn('wallpaper too large', e); }
    } else {
      localStorage.removeItem(STORAGE_KEY + '_wp');
    }
  } catch (e) {
    console.error('saveData', e);
  }
}

// ==================== Helpers ====================

function parseAmount(value) {
  if (value === null || value === undefined) return NaN;
  if (typeof value === 'number') return Math.round(value * 100) / 100;
  var s = String(value).trim();
  if (!s) return NaN;
  s = s.replace(/\s/g, '').replace(/₽/g, '');
  if (s.indexOf(',') >= 0 && s.indexOf('.') >= 0) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (s.indexOf(',') >= 0) {
    s = s.replace(',', '.');
  }
  var n = parseFloat(s);
  if (!isFinite(n)) return NaN;
  return Math.round(n * 100) / 100;
}

function formatMoney(amount) {
  const sign = amount > 0 ? '+' : amount < 0 ? '−' : '';
  const abs = Math.abs(Number(amount) || 0);
  return sign + new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(abs) + ' ₽';
}

function formatMoneyPlain(amount) {
  return new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(amount) || 0) + ' ₽';
}

function uuid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function getAccount(id) {
  return state.accounts.find(a => a.id === id);
}

function getCategory(id) {
  return [...state.categories.expense, ...state.categories.income].find(c => c.id === id);
}

function recalculateBalances() {
  const balances = {};
  state.accounts.forEach(a => {
    if (a.initialBalance === undefined) a.initialBalance = a.balance || 0;
    balances[a.id] = a.initialBalance;
  });

  state.transactions.forEach(t => {
    if (t.type === 'income') {
      balances[t.accountId] = (balances[t.accountId] || 0) + t.amount;
    } else if (t.type === 'expense') {
      balances[t.accountId] = (balances[t.accountId] || 0) - t.amount;
    } else if (t.type === 'transfer') {
      balances[t.accountId] = (balances[t.accountId] || 0) - t.amount;
      balances[t.toAccountId] = (balances[t.toAccountId] || 0) + t.amount;
    }
  });

  state.accounts.forEach(a => {
    a.balance = balances[a.id] || 0;
  });
}

// ==================== Summaries ====================

function getPeriodStats(startDate, endDate) {
  let income = 0, expense = 0;
  state.transactions.forEach(t => {
    if (t.date < startDate || t.date > endDate) return;
    if (t.type === 'income') income += t.amount;
    else if (t.type === 'expense') expense += t.amount;
  });
  return { income, expense, diff: income - expense };
}


function applyGreeting() {
  var name = (state.userName && String(state.userName).trim()) || 'друг';
  state.userName = name.slice(0, 20);
  var el = document.getElementById('home-greeting');
  if (el) el.textContent = 'Привет, ' + state.userName;
  var inp = document.getElementById('input-user-name');
  if (inp && document.activeElement !== inp) inp.value = state.userName;
}

function applySummaryExpand() {
  const panel = document.getElementById('summary-year-panel');
  const chev = document.getElementById('summary-chevron');
  if (panel) panel.classList.toggle('hidden', !state.summaryExpanded);
  if (chev) chev.style.transform = state.summaryExpanded ? 'rotate(180deg)' : 'rotate(0deg)';
}

function toggleSummaryExpand() {
  state.summaryExpanded = !state.summaryExpanded;
  applySummaryExpand();
  saveData();
}

function getPrevMonthRange() {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const last = new Date(y, d.getMonth() + 1, 0).getDate();
  return { start: y + '-' + m + '-01', end: y + '-' + m + '-' + String(last).padStart(2, '0') };
}

function applySummaryLayout() {
  const grid = document.getElementById('summary-grid');
  const cardM = document.getElementById('card-month');
  const cardS = document.getElementById('card-year');
  if (!grid || !cardM || !cardS) return;
  if (state.summaryOrder === 'secondary_first') {
    if (grid.firstElementChild !== cardS) grid.insertBefore(cardS, cardM);
  } else {
    if (grid.firstElementChild !== cardM) grid.insertBefore(cardM, cardS);
  }
  // title for secondary
  const title = document.getElementById('year-card-title');
  if (title) title.textContent = state.summarySecondary === 'prev_month' ? 'Прошлый месяц' : 'Этот год';
  // settings buttons
  const sy = document.getElementById('sum-sec-year');
  const sp = document.getElementById('sum-sec-prev');
  const om = document.getElementById('sum-ord-month');
  const os = document.getElementById('sum-ord-sec');
  if (sy) sy.className = 'flex-1 py-2 rounded-xl text-xs font-medium ' + (state.summarySecondary !== 'prev_month' ? 'bg-primary-600 text-white' : 'input-surface text-main');
  if (sp) sp.className = 'flex-1 py-2 rounded-xl text-xs font-medium ' + (state.summarySecondary === 'prev_month' ? 'bg-primary-600 text-white' : 'input-surface text-main');
  if (om) om.className = 'flex-1 py-2 rounded-xl text-xs font-medium ' + (state.summaryOrder !== 'secondary_first' ? 'bg-primary-600 text-white' : 'input-surface text-main');
  if (os) os.className = 'flex-1 py-2 rounded-xl text-xs font-medium ' + (state.summaryOrder === 'secondary_first' ? 'bg-primary-600 text-white' : 'input-surface text-main');
}

function renderSummaries() {
  try {
    var total = (state.accounts || []).reduce(function(s, a) { return s + (Number(a.balance) || 0); }, 0);
    var el = document.getElementById('total-balance-amount');
    var card = document.getElementById('card-total-balance');
    if (el) { el.dataset.real = formatMoneyPlain(total); el.textContent = state.hideBalances ? '••••' : el.dataset.real; }
    if (card) card.classList.toggle('hidden', state.showTotalBalance === false);
    var tog = document.getElementById('toggle-total-balance');
    if (tog) tog.checked = state.showTotalBalance !== false;
  } catch (e) {}
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');

  const monthStart = year + '-' + month + '-01';
  const monthEnd = year + '-' + month + '-31';
  const m = getPeriodStats(monthStart, monthEnd);

  document.getElementById('month-income').textContent = '+' + formatMoneyPlain(m.income);
  document.getElementById('month-expense').textContent = '−' + formatMoneyPlain(m.expense);
  const mDiffEl = document.getElementById('month-diff');
  mDiffEl.textContent = formatMoney(m.diff);
  mDiffEl.className = 'text-base font-semibold fit-line tabular-nums leading-tight w-full ' + (m.diff >= 0 ? 'text-emerald-500' : 'text-rose-500');

  var s;
  if (state.summarySecondary === 'prev_month') {
    var r = getPrevMonthRange();
    s = getPeriodStats(r.start, r.end);
  } else {
    s = getPeriodStats(year + '-01-01', year + '-12-31');
  }
  document.getElementById('year-income').textContent = '+' + formatMoneyPlain(s.income);
  document.getElementById('year-expense').textContent = '−' + formatMoneyPlain(s.expense);
  const yDiffEl = document.getElementById('year-diff');
  yDiffEl.textContent = formatMoney(s.diff);
  yDiffEl.className = 'text-base font-semibold fit-line tabular-nums leading-tight w-full ' + (s.diff >= 0 ? 'text-emerald-500' : 'text-rose-500');

  applySummaryLayout();
  try { requestAnimationFrame(function() { fitSummaryCards(); }); } catch (e) {}
}

function setSummarySecondary(mode) {
  state.summarySecondary = mode === 'prev_month' ? 'prev_month' : 'year';
  saveData();
  renderSummaries();
}
function setSummaryOrder(mode) {
  state.summaryOrder = mode === 'secondary_first' ? 'secondary_first' : 'month_first';
  saveData();
  renderSummaries();
}

// ==================== Accounts ====================



function ensureAccountsOrder() {
  const folders = state.folders || [];
  const inFolder = new Set();
  folders.forEach(f => (f.accountIds || []).forEach(id => inFolder.add(id)));
  const valid = new Set([
    ...folders.map(f => 'f:' + f.id),
    ...state.accounts.filter(a => !inFolder.has(a.id)).map(a => 'a:' + a.id),
  ]);
  let order = (state.accountsOrder || []).filter(k => valid.has(k));
  valid.forEach(k => { if (!order.includes(k)) order.push(k); });
  state.accountsOrder = order;
  return order;
}

function renderAccounts() {
  recalculateBalances();
  const list = document.getElementById('accounts-list');
  const empty = document.getElementById('accounts-empty');
  if (!list) return;

  if (state.accounts.length === 0) {
    list.innerHTML = '';
    if (empty) empty.classList.remove('hidden');
    return;
  }
  if (empty) empty.classList.add('hidden');

  const folders = state.folders || [];
  const expanded = state.expandedFolders || {};
  const folderMap = Object.fromEntries(folders.map(f => [f.id, f]));
  const order = ensureAccountsOrder();

  let html = '';
  order.forEach(key => {
    if (key.startsWith('f:')) {
      const folder = folderMap[key.slice(2)];
      if (!folder) return;
      const accs = (folder.accountIds || []).map(id => getAccount(id)).filter(Boolean);
      const total = accs.reduce((s, a) => s + (a.balance || 0), 0);
      const isOpen = !!expanded[folder.id];
      html += `
      <div class="card-surface border rounded-xl overflow-hidden">
        <button type="button" onclick="toggleFolder('${folder.id}')"
          class="w-full flex items-center gap-2.5 px-3 py-2 active:scale-[0.99] transition text-left">
          <div class="w-8 h-8 rounded-lg input-surface flex items-center justify-center text-base shrink-0">${folder.icon || '📁'}</div>
          <div class="flex-1 min-w-0 overflow-hidden">
            <p class="font-medium text-sm text-main fit-line">${folder.name}</p>
            <p class="text-[10px] text-muted fit-line">${accs.length} ${accs.length === 1 ? 'счёт' : accs.length < 5 ? 'счёта' : 'счетов'}</p>
          </div>
          <p class="font-semibold text-sm shrink-0 tabular-nums max-w-[38%] fit-line text-right ${total >= 0 ? 'text-main' : 'text-rose-400'}">${formatMoneyPlain(total)}</p>
          <svg xmlns="http://www.w3.org/2000/svg" class="w-3.5 h-3.5 text-muted shrink-0 transition-transform ${isOpen ? 'rotate-90' : ''}" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/>
          </svg>
        </button>
        ${isOpen ? `<div class="px-2 pt-1 pb-2 space-y-1">
          ${accs.map(a => accountRowHtml(a, true)).join('') || '<p class="text-xs text-muted px-2 py-2">Пусто</p>'}
        </div>` : ''}
      </div>`;
    } else if (key.startsWith('a:')) {
      const acc = getAccount(key.slice(2));
      if (acc) html += accountRowHtml(acc, false);
    }
  });

  list.innerHTML = html;
}

function accountRowHtml(a, nested) {
  const pad = nested ? 'pl-2' : '';
  return `
    <button onclick="openAccountSheet('${a.id}')"
      class="w-full flex items-center gap-2 card-surface border rounded-xl px-2.5 py-1.5 active:scale-[0.98] transition text-left min-w-0 overflow-hidden ${pad}">
      <div class="w-7 h-7 rounded-lg input-surface flex items-center justify-center text-sm shrink-0">${a.icon}</div>
      <p class="flex-1 fit-line font-medium text-sm text-main">${a.name}</p>
      <p class="font-semibold text-sm shrink-0 tabular-nums max-w-[40%] fit-line text-right ${a.balance >= 0 ? 'text-main' : 'text-rose-400'}">${formatMoneyPlain(a.balance)}</p>
      <svg xmlns="http://www.w3.org/2000/svg" class="w-3.5 h-3.5 text-muted shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
        <path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7"/>
      </svg>
    </button>`;
}

function toggleFolder(id) {
  if (!state.expandedFolders) state.expandedFolders = {};
  state.expandedFolders[id] = !state.expandedFolders[id];
  renderAccounts();
}

function openManageFolders() {
  try {
    renderManageFolders();
    openModal('modal-manage-folders');
  } catch (e) {
    console.error(e);
    alert('Ошибка папок: ' + e.message);
  }
}

function renderManageFolders() {
  const list = document.getElementById('manage-folders-list');
  if (!list) return;
  const folders = state.folders || [];
  if (!folders.length) {
    list.innerHTML = '<p class="text-muted text-sm text-center py-3">Нет папок</p>';
    return;
  }
  list.innerHTML = folders.map(f => {
    const count = (f.accountIds || []).length;
    return `
      <div class="input-surface rounded-xl px-3 py-2.5 flex items-center gap-2">
        <span class="text-lg">${f.icon || '📁'}</span>
        <div class="flex-1 min-w-0">
          <p class="text-sm font-medium text-main">${f.name}</p>
          <p class="text-[10px] text-muted">${count} счетов</p>
        </div>
        <button type="button" onclick="openEditFolder('${f.id}')" class="px-2 py-1 text-xs input-surface border rounded-lg">Изменить</button>
        <button type="button" onclick="deleteFolder('${f.id}')" class="px-2 py-1 text-xs text-rose-400">✕</button>
      </div>`;
  }).join('');
}

function openCreateFolder() {
  state.editingFolderId = null;
  const nameEl = document.getElementById('folder-name');
  const iconEl = document.getElementById('folder-icon');
  if (nameEl) nameEl.value = '';
  if (iconEl) iconEl.value = '📁';
  renderFolderAccountChecks([]);
  const title = document.getElementById('folder-modal-title');
  if (title) title.textContent = 'Новая папка';
  openModal('modal-folder');
}

function openEditFolder(id) {
  const f = (state.folders || []).find(x => x.id === id);
  if (!f) return;
  state.editingFolderId = id;
  document.getElementById('folder-name').value = f.name;
  document.getElementById('folder-icon').value = f.icon || '📁';
  renderFolderAccountChecks(f.accountIds || []);
  document.getElementById('folder-modal-title').textContent = 'Редактировать папку';
  openModal('modal-folder');
}

function renderFolderAccountChecks(selectedIds) {
  const box = document.getElementById('folder-accounts-checks');
  if (!box) return;
  const selected = new Set(selectedIds || []);
  box.innerHTML = (state.accounts || []).map(a => `
    <label class="flex items-center gap-2 py-1.5 cursor-pointer">
      <input type="checkbox" value="${a.id}" ${selected.has(a.id) ? 'checked' : ''} class="folder-acc-check rounded accent-sky-500" />
      <span class="text-sm">${a.icon} ${a.name}</span>
    </label>
  `).join('') || '<p class="text-xs text-muted">Сначала создайте счета</p>';
}

function saveFolder() {
  try {
    const name = (document.getElementById('folder-name')?.value || '').trim();
    const icon = (document.getElementById('folder-icon')?.value || '').trim() || '📁';
    if (!name) { alert('Введите название папки'); return; }
    const accountIds = [...document.querySelectorAll('.folder-acc-check:checked')].map(el => el.value);
    if (!state.folders) state.folders = [];
    (state.folders || []).forEach(f => {
      if (f.id !== state.editingFolderId) {
        f.accountIds = (f.accountIds || []).filter(id => !accountIds.includes(id));
      }
    });
    if (state.editingFolderId) {
      const f = state.folders.find(x => x.id === state.editingFolderId);
      if (f) { f.name = name; f.icon = icon; f.accountIds = accountIds; }
    } else {
      const newId = uuid();
      state.folders.push({ id: newId, name, icon, accountIds });
      if (!state.accountsOrder) state.accountsOrder = [];
      state.accountsOrder.push('f:' + newId);
    }
    saveData();
    closeModal('modal-folder');
    renderAccounts();
    renderManageFolders();
    openModal('modal-manage-folders');
  } catch (e) {
    console.error(e);
    alert('Ошибка сохранения папки: ' + e.message);
  }
}

function deleteFolder(id) {
  if (!confirm('Удалить папку? Счета останутся.')) return;
  state.folders = (state.folders || []).filter(f => f.id !== id);
  saveData();
  renderManageFolders();
  renderAccounts();
}





function renderTransactionItem(t) {
  const isTransfer = t.type === 'transfer';
  const isIncome = t.type === 'income';
  let title = '';
  let emoji = '📦';
  let colorClass = 'text-main';

  if (isTransfer) {
    const from = getAccount(t.accountId);
    const to = getAccount(t.toAccountId);
    title = `${from?.name || '?'} → ${to?.name || '?'}`;
    emoji = '⇄';
    colorClass = 'text-primary-400';
  } else {
    const cat = getCategory(t.categoryId);
    let subName = '';
    if (t.subcategoryId && cat && cat.subcategories) {
      const sub = cat.subcategories.find(s => s.id === t.subcategoryId);
      if (sub) subName = ' / ' + sub.name;
    }
    title = (cat?.name || 'Без категории') + subName;
    emoji = cat?.emoji || '📦';
    colorClass = isIncome ? 'text-emerald-400' : 'text-rose-400';
  }

  const acc = getAccount(t.accountId);
  const note = t.note || (acc ? acc.name : '');

  return `
    <div class="flex items-center gap-2 card-surface border rounded-xl px-2.5 py-1.5">
      <button type="button" data-edit-tx="${t.id}" class="flex items-center gap-2 flex-1 min-w-0 text-left active:opacity-80">
        <div class="w-8 h-8 rounded-lg input-surface flex items-center justify-center text-base shrink-0">${emoji}</div>
        <div class="flex-1 min-w-0 overflow-hidden">
          <p class="font-medium text-sm text-main fit-line">${title}</p>
          <p class="text-[10px] text-muted fit-line">${note} · ${t.date}</p>
        </div>
        <p class="font-semibold text-sm shrink-0 tabular-nums max-w-[40%] fit-line text-right ${colorClass}">
          ${isIncome ? '+' : isTransfer ? '' : '−'}${formatMoneyPlain(t.amount)}
        </p>
      </button>
      <button type="button" data-delete-tx="${t.id}" class="w-8 h-8 rounded-lg text-rose-400 text-sm shrink-0 active:scale-90" title="Удалить">✕</button>
    </div>
  `;
}


function deleteTransaction(id) {
  if (!id) return;
  if (!confirm('Удалить эту операцию?')) return;
  state.transactions = state.transactions.filter(t => t.id !== id);
  saveData();
  try {
    renderAll();
    if (!document.getElementById('screen-transactions')?.classList.contains('hidden')) {
      renderAllTransactions();
    }
  } catch (e) {
    console.error(e);
  }
}



function renderRecent() {
  const list = document.getElementById('recent-list');
  const empty = document.getElementById('recent-empty');
  const recent = [...state.transactions]
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .slice(0, 3);

  if (recent.length === 0) {
    list.innerHTML = '';
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');
  list.innerHTML = recent.map(renderTransactionItem).join('');
}

function renderAllTransactions() {
  const list = document.getElementById('all-transactions-list');
  let txs = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  if (state.txFilter !== 'all') {
    txs = txs.filter(t => t.type === state.txFilter);
  }
  list.innerHTML = txs.length
    ? txs.map(renderTransactionItem).join('')
    : '<p class="text-center text-slate-500 py-10 text-sm">Нет операций</p>';
}

// ==================== UI ====================

function showScreen(name) {
  document.getElementById('screen-home').classList.toggle('hidden', name !== 'home');
  document.getElementById('screen-transactions').classList.toggle('hidden', name !== 'transactions');
}

function isUiLayerOpen(el) {
  if (!el || el.classList.contains('hidden')) return false;
  try {
    const st = window.getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || st.pointerEvents === 'none') {
      // pointer-events none on the layer itself still counts as closed for input
      if (st.display === 'none' || st.visibility === 'hidden') return false;
    }
  } catch (e) {}
  return !el.classList.contains('hidden');
}

function openModal(id) {
  try { document.body.classList.add('modal-open'); } catch (e) {}
  try { document.documentElement.classList.add('sheet-open'); document.body.classList.add('sheet-open'); } catch (e) {}

  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('hidden');
  el.style.display = '';
  el.style.pointerEvents = 'auto';
  document.body.style.overflow = '';
  document.documentElement.style.overflow = '';
  document.body.style.pointerEvents = '';
}

function hardUnlockBody() {
  try {
    const anyOpen = document.querySelector('[id^="modal-"]:not(.hidden), [id^="sheet-"]:not(.hidden)');
    if (!anyOpen) {
      document.body.classList.remove('modal-open');
      document.documentElement.classList.remove('sheet-open');
      document.body.classList.remove('sheet-open');
    }
  } catch (e) {}
  document.body.style.overflow = '';
  document.documentElement.style.overflow = '';
  document.body.style.position = '';
  document.body.style.top = '';
  document.body.style.width = '';
  document.body.style.height = '';
  document.body.style.pointerEvents = '';
  document.documentElement.style.pointerEvents = '';
}

function closeModal(id) {

  const el = document.getElementById(id);
  if (el) {
    el.classList.add('hidden');
    el.style.pointerEvents = 'none';
  }
  if (id === 'modal-transaction') {
    state.editingTxId = null;
    try { closeCalcKeypad(); } catch (e) {}
    // Force unlock for Android PWA
    try {
      document.body.classList.remove('modal-open');
      document.documentElement.classList.remove('sheet-open');
      document.body.classList.remove('sheet-open');
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.pointerEvents = '';
      document.documentElement.style.pointerEvents = '';
      // Force reflow so Android releases scroll lock
      void document.body.offsetHeight;
    } catch (e) {}
    setTimeout(function() {
      try {
        document.documentElement.classList.remove('sheet-open');
        document.body.classList.remove('sheet-open');
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
      } catch (e) {}
    }, 50);
  }
  if (id === 'modal-manage-budgets') {
    try {
      var ba = document.getElementById('modal-budget-analytics');
      if (!ba || ba.classList.contains('hidden')) {
        var home = document.getElementById('screen-home');
        if (home) home.classList.remove('hidden');
      }
    } catch (e) {}
  }
  // Restore home after budget analytics
  if (id === 'modal-budget-analytics') {
    try {
      var home = document.getElementById('screen-home');
      var tx = document.getElementById('screen-transactions');
      var an = document.getElementById('screen-analytics');
      if (home) home.classList.remove('hidden');
      if (tx) tx.classList.add('hidden');
      if (an) an.classList.add('hidden');
      // Force unlock for Android
      document.body.classList.remove('modal-open');
      document.documentElement.classList.remove('sheet-open');
      document.body.classList.remove('sheet-open');
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      document.body.style.pointerEvents = '';
      void document.body.offsetHeight;
      if (state._reopenBudgetsList) {
        var mb = document.getElementById('modal-manage-budgets');
        if (mb) {
          mb.classList.remove('hidden');
          mb.style.pointerEvents = 'auto';
        }
        // keep home hidden while list is open
        if (home) home.classList.add('hidden');
        state._reopenBudgetsList = false;
      }
    } catch (e) {}
  }
  forceUnlockIfIdle();
  // belt-and-suspenders for known full-screen flows
  if (id === 'modal-transaction' || id === 'modal-wallpaper' || id === 'sheet-account' || id === 'modal-settings' || id === 'modal-budget-analytics') {
    setTimeout(forceUnlockIfIdle, 0);
    setTimeout(function() { try { hardUnlockBody(); } catch (e) {} }, 60);
  }
}

function closeAllModals() {
  document.querySelectorAll('[id^="modal-"], [id^="sheet-"]').forEach(function(m) {
    m.classList.add('hidden');
    m.style.pointerEvents = 'none';
  });
  const an = document.getElementById('screen-analytics');
  if (an) {
    an.classList.add('hidden');
    an.style.pointerEvents = 'none';
  }
  hardUnlockBody();
}

function forceUnlockIfIdle() {
  const blockers = [...document.querySelectorAll('[id^="modal-"], [id^="sheet-"], #screen-analytics')];
  const anyOpen = blockers.some(isUiLayerOpen);
  if (!anyOpen) {
    blockers.forEach(function(m) { m.style.pointerEvents = 'none'; });
    hardUnlockBody();
  }
}

function unlockBodyIfNoModals() {
  forceUnlockIfIdle();
}



function normalizeActionOrder(order) {
  const allowed = ['expense', 'income', 'transfer'];
  const src = Array.isArray(order) ? order : [];
  const out = [];
  src.forEach(t => { if (allowed.includes(t) && !out.includes(t)) out.push(t); });
  allowed.forEach(t => { if (!out.includes(t)) out.push(t); });
  return out;
}

const ACTION_META = {
  expense: { label: 'Расход', icon: '↓', bg: '#e11d48' },
  income: { label: 'Доход', icon: '↑', bg: '#059669' },
  transfer: { label: 'Перевод', icon: '⇄', bg: '#0284c7' },
};

function renderActionOrderList() {
  const list = document.getElementById('action-order-list');
  if (!list) return;
  state.actionOrder = normalizeActionOrder(state.actionOrder);
  const order = state.actionOrder;
  list.innerHTML = order.map((key, i) =>
    '<div class="flex items-center gap-2 input-surface rounded-xl px-3 py-2">' +
      '<span class="flex-1 text-sm text-main">' + (ACTION_META[key] ? ACTION_META[key].label : key) + '</span>' +
      '<button type="button" data-move-action="' + i + '" data-move-dir="-1" class="w-8 h-8 rounded-lg input-surface border text-sm' + (i === 0 ? ' opacity-30 pointer-events-none' : '') + '">↑</button>' +
      '<button type="button" data-move-action="' + i + '" data-move-dir="1" class="w-8 h-8 rounded-lg input-surface border text-sm' + (i === order.length - 1 ? ' opacity-30 pointer-events-none' : '') + '">↓</button>' +
    '</div>'
  ).join('');
}

function moveActionItem(index, dir) {
  try {
    const order = normalizeActionOrder(state.actionOrder);
    const i = Number(index);
    const d = Number(dir);
    const ni = i + d;
    if (!Number.isFinite(i) || !Number.isFinite(d) || ni < 0 || ni >= order.length) return;
    const tmp = order[i];
    order[i] = order[ni];
    order[ni] = tmp;
    state.actionOrder = order;
    saveData();
    renderActionOrderList();
  } catch (e) {
    console.error(e);
    state.actionOrder = ['expense', 'income', 'transfer'];
    saveData();
    renderActionOrderList();
  }
}

function openAccountSheet(accountId) {
  const acc = getAccount(accountId);
  if (!acc) return;
  state.selectedAccountId = accountId;

  const sheet = document.getElementById('sheet-account');
  if (!sheet) return;

  const order = normalizeActionOrder(state.actionOrder);
  state.actionOrder = order;

  let buttonsHtml = '';
  order.forEach(function(type) {
    const m = ACTION_META[type];
    buttonsHtml +=
      '<button type="button" data-start-action="' + type + '" ' +
      'class="w-full flex items-center gap-3 text-white font-semibold py-3 px-4 rounded-xl" ' +
      'style="background:' + m.bg + ';color:#fff">' +
      '<span class="w-7 h-7 rounded-full flex items-center justify-center text-sm" style="background:rgba(255,255,255,0.2)">' + m.icon + '</span> ' +
      m.label +
      '</button>';
  });

  sheet.innerHTML =
    '<div class="absolute inset-0 bg-black/60" data-close="sheet-account" style="touch-action:none;"></div>' +
    '<div class="absolute bottom-0 left-0 right-0 max-w-lg mx-auto modal-surface rounded-t-3xl border-t safe-bottom" style="background:var(--card);color:var(--text)">' +
      '<div class="w-10 h-1 bg-slate-700 rounded-full mx-auto mt-3 mb-2"></div>' +
      '<div class="px-5 pt-2 pb-6">' +
        '<div class="text-center mb-4">' +
          '<p class="text-lg font-bold">' + acc.name + '</p>' +
          '<p class="text-xl font-bold mt-1" style="color:#38bdf8">' + formatMoneyPlain(acc.balance) + '</p>' +
        '</div>' +
        '<div id="sheet-actions" class="space-y-2">' + buttonsHtml + '</div>' +
        '<button type="button" data-close="sheet-account" class="w-full py-3 font-medium rounded-xl mt-2" style="color:var(--muted)">Отмена</button>' +
      '</div>' +
    '</div>';

  sheet.classList.remove('hidden');
  sheet.style.pointerEvents = 'auto';
  sheet.style.display = '';
  document.documentElement.classList.add('sheet-open');
  document.body.classList.add('sheet-open');
}


function focusAmountInput() {
  var el = document.getElementById('input-amount');
  if (!el) return;
  try {
    el.removeAttribute('readonly');
    el.removeAttribute('disabled');
    // Синхронный focus — единственный надёжный способ открыть клавиатуру на iOS
    el.focus({ preventScroll: true });
    // Некоторые WebKit всё же требуют click
    try { el.click(); } catch (e1) {}
    // Если фокус не удержался (анимация модалки) — ещё раз на следующем кадре
    requestAnimationFrame(function() {
      if (document.activeElement !== el) {
        try { el.focus({ preventScroll: true }); } catch (e2) {}
      }
      // и ещё через короткий таймаут (не для iOS-клавиатуры, а для курсора)
      setTimeout(function() {
        if (document.activeElement !== el) {
          try { el.focus(); } catch (e3) {}
        }
      }, 50);
    });
  } catch (e) {
    try { el.focus(); } catch (e4) {}
  }
}

function startAction(type) {
  state.editingTxId = null;
  state.currentAction = type;
  state.selectedCategoryId = null;
  state.selectedSubcategoryId = null;

  const sheet = document.getElementById('sheet-account');
  if (sheet) {
    sheet.classList.add('hidden');
    sheet.style.pointerEvents = 'none';
  }

  const titleMap = { expense: 'Расход', income: 'Доход', transfer: 'Перевод' };
  const titleEl = document.getElementById('modal-tx-title');
  if (titleEl) titleEl.textContent = titleMap[type] || type;

  const amountEl = document.getElementById('input-amount');
  const noteEl = document.getElementById('input-note');
  const dateEl = document.getElementById('input-date');
  if (amountEl) amountEl.value = '';
  if (noteEl) noteEl.value = '';
  if (dateEl) dateEl.value = new Date().toISOString().slice(0, 10);

  const fromSelect = document.getElementById('select-account-from');
  const toSelect = document.getElementById('select-account-to');
  if (fromSelect) {
    fromSelect.innerHTML = state.accounts.map(function(a) {
      return '<option value="' + a.id + '"' + (a.id === state.selectedAccountId ? ' selected' : '') + '>' + a.icon + ' ' + a.name + '</option>';
    }).join('');
  }
  if (toSelect) {
    toSelect.innerHTML = state.accounts
      .filter(function(a) { return a.id !== state.selectedAccountId; })
      .map(function(a) { return '<option value="' + a.id + '">' + a.icon + ' ' + a.name + '</option>'; })
      .join('');
  }

  const isTransfer = type === 'transfer';
  const blockTo = document.getElementById('block-account-to');
  const blockCat = document.getElementById('block-category');
  const labelFrom = document.getElementById('label-account-from');
  if (blockTo) blockTo.classList.toggle('hidden', !isTransfer);
  if (blockCat) blockCat.classList.toggle('hidden', isTransfer);
  if (labelFrom) labelFrom.textContent = isTransfer ? 'Со счёта' : 'Счёт';

  if (!isTransfer) renderCategoriesGrid();

  openModal('modal-transaction');
  try { openCalcKeypad(); } catch (e) {}
  // Reset scroll to top so amount field is visible
  try {
    var modal = document.getElementById('modal-transaction');
    var scroller = modal ? modal.querySelector('.overflow-y-auto') : null;
    if (scroller) scroller.scrollTop = 0;
    if (modal) modal.scrollTop = 0;
  } catch (e) {}
}



function renderCategoriesGrid() {
  const grid = document.getElementById('categories-grid');
  if (!grid) return;
  let cats = [...(state.categories[state.currentAction] || [])];
  const mode = (state.categorySortMode && state.categorySortMode[state.currentAction]) || 'alpha';
  if (mode !== 'manual') {
    cats.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ru', { sensitivity: 'base' }));
  }
  if (!state.selectedCategoryId && cats.length) state.selectedCategoryId = cats[0].id;
  grid.innerHTML = cats.map(cat => {
    const selected = state.selectedCategoryId === cat.id;
    return `
      <button type="button" onclick="selectCategory('${cat.id}')"
        class="flex flex-col items-center gap-1 p-2 rounded-xl border transition active:scale-95
               ${selected ? 'border-primary-500 bg-primary-500/15' : 'input-surface border-[var(--card-border)]'}">
        <span class="text-xl">${cat.emoji}</span>
        <span class="text-[10px] text-center leading-tight truncate w-full ${selected ? 'text-primary-500 font-medium' : 'text-main'}">${cat.name}</span>
      </button>
    `;
  }).join('');
  renderSubcategoriesRow();
}

function renderSubcategoriesRow() {
  const block = document.getElementById('block-subcategory');
  const row = document.getElementById('subcategories-row');
  if (!block || !row) return;
  const cat = getCategory(state.selectedCategoryId);
  const subs = (cat && cat.subcategories) ? cat.subcategories : [];
  if (!subs.length) {
    block.classList.add('hidden');
    state.selectedSubcategoryId = null;
    row.innerHTML = '';
    return;
  }
  block.classList.remove('hidden');
  if (!state.selectedSubcategoryId || !subs.some(s => s.id === state.selectedSubcategoryId)) {
    state.selectedSubcategoryId = null; // optional sub
  }
  row.innerHTML = `
    <button type="button" onclick="selectSubcategory(null)"
      class="px-3 py-1.5 rounded-lg text-xs border ${!state.selectedSubcategoryId ? 'border-primary-500 bg-primary-500/15 text-primary-500' : 'input-surface text-main'}">Без подкатегории</button>
    ${subs.map(s => `
      <button type="button" onclick="selectSubcategory('${s.id}')"
        class="px-3 py-1.5 rounded-lg text-xs border ${state.selectedSubcategoryId === s.id ? 'border-primary-500 bg-primary-500/15 text-primary-500' : 'input-surface text-main'}">${s.name}</button>
    `).join('')}
  `;
}

function selectCategory(id) {
  state.selectedCategoryId = id;
  state.selectedSubcategoryId = null;
  renderCategoriesGrid();
  var cat = getCategory(id);
  var subs = (cat && cat.subcategories) ? cat.subcategories : [];
  if (subs.length > 0) {
    openSubcategoryPicker(cat, subs);
    return;
  }
  // no subcategories — optional auto-save
  tryAutoSaveTransaction();
}

function selectSubcategory(id) {
  state.selectedSubcategoryId = id || null;
  renderSubcategoriesRow();
  try { closeModal('modal-subcategory'); } catch (e) {}
  tryAutoSaveTransaction();
}

function openSubcategoryPicker(cat, subs) {
  var title = document.getElementById('subcat-picker-title');
  var list = document.getElementById('subcat-picker-list');
  if (!list) return;
  if (title) title.textContent = (cat.emoji || '') + ' ' + (cat.name || 'Подкатегория');
  var html = '';
  html += '<button type="button" data-pick-sub="" class="w-full flex items-center gap-3 input-surface border rounded-xl px-4 py-3 text-left active:scale-[0.98] transition">' +
    '<span class="text-lg">📁</span><span class="flex-1 font-medium text-main">Без подкатегории</span></button>';
  (subs || []).forEach(function(s) {
    html += '<button type="button" data-pick-sub="' + s.id + '" class="w-full flex items-center gap-3 input-surface border rounded-xl px-4 py-3 text-left active:scale-[0.98] transition">' +
      '<span class="text-lg">' + (s.emoji || cat.emoji || '•') + '</span>' +
      '<span class="flex-1 font-medium text-main">' + (s.name || '') + '</span></button>';
  });
  list.innerHTML = html;
  openModal('modal-subcategory');
}

function tryAutoSaveTransaction() {
  if (!state.autoSaveTx) return;
  if (state.editingTxId) return; // при редактировании — только вручную
  if (state.currentAction === 'transfer') return;
  var amountEl = document.getElementById('input-amount');
  var amount = amountEl ? parseAmount(amountEl.value) : 0;
  if (!amount || amount <= 0) return; // сумма ещё не введена
  if (!state.selectedCategoryId) return;
  try { saveTransaction(); } catch (e) { console.error(e); }
}



function openEditTransaction(id) {
  try {
  const t = (state.transactions || []).find(x => x.id === id);
  if (!t) return;
  // close other overlays that could block
  document.querySelectorAll('[id^="modal-"], [id^="sheet-"]').forEach(function(m) {
    if (m.id === 'modal-transaction') return;
    m.classList.add('hidden');
    m.style.pointerEvents = 'none';
  });
  state.editingTxId = id;
  state.currentAction = t.type;
  state.selectedCategoryId = t.categoryId || null;
  state.selectedSubcategoryId = t.subcategoryId || null;
  state.selectedAccountId = t.accountId;

  const titleMap = { expense: 'Редактировать расход', income: 'Редактировать доход', transfer: 'Редактировать перевод' };
  const titleEl = document.getElementById('modal-tx-title');
  if (titleEl) titleEl.textContent = titleMap[t.type] || 'Редактировать';

  document.getElementById('input-amount').value = (Math.round((Number(t.amount) || 0) * 100) / 100).toString().replace('.', ',');
  document.getElementById('input-note').value = t.note || '';
  document.getElementById('input-date').value = t.date || new Date().toISOString().slice(0, 10);

  const fromSelect = document.getElementById('select-account-from');
  const toSelect = document.getElementById('select-account-to');
  if (fromSelect) {
    fromSelect.innerHTML = state.accounts.map(a =>
      `<option value="${a.id}" ${a.id === t.accountId ? 'selected' : ''}>${a.icon} ${a.name}</option>`
    ).join('');
  }
  if (toSelect) {
    toSelect.innerHTML = state.accounts
      .filter(a => a.id !== t.accountId)
      .map(a => `<option value="${a.id}" ${a.id === t.toAccountId ? 'selected' : ''}>${a.icon} ${a.name}</option>`)
      .join('');
  }
  const isTransfer = t.type === 'transfer';
  document.getElementById('block-account-to')?.classList.toggle('hidden', !isTransfer);
  document.getElementById('block-category')?.classList.toggle('hidden', isTransfer);
  const labelFrom = document.getElementById('label-account-from');
  if (labelFrom) labelFrom.textContent = isTransfer ? 'Со счёта' : 'Счёт';
  if (!isTransfer) renderCategoriesGrid();
  openModal('modal-transaction');
  try { var m = document.getElementById('modal-transaction'); var s = m && m.querySelector('.overflow-y-auto'); if (s) s.scrollTop = 0; } catch (e2) {}
  } catch (e) {
    console.error(e);
    state.editingTxId = null;
    document.body.style.overflow = '';
    document.body.style.pointerEvents = '';
    alert('Не удалось открыть операцию');
  }
}

function saveTransaction() {
  if (state._savingTx) return;
  state._savingTx = true;
  try {
  const amount = parseAmount(document.getElementById('input-amount').value);
  const note = document.getElementById('input-note').value.trim();
  const date = document.getElementById('input-date').value;
  const accountId = document.getElementById('select-account-from').value;
  const toAccountId = document.getElementById('select-account-to').value;

  if (!amount || amount <= 0) { alert('Введите сумму больше 0'); state._savingTx = false; return; }
  if (!date) { alert('Выберите дату'); state._savingTx = false; return; }

  if (state.currentAction === 'transfer') {
    if (accountId === toAccountId) { alert('Выберите разные счета'); state._savingTx = false; return; }
    if (!toAccountId) { alert('Выберите счёт назначения'); state._savingTx = false; return; }
  } else if (!state.selectedCategoryId) {
    alert('Выберите категорию'); state._savingTx = false; return;
  }

  const tx = {
    id: uuid(),
    type: state.currentAction,
    amount,
    accountId,
    note,
    date,
    createdAt: new Date().toISOString(),
  };

  if (state.currentAction === 'transfer') tx.toAccountId = toAccountId;
  else {
    tx.categoryId = state.selectedCategoryId;
    if (state.selectedSubcategoryId) tx.subcategoryId = state.selectedSubcategoryId;
  }

  if (state.editingTxId) {
    const idx = state.transactions.findIndex(x => x.id === state.editingTxId);
    if (idx >= 0) {
      tx.id = state.editingTxId;
      tx.createdAt = state.transactions[idx].createdAt || tx.createdAt;
      state.transactions[idx] = tx;
    } else {
      state.transactions.push(tx);
    }
    state.editingTxId = null;
  } else {
    state.transactions.push(tx);
  }
  saveData();
  state.editingTxId = null;
  const txModal = document.getElementById('modal-transaction');
  if (txModal) {
    txModal.classList.add('hidden');
    txModal.style.pointerEvents = 'none';
  }
  const sheet = document.getElementById('sheet-account');
  if (sheet) {
    sheet.classList.add('hidden');
    sheet.style.pointerEvents = 'none';
  }
  hardUnlockBody();
  try {
    document.documentElement.classList.remove('sheet-open');
    document.body.classList.remove('sheet-open');
  } catch (e) {}
  try {
    renderAll();
    const txScreen = document.getElementById('screen-transactions');
    if (txScreen && !txScreen.classList.contains('hidden')) renderAllTransactions();
  } catch (e) { console.error('renderAll after tx', e); }
  } finally {
    setTimeout(function() { state._savingTx = false; hardUnlockBody(); }, 300);
  }
}

function openAddAccount() {
  // exposed
  document.getElementById('input-account-name').value = '';
  document.getElementById('input-account-balance').value = '';
  state.selectedIcon = '💵';
  document.querySelectorAll('.acc-icon').forEach(btn => {
    btn.classList.toggle('border-primary-500', btn.dataset.icon === '💵');
    btn.classList.toggle('border-transparent', btn.dataset.icon !== '💵');
  });
  openModal('modal-account');
}

function saveAccount() {
  const name = document.getElementById('input-account-name').value.trim();
  var _pb = parseAmount(document.getElementById('input-account-balance').value); const balance = isFinite(_pb) ? _pb : 0;
  if (!name) { alert('Введите название счёта'); return; }
  const newAccId = uuid();
  state.accounts.push({
    id: newAccId,
    name,
    icon: state.selectedIcon,
    balance,
    initialBalance: balance,
  });
  if (!state.accountsOrder) state.accountsOrder = [];
  state.accountsOrder.push('a:' + newAccId);
  saveData();
  closeModal('modal-account');
  renderAccounts();
}

function exportCSV() {
  if (state.transactions.length === 0) { alert('Нет данных для экспорта'); return; }
  const header = 'Дата;Тип;Счёт;На счёт;Категория;Сумма;Комментарий\n';
  const rows = state.transactions
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(t => {
      const acc = getAccount(t.accountId);
      const toAcc = t.toAccountId ? getAccount(t.toAccountId) : null;
      const cat = t.categoryId ? getCategory(t.categoryId) : null;
      const typeLabel = { income: 'Доход', expense: 'Расход', transfer: 'Перевод' }[t.type];
      return `${t.date};${typeLabel};${acc?.name || ''};${toAcc?.name || ''};${cat?.name || ''};${t.amount};"${(t.note || '').replace(/"/g, '""')}"`;
    }).join('\n');

  const blob = new Blob(['\ufeff' + header + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fino_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function buildBackupObject() {
  return {
    version: 3,
    app: 'fino',
    exportedAt: new Date().toISOString(),
    accounts: state.accounts || [],
    folders: state.folders || [],
    accountsOrder: state.accountsOrder || [],
    expandedFolders: state.expandedFolders || {},
    transactions: state.transactions || [],
    categories: state.categories || {},
    budgets: state.budgets || [],
    debts: state.debts || [],
    blockOrder: state.blockOrder || [],
    actionOrder: state.actionOrder || [],
    categorySortMode: state.categorySortMode || {},
    theme: state.theme || 'dark',
    fontScale: state.fontScale || 'md',
    budgetCols: state.budgetCols === 1 ? 1 : 2,
    wallpaper: state.wallpaper || null,
    wallpaperBlur: state.wallpaperBlur || 0,
    cardOpacity: state.cardOpacity,
    haptic: !!state.haptic,
    userName: state.userName || 'друг',
    greeting: state.greeting || 'Фино',
  };
}

function exportJSON() {
  try {
    const backup = buildBackupObject();
    const json = JSON.stringify(backup, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const fname = 'fino_backup_' + new Date().toISOString().slice(0, 10) + '.json';
    downloadBlob(blob, fname);
    alert('Резервная копия сохранена в загрузки.\nЧтобы отправить в Telegram — нажмите «Отправить в Telegram».');
  } catch (err) {
    console.error(err);
    alert('Не удалось создать копию: ' + (err.message || err));
  }
}

function downloadBlob(blob, fname) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fname;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(function() {
    try { document.body.removeChild(a); } catch (e) {}
    URL.revokeObjectURL(url);
  }, 500);
}

function applyBackupData(data) {
  if (!data || typeof data !== 'object') throw new Error('Пустой файл');
  // Accept backups with accounts; transactions may be empty array
  if (!Array.isArray(data.accounts)) {
    throw new Error('В файле нет списка счетов — это не копия Фино');
  }

  state.accounts = data.accounts;
  state.transactions = Array.isArray(data.transactions) ? data.transactions : [];
  if (data.folders) state.folders = data.folders;
  if (data.accountsOrder) state.accountsOrder = data.accountsOrder;
  if (data.expandedFolders) state.expandedFolders = data.expandedFolders;
  if (data.categories) state.categories = data.categories;
  if (data.budgets) {
    state.budgets = (data.budgets || []).map(function(b) {
      if (!b.kind) b.kind = 'expense';
      return b;
    });
  } else {
    state.budgets = state.budgets || [];
  }
  if (data.debts) state.debts = data.debts;
  if (data.blockOrder) state.blockOrder = normalizeBlockOrder(data.blockOrder);
  if (data.actionOrder) state.actionOrder = data.actionOrder;
  if (data.categorySortMode) state.categorySortMode = data.categorySortMode;
  if (data.theme) state.theme = data.theme === 'light' ? 'light' : 'dark';
  if (data.fontScale) state.fontScale = data.fontScale === 'xs' ? 'sm' : data.fontScale;
  if (data.budgetCols !== undefined) state.budgetCols = data.budgetCols === 1 ? 1 : 2;
  if (data.wallpaper !== undefined) state.wallpaper = data.wallpaper;
  if (data.wallpaperBlur !== undefined) state.wallpaperBlur = data.wallpaperBlur;
  if (data.cardOpacity !== undefined) state.cardOpacity = data.cardOpacity;
  if (data.summarySecondary === 'prev_month' || data.summarySecondary === 'year') state.summarySecondary = data.summarySecondary;
  if (data.summaryOrder === 'secondary_first' || data.summaryOrder === 'month_first') state.summaryOrder = data.summaryOrder;
  if (data.userName !== undefined) state.userName = String(data.userName).slice(0, 20);
  else if (data.greeting && typeof data.greeting === 'string') {
    var g = data.greeting.replace(/^Привет,?\s*/i, '').trim();
    if (g) state.userName = g.slice(0, 20);
  }
  if (data.greeting && data.greeting === 'Фино') state.greeting = 'Фино';

  recalculateBalances();
  saveData();
  try { applyTheme(); } catch (e) {}
  try { applyFontScale(); } catch (e) {}
  try { applyBudgetCols(); } catch (e) {}
  try { applyCardOpacity(); } catch (e) {}
    try { applySummaryLayout(); } catch (e) {}
  try { applyWallpaper(); syncOpacitySliderLock(); syncWallpaperToggle(); } catch (e) {}
  try { var r = document.getElementById('opacity-range'); if (r && state.cardOpacity !== undefined) r.value = String(Math.round(state.cardOpacity * 100)); } catch (e) {}
  try { applyHapticToggle(); } catch (e) {}
  try { applyGreeting(); } catch (e) {}
  try { rollBudgetPeriods(); } catch (e) {}
  renderAll();
}

function importJSON(file) {
  if (!file) {
    alert('Файл не выбран');
    return;
  }
  function done() { try { state._importing = false; } catch (e) {} }
  function processText(text) {
    try {
      if (!text || !String(text).trim()) {
        done();
        alert('Файл пустой');
        return;
      }
      var data = JSON.parse(String(text));
      if (!data || !Array.isArray(data.accounts)) {
        done();
        alert('Неверный формат файла резервной копии (нет счетов)');
        return;
      }
      // Confirm after picker fully closed (mobile PWA)
      setTimeout(function() {
        var ok = true;
        try {
          ok = window.confirm('Заменить текущие данные данными из файла?\nТекущие данные будут перезаписаны.');
        } catch (ce) { ok = true; }
        if (!ok) { done(); return; }
        try {
          applyBackupData(data);
          try { closeModal('modal-settings'); } catch (e1) {}
          try { closeModal('modal-import-paste'); } catch (e2) {}
          try { closeAllModals(); } catch (e3) {}
          done();
          setTimeout(function() { alert('Данные успешно восстановлены!'); }, 50);
        } catch (err) {
          console.error(err);
          done();
          alert('Ошибка восстановления: ' + (err.message || err));
        }
      }, 250);
    } catch (err) {
      console.error(err);
      done();
      alert('Ошибка при чтении файла: ' + (err.message || err));
    }
  }

  try {
    if (file && typeof file.text === 'function') {
      file.text().then(processText).catch(function() {
        var reader = new FileReader();
        reader.onerror = function() { done(); alert('Не удалось прочитать файл'); };
        reader.onload = function(e) { processText(e.target.result); };
        reader.readAsText(file, 'UTF-8');
      });
      return;
    }
  } catch (e) {}
  var reader = new FileReader();
  reader.onerror = function() { done(); alert('Не удалось прочитать файл'); };
  reader.onload = function(e) { processText(e.target.result); };
  reader.readAsText(file, 'UTF-8');
}

function importJSONText(text) {
  if (!text || !String(text).trim()) {
    alert('Вставьте текст резервной копии');
    return;
  }
  try {
    var data = JSON.parse(String(text));
    if (!data || !Array.isArray(data.accounts)) {
      alert('Неверный формат (нет счетов)');
      return;
    }
    if (!confirm('Заменить текущие данные данными из текста?\nТекущие данные будут перезаписаны.')) return;
    applyBackupData(data);
    try { closeModal('modal-import-paste'); } catch (e1) {}
    try { closeModal('modal-settings'); } catch (e2) {}
    alert('Данные успешно восстановлены!');
  } catch (err) {
    alert('Ошибка: ' + (err.message || err));
  }
}

function ensureImportInput() {
  var input = document.getElementById('import-file-input');
  if (!input) {
    input = document.createElement('input');
    input.type = 'file';
    input.id = 'import-file-input';
    input.accept = '.json,application/json,text/plain';
    input.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;overflow:hidden;z-index:2147483646;';
    document.body.appendChild(input);
  }
  // Always re-bind change (safe)
  if (input.dataset.bound !== '1') {
    input.dataset.bound = '1';
    input.addEventListener('change', function(e) {
      var file = e.target.files && e.target.files[0];
      try { e.target.value = ''; } catch (err) {}
      if (file) {
        importJSON(file);
      }
    });
  }
  return input;
}

/**
 * CRITICAL for installed PWA (Android/iOS standalone):
 * input.click() MUST run synchronously inside the user click handler.
 * No await, no setTimeout — otherwise the OS file picker result never returns to the page.
 */
function triggerImportFile() {
  var input = ensureImportInput();
  try { input.value = ''; } catch (e) {}
  // Optional: File System Access only if available AND we call it without prior await
  if (typeof window.showOpenFilePicker === 'function') {
    try {
      var p = window.showOpenFilePicker({
        multiple: false,
        types: [{
          description: 'JSON',
          accept: { 'application/json': ['.json'], 'text/plain': ['.json', '.txt'] }
        }]
      });
      // Handle promise result — do NOT fall back to input.click() after await (gesture lost)
      p.then(function(handles) {
        if (!handles || !handles[0]) return;
        return handles[0].getFile();
      }).then(function(file) {
        if (file) importJSON(file);
      }).catch(function(e) {
        if (e && e.name === 'AbortError') return;
        // Fallback only via instructing user — cannot call input.click() here reliably in PWA
        console.warn('showOpenFilePicker', e);
        alert('Не удалось открыть файл этим способом.\nИспользуйте «Восстановить из текста» или откройте Фино во вкладке браузера.');
      });
      return;
    } catch (e) {
      // fall through to input.click()
    }
  }
  try {
    input.click();
  } catch (e2) {
    alert('Не удалось открыть выбор файла.\nИспользуйте «Восстановить из текста».');
  }
}

function bindImportFileInput() {
  ensureImportInput();
}

function openImportPaste() {
  try { closeModal('modal-settings'); } catch (e) {}
  var ta = document.getElementById('import-paste-text');
  if (ta) ta.value = '';
  openModal('modal-import-paste');
  setTimeout(function() {
    try { document.getElementById('import-paste-text').focus(); } catch (e) {}
  }, 200);
}

/** Handle file shared into the installed PWA (Web Share Target) */
async function handleShareTarget(request) {
  try {
    var formData = await request.formData();
    var file = formData.get('file') || formData.get('files') || formData.get('media');
    if (file && typeof file === 'object' && file.size !== undefined) {
      importJSON(file);
      return true;
    }
    var text = formData.get('text') || formData.get('title') || '';
    if (text && String(text).indexOf('{') >= 0) {
      importJSONText(String(text));
      return true;
    }
  } catch (e) {
    console.warn('share target', e);
  }
  return false;
}


async function loadSharedFileIfAny() {
  try {
    var params = new URLSearchParams(location.search);
    if (params.get('shared') !== '1') return;
    var cache = await caches.open('fino-v32032-share');
    var res = await cache.match('shared-file');
    if (!res) return;
    var blob = await res.blob();
    var name = res.headers.get('X-File-Name') || 'backup.json';
    var file = new File([blob], name, { type: blob.type || 'application/json' });
    await cache.delete('shared-file');
    // clean URL
    try { history.replaceState({}, '', location.pathname + location.hash); } catch (e) {}
    importJSON(file);
  } catch (e) {
    console.warn('loadSharedFileIfAny', e);
  }
}

function checkLaunchQueue() {
  if ('launchQueue' in window) {
    try {
      window.launchQueue.setConsumer(function(launchParams) {
        if (!launchParams || !launchParams.files || !launchParams.files.length) return;
        launchParams.files[0].getFile().then(function(file) {
          if (file) importJSON(file);
        }).catch(function() {});
      });
    } catch (e) {}
  }
}

function clearAllData() {
  if (!confirm('Удалить данные? Счета, операции, бюджеты и папки будут сброшены.\n\nКатегории расходов и доходов останутся.')) return;
  if (!confirm('Точно продолжить? Это нельзя отменить.')) return;
  // Keep categories (expense + income) as created by user
  const keptCategories = {
    expense: JSON.parse(JSON.stringify((state.categories && state.categories.expense) || [])),
    income: JSON.parse(JSON.stringify((state.categories && state.categories.income) || [])),
  };
  state.accounts = JSON.parse(JSON.stringify(DEFAULT_ACCOUNTS));
  state.folders = [];
  state.accountsOrder = [];
  state.expandedFolders = {};
  state.transactions = [];
  state.budgets = [];
  state.debts = [];
  state.categories = keptCategories;
  state.selectedAccountId = null;
  state.currentAction = null;
  state.editingBudgetId = null;
  state.editingCategoryId = null;
  state.editingAccountId = null;
  saveData();
  closeModal('modal-settings');
  try { renderAll(); } catch (e) { console.error(e); location.reload(); }
}

// ==================== Theme & Wallpaper ====================

function applyFontScale() {
  const scaleMap = { sm: 1.05, md: 1.12, lg: 1.21, xl: 1.30 };
  const scale = scaleMap[state.fontScale] || 1;
  document.documentElement.style.fontSize = (16 * scale) + 'px';
  document.documentElement.style.setProperty('--font-scale', String(scale));
  ['sm','md','lg','xl'].forEach(k => {
    const btn = document.getElementById('font-' + k);
    if (!btn) return;
    const on = state.fontScale === k;
    const sizeCls = k === 'xl' ? 'text-sm' : (k === 'lg' ? 'text-xs' : 'text-[10px]');
    btn.className = `font-size-btn px-2.5 py-1.5 rounded-md font-medium ${sizeCls} ${on ? 'bg-primary-600 text-white' : 'text-muted'}`;
  });
  try { requestAnimationFrame(function() { requestAnimationFrame(function() { fitAllLines(); fitSummaryCards(); }); }); } catch (e) {}
}

function applyBudgetCols() {
  const cols = state.budgetCols === 1 ? 1 : 2;
  [1, 2].forEach(k => {
    const btn = document.getElementById('budget-cols-' + k);
    if (!btn) return;
    const on = cols === k;
    btn.className = `budget-cols-btn px-2.5 py-1.5 rounded-md text-xs font-medium ${on ? 'bg-primary-600 text-white' : 'text-muted'}`;
  });
}

function setBudgetCols(n) {
  state.budgetCols = n === 1 ? 1 : 2;
  saveData();
  applyBudgetCols();
  renderHomeBudgets();
}

function setFontScale(scale) {
  state.fontScale = scale;
  saveData();
  applyFontScale();
}



function isLightWallpaper() {
  const preset = BG_PRESETS.find(p => p.id === state.wallpaper);
  return !!(preset && preset.light);
}

function syncHomeHeaderColors() {
  const hasWp = document.body.classList.contains('has-wallpaper');
  const hasCs = document.body.classList.contains('has-colorscheme');
  const isDark = document.documentElement.classList.contains('dark') || state.theme === 'dark';
  const lightWp = hasWp && isLightWallpaper();
  document.body.classList.toggle('light-wallpaper', !!lightWp);

  let color, subColor, shadow;
  if (hasWp && lightWp) {
    color = '#0a0a0a';
    subColor = 'rgba(10,10,10,0.75)';
    shadow = '0 1px 2px rgba(255,255,255,0.4)';
  } else if (hasWp) {
    color = '#ffffff';
    subColor = 'rgba(255,255,255,0.85)';
    shadow = '0 1px 4px rgba(0,0,0,0.4)';
  } else if (hasCs && !isDark) {
    // Light color scheme - dark text
    color = '#0f172a';
    subColor = '#475569';
    shadow = '0 1px 2px rgba(255,255,255,0.5)';
  } else if (hasCs && isDark) {
    // Dark color scheme - light text
    color = '#ffffff';
    subColor = 'rgba(255,255,255,0.85)';
    shadow = '0 1px 3px rgba(0,0,0,0.4)';
  } else if (isDark) {
    color = '#f8fafc';
    subColor = '#94a3b8';
    shadow = 'none';
  } else {
    color = '#0f172a';
    subColor = '#64748b';
    shadow = 'none';
  }
  const greet = document.getElementById('home-greeting');
  const sub = document.getElementById('home-subtitle');
  const btn = document.getElementById('btn-settings');
  if (greet) { greet.style.color = color; greet.style.textShadow = shadow; }
  if (sub) { sub.style.color = subColor; sub.style.textShadow = shadow === 'none' ? 'none' : '0 1px 2px rgba(0,0,0,0.2)'; }
  if (btn) { btn.style.color = color; }

  const txTitle = document.querySelector('#tx-header h1');
  const txBack = document.querySelector('#tx-header svg');
  if (txTitle) { txTitle.style.color = color; txTitle.style.textShadow = shadow; }
  if (txBack) { txBack.style.color = color; }
}

function applyTheme() {
  const isDark = state.theme === 'dark';
  document.documentElement.classList.toggle('dark', isDark);
  document.body.classList.toggle('dark', isDark);
  // Set body background based on theme when no wallpaper
  const hasWp = document.body.classList.contains('has-wallpaper');
  if (!hasWp) {
    if (state.colorScheme) {
      applyColorScheme();
    } else {
      document.body.style.backgroundColor = isDark ? '#0f172a' : '#f1f5f9';
      document.documentElement.style.backgroundColor = isDark ? '#0f172a' : '#f1f5f9';
    }
  } else {
    document.body.style.backgroundColor = '';
    document.documentElement.style.backgroundColor = '';
  }
  syncHomeHeaderColors();

  const darkBtn = document.getElementById('theme-dark');
  const lightBtn = document.getElementById('theme-light');
  if (darkBtn && lightBtn) {
    darkBtn.className = `theme-btn px-3 py-1.5 rounded-md text-xs font-medium ${isDark ? 'bg-primary-600 text-white' : 'text-muted'}`;
    lightBtn.className = `theme-btn px-3 py-1.5 rounded-md text-xs font-medium ${!isDark ? 'bg-primary-600 text-white' : 'text-muted'}`;
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0f172a' : '#f1f5f9');
  // Update bottom fill
  const fill = document.getElementById('ios-bottom-fill');
  if (fill && !document.body.classList.contains('has-wallpaper')) {
    fill.style.background = isDark ? '#0f172a' : '#f1f5f9';
  }
}

const WALLPAPER_BASE = "data:image/jpeg;base64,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";

const BG_PRESETS = [
  { id: 'ios1', name: 'Фиолет', filter: 'none' },
  { id: 'ios2', name: 'Закат', filter: 'hue-rotate(140deg) saturate(1.15)' },
  { id: 'ios3', name: 'Океан', filter: 'hue-rotate(200deg) saturate(1.1)' },
  { id: 'ios4', name: 'Ночь', filter: 'brightness(0.75) saturate(0.85)' },
  { id: 'ios5', name: 'Мята', filter: 'hue-rotate(260deg) saturate(1.1)' },
  { id: 'ios6', name: 'Сталь', filter: 'saturate(0.25) brightness(1.05)' },
  { id: 'ios7', name: 'Индиго', filter: 'hue-rotate(20deg) saturate(1.2)' },
  { id: 'ios8', name: 'Огонь', filter: 'hue-rotate(160deg) saturate(1.25) brightness(1.05)' },
  { id: 'cyan1', name: 'Циан', url: 'data:image/jpeg;base64,/9j/4QHoRXhpZgAASUkqAAgAAAADAA4BAgC4AAAAMgAAADsBAgAlAAAA6gAAAGmHBAABAAAADwEAAAAAAABTaWduYXR1cmU6ICtkOGl4Q0EvZ0M2QmZtSGVIWW1LT0xnTFQ4d3J3UnNHTi91RkdJbGVqY2o1UitIcEZyMmZVSU5UTUlESnVibDBaOFFUMkpYTkZHQzB2QjJ6MXdNVXREZVRncVhhZlZxN3lIbThOR0UyVy8ybXRJU1Mxa3lUUEV6Ky9Qemx3a2RqZVF6RTQyZjhFbTIxektHakdZeGRzbVVNNnR2Y0t4SlhhREpRNzBSaXBaOD0AODAwYjVhZGUtYTMxMy00NWU3LTg5NTMtYzE3NDIxNWFiZTllAAEAhpIHAL8AAAAhAQAAAAAAAEFTQ0lJAAAAU2lnbmF0dXJlOiArZDhpeENBL2dDNkJmbUhlSFltS09MZ0xUOHdyd1JzR04vdUZHSWxlamNqNVIrSHBGcjJmVUlOVE1JREp1YmwwWjhRVDJKWE5GR0MwdkIyejF3TVV0RGVUZ3FYYWZWcTd5SG04TkdFMlcvMm10SVNTMWt5VFBFeisvUHpsd2tkamVRekU0MmY4RW0yMXpLR2pHWXhkc21VTTZ0dmNLeEpYYURKUTcwUmlwWjg9/+s0lEpQAhEAAAABAAA0imp1bWIAAAAeanVtZGMycGEAEQAQgAAAqgA4m3EDYzJwYQAAADRkanVtYgAAAEdqdW1kYzJtYQARABCAAACqADibcQN1cm46YzJwYToxYWFmZmJmYS01ZmU5LTQ2YWItODA1NS0wNTI4OWI3MDYxNTkAAAACWmp1bWIAAAApanVtZGMyYXMAEQAQgAAAqgA4m3EDYzJwYS5hc3NlcnRpb25zAAAAAOVqdW1iAAAAQWp1bWRjYm9yABEAEIAAAKoAOJtxE2MycGEuYWN0aW9ucy52MgAAAAAYYzJzaK/xydCN6Et7PrvK092QL1kAAACcY2JvcqFnYWN0aW9uc4GjZmFjdGlvbmxjMnBhLmNyZWF0ZWRtc29mdHdhcmVBZ2VudGxHcm9rIEltYWdpbmVxZGlnaXRhbFNvdXJjZVR5cGV4Rmh0dHA6Ly9jdi5pcHRjLm9yZy9uZXdzY29kZXMvZGlnaXRhbHNvdXJjZXR5cGUvdHJhaW5lZEFsZ29yaXRobWljTWVkaWEAAAB/anVtYgAAAERqdW1kY2JvcgARABCAAACqADibcRNjMnBhLmNyZWF0aXZlX3dvcmsAAAAAGGMyc2iwuGtL9xl/YBnmPPm+ZIKrAAAAM2Nib3KhZmF1dGhvcoGiZUB0eXBlbE9yZ2FuaXphdGlvbmRuYW1laFNwYWNlWEFJAAAAxWp1bWIAAABAanVtZGNib3IAEQAQgAAAqgA4m3ETYzJwYS5oYXNoLmRhdGEAAAAAGGMyc2j93Rl84IIOon6YgAavUZjRAAAAfWNib3KlamV4Y2x1c2lvbnOBomVzdGFydBkB7GZsZW5ndGgZNJZkbmFtZW5qdW1iZiBtYW5pZmVzdGNhbGdmc2hhMjU2ZGhhc2hYIB5xb1yJp3tYsSLkYDD5f6bbIBkSbaCS7Uyao5ftzN1aY3BhZEkAAAAAAAAAAAAAAAKManVtYgAAACdqdW1kYzJjbAARABCAAACqADibcQNjMnBhLmNsYWltLnYyAAAAAl1jYm9yp2ppbnN0YW5jZUlEeCx4bXA6aWlkOjg1OTAzNTgxLTE4ZjAtNDY3YS1hZDcyLTM4NDQxZmViYzk0MHRjbGFpbV9nZW5lcmF0b3JfaW5mb6NkbmFtZWxHcm9rIEltYWdpbmVndmVyc2lvbmUwLjAuMHdvcmcuY29udGVudGF1dGguYzJwYV9yc2YwLjc2LjJpc2lnbmF0dXJleE1zZWxmI2p1bWJmPS9jMnBhL3VybjpjMnBhOjFhYWZmYmZhLTVmZTktNDZhYi04MDU1LTA1Mjg5YjcwNjE1OS9jMnBhLnNpZ25hdHVyZXJjcmVhdGVkX2Fzc2VydGlvbnOBomN1cmx4KXNlbGYjanVtYmY9YzJwYS5hc3NlcnRpb25zL2MycGEuaGFzaC5kYXRhZGhhc2hYIB+6CIx3unRv6UP+a4SHfITOo4U1RbODlA+0CxrNBYj+c2dhdGhlcmVkX2Fzc2VydGlvbnOComN1cmx4KnNlbGYjanVtYmY9YzJwYS5hc3NlcnRpb25zL2MycGEuYWN0aW9ucy52MmRoYXNoWCD3GL87g8kENDypku6wlfTbgrG/Mm4OfOPdN69F80hBNKJjdXJseC1zZWxmI2p1bWJmPWMycGEuYXNzZXJ0aW9ucy9jMnBhLmNyZWF0aXZlX3dvcmtkaGFzaFggYobcaZOhL1JsmgeIE+SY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AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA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', filter: 'none' },
  { id: 'bubbles1', name: 'Пузырьки', url: 'data:image/jpeg;base64,/9j/4QHoRXhpZgAASUkqAAgAAAADAA4BAgC4AAAAMgAAADsBAgAlAAAA6gAAAGmHBAABAAAADwEAAAAAAABTaWduYXR1cmU6IERSREhEVVBsa2ZobWtoVldYdERkMlRZWWdHcHhJQlI4RlphRTJoOVZ5d2JkdlJSZjQ2RU5RbkdrUU5zeU5EYVBaTUpNRERMekIrY2RjTW8yZzRyQnIxd003aS82cnN3U01IYUF3OUNVVTBTdnI5TjFqOFNYdElMVmkwdndaVlI1MHJMbXpUaDhCVG1XWFJHcTFIb0puQlhHdmFMRlpOcFpoSVRJa0NaMWlXMD0AMDlhM2MyZGEtNzFiNy00ZDE4LThmOTQtMWMyY2MzZGVlMzlmAAEAhpIHAL8AAAAhAQAAAAAAAEFTQ0lJAAAAU2lnbmF0dXJlOiBEUkRIRFVQbGtmaG1raFZXWHREZDJUWVlnR3B4SUJSOEZaYUUyaDlWeXdiZHZSUmY0NkVOUW5Ha1FOc3lORGFQWk1KTURETHpCK2NkY01vMmc0ckJyMXdNN2kvNnJzd1NNSGFBdzlDVVUwU3ZyOU4xajhTWHRJTFZpMHZ3WlZSNTByTG16VGg4QlRtV1hSR3ExSG9KbkJYR3ZhTEZaTnBaaElUSWtDWjFpVzA9/+s0k0pQAhEAAAABAAA0iWp1bWIAAAAeanVtZGMycGEAEQAQgAAAqgA4m3EDYzJwYQAAADRjanVtYgAAAEdqdW1kYzJtYQARABCAAACqADibcQN1cm46YzJwYTo2YTY5NGMyZC1hNzdlLTQ2MGYtOWEwYy1kMmZiNWQ3YzEyZWYAAAACWmp1bWIAAAApanVtZGMyYXMAEQAQgAAAqgA4m3EDYzJwYS5hc3NlcnRpb25zAAAAAOVqdW1iAAAAQWp1bWRjYm9yABEAEIAAAKoAOJtxE2MycGEuYWN0aW9ucy52MgAAAAAYYzJzaKMTRwjAijWzWa/9PxDzOxIAAACcY2JvcqFnYWN0aW9uc4GjZmFjdGlvbmxjMnBhLmNyZWF0ZWRtc29mdHdhcmVBZ2VudGxHcm9rIEltYWdpbmVxZGlnaXRhbFNvdXJjZVR5cGV4Rmh0dHA6Ly9jdi5pcHRjLm9yZy9uZXdzY29kZXMvZGlnaXRhbHNvdXJjZXR5cGUvdHJhaW5lZEFsZ29yaXRobWljTWVkaWEAAAB/anVtYgAAAERqdW1kY2JvcgARABCAAACqADibcRNjMnBhLmNyZWF0aXZlX3dvcmsAAAAAGGMyc2gRe2WWdOrcSq+F98lNfROPAAAAM2Nib3KhZmF1dGhvcoGiZUB0eXBlbE9yZ2FuaXphdGlvbmRuYW1laFNwYWNlWEFJAAAAxWp1bWIAAABAanVtZGNib3IAEQAQgAAAqgA4m3ETYzJwYS5oYXNoLmRhdGEAAAAAGGMyc2guGaOXCPVTiuEKT8ntIn2BAAAAfWNib3KlamV4Y2x1c2lvbnOBomVzdGFydBkB7GZsZW5ndGgZNJVkbmFtZW5qdW1iZiBtYW5pZmVzdGNhbGdmc2hhMjU2ZGhhc2hYIIhMZyl77VYfqu2j8y0ejhvLVr8fYaEhvIVVbh+BiVyaY3BhZEkAAAAAAAAAAAAAAAKManVtYgAAACdqdW1kYzJjbAARABCAAACqADibcQNjMnBhLmNsYWltLnYyAAAAAl1jYm9yp2ppbnN0YW5jZUlEeCx4bXA6aWlkOmRlM2ZkYWFmLTUyYjQtNDM3ZC05ODU4LWRlM2U5ZDdjYWYxZXRjbGFpbV9nZW5lcmF0b3JfaW5mb6NkbmFtZWxHcm9rIEltYWdpbmVndmVyc2lvbmUwLjAuMHdvcmcuY29udGVudGF1dGguYzJwYV9yc2YwLjc2LjJpc2lnbmF0dXJleE1zZWxmI2p1bWJmPS9jMnBhL3VybjpjMnBhOjZhNjk0YzJkLWE3N2UtNDYwZi05YTBjLWQyZmI1ZDdjMTJlZi9jMnBhLnNpZ25hdHVyZXJjcmVhdGVkX2Fzc2VydGlvbnOBomN1cmx4KXNlbGYjanVtYmY9YzJwYS5hc3NlcnRpb25zL2MycGEuaGFzaC5kYXRhZGhhc2hYIDmn5dPK1nwikWl7WFUMdAsHE5aOn27p19xvU6ZkqRRXc2dhdGhlcmVkX2Fzc2VydGlvbnOComN1cmx4KnNlbGYjanVtYmY9YzJwYS5hc3NlcnRpb25zL2MycGEuYWN0aW9ucy52MmRoYXNoWCBcWbdzKuGAu77V7IHKqNvdFf8rPXEDKMGJTcrwrJtZeKJjdXJseC1zZWxmI2p1bWJmPWMycGEuYXNzZXJ0aW9ucy9jMnBhLmNyZWF0aXZlX3dvcmtkaGFzaFggZ1TBAiGVI6V5eqRH4Z+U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AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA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', filter: 'none' },

  { id: 'ios9', light: true, name: 'Рассвет', url: 'data:image/jpeg;base64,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', filter: 'none' },
  { id: 'ios10', light: true, name: 'Тропики', url: 'data:image/jpeg;base64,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', filter: 'none' },
  { id: 'ios11', light: true, name: 'Солнце', url: 'data:image/jpeg;base64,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', filter: 'none' },
  { id: 'ios12', light: true, name: 'Небо', url: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAkGBwgHBgkIBwgKCgkLDRYPDQwMDRsUFRAWIB0iIiAdHx8kKDQsJCYxJx8fLT0tMTU3Ojo6Iys/RD84QzQ5Ojf/2wBDAQoKCg0MDRoPDxo3JR8lNzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzf/wAARCAPAAhwDASIAAhEBAxEB/8QAGwAAAwEBAQEBAAAAAAAAAAAAAQIDAAQFBgf/xABAEAACAgECBAQDBQcDBAEEAwAAAQIDEQQSITFBYQUTUXEygZEGIkJS0RQjM2KhscFDU5IVcoLhkyU0RINjsvD/xAAbAQADAQEBAQEAAAAAAAAAAAAAAQIDBAUGB//EAC4RAQEBAQACAgICAQMCBgMAAAABAhEDEiExBFETQTIUImEFcSNCgaGx0VJikf/aAAwDAQACEQMRAD8A+/NgIT2OuMuDYCERkwbAzMPoLg2ApGwA4ABsGwMcJg2BgYDo4GDNBMHRwuDYGAMuBgGBjYDo4XAQ4NgCKYbAMDLhTYCHAFwmDYGwYOlwphsAwMuADAxsAOFwDA2DYDpFNgbBsB1JcAwODAyJg2B8AwHS4GAYGNgOkUwcGH0imGwDAEU2BsAH1JQYHwDAdImDDNAwMgaAOBoOkUzQUjNDImDDNAwMi4AMbAdLhcGwNg2B9LhMAGYBkGAYGwYCKDAQ4H0i4BgbBg6T2g4DgxwPcDBg4NgAXAMD4A0BlMMjMYKDAxgBcAwMbAwXBgmAAbATB0uFwEIAHAwbATDLgGwHBsAXC4MNgGAIAYGNgZFNgY2ALhcGCbAFwphjYAimwHBhkXBhgAQGwE2AIuDYGaBgCLg2BsAwPpFwbAwMB0uFwYbAGPqSsA2DYH0uFMNgGALgMQcGBpLgwwMDIrQMD4BgZFwYbAGg6RQDYNgfSKDA2AYDpFAO0DA+lwgQ4NgOlwAYGaAMnuYNgJjge4DQMDYMIy4NgYDQ+guDNBMHQXBsDYBgYLg2BzYDoJg2BsAwMBg2BsAEC4DgODDIuDYGwACDABsGwMimGBgAGAD4BgCLg2BsGwHSKbAcGwPpFwbAxsARcGwHBsAkuDYGaMMiYMPgGA6QAwNg2A6RcAGA0BFSDgJsD6RcAaHwDAdTSYM0MYZFwDA2DYGRMAwPg2A6RMAHBgfU8Jg2BsGGVJg2B8AwHSJgGB2bA+kTArRTAMB0iYNgbBhkRoA7QMDIuAYHBgOk9zBgmODr3C4NgYAAADYNgDLgGB8AwMFNgbBsAZTBwbAEBsDYBgfT4GAMbBsB0cIHAcGwBcDAMDYMHSJgOAmwMi4DgODARWjYGNgC4UwcGwPpBgAxgIuDYDgOAIuANDMGAIDYGwDAdIuDYGwbHoMimDgwFS4M0MDmCS4MxsAwPpFMNg2A6RcAwPgA+kRoGB8AwPqeFYB8AwBcKAbabAyLgDQ2DYDqeEwbA2DYH0iAwM0bA+kRmwPgGA6RcC4HaBgfSI0ZIfAMD6RcGwNgGA6T2kYKRjhe2GDYCYDDBgmwHTKYYGAAGwHBsB0ymwNg2B9BcGwMAAUw2DYAFNgY2A6RcAwNg2B9IuDYHwDAdIuAYGwbAdIuDYGwg4DpENgbAMD6RcGGwbAdIphsGwHSJg2B8AwHS4AGh8GwHS4TAMD4NgfSJg2BsGAiNGwPgDQ+lYXAMDYNgOpLgGB8AwBFwbA2AND6QYA0MAOkXBsDMA+kXAGOAfUkwBopgGA6VJg2BsAwNJcGwNg2A6RGgYHYMD6RcAwPgGB9ImDD4BgOkTAMD4DtH0nrYNgYJxPbIHATCMpsDYBgYA2A4MBlNgbBgMMGMHAAuDYCYABgmAFaNgYwxwuDBwHAEUw2DYAuEMNg2AImA4GwBjIuAD4M0HSKYODYDpBgwcGwNJTDYNgCKYODYAgwDA+AMOkXAMDtAwHSLg2BgDIuDYGA0HSLg2BsGwNJcAY2DYAiYNgcXAyK0baPgAdIrQpQGB9IgGh8AaBJMGwOkZofSTMNg2BpJg2OI+ANB0i4A0Ng2A6RcGwMbA+lwmDYGwbAdJ6pg4Ng43tAHBjAYMwTB0ymGwbAzKbAcGABg2AmwBhgA2DACmGMAA2AmABgAxsB0i4MNg2AIpsBwYCDAMDGwPpFwbA2AYDpBgGBjARcGwNg2B9IuDYGNgOkXAMD4BgElBgfBg6VLgzQ2AYH0i4BgfBsARMAwUwDAdLhMAwO0bA+kQ2BsGwHSJg2B2hcD6kAYGwbAdLhMGwNgzQ+kXArQ+DNB1JDDYMPqSNAwOZoOkTAMD4NgfSJgGB2gYDpFwHAcBH0iYNgbBsB0npmCY5HswGgDAAwNgJgUGDMLMADBgmwBgYODAYAaGNgAXAQ4NgOgMGwE2A6RcBwE2BgMGwHBg6RcGwNg2A6RcGwM0AOkGDYCYCLgGB8GwPpFMNgzQdIuADNGQJLg2BsGaDoDAGhjYAiYBgfBsDSXBsBwECIZobAMARcGwNg2B9IoBsGwHSLgGB8AwPqSYNgbBsB0i4A0MbAyJgzQ4MB1NJg2BjD6VJg2BsGwHUlwDA+DYH0k8GwUaBgOkngOBmjYDpEwbA+AYH0nomMgnK9eUDBMCoGAYGACgwbATYAwRsBwHAGGAYGNgAXAcBwbAAMAwPgGAAYNgIQ6C4NgYwEU2AmAgwYbAABTYGwbA+lwuDYGMLqS4ANgw+gMAwMYCLg2BmgAQGDgwEXAQ4NgCKDAzMPqS4NgYwdIjNgbBsDIuAYGwbAdKlaMNg2A6kjRsDYAPpBgGBwYDpEwZofAMD6RMGwM0YOkTBsD4BgfUkwbA7QMB0i4BgdoGB9SUwxsARQYGwbAEXAMD4NgCdiCAJg9SMEARLlYxjAqBgJsBBQGCYDAOAmAwwbATC6AMEwdAGwHAcB0BgGBsGDpBgGBjYDoLg2AmDpFwFIODYAitGwMYZFwbA2AAQYMEwdIMAwNg2A6RcAwPgHUaSmDgOAIuAYHwDAEXBsDYNgCK0bA2DYH0i4BgcGA6RcGwNgAdLhcGwNg2B9LhDYGwbAdSTBhsGwPpWEwDA+DYDpWEwbAcBH1JMGwNg2A6RcGwNgwdIjRsDgwPpUpsDYBgOpLg2BsGDoXTCImMmZ8ehKIQBQlymMgIKEqUTGMJcYwTAoA4CYRsYxgAYMEwBjBwbAADBMADBgmwAAwcGwBAbAQAQYNgYAEBsBwHAEUA+AYDpBg2BsGwHSKDA2DYH0i4NgbAMB0gBgY2ASUw2DYH0i4BgbBsARcGwHAcB0imwHHEwEXBsDYBgZFNgbBmg6XCGwMDA0lwYYAEXBsDYNgfS4TBh2gYDqQwBoY2A6XCYNgbBhlwmDYGNgCKYbAMAkikUUjmjIdSKuXZK6UEjGZSLyZ2NJVEEVBJXBCAILlYKAES4JjGQjYJgiNjYMEDAwTAANgODAACEwEBjGEQGCEZBgGBjYAFwbA2DARTBwbAFwDYDg2ALhcGwODAEUw2DYDpEwbA2DYH0i4NgbBsARcGwNgAdIuA4CYfSLgA5sAXCAKYBgOlwhhsGGRMGwNg2ASXAGhwYDpWECNg2B9TwmDYGwYOlwuADgwBFwbA2DYH1JMGwMbAEUA2AYGl50ZFIyOdPA8ZHRY3ldMZDxkcykOpEXLSV1xmOnk5YzKRmZ3LSV0BRKMyieSLGkMEUJKpTBFTCJcohAEShMYwGwUjGEGME2AABNgIEBgmwIBgxg4GQGQTAAMHBsAQYNgbAMAQYNgODAAwYJsARcGwNg2A6kpsDYNgOguDYGYASU2A4NgZBgw2AYAi4MNg2AIrBgfBmhkTAMDYNgC4U2BsGwHS4UGBsGaH0uFwZoYGMgkpmhsYBgCKYZoA+p4XBsDGDpcLg2BjARMGwNgAy48WSAngZPIk1hnYtRSHUjnUhlILFSulSHjI5oyKRkRcrldMZFYzOSMikZmdy0ldkZ+o3PkcsZFIzM7lcq4yJRmUTzyJsXKYIiGTJVKYKFyESpRCAIjbBgowGxgmEADgxgDGCYAGAmMBAEwQIDYCYCDBsBMIFMNg2AIpgmDpAEJsDIrBgY2AIuDYGwbAdIpsBwYOkGADYNgZFwYbBg6XCGYzQMAQYAMYCLgAxsDTS4MNgwEUAwMDTYAMDYMBFwYZoGALhTBwbA0lMEwE8FMZ/eQ0qmuK4omuB3ff0vicuDMmUmsrKIsqF9KRkUjIgmMpBYqV0KQ6mcykOpEXLSV0qRSMjmUh4yM7lcrqjIpGZyqQ6kRcrldUZlE0zkUikZmdyuV0oZEIzKRkTYqVTJhU0MieK6KCgBEYhAERsYwRADBMAYxsGAMYODCJjBMAAwTAQYMEwFwDYCYCDBsBNgCKYIRkUw2AB0gwYJgIphsAAmBgJhkVmCzARcGwNg2AIuAYHBgZWFMFoAJoGDg2BpKYJgIAMYAEBsGCMi4AMAE8eJCbXUdxhb2kc6Y8Wd1i5WnCUHiSI2R9DthNSW2ayhLqHFbo8Yf2Ca5flXr+nCFDTjhiGv2g6YyZNDIVi4qpDxkRTGTIsXKupDqRBMdSJsXKupDqZBMZSIuVSuiMyimcykOpEXK46VMeMzlUhlIi5PrsVgykmcimMpkXKuurPcKbOdTGVhPqfV8hyRVg3mC4fVMhTJeaN5ouDqgSfmoPmoXKOnMJ5qCrkLlHT4NgCtQVYg+Q2A4CpRDw9RArBgfaDGA6RcGwNg2ABTBMBBg2AmAihDg2BlwuDYCYC4BggAgZgmBIYMYwyAAwAIDBMMgAFgAqGDBMCeFwYIBk2ADCsCAwTDSGBRgMCfNxZRMhFlEz07EZqyZaq1xfHivQ5UyiZnZ1rmrX6dTi7KuK6r0OCUcM76rXB5TGvojdF2Urj1iLOvX4q7JfmPNCguOGbBqiMh0xcMZRfoKrhkxkwKEn0Y8apehNsXBQyCq36r6lI1d19CLYuETGTHVK9X9B1Sv5voRdRUImMmOql/N9BvKj+Z/wDEm6iuJpjZG8tfnXzTN5T6OL9mLsNlIKkZ1zXOL+govgz7jbyeTZDgU3h3kdxtweoW3h8whuNuD1JfzO4fMOfcHcL1DoVg3mdzlUgqQepddStHjc/U49wymTcDrujd3KxuXU81THVj9SL4x7PSU4sbGeR50bcdS0Lu5FxVe0dTQMCwuT5lE1LkT8wyYMO0LgXS4BgsAyAwTARTBNgCKYIBkxjGBIGCBjIDBABAzBAxpBmCACAwTAQACBjIAMYVjTWAYGBpfKRmPGwgh4nrWOPOq6FZ2HVnYhEojOyN86q6s7FarnF5RzxRaETPUjbNq9tKvi7KklPrH1ORQlnl/Q7K3teUyk4xtW6K+91XqZzXr8Nudcca5disavVgdij0B5rK+aqZiyriPGMF0RzeY/UymT61ckdicF6DKyJxqYymTcLjsVi9Aq05FMdTJuFOrzewys7I5FMZTJ9DdW+PWKN+6fOBzKY6mT6muq6/wycX2ZnXN/ijP/uWSKmPGYuUwnXFfFW13iybqT+CxPtLgzoVj9TNQn8SDtg4451zg/vxa9xGdyrlFfup8PyvkSnGDf7yDrf5o8voXNpscrBktPTyS3QanH1j/lEWjSWVNgZDuFFbHwlMhUiWQqQcJVMZMipBTFwlshyRUg5Fwltw8ZkEwpk8DqjY0VhdjqcSkMpE3HR16cL/AFKqUZHlRswXhc/Uy141zbvaAyNd/qWTUuRnZYr4oGC0ARWAAJmMgAEAJAwQDJgBAMmAwgBLGMYCAxjPkMgAzGGTZFYRWCWMzAGlgBxkoqnji0vcO8Eza+LSHiGMH6Dxh6nr2uDMoxRWEfUCSQyM7W+YrHC5DqRFMZGdjeVZSKQm08o50OmTY0lXsgrlujwn/c43lPD4M6YyGsrVqzyl6+opfVrL1yZCmCUXGWGsMXJocqikHcTQci4qVVTHUiCYyYrFSrKQykQyHJPD66FMKmQTCpE3KuuhTGUznUgqZNyfXSpjqZyqQykT6n11KY/mZWJLKORSGUybk1nDjuqk4yEnKMnjUQ4/nhz+a6gUx96ksSWUHBxCzTtR3wanD80enuuhztHZslB76ZNPsZuq3hYlXP8AMlwfuuhc3Z9ouXCwZOi6iVb+8uD5Ncmc8lg1llZ2CmbcIZMfEqJjKRLcFMXC6qmNuJKQUyeF1VSCpEshyLhdWUhlIimFSJ4OumNhaF2OpxpjKRFzKc1x6dd+eDLKUZcjyY2NF67sGWvGubd7QCVd+eZZSjLkzPli/ilMNgGAKwoozACeAAIBlWyAxhpoGYQMCbJmwAGTdTGyBjLjMUIVFt8Bp4UMYOT4FNkYcZv5IlZdwxHgvQX39HyT7O5Rr5cZevoQla285ElJsTHfBpMs7v8ATyo0wfw2R+Y37NLok/ZnnxsZWN0lyZ33Gv24c+SOl1Sjzi18gbQQ1lkfxfUpHVKXxwi/kTfaNpvJMDJFVOifrH2GVUZfBOL9+BPt+2kqKGRR0yXTPsLtF2VpGRWLJJDIVXKpZBWLjz6M45wcHhnZFhnBTjhimuNOuAKKWVOD4iYNe9HWRkzYMJXTZDkUIH0chTFCLipTZCmJkORcV1RMKkSyHIuHKspDKRBSDuF6q6upDKZzqQykK5V10qYXts58H6nMpDKZFyFoznQtrSlW+cXyZpUwuTlQ8vrB81+oqn0fEWUWmpVtprljoLn6KxGdTRFxaPRjdXf93UYhP/cS4P3/AFJajTSreGvZ+ppnf9VlrLhyFMacMCcjT7ZX4OmFMmmFMLE9VTCmTyFMnhdVyFMmmHIuF1VSGyRUhkyeDqqYykSTGTJ4OrRsaLwuONMOcE3PTmuPTheWjZF8zyo2NFI2syvjaTyPSwnyYGjkje/UtC/1IubFe0p8AwFWRfMb7r5MR8TAymPTANrDqbCAY+0G0fS4TmDBTavVAbiuuR9TwmAqDfJBdsVyRKdzfUfzSvIriMfif0FlfhYisHPKwm5NlTH7Rd8+lJ2ZZPOWBLPFiztUViJpJ+mV1+zSkod2c8rG2JKbbEbNJlhrbwYzHUzmUh1I9O5ednTpUyimcqkOpEXLXOnVGZSNnc5IyKRkZ3LbOnbC+UeTZeOpb+NJnnqRRSM7iNs+Su9Tql6xHUE/hkmcCmUjPuZ3H6bZ8jqcZR5oaLwRhdJdSsbYy+KPzRFlazUU2xsWHzOa2lwfLgdUdsvhl8mPjhiayiZqxpL15rQMHZdp8LdHijmccGs1KCGGAMugYJgVNMbJgAqaEwDAqVshTFMPipT7jJiGyLipVNwykRTDkXFSrqY8Z9zmUhlIVyrroklPsx6dRKpeXZHfX+V9PY54zH3KSwyLn+qTqt08Zw8ymW+Hr1XucVlWOg1dtmmnug/f0fudsVXq4t1LbYudf6E9uPv6Z3PXkuODHXbS0+Rzyg0bTUrDWeEyFMVoGcFM6qpBySTGTFwuqZGTI5GTJ4XVUxkyWRkxcHVVIZMimMpE8HVQ5JpjJ5FwdOpMdWNEjE8PrpVrHVvc5Ew5ZPrBN12K3uFXP1ONSGyL0iveuvzn6gdpzbmFMXpB7rOxiuZPIB+sTdGcxW8mYG0h8Ra2MmbjHmJO3hwOec8lzNrO6kVstb5ciDkK5CtmkzxlrXRbBuFbFyXxna+eTHTIJjpnp2PMml0x0yCY8WRY0ml0xoyIpjxZnY1zp0RZSMiCY8WRY2zpdMdMimOmZ2NZpeMiikc8WUizOxrNOiMi1d0o8mciY6kRc9a529CF0XzWH6o09PG1boNZ7HHGZSNjXJmXpZ9NZ5P2lZVKEsSWGTaO9XqcdtsVNf1Enp4y40yz/K+DKm/2f39OLBsFJxcW000/RiYNJS6GAYGAxn7FMEAKmgAwsDGqaAxmAa5ocmyA2Q4qaFMZSJ5NkOLlV3DRkRyFMVh9dG7PBipyrkpQbWOKa6E1IdSJ4b09Pqa9WlXdiN3SXSX/ALEv0zi2mjzJcOKPS0XiCklVqnmPKM3zXv2MdYuPnP0mzrksqaISjg9zUaXCyuKfJo8+2hroVjySsN+Nw4MVnW0SawbS9c9nDZCmIbIJ6pkZMkpDJi4XVEwpk8hTJ4OqphUiaYUxcHVVMZTI5DkXC9l1IO5HPuwHeL1Hs6NyCmjn3h3i9R7ujcbcjn3g3h6j3dDmgOw53MG4fqm7WdhOU2ybkK2VMpujSkI2BsUqRnaLYGwGK4kGAODYGl8xFjJkolEz1LHjzSqY8WSRSJnVzSsSkSSZSLM60ztWJREolUZ1tnR4lETQ6IrbOlEx0TQ6M61mjpjpk0Oia0mjpjJk8hyTxc0qpDxmQUgpk2NJt2K1TW2xKS/qhJadS40vd/K+ZBSHjY0+BPLPppNy/aUk08NYfoKdvmQtWLVnv1RKzTPG6t74/wBUOb/Y5+nMYLAzQewCsYDGqaIzBYBqmgBkLANc02QZMAa5ochyKYOLmjZGUieTZDiuq7gN44oTIci4OvS8N8SdLVVv3qn0/L7Hr2U13RU62mnxTXJnyj4cUd3h3iMtPLbL71b5x/yjm8vgv+WB3+q7r9M08NHFZS0e7GcLq1ODU4Pr6ELtMpLMOJljy2fFRvx9+ngyg0K0ehdp2s8DlnU10OnO5XJrFiAUxnHAhbKmTGyIHIF06YyZNMZMnhdPkORMhTFwdEIMhAgybIDMCHIMgMxl0cgbFMMhyDJsGwNIGG2hUQHCJGwO8IWUuADjPCEclnmLKXoTbKmUWvmolIiRKRPUr56aPEoicSkTOrm1IopFCRKRM60m1IopEnEojOts7Oh0LEdGdbZ2ZDoRDqLfJN+yIrbOjIKDGqx8q5v/AMWOtPd/tT/4si6n7ay6/RTD/s93+1P/AIszptXOuf8AxZPtP20/3fomQpgcZLnFr3QMjHtT5DkUGQ4qbVUikLHF5TOZMZSJuWmfI7X5V6++tsvzI57tPOvjzj+ZCRmXrvcfYnlz9NZua+3IxWd06a7uNeIS9OjOSyuVcsSWGXNSi9ibAMKyjmgYGEDKVNAALFGuaYwHyBka5oTZFyDI1zRsh3CZBkfFTSuRJcHlC7jZDh9dvh/iE9NPhxi/ii+TPoKboaivzaJcOq6xfc+Olw4o6tFrZ6exShLD/o/c5/N+P7f7s/Z51z7fUNws4WLD9Uc9+k4ZjxXqhtPqKtbDNf3bFzh+gysnW+3occ9s3irmV51lDXQ5p1tHufurlx+7I57tI104eprny/tz78P6eQ4sGDtnQ10Iyrx0Npvrl1ixAIzjgXBTOxhhcBBI5DkU2QHTGyA2RF0TAybIyE2AZNuwANgOBHIG5hwdO2kK5CZA+I+JtZyEbyHBtpRfJGjYKKJtg+nMPlolEJFDo9KvkvdSJSIKabLfgg5eyO6nw6b42zjHsuLMt7zPutvHne/qOVFq4uXCKbfZHo06Cpcq3PvN8DshUoLGVFekVg5teef07vH+Ju/deZXpL5cdm1fzPB0w0H57V/4rJ3fu49M+5naly4GF8ur9O3H42M/aMNFUuanL3eC8aKo8qq178RHd3Fdxnfat5PHn6jpX3eW1e0UNvf55fU4/O7g83uL0X/JI7d/rKX1DvXq/qcPmm80P4z/mju8zu/qbzmuU5fU4fMB5gfxn/M9GOomuU5fULv3fEoS94pnnK0ZW9yb4lTzu5qiXxUV+64CvTaWfJWQfaWf7nIru46u7h6WfVV/Jm/cUegi/4d8faawSnodRDiq9y9YPI8bisL2nweA7uHP468+ScXhpp+jMpYPWeoVixbGM16SWSctLpbfh3VP+V5X0Y/5P3D/j/wDxrijPBeNsZx22Lcu5p+H2x41ONi7PD+hzyUoS2zi4v0awPudfSpdZ+1LdLw3VPcvTqjllFo6qrXF8yso13rjwl6hNWfavjX085oVnTdTKt8V8yDiayyl9JsA7QmC4JQYrGYrKi5pmKZmyNc02QAbBka5oWzZFBkfFTRnxJy4DZAxw+q6bVSqmmpNNcmj6LR+IVauKhc1G3pLpL39D5OXYam+UJczPy+Cbnf7VnfPt9bbXKDxgNWqlXwfFejODw/xRSgqtR96HJPrE7raVKO+pqUHyaODWbm+umv38xfdRevyy/oRt0j5pZXqjjmpQZSnWzr68Bemp/izsl+yz07XQjKproenDVU28Jxw/VDS00LFmuSkOeSz7Y68Pfp47gK4no2aaUeaZCVLXQ0m5WGvFY5NpsHQ6+wrgX7MrioYMVcDbB9TcpGKbAbQ6XqQ2B9pnEfS9U8GwU2m2h0eqWA4KbAqsOqmEtoygVUcG4C9mk8ZFAaNM5LMYSa9Uslaa9+ZSe2uPxS/wu4tmscZba24QXBRTJ9rbzLbPil+3y9OjnLjNqK/qd1Gjqi1iDnLudlOkws2PHZHQnGCxFJHXvzW/T5jw/hZz80lenePvvavRFoquHJLPqyUrSUre5hy6dsuMfTqlaTlacsre4jtKnjTrzOmVorsOV2dzbyvRnfM6HZ3B5hByNvH6J/lX3m3kNwdweo/kX3m3kVIKYepzyK7w7iWTZFxc2tuNvJZNkXFzSu8O8lkGQ4uadCsGVjObIdwvVU27I29ysbu556mMrCbhpPJXqQvfqdC1EZx22xjOPpJZPGjb3KxuMdeJvjz2PRlpKLONM3W/SXFHPbp79PxnB7fzLigV39zrp1co9eHoR/vy3zrGv+HLGzcsS4oS3TprdXy9D0ZU6fUcceXP1jyIWaW6nivvx9Y/oE3O/pdzeft5c4NEZI9OcY2LjwZy20uL5G+ds7lxtCstKJOUTaUk2KxpIVlHKDAZilRU0zYMmYClzTZNkDYMjVNM+JKSK5FkVB0td0oPmet4f4nOprbLg+afJniyQIzcXwJ34s7nKrPksr7Su2jWR+41Gz8r6+xz3USi3wweBp9W4tcT29L4mpxUL1vj69UcO/Drx34+nTNZ1EpbosevUzh1OuVNd0d1MlJenVHFbQ4ilzr7RcWfTuq8SkuEnuXcvHVaez4o4fY8OSaB5kkK+DN+k+1/t7/l0zX3LF8xZaV9OPseLHUSXVloayS5Mm+Hc+qi+t/p3y0zXQR0tdCMPEJr8TKLxB9cP5C9dxNxms6mL5b9B/25P8MQfta/Kh/7k/x5L5XYHl9hnqvRIWWpfYf+4vTLeUw+WlzJu9vqK7Wx8p+sVe1CuS6EstmQ+Dh2x6at6c5vbXHnL/C7j00Jx8257aunrL2JavU7uCSjGPCMVyRPbbzLSY/uk1epTSjBbYR+GJ5dl73MOotyzklLidfj8ckZ729aVpKVpzStJysyOeN85rzLytJuwg5g3mkww15VnMVyJbjbivVlfIruDuJJmyHqXuruMpE0wpi4JpRSDuJpjJi4uaOmOmSQyYuLlUyHImQk8aynyYVDCaSsEyMJcYGTGGpsmyAADp1IZTI5BkOHNOuFpeFx56kUjPBFx1pnyWPUrv7nbTqmuD4o8OFheu7HU59+Lrq8fnse3KunULOMS9Vz/wDZzW6acM4W+PbmvkQq1GOp3ValSS3/AFMLNY+nZnyY39vLtoTWY8TlnW10PobKYWLLXF/iicN+lkk3jcvzI1x5v2NeN4soE5RO+2lo5pwOrOusrlzNCNF5QJtGkqUmDIzQrLh9ADMAo5psgbMKxq9mZNocDKh9JyK1XuL5k2hcYHZKqasetptbKDTUmmerVr4WrFqTfquZ8tGTTOiq9rqc3k8E18ujHm/b6OVMLFmtpnLZQ0+RyUatrHE7a9YpLE8SMLjeGn+3TncGhcM7/wB1ZyeBZUenEJv9pvjcPEOWdEqcCOsr2jO4qakxlJh2B2h8F6tuYU2ZRGURXg9QQyQVErTTKye2EXJk2yD1JGJ1wohTFT1Cy+ca/X3HXl6VfdxO383SPt+pw6jUZbbeWzLt39fS+TPzT6rUym25P/0eZfa3k11rfU5ZyOvx+ORjvYTlki3xNORJy4nTI5rpR2A3nPvCpF+r5O7q24G4lkKYcTdKbhkyaYyDhdOmMmIgolUPkKYqChKh0EVDE1rIZBQqGRNXDphQqHRNa5MgoCGRLSCjGCJpC4Ax8GaF1SbAx2hWiiIwDtCsYDJsgAMuqKeCkbDnyFMVyqad0Le501Xs8yMisLO5lrDbPlse3RqnHrwOyE4z4weH6HgV29zqovafM5t+L9O7xfk/1Xo3UV2Z3LbL1X6HnanRzrWcZj+Zcj0KtRGaxLn6luK4rkZZ1rDr/wBu5185OrHQhOB9FdpKruMf3cv6M83U6Oyn448OklxTOnHml+GevHx5UoE5RO2dZCUDpzplcuZoVovKBNxNJS4k0BlHERosFYo7QMDPpRWh8AaGfS4MhsGwPp9GM2i9dzRDaMkRZKuasdteofqdNepa6nmIpGTMtYlazyV60dTnmN5sX0PMjNlYzfqZXxr/AJHf918jbV6HLGbKRm/Ui5sP26vtCojaem2/+HHgucnwS+Z3Qrq0/H+JZ6tcF7Ix1vnwcnUKdI5JTteyHq+b9kPZdGEHCqOyHX1fuxdRe225Syzzrr2xZxd/ZWzJ77/Q4LLG+bDOfchOR2YxI597LKRGcgykRnI6Mxz60E5EnLiGTJ5NZGNqakMpEUx0zTj5RVMKZNMdMVgkUTHTJpjJkVcydDJiIdE1pMihkZIZIlrMChkZRGUSbWkwCQ6QVEZRItaTAIdIKiMok2tJkqQyGUQqJPVzIII20OCeq9S4NgbAcC6qRNoVortA4jlFiLQjRZoRxKlTYkxGVaEaLiKTJsmYGyiMpDqRHJtwcHXVGZeFuDhUh4z7kXC8+Tj1arsdTu0+q6PkeFCzudFd2Dn34uuzxfkWPoE4zWYsG5xynxT5p8jzaNS11O+u6Ni48zk1i5ej4/NNJXaGm5ZrflS9OcX+h5up0VtHGcPu/mXFHsNNcgxtlH2Kz5NZ+mtmb9vnJVkpQPo7dLpdRxcXXL1h+hx3+E2rjS42rtwf0OjH5Gf7+EXxfp4coCOB326edTxZCUX/ADLBGVZ0Z8krO4cjgBwOryweWX7l6OTabadXl9geV2H7n6ubazbWdPl9jeWP3Hq51EZRLqsZVE3ZzKCgOoHQquxWrTyseK4Sk/SKyRfJIuZc0a2VjA9Snwi6XG1xqXfi/odtOh0tHHa7Zes+X0Off5OZ9fLSeOvJ02juvf7uDa6yfBL5no06CmnDtfmz9Fwiv1OqyzhhvCXRcjltvS5GF3vbTkyrbb93DworlFcEjiuv9CVtzfU5LLO5pjxcZ68hrbW3zOacsmlIlKR1Zzxz62E2RnIM5EpM2zGOtEkycmGTFbNZGVqcmLkaQhcZ2udMZMmh0bV8zIoiiJxKRRFaZyeJRIWMS0YmdrbOAjEpGI8IFY1mV02z404xKRgWjWUjV2M7ttnxoxgOoF41diipfoZ3bWeJzqAyrOlUv0HVL9CLtpPE5VAKgdapfobyX6E+6/465VAZROnyX6GdT9Be5/x1z7TbS/lP0N5Yew9ENpsFnAGwPYeqWANFtou0Ol6ouIkonQ4iNFSlcuZxJyidTgTnEuaZ3LlkhGi8okpI1lZWJMGQyEZcZ024ZSI5CpD4n2dEZlY2HIpDxmRcrzt6Fdvc6qr8dTyYzLwt7mOvH10+PzWPeo1OeDeTo4TWYnhV3Y6nbTqcY4nLvxc+noeL8iX4rteUNGxrqJC6M1xGlHqjHn7dc1/cWjqMrbNKS9Gsk56TQ3fFSov1g8EXlG3tB68+lzyftp+DUS/haiUe0opkZeC3fgtql82joja11KLUNdR+/kn9q7ivOl4Rq1/pxftNCPwrVr/Ql9UeutR3HWo7j/m8qvXDxV4Xq/8AYl9UMvB9W/8ATiveaPZ8/ubzw/n8o9cvLh4Jd+OyqPzbLw8Gqj/Evk/+2ODrd6EleTfJ5b/Z8zBr0Ojq5U7n6zeS3mKKxHEV6RWDklqO5Gdz9Rel19j2kdk7kupz2an0OWdvcjKZpnxIvkWsvb6nNOxvqLKZGUjoziRlrYznkjOQZMlJm2Yx1oJMlJjSZKTNZGVpZMnJjSEZpGdpGIyjQuCoi0jQuCuDbSuo682JSKEii9cTe14GcjCJeuA1VTZ3UaSUuhhvcjq8fitQhWdEKex21aSMfif0OuuuuPKK+Zyb836dmPx/24KtNJ9GdVeik+aOh31V85L2RKfiMV8Ec92YXe9fUbzHjz91aGiXVlVpa4/E/qebPxC2XKWPY553yl8Um/dh/Hu/dF83iz9R7Telh8VkflxA9VpY8k37I8RWBVjH/B+6n/U/qPXeuqXKp/NivxBdKo/NnlqTY6yw/hzD/wBRqu//AKhL/bgjft0/yw+hxxi2UjWxemIueTddK1tn5YfQP7ZP8kP6k4UTfKLfsii0tn+3L6EWYaT+SitX61R+oy1UHzqfyYFpLf8Abl9A/slv+3L6E30aTPkFX0PmpL5BTplysS9+Aj08lzi17oV1MOZ/qnzX9xfyVL4Wn7PIsqWuhB1tcuHsNGy6HKbfZ8Q5f6pcn6F1MSVfYqtTL8dafdcBlbRPm3B/zIO6hekrkcSconoSpysxxJeq4kJ1dipuM9eKuGdZCcDvlW0RnA2zphvxuCcSMkdtlZzzgb505tZ45pC5KTiRkjWMNQ6kMpEchUh8T10KQ8ZnNGRRSIuVTTqhZjqdFd3c89SHjPBnrHW2PJx7FWo7nZTqe54VduDorvOffi67fF+RY96M4T9wSgebVf3OuvUHPcWO7Hmmvs7WBW8FVOM+wsq/Qnv7a/8AYm9m8wEosRplch+yvmMHmMk8itj9Yfuv5jFdhFsDY/Ue6kpiOZNsDZUyXsMpk2zSYjZcibppMnJhkxGaSM7orZOTHYjRcRdJyEaKNCtFxnak0K0VaA0XKi1LaDaV2m2j6ipbTbSu0KiHU9eVVW30PQ0ujlPjjCKV1VadfvGpS9ENLVSlwj91eiK1u6/xcHj8Uz/k664U0/zSKftHpwXY83ze4Hd3Mf47ftv/AC5z9PReqUSVmrnLhk4HY2bexzxSMtfk10u1vqDeQTGRXrIxvktV3mTyCFblyOmNChxtko9nz+hNsi8Y3u/ESimy9dMpPCi2bzYw4V157z/RAnbbNYlN4/LH7q/oZ22/Tt8f4l/8y3l11fxrIQfo3l/RB/aNPD4YW2fJRX9TlUcckl7B2sn0791158Oc/wBOh66xfw6aY95ZkxHrtW/9fb/2Qiv8Edr9Tbe4/TH6azNhpai+Xxai5/8Amycpt85zfvNmce4HEuSDlDPeX/JhjOS5TmvaTFcWB5Q+Ql46zUw+DU3L/wA2Vj4rro/6+5fzwT/wcWWDIr4sX7ivaz+3qQ8Zt/1dPTP2zFl6/FNHP+JVdU/VYmv1PEybJF/Hxfr4V719JW9NqP4Gork/yt7X9GazTShwlFr3R80+PM6NPr9XpuFN81H8kvvR+jM7+Pqf40dzfuPXdcoPMW4v1TwNHU2R4WRU134M5qfG658NXp8fz0v/AAzuqWn1azpbo2P8vKS+TMdS5/zh+nf8aVWU2cM7H6S4f1Ftoa6C26dptNEoyup+CTx+V8UEn6rPWf3CWVdjltqPQjqa58Lo7H6rijWUbo7otSi+TTyjTO7Ptzb8Pfp4tkDmnHievbT2OO6k6sbcXk8VjzpITkdNleCEom8vXLrPGUh4yIvgZPA+M3SpDpnPGQ8ZE3JzS6lgpGxo51IbJFjTO3bXd3Oqu7ueUpYKwtZlrx9dPj83Hswu7nRC/ueLC5nRC7uYa8Ts8f5D11ZGXPBnGMuTPPjcVjd3Mb47HVnzS/bolW0ScR43jb4y5pC+Y09pUGhWjocYvqJKv0wVKTnYrLuD9BHAqUuosRlnERxLlTakxWiriBxKlTag0Bos4A2FSotc7QHEu4itIrqLUdoNpVoDQ5UWpbTYKbQqI+o+01EdV8C0K8l1RlcXgm740zi185vb4th3kchTyd3q8bXlUczZbFSZSMGxXkZXdrIpFNlatPKTWEdUKYQ+Li/RGWvJI28Xg8nlvxHPVTKTwkdMaoQf33l/liPxax8MfRBUUjG7ter4f+nyfOm3PGIJQXbn9QKODOSQrmTx6GfFM/EPhIDaRNzFch+q/WRVyA5EnIVzH6hVyNkjvNuK9U1XIMktxtwcJTIGxNxtwcSZgaRkzZGQYFY4rGCmYcCsZdbIU2mnFtNcmuaFMHB16mm8b1FeI6hLUQ/m4SXs/wBT1NPfpNcsaezFn+1PhL5ep8s2bJhv8bN+c/FaTyX6vy+lv0ri2nHDOTFlMt1UnF9cdSOi8auqSr1K/aKuX3n95ez/AFPVq/Z9dFy0tm59YPhKPyOfU34/jc+DuM6/xckdTXPhfHY/zRXD6Au06cd0cSi+Uk8oe7StdDlXm0Scq5OPquj90VOfeaw34/2576MdDisrx0PZV1N3C1Kqfr+F/oQ1OmcenB8n0ZvjycvK4fL4P7jxJxwTfA77qcdDknBo6s664d44nuwMpCSWBUy+dYX4dMZlFI5FIpGZNyOulMZMhGY6kZ3KppeMmikbDmTGTJuWufJY7YXdy0be55ykUjMzuHRnzV6Ube5RWnmxsKxsMr43RnzPQVvcbzThVgysI9Gs8zt803mHIrA+YL0X/M6HNCuSIbzbwmR/Kq2BknMzkVxN8hmxGwOQuSpEXyC2K2bIBp9gZsZGSHjEfRPlNRKwryUhXlnTCtQWZfJGettsePqddait0uXRCTs+8NbZlnNKfEUnfmuj4n0+cjFsrGts6aNK5dDuhpYVJO14fp1Z3780j5jxeDyeS/EcNWmlLodkNPCv4+L/ACrmVcuGILYu3P6i8EYa3rT2fx/+myfOxy3wX3Y+iNwSFchHIUj1seKZnIdzFcybYrkVMtOHchXIRyFbKmS4puFcibYHIqZRTuQNxNyF3Feqaq5C7ybkLuH6pq2828juBuH6pq+828595t4eqeulTGUzlUw7xeieupTGycqmOpk3JdXyKxFMbdkXB1gBMMukZgtCjHWyNXZKuanCTjKLymnhoQDDnRNPf0fjcbEq/EI56edFcfmup3W6aNlatplGdcuUovKZ8mmdeh19+jnupnhP4ovjGXujk3+Nz58bfPll+NPQu07WeBCFllGVHjDrCXFM9XS6vS+I4isU3v8A05PhL2f+CWp0coNpxMs+T59dRO/F8dy4WqdRwg9k/wAknz9mcV+ncW00010aOu2hrPAVXSgtlkfMh6PmvZm+bZ9OLyeKX7eTbW0c8o4Pbsohcm6Hl/kfCX/s866ppvgdXj8krz/L4bHHkykNOGCb4G/25bni0ZlIzOVMaMiblDsUxlM5VMeMyLk+upSGUjmUyimRcrmnQpDKZzqYykRctJt0qY6mzmUhlIi5azyOlTDvOdSG3C9VfyOjcbcQUg7heqp5Ftxsk0w5FxU2fJuYEMhKl62ApDKOSkYZJta5zaWMclq6mytVDb5FntqXDizLW/6jqx4v2WMI1rMufoQuscmGyxs55yDOf7rf4n0WciQ3M0vKhhW3QhJ8cS9DafCOdaVqjwpjtX5nzJN9eb9RcgbLmeOnx/j5xOSGbFbBkVsqR0TAtitmbEbKkPjNitmYGiongZA2ZiPJUTYzkK2ZisqRFjNgyBsVsriLDNi5AxWypEUXIG4XIGx8RR3G3CtgyPiKpvNvItm3BxFq+8ZTObcHcL1Ta6lYUjYcSmOpk3CfZ2qY6kccbCkZkXI9nTnIGiamOpE84fQaAxwNB0dTYMjNAaGPYYyaPb8P8bcYqnXJ21rgp/jj+p4RskeTxZ8k5V48tzfh9jZp676vO0842VvlKP8An0PNv0zWeB5mh11+js30z2+q5qXuj6HTa7S+IpRlim9/hb+7L2f+Dh1nfhvz8x0y48s/5eHZU4mdm9bb471+blJfM9jVaJxbTieddp2uhrjyTTm8ngscFui3puiXmL8vKS+R59lTTaxyPXlBphm42rF8FP8Am5SXzOjPks/5cPk/Hl+ngtYByPVt8N35ensUv5JcH+jPPt09lUttkJRfo1g6c+TOnFvwaz9xNSGUhXHBimFzYqpjqZBMZMmxPHQpDxkc6YykTYbpUhlI5lIpGRFyqV0KQykQTHiyLFyrJjJk4lIpkVrOnQ6QIxLQrbItbYzaWKKwhkrXQ30OyrS4WZcEY68kjs8fgtc1dLb5HXXQorM+A+6Fa+6uPqQstbMbbp2Z8ec/allqSxHgjmnPIk5k5SbLzji7WlLJN8RsZJ6i+OnTjHErv6R9+/Y1k/qIv7pb7o6aPJOxr7sX07s8qyUpzc5NuT4tvqNOTlJyk223lt9RGjpxjn/dlrXXoycYL78ox93g556vTR53RftlnAtFN8Wm/cdaCfoyvTM+6+gnhis/EtOuXmS9o4JvxSvpTN+8kg/9Pn+UH/T5flKk8ap4skl4o+lH1mI/E5f7Ef8Akx5aCX5SctFJdC5PGr+LLf8AVJdaI/8AJm/6outH0kTlpJLoSlp5LoXM+Op/ijrXiVT+Kua+aY8ddppc5Sj7xPNlU10JuDQ/4sX6RfFHsxton8NsH88BcM8uJ4TTQY2Th8MmvZh/D+qy14nsuDFcTghrro85bl3OiGvjL+JD6E3Gow141WhGisLKbPhlh+jDKv04i7z7ZXLnaFZaUWuaJuJUrHUIKyjQjRTKkYBmhWNlQybcBgY0WmyMpEchTHxnaupDxmc+4KkTxPs642FI2HEplFMi5Hu7ozHUkzijYVjYZ3Kvd0gcScZlFIjh+xXEVopzA0OUvZPI8JtMVoA+dVNve8P8bnXFVapedUuCy/vR9mesqaNZW7dLNTj1XVe6PjVLB0abVWUWKdU5QkuTTOPyfjf3j4rq8f5H9a+Xt36Rxb4HHOlroehpPGqdQlDXQUZf7sFwfuv0Ou3RxnDzKpRnB8pReUYfyaxebjW+PO53L59waH3Nx2zSnH8sllHfbpWuhyzpa6Gs3NObXisck9Bpbfh3VPt95fQ5rPCL+dLhav5Xh/RnoOLQU2jWeTc+qw14Ma+48K3S20vFtc4P+ZYJ7WfTwvmljOV6PijOOmt/i6apv1Sw/wChc/J1PuMNfhS/VfNKLCos+i/YNBPlCyHtPP8AcH/SdK/husXvFMf+qz/aL+Dv+ngRiysYs9xeD09NR9YFI+EUr/XX/Ei/k4E/B8n6eHGDLQrfoe3DwzTx52t+0S0NJpYfmZnr8nP9Nc/gb/t4sKZPodNWlnLoevGOnh8Na+YXekvupL2RjfPb9R04/CzPuuOrQT6rB1Q0tcPil9ASub6k5WMzt1r7dOfFjP1HR5kILEEkRstb6knLuI5hMNOnlL1ZKU/QDbYNuTSTiSviGMG2PNRqjute1dF1fscOp1ErVtS21/l9fcvMuvoryfZtRq1DMKHx6z/T9TgY7QkjoxmT6ZW2pyEY8hcGsTx9evD9MvxoP7Dp/wAyPN/an6m/an6nmenk/b6f1r0v2KnpJCvQQfJo8/8Aa36hWtkuoenk/Z+tdcvDuyIz8P8A5RFr5L8RSPiL6sf/AIkPlc09AvynPZ4fH8p6y10JfEkN5lE+xU8u59l8vnbPDl6HJb4e1yR9XKmEl91pnPZpextj8mk+Rt0bXQ5bKHHofXW6RPocN+hT6HVj8nv2myPmJQaFeUe1docZ4HFbpWuh1Z8srHWXEpNFqtVZDlJ4FnU49CTTRfxXPvD0q9anwnEspV2fC0eMngpGxrkyL45/Tn1l6jr9BHE56tXJcHxOmF1dnuRyxhqJSiI0dMoehJxHKw1EGhWiziI0XKw0kYZoUbKsZMBhotMmOpEshyLierKQ8ZkMhUieF7OqNhWNhxqQ6kTcn7u6MxlJM44zKRsM7k5t0cAMRTHTJ4fsVmTGBgDmjwm0dui11+lluoscc810fujzxovBG8TU5WuPLc3sfVabxfTahKOqh5U3+OPGP06HVPRxshvqlGcH+KLyfIQsaOvTau2iW+myUJfys4t/jWfOK7MflS/G49e3SNdDmnQ10OnT+Nbklq6Yz/mhwf05HbXLR6v+DdFSf4Z/dZjd7x/lGvrjf+NeK62hcNHtXaGUecWcs9K10Lz5ZUa8NjgTaHU2Xlp2hHS0X7Ss/WwFax1aJ5b9DbBfCp1RWDb+5NQZtouQ/lTf3NvE2sZRYvhQuQrkxlBsaNTb5C7IfylxZtrOiVca1m2cYdm+P0I2aqEeFMMv80/0HL36PnPsyq+7uk1GK5tvCI2auEOFC3P88lwXsiFtk7XmyTl/glguY/abr9FslKyTlOTlJ9WTZRiM3iE5E2VayDaXC4i0DaXUA7B+x8P5grsObebexer6njodjF81kN4HMfqfHR5nc3mv1OXeZzD0HHYr36jx1LXU8/f3B5ncP45S49evWNdTor176vJ4Kt7jK5rqRfDKm5fRx1Nc+YZVwmvutHz8NS11OmrWNPmZXw2fSLl3W6bPQ4btKvQ7atbGSxIq/LsXDATWs/bOx89fo+fA4LtK10PqbaF6HFfpk+h0+PzstR8vOpom1g9u/S9jht07XQ7M+SVz7y4k2NGbQ062ibTRp9uXeXVVqZR65R1QuhYuPBnlZwNGeCbiVzaj1JQ4cCUokatTKPB8UdUZwsXDmRyxhqISiTaOmUCTiOVhqJYFwVaFaKlY0hhmgDRayZsgCgT0UxlIQKYitUUikZEMjJi4XXTGY6mcqY6kRcj2dSmOpHMpDxkRcn7r5CiUZFFIixc2dDxeCaZSJNXNrRkVjM54lImWo2zt6Gm12oo/hXTS9M5X0Z31+LzfC6iufdfdZ4sWVizn34cX+nVjz6n9vbjrtFZ8cLa37ZQ6ejn8Oogu0so8WJRGN8Mn1W881v3Hr/s0JfBbXL2mjfsMuiT9mjy0uwyiifTX7V75/T0Xop+gHpMc3Fe8kcGA7V6B66/Y9p+nW66Y/FdWvnkDnpo/ilL/ALY/qcuDYH6/uj2/4Wepgv4dPzkyVmouksb9q9IrArQrKmYV1U2uORGijFZrEJsRlGK0VAkwYK7QqBXQjsCoF1WVjSK7ORyqsdVdjsVKXMDlXF44Ee/6Vx83uNuIbg7jv4+nVchXITcDcHAfcDcTcgOQ+BTcByJ7hXIrgU3B3kWwbg9SX3jK1nNuDuD1TXbC9rqddOrafM8dTKRsx1I145UWPoqtYmsSKvbYuB89C9rqddGra6mGvDz6Y6y7bqE8nFdp+x3V6hTWGNKKkuAs6ufthqPAv03Y4raWj6K6nJwXafsdWPK59R4coYFwejdp8dDknXg6Jrrl3lFPBSFjjyYko4YpX25d5ehVqE+EvqWaUlmJ5algvVc4vgyLn9MNR0yiTawWhZGxdwSiT1hqINAaKuIrRXWVieDDNGwPqSmSGwbAJBDI2BlERcZIdI0YlFEm0uFSHiNGBWFTk8RTk/RLLIupDmbSIeKZ6Om8F8Quw4aSxL1n91f1PQp+zGpaXm3Uw7JuTObf5Piz910Y/E82vrNeFFMpFH01X2YpX8TUWyf8kEv7nVX9ntFHnXbP/usx/Y59fneL+nTn/p/nv38PlIplIo+uj4RooctJV/5NsotDp4/Dp9Mv/wBZjfzc/wBRvP8Ap+592PkY49SsUux9V5Fa5QpX/wCtB8qPpV/8aIv5ff6aT8Kz+3zMUVjE991r8tX/AMaElVH/AGqH/wCBP+o7/S5+PZ/bx1EKR6jph109T9m0K6KutEl/2zD+X/g/47P7eekNg7HTR/8Ayx94pi+RW/huh/5JoP5IPWuXAMHX+yWNZilJesWmSlTOPOLXuhzcossc7QjR0OuXoI65ehcsT1ztCtHT5TZlS30K9oTlcQqD9Dtjpm+hSOlx8XAV8kipmuCNTfQrDTt9Dqk6q+byQs1fSCSF7a19H8T7MqowWZNInZqIQ4RWTmstlJ8XkjJ5Lz4+/aL5P0e3UTk+ZzObbDIm0b5zIzurXiqQdxBSDuO7j65VyF3COQu4JDUcgORPcByK4SjkDcT3Ach8JTcDJPcDI+EruNuJ5NkOEpkO4lk2RcTVlMpG1o5shTFcor0atQ11O2nU9zxIzwXhdgy145WOsvdVkZoSytPoefVqMdTsrvUlhmNzcufWULqcnDdR2PYaUkQsqyXjfHNqPCtqx0OeUcHtXUdjitox0OnO+ufeXn4CngtOrDJuBp1zayMZtcmdVV+eEjjwNFtBZKw1l6GFJcBXEhVa4nVGUZrhzM7OMrlJoGCziDYHWdymkFRKqvsUhU20kst8hXUEx1FQKRr7Hu+H/ZrW6pKVkVRW+tnN+yPotD9nNBpcSsi75rrZy+hxeX87xY+Je3/h2eL/AKf5fJ885HxWk8P1Oqlt01E7H6xXD6nt6T7J6ieHqbYVL8sfvP8AQ+vTrrioxSSXJJYX0ElqEuRwb/P8u/8AGceh4/8Apniz/n8vM032a8Pow51yul62y4fRHpVU0aeO2qEK16QikSlqO5KV2epy6vk3/lXXnx+Px/4zjslOHv7iu9Llg4Xb3EdvcJ4zunc9Q/UR3v1OJ2iu0ueNF27Xe/UV3P1OJ2g8wr+Nlduzzu4HccbsB5ncf8bO7dbufqDzmcnmA3j9EXyV1+c/U3ndzk3g8wfozvlrs83IrmnzOXzAeYHom+V04hnOMPsMrbY/DdLHo+K/qcfmG80fp1P8vHctTL8ddc/bgxo36d/HXOHyyjz/ADQ+chfxnPO9OP7NP4Jxk/TPE08Q/wBOXzR5jnF80mNGyUPgsnH2kL+O/tX+ojps1El8MUjlttnLm2U/abPxeXP/ALo4f9BXdU/joku8JZ/uVJz+k3yd/tySyyckztf7LLlc4dpwaN+yqf8ADtqn7TRpNyfafmvPaFaO+ehtX+m37EZ6aa5wl9DSbzU3rjkieDrlTL0Ynky9GaTUTa+P3B3Edxtx6nH2iu4G4k5A3BwLbgORLcZyHwuqbgbie4GQ4Sm42Se4OR8LqmTZJpjZDibT5DknkKYk1TJkxMhyJNp8jKRPIUxcRXRCZ01W46nApFIzwRrPWWo9au/uWU1JHkwswdNdvcx1hz6y7JRTOeyrJSFmR+DJlsc+svNso7HNOnHQ9iVaZCdOehrnyMNZeTKtibGelOjsSdPY1m2GsuJJotXJoq6OwVQ/Qd1Gdx1SueVhnRCvc0kst8sdTt8H+z+r17U0vKo/3Jrn7LqfZ+HeE6Pw2KdcN9nWyfGXy9Dz/wAj8zHj+M/Nb+H8Lfk+b8R854b9mdTqcT1P7it9GvvP5dPmfT6HwvReHrNFS39bJcZfX9C9l6XI5rL+55Xk83l833fh6fi/F8fi+p8uqdyXI57NR3OWd5zytFnxN7XXO/uSld3OWVvcm7TaeNna6pW9xHb3OV2iuwuYRa6nb3FdhyuwG8r0Z2ul2dxXYc+8G8r0ZWuh2A8w595t4/Rla6N4N5zuYN4/VldOjebzDn3g3h6stadG8G8hvBvD1ZXTo3gcyG8DmP1Z3S/mA8wg5CuQ/VldujzDeYczkbeP1Z3yOnzGbzTl3gcx+hfy12K4ZXHDvN5gv4znmrv81MD8uXNL6HB5vcPmv1D+NX87uUUvgnKPtJobzNRH4b7P+RwK/HUZalrqL+Oqnmn7dctTql/+RP8AoI9Zq/8Aff8AxX6Ef2hPmK7IPqOeOfpX8t/b4lSDuI7g7j2uPvFNwNwmQZFwuqZNkTIMhwuqZNknkOQ4R8hyJkyYJtUTDkmmNkSbTpjJk0woSeqZMhUwpgm04RUMSm0UMmKgiRVIsrCZBDRZNjOx2wsLwsOCLKwkZ3LHWXfGWRuDOWEysZmdjLWTuCYvkp9CsXk9Twvwq7XNS+CnrNrn7eplvyTxztqJ4rq8jy6NDZqLFXTW5zfRH0/hf2bo02Ldbtts5qH4V+p6ml02n0NWyiKXq+r92C27ued5fyt+T4z8R1+L8bOfmrTtUVhcDltv7kLbu5y2W9zHHidPHRO7uc87e5zztJSs7nTnxlYvO0lKwhKwRzNZhFWcxHMk5iuZcyzqrngVzJOQu8r1Z2rOZt5HcDcP1ZWrbzbyLkDcP1Y6q2824juNuDjLVV3G3EtxshxlaruNuJ5NkOMrT7jZEybIcZWn3GyJkGQ4ytO5CtgyBj4ytZyBkDYrY5GVpnIDkI2BsrjO0zkDcJkGSuI9juQHMRsVsfC9lN4PMJNgbZXB7VV2MHm9yQB+sL2r5jcbcSUhsnfx+n9PuDuJ5NkCtU3GyJkORJ6bIUxMhyBWqZMmLk2RJtPkbIiYUJNp8jJiIZCTadBFQyJTaZDIVDISemQTIKRKeihkAZCKmiUiIh4ompsViy9Scmkk230QNHpbdVdGqiDnOXJI+18I8Gp8OirLcWaj16R9v1OP8j8jPin/ACJ4+uTwfwHCjdr13VX6/oe/KxQjtikklhJE52HNbaeTvWvLrum+cSfSltvc47bu4ltpyWWGuPGuRSy3uc87e5OdhGUzpzg+KSmTlMnKZOUzWZRVXMRzJuQrkXMsqo5gcie4G4r1ZVRyBuJ5NkfGVqm4G4nkKYcY6p9xsiZDkOMqfIMgMJjTZCgYCkJnRMFIOBM7ChCkHAus7CsA+020GVhAD7QND6ysTYGO0BxKlZWJsVlHEDiPrOxNoVlNoNpXUeqbBgrsN5Y+l61HBtpdVjKrsHtFTx2ubYbyzur08pNJJnT+w7eE51wfpKWGTfLI1z+PrT81TDkmmHJ6z9E6pkORMmyIunyHIiYcgnp8hyImFMSbT5CmKFMSbTpjJk0MhJ6omMmTQ6JTadDIRDImp6dDIRDIRdUQ6ETGTJpdMh0LEpFE2gUj0fCfDL/EbttMcQT+9Y+UTs8G+z9mrat1Wa6eeOsv0PsKKqtNVGqiChCPJJHnfkflzP8Atx9rzjpPD9Dp/DafLoWZP4pvnIrOYs5YOa208zl1e1tIe23ucdtottvc5bLDpx41SGssOadgs5kZzOnOFcNKZKUxJTElI1mUU7kI5COQNxpIzp3IVsXcByHxlo24GRMmyPjGnybImQhxlTZCgJDJCZUUMkZIZRFWdjJDJDRiUjAi1FymojKJVQHUCLpNwioDbCygMoE3SfRBQDsOhQD5ZPsi+NzbDbDq8s3lh7ovicmwDgdnlAdXYPdnfDXE4A2djt8l+hvJ7D/kZ3wVwuAPLO/yOwVp36D/AJIn/T1weX2Mqn6HpLTN9CsdDNrO3h6ivmkOfi2/08lUP0HVD9D0ZrS0/wAW+GfSL3P+hzWeI6evhRQ5v81jwvognk1r/GHfx85/ypa9HKbwot/IpKrT6f8AjWLd+SPF/wDo4b/ENTanFz2x/LBYRySnPHxYLnj3r7qbrx5+p16duuaW3TwVUfzc5P59DglNNttpt82zlkpP8TE2v1Ns+LMY68uq+KyHIiYUeu+86fIUJkORJ6fIciZCmJNp0FMVByJNp0xkTTGTEm04yFTGyTU9Mh0TTGQqnqiGQiHRNLpkPERDokunQyFR6fhvhV2rxOX7uj87XP2XUz3uZnaclv05tLRbqLVXTBym+iPrfBfAoVNW3YnNdfwx9vX3Orwvw6qqtRqhsq6v8U/dnrJJJJLCXQ8r8j8q6/25b5xz7MsRioxWEhZSwCU0jmstOLOetJBtsOS23uC2w5LLM9TpxhpINlhzzmLOZGczpzkxnMjKQs5E5SNplNM5COQjkK5GkjO0+4G4RsXJXGVqm424nk2R8ZWnyFMRDJCZU6CkaKKRiK1FjRRSMRowLQrMrpPqnGBVVlYVF4Ut9DLWx6OeNZWNTOuvTt9Dqq0bb4Ix15ZB/E86NLfQpGh+h6Nlen0yzqb6qv8Avkk/ocdnjPhdPCErLn/JDC+rM5vWv8Z0/wCKT7Bad+hSOmfocdn2kiv4Gjiu9k8/2OWz7Ra6XwOmtfy15/uXPF5r/SLMR7K0svQotFP8r+h8zZ4vr7Pi1dnyeP7EJaq6fx3WS95sufjeS/dRdYn9Prv2PHNpe7A6qY/FfUveaPjnPPN59zZXoh/6TX96Rd5/T66UtHHnq6P/AJEI7/D1z1dXyyz5VSDuH/pf/wBkXyT9Pppa3w1f/kZ9oMR+JeHR5O2XtA+c3G3Dn4uf3UXy39Pfl4xpI/BprZe8kiU/G3/p6auP/dJs8XcDcXPxsMtebb07PF9XL4bIwX8kEjlt1Ntv8W2c/wDuk2cu4G40z4cz6jDW9X7q28VyIuYrmaerKrOQHIjuM5FerOw7kDJNyF3D9UWPjMhyImE9J9x0+TJioKEVpkMhEMiU2nQRUESbTIZCIZCRaeI6JooiaXTIZCoZEl0yHQiHiiQdFqKrLrI11QlOcuUYrizr8N8I1GsxNryqfzyXP2XU+j01Gn0FezTQw38U3zl8zm8nnmfifNa48V049B4LXQlbrcTnzVa+Fe/qfQ6PSu3FlqxD8MfX/wBA0OjcmrtQu8YP/J6aPL83mur9uiZmfiCuHBLgCcsIEp4RzW2HNM9VINlvc47bDW2HJbYdOMLkGyzuc05gnMhOZ05yYzmSlMSciUpG8yVNKZOUhZSEkzSRnaZyBuEbF3FcZ2qNgyLk2R8ZU2RkKikUKs6MUVjEEIl4QItTwIQLwryUqqbOynTt9DDfkkHq566eR11advodun0bljgbWa/QeGfdvs33L/Sr4y+focuvLdXmfmqmGp0bljgUvlpNDHOsvhW/y5zJ/JcT57W/aPWahOGmxpq30h8T95foeQ25Nyk22+bby2aY/F8mvnd4Vsn0+l1P2lpr+7otM5fz2vC+iPK1PjWv1OVPUShF/hr+6v6Hn4MkdOPxvFj+mWtUzk28vi/UGTYNg3+GNbLMmDBgZ02TJihQcZ02Q5EMHE1TJtxPIci4iqbjZJ5NkOM6pkDkJkGQ4in3CuQuRWyuIsM2ByFbFbHxFhtxtxNs2SuIsO2LuFbBkOJsfHoZAQTtfYdFDIUKBNoodCoYlNpkFCoZCqbTIZChRJdOhkKhkSRkOjVVTtmoVwlOb5Ristn0Hh/2caSs8QnsXPyoPj830+Rl5PLnH2vOLr6eRo9Jfq7fL09bnLrjkvd9D6fw/wAE0+kSs1TV1q/D+GP6nZCVWmrVWnhGuC6RQilO6ahBOUnySOLyeXe/+I6seGT5q9lzm1GPHokj0NDoNmLb1mfSP5f/AGNoNFHTrfPErX16L2O6KODyeT+stf8AsKRpy2oEpJI57LO5hJ0SNZYclthrbTkssOnGFyNZYc1kzTmc85nTnKmnMjKYJzJOZvMpoykSlIEpE5SNJEWmchXIRyFci5Gdp2wZFyFD4zphkBIpCIqimhEvCItcDqqry+RlrSeNVW2dtNDfQfTafOOB6+k0beOBx+XzSKmXNptI3jgdd09L4dSrtZYoL8MVxlL2RweLeP0aDdRoVG7ULg584Qf+WfLW236u53aiyVlkucpMjx+Dyeb/AHa+IPiPX8S+0ep1SdWjT01HL7r+/L3fT5Hjxg2Wrob6HTHTNLLWF3O3GfH4pzMRflxqtlFWdDVEPjvqj7zQVbo+X7XR/wDIh3aLEPLN5Z1xeml8OppftYiq027jFqS7PJP8nPtFjz/LM6z0HppLoJKhroH8kRcvPdYHE7ZVdhHX2Km2Ny43EGDqlWI4FTTOxAw7iK0V1lSmNgA0UcgyYAIotgyADGmmyLkGQZHxPBbBkDYGxpsZgbM2K2VwuM2DIGwZGn1fKIZAQTqfTdEKAFCK0yGQqGRKeihkKgioMhkNp6LdRZ5dFc7J+kVk97Q/ZubxLW2qtfkhxf15Iy35M4+6rONa+nh1QlZNQrjKUnyUVls97w/7O3WYnrZeTD8i4yf6Ht6anS6GG3TVRh6y5t+7DO/PU5N/ka18Z+HRjwSfammp02ght0tSh6y5yfuxbb2+pzSsbOvQeH2apqc8wq9er9jnsmf92q6ZJC6am3VWbK17t8ke9o9JXpo4jxk+cnzZSimFMFCqKjFdEXXA4/L5br4n0L8skaU8IWc0kc1tncymeiQ1tnc5LbAW2nJZZ3N8YXIayw5rJgsn3OeczpzgxnMhOYJyIzkb5yVrSmTlIWUibkayItPKQjkK5CNmkiLTtgyLkKGztMh4oWKKwiTaimjEtXAFcDrpqyZa1wcNTVk9HS6Zya4B0mmcmuB7EIUaPTS1Gqmq6oLLkzh83m58Q+Np9PCquVt0owrgsylJ4SR87419oZ6lS0vh26vT8pWcpWfojj8e8bn4hL70vI0UX9yt85P1fq+3Q+eu8Rlhx0y2L8z+J/ob/j/h2338k+f1+k61I9J+Tp4qWpsjBdE+b+Rz2eM118NNQ5P803hfQ8eTcm5SbcnzbfFgPSnhn9sbuu63xfXWcrvLXpWsHFZbZa82WTm/5pNimwa5xmfUZXVLhei+geHog4Ay2dpcL0X0DCyUHmEpRf8AK8GYrDnUWu6nxjxCjHl6y7HpKW5f1PQ0/wBq9XDCvqpuXttf9D59gZlrwePX3C97H2um+03ht+FqK7dO/XG6P1XH+h6lH7LrI7tHfXcv5JJtfLmfmjZozlCanCTjJcpReGvmc+/wc/8AkvC/l/b9Js0so9DnlU10PmND9qfEdLiNti1Na/Dcsv8A5cz39F9pvDNZiOo3aWx/n4x/5L/Jzb8Pm8f3Oz/g/bOjyrJygeu9NGyCsplGcHylF5T+Zy26dx5ojPllRrDzZQwI1g7Z19iMqzaaYXLmaBgrKDEaLlZ2EYBmhWNPCsAWAouAxQsVjhcZithFZRcBgCxR8Lj5kw202Dpe+CCgxhKTxGLk/RLJ3afwrV3Y/d7F6zeCNak+xJb9OJDxTbwufoe9p/Aao4eoulL+WPBHqaejTaVYophB+qXH6mOvPJ9fLWeG37fO6XwbW6nDVflwf4rOH9OZ7Wk+z+kpxLVTlfL0X3Y/qdruFduTm15N6/4bZ8OY665VUQ2UwjXBfhisISV7ZyubZstmcw3kWdjYIqdklGCcpPkkW0eht1OGlth+Z/49T3dJo6tMsVx+8+cnzZl5PLnHxPtTk0HhahizVYlLpDovc9iKBGI+Ujh3u7vaRlhCzswTsswc9lpMz1Uh7Le5y2WiWWHNZYb4wqQ1lhzTsFnYc85nTnBmnPJKUxJTJymbTJWjORGUjSkSlM1kRaMpE3IEpE3I0kRaZs2RMjIaKZDxQsUWhEm1FGETorgLXA7Ka84MtaHDU1cj1NJptzXAnpNO5NcD3KKqtNRK6+cYVQjulKXBJHB5vNw+NGNOi00tRqZKFUFlt/2Xqz4X7R/aGev1GEsVwf7urPCPeXqyP2n+0tvi1/l6bNelreILq+77ngxR2fifh3P/AInk+/8A4Z63+j2WTtlusk5PuKMkFRPSYWlSNgooh2h1nUtodpVQDsDqajtBsOhQDsD2TXK4gcDpccCSSQeyK5nERotNx9SUpIuVnU5IRoMrETdiKZVmxdwHNCOQ0Wu3QeJ6zw+e7R6idXqk/uv3XI+p8O+2ldmK/FdPt6edSuHzj+h8RuBuMPL+N4/J9z5OeTWfp+tUfsuvq83Q313Q9YvOPddCNumlHmj8w02rv0tyu0106rFylCWGfV+F/bexYr8VoV0f92tJS+a5P+hweT8Ty+P5x8z/AN1zy519/D2bKsEZwPU0l+g8Ur36DUQs9Y8pR91zJ36WUehjnyfPKWsfp5MoiNHbZS/QhOvBvNdZWOZoUtKJNxNJUWJsVjtCsuERisZoVlEDYoRRk4KtC38TXyOynw2rg3DPudUYwjyWRt5Ot2/T6eeOHqqqqWIxS9lgr5uOCOfeZSMrO/bWSRfzDbyKyOhcUfcZZHqpnZJRhFyfokenpfCuUtQ//GP6me/JnP2qR59FFl09tcXJ/wBj2tH4XXXiV2Jy9Oi/U7KaY1xUa4qK9EXjHBx+Tz3XxFcGEeGOhWKSETSBKxI5fs+KuSRGdpKdpzztKzjpyK2WnPZZ3JTtITtN84Uedhz2WCzs7kJz7nRnANOZCcwSmSlM2mStGUyUpCykSlI1kRaeUicpCuQkpFyItM5C5FyFD4mmRSKEiisIiqTwidFcRa4HVVXky1Rw9NeT0dLRlrgT01OWuB7mg0uWuBxeby8hraLTKMd0sJJZbfJI+E+1/wBpH4rc9HopNaGt81/rS9X29Pqeh9uPtAsT8I0E/urhqbIvm/yLt6/Q+MjE3/B/F7/43k/9P/tlvX9DFFFEMYlYwPStYWkjEooFIwHUSbpCSgNtKKIdoukmohwGUoxXE5btWlwTCS1F+HQ3GPNkbL4rkcNmolLkRbb4t5LmP2i6dNmr9CEr5y5cCZmy5IyuglKT5yYjWebYzYrY+s7SuINozYNw+s7Q2iuIXIG4fU0HEXaNuBuH1NK0wZaHyKHU2HpvspsjZVOUJx5Si8NfM+o8K+2uqpSr8RgtVXy3/DNf4Z8kwGXk8Pj8k/3QprWfp+r6DxHwzxZY0moj5j/0p/dl9OvyKXaJrOEfksbJRaabTXJ+h9D4X9rvEdGowtsWpqX4buLXtLn/AHOHf4W8/PjvWs8ub/lH1duna6HNKtroX0H2m8K8QSjdL9mtf4beXyly/selPSQsipVtNPk0+DMPfWLzc4r1l+ngyhgnKJ69uikuhyT0zT5GufJKzua4GhJI7JUtdCcqn6Gs1EccjQuDplWxPLfoXNQuJ7shRoxKwrb5IVr6zhYopGB1UaG2eG1tXqz0KNBVHjLM335GG/LmKmXmU6ey14rg2elpvC0sO6Wf5Y/qd9cElhJJeiLxjg5d+fV+lzJKaYVx2wiorsi8YmWEbekc1tquKLCC54IOwnO3uL1tPi07SMrSM7e5CVvc0zg+OidnchOwjKzuRnYbZwas59yEpiSmSlM1zkGnMjKYs5kpSNZlNppTJTkLKZKUjWZTaaUibkCUibkXIi0zkK2DJkUgyHihYotCIrSNCJ0QgCuB01QMdaA1Vnfp6stCU19j1NHp9zXA5fL5OQ19DpstcDn+1vja8G0i0mlkv226PNf6UfX3fT6noeI66jwTw2eruScl92uvrOXRfqflur1N2u1Vmp1M3O22W6T/AP8AdDL8Twf6jfvr/Gf+6N64kll5fEtCAK4HRCB7VrmtCEC0YDRiOkZWoKohSHURLrIUrMnx9BFRwkuJy36uMMqPE5tRq5WPC4I5JSzzNM4/bLW1Lb52PmRbA2I5GrK6M2K5COYjmDK6O5CuRNyA5DRdKOQrkT3CuQ0XSjkDcTyDII9lHIG4nk2QLp9wNwmTZGXT7jbhMgyBKZBkTJmwBmxTZAMcUjY49Tv8P8Z1mhlnTaida6xzmL+XI8wxNzNTlhfX0+50P20k0o63TqX89Tw/oz2tN434ZrMKF8Iyf4bPuv8Aqfl0ZNFI2vqc2/wvHfnPwueTU+36w6qprKxh9Sc9JB8j830viWq0z/caiyHZS4fQ9fT/AGp1sMK3y7V3WH/Qw1+J5M/VVPJm/b6uWjRN6PieRT9q6ZfxqJx7xaZ1x+0Xh8ll2yXZwZn/AB+afcHcuqnQQXxyb9jtqqhD4IJGjwKJox1q37fWzJ4xKRRNTN5hlYrjoTSG8xHJ5gHYT6nx1O0SVpzOwSVg5gOiVpOVvc55WE3YXMGvKwjKZOVhOUzSZCkpkpTJymTlM0mSUlMjKYspkpSNZkrTymSlMWUycpmkyi0ZTJuQHIRyLkRaLkDIuTIfE9MPFCxRaEeIqDQidFcAVwOqqvJlrQ4aqB11V5waqo7tPTnHA5d7NTTU5xwPb0lUKa5W2yUIQTlKT5JLqc+i0/FPB859uvGcf/SNJP7qw9TJdX0h/lnF668/kmMp1rkeH9p/GZ+N+IOcMx01WY0Qfp+Z92ebXA1cMnTXA93Gc+PExn6jl1rrV14LxiaESsYk2s7QUSkYDKMYLdN4S9Tz9brd2YV8I/3JndfSbrimq1kKsxr4y9TyrbZTbcmLOTfFk5SN85kY60zYkpCykTlIpjrRnIRyElIVspldGchGxWxWwZ3RnIDkI2DIIujZA2Aw09HIMgMA6OQGAMCAwcCDGZkg4GRQh2h2gOlSNgdRDsAup4NgptNsGPYmDFNoNoDoIbIMGwMDuYVJ+ouB4U2TWYVykvVRbDsD9OUw+YcymHeeJ6vtXT5ht5zbzeYL1N0OYHM53MV2D9Q6HYTlYRcxHMcyOrOYjmScxHMuZLqspiSmRcxJTLmR1SUyUpiSmTlM0mS6eUycpiSmTlMuRNp5SEchHIVyKkRafcBsTIyK4kR4oEVktCJNpDCJ0VwNXWdVdZlrRtVWdtNYtVZ30VHNvZmoqzg9LS05a4EqK+SPQ306HS2anUy21Vx3Sf8Ahdzg8u/6hWuTx/xWPgnh26tp6u3MaYvp6yfZf3PzXErJuU25Sk8tvm36nb4v4hd4tr7NVdwzwhDPCEeiI1wPU/F8H8OO3/K/bm3vrVwOmEDQgdFdeTbWmFpIQLScKYbrGNZKGnr3T59EeNq9TK6TbfDoicy6RrXDazWSteFwj0RwTkGciM5HRJxjdNKRGUjSkTbKZa00mI2ZgY2OtFbFYzFaGyuisDGwbA0XRAYH2mwCfYmDYH2h2gOpYDgptNtAeyeDYKbQqIy9k8GwVURlAB7IqIdpZVjKAJu0VAdQKqAyiCbtHYHYVwHAJ9kdgdqKYNgB7JbQOJZoVoD9kdptpXad3hfhVuvs4fcpi/v2tcF2Xqxa1MztaY7q8iHhfhtviF+yH3a48bLGuEV+vY+upnXoqo0aVbK4/Vv1fcRunS0R0+ljtrj9W/V+rOOVuXzOPWr5b2/T0vF4545/y9NTDuObf3Nv7mPq+mdDmbec+828PUdWc+4HMg5iuY/UlnMVzIuYjmVMjq7mI5kHMVzKmS6rKwm5kpTJuZcyXVXMRzJuQrkXMp6o5CNibgZK4m02TCjxWQLrJFIxDCJeECbSCuGTqrr5GqrOqusx1owrrOuqsNVZ2VVdjm3swpqO+mGBa68I7dNS5NM4/Jsur6Shtp4Pj/tb4yvENQtJpZ50lMua/wBSXr7Loer9rfGP2Sl+G6SWLrF++mvwRf4fd/2PjoQN/wAPwdv8u/8A0/8Ath5N/wBBXWdNcDV1nVXWd+tOW0K6+xS2yGmr3S59F6jW2Q01e+fF9F6ni6nUStm5SfEnObu/8I1vgarUStm5SfyOOcw2SOecjok4wumnIlKRpSEbLjLWgbFfEIUhsdaIbBTabaDHWksA2ltptg+srpHabaX2B2h1F0hsDsLbA7A6n3Q2G2HRsNtDo90NgVAttCoh0vdDYFQL7DbQ6XsjsColtptodL2S2hwV2m2h0dSwHBTaHaHS6ltNtK4NgfT6lg20rtCodg6fUcG2NnZRpbL7FXVCU5vkoo97R+FUaJKzV7brlxUOcI+/q/6GXk80x/3b+Lw68l+Pp5nhngkr4q/Vt1afml+Kft6LuetddCuuNVEVCuKxGMeSNqtVKxtt5OC2zJz/AO7d7p6WMY8U5Gttz1Odz48wTkSbNpCu3p7zbzn3m3mfq+m6u5g8wg5iuYeo66HYK7CDmK5lTJdXdncRz7kXMVyH6l1VzFcyLkK5FTJdVcxXInk2SuJ6fcDIoQLohRlEpGArSCMSsIDQrOiusi6BIVnVVWNXUdVVfYx1swqq7HVXUNXX2Oqqrsc29gKqux11wSNCGEXrg5NLBzb2Vp6KnJm8a8Th4NoswxLVWLFUX0/mfZFtVqaPCtFLU6jj0hBPjOXoj4PWam/xDVz1OplunN/JLol2J8Hh/m12/wCMZeTfHO3O2yVlknOcnmUm8tv1LV1hhWdNdfY9W2SOPWutVX2LWThpqt8/kvVjNwoqdlnJcl1Z4us1MrrHKT9l6EZl3Wet8JqtRK6blJ8f7HHOYbJHPOR1Scc9oTkRkwyYnMtF0AUgpDxiDHWiKIyiVUBlAOsdaSUA7CygMqxdY2obAqB0KsKrDrO1z7DeWdXlh8oXslyqHYPl9jqVYfLD2JyeWHyzq8t+gfKD2Ljk8s2w6/KM6g9hxybDbDr8oPlB7Djj2B2HX5PY3k9g9h61ybDbDs8g3kB7H61x7DbGdnkpBjTl/dTfsg9jma41Wwqo9GGhunyhj3O+nwNpKWqt8uPpji/kRrzZz91pjw619R4KrXpxPU0fg1liVmql5FXo19+XsunzPVrr0uj/APtqlv8A9yfGX/ohfe3lt5ZjfLrX+Pw7fH+LnPztRTp0tbq0sFCL5vm5e7OK69vqTttbOeUh5xxvfJJOQZzyRlI0mIzWRldlYjHYjLR7Kbzb+5DcbcP1fV9XcwOZHcDcHB7KuYrkT3AyPheym4DkTyYOJ9jNmyAKQF1kNgyRRIXS6VIZRHjEtCBNo6nGBeFY8K+x011Gd0addZ011FK6ux01VGOtmSuo6qqh66jqhWc2tjpK6johHBksFK4uTMNaK00IOT4HZKdGh00tTqpba4/WT6JdzJU6TTy1GpkoVw4tv+y9WfIeM+J2+KahSacKYcK68/CvV9zPx+O+bXJ9Mt7mYj4r4hd4pq3dd92K4V1rlCPp79znhAMIHRXA9SSYz65+nHrfaFdfE6MwprdlnCK/qFbKoOdjxFczydbqpXz9Ir4Y+gpLustb4TW6qV88y4JfDH0OCyY9kzlskdWZJ8Oe66WciM5BlITmaRF0HMKQVHJWEAZa0WMCsYFIQKRgTax1pOMCigVjWUjAm6ZWoqAygdCrGVZPslzqsbyzpVYyr7C9k8cyr7BVZ1KsZVi9hxyqvsHy+x1KrsOqhew9XGq+wVV2OxVDqrsL3VMOHyg+V2O3yh46eUvhi2L3OeNweT2N5XY9NaOX4ml/UdaWtc8sX8sXPFXleUGNEpfDFv5HrRpjH4YL6DqpvoT/ACq/jeUtJN80l7sZaJZ+9J/JHsVaOdnKPDqUcNNTzfmS9IcvqRfP88jTPh68qrQRbW2vc+/E61pIU/xpqH8keLK2XzksQxXH0hw+rOac4x5sn23ptnxZn2r56r4UQUP5nxZzW28W5SyyVl7fLgc05tmmfGq7k+j23ehzTsbNKRKTNs54y15OllInJjMRmkZ3QMRj4BgpPsQGCmDbR9T7OHcbcSTGyacfW+x8myKYRexsmBgZIC6GBkhoxHURWjpVEZRyOo5KRgTaE1ArGBSMC0KyLoJQrOiuspXWdNdRlrZpwqOiuorXV2OmursYa2addR011lIV4KJJGGt9PrRgkOKnktVU5Mxt59ptautzZ3Yp0enlqdVJQrj16t+iXVgsnR4dp/P1UsL8MVzm/RHyniniN/iV2+37tceFda5RX69ycePXmvx9M9+SZbxfxS3xO5OS2Uwf7utPl3fqzjjEMYloQPSznOM+uXDrdtCEC+IVQc5vEV1C9lUHOx4S/qeXq9VK6XHhFfDH0FJdVlrfA1mqldL0gvhj6HBZMayZy2TydWc8jC66WyZCbyGTEfE0jO6LzCo5CkVhEEXQQgXhAMIHRCBNrK0kay0aykIFowM7pnalGspGstGHYrGBF0SCgOqy8ax1WRdFxBVj+WXUB1WTdHxzqsZVnSqx41k3aphzKobyztr0snxa2r1ZaNNcOm5+rIvlka58TghRKfwxZeOkS+OXyR0ybYuGyLu1pMSJeVXH4YrPqzPLKqGSkKc9Cbo+fpy7GykaG+h6FGjlY+ERrLdPpliCV1nb4V8+vyIvl+eRU8dvzXLVopSWcYiucnwSNKzT08K150vXlFf5ZPUaiy9/vJZS5RXBL2RzTkOZ1r/JXMz6Uvusu4Tl938q4JfI55TUVwFnJshNm+cSFdtZa2c85ZGkycmbZjLW05MlJjyEkaRldJsRoo0K0Wm6TaBgpg20fU9S2m2lVEbaHS6htDtK7Q7Q6XXhJBwOojKBva+r6TAyRRQGVYrR1NRGUCyrKRrJuh1KMB1AtGsrGoi6NGFZaFReFJaFPYzuzRhV2OiFReulnRXT2MtbUhXT2OiukvCrCKqKRhrZpwqwXjFIGcAzkzttLp28cgLLNGDkzt0uklNrgZ61Ml3qenoc2uB06zV6fwqlSt+/dJZhUnxfd+iOfxLxWrw9OnS7bNTyb5xr/V9j5q2dl1krLZuc5PMpSfFi8fi15fnXxP8A5Y+TzTPxD63V36693aiW6XJJcFFeiRKMRlHJWEDvnMzkcWt2lhDiVlKFEN9jwui6sFtkNPDMuMnyj6nl33Ttm5TfHouiDObplrfB1WoldLMuCXJLocVkxrJnLZM6c559MLrpbJnPKWRpvJNmkiLoOYUgpFIxGi6CEcnRCBq6zprrItRaFdfY6IVhhWdEIGV0ztJCstCspCsrGszuiJGvsUjArGBSMDO6ORJQHUCqgPGBF0uZSjWPGs6K6ZSfBHTCmNfHmzPXk41z4+uWvTOXF8F3LxrhX8Ky/VlJSEZldW/bXkyWTyK0UwMoZDvB9oqHEpGrJeFLfQ7aNLwcpYUVxbfJEa8kis4tcdWmbfI6Jwo0ize8y6Vx5v8AQF+ujWtmk59bGv7fqebOTbbbbb4tvqTJrf38Rf8AtyrqtZZetvCFf5I8vn6nJKRpSJtnRjMk+GetFlIlJ5HkSkbRndFkyMirJSRcZ3SUici0kI4mkrO1BoDiX2i7CuotQ2g2nQ4A2D6nqG0OwtsDtD2LqCgHYWcTbQ6XUdpthbaDAdLrw41jqs6Y1FY1G10+r65FWUjWzrjSUjT2Iuz65Y1MpGnsdkaSsKkZ3ZuSFPYvCnsdMakVjBIzu1IQpLwpRRJDJoyuqfRjBIdJITcbcRR1XcByEQ8INsV5C9hWWXqpcuhXT6Zya4HXqLdN4bWpah5sazGqPxP9F3MdeT55Psd/utRpo1wdl0lCEVmUpPCR5fifjbnF0aDNdfJ2cpS9vRf1OLxHxG/XzXmPbWn92uPJfq+5x4NfH+P8+3k//jl8nn/rJcDRiNGJaEDqtcl10sIC33xoW1Yc/T09xNRqlBOFL49ZfoefOfcecd+ay15OfQ22OTcpNtvqctkw2TOacjokY3QWTISlkMnkTBpIi6AyQyiUjEfUXRIxLwgGEC9dZFqbpqoHVXDsaus6a4GWtJtCEDohAMIF4QMboixgVjAeMCsYGV0uROMCkYFI1l4VZMrppnHUY1nRXR1lyLQrUPcZsxu7fp05xJ9leIrCWEJJhfE2BQ7SYyZRKqJSFeWF0UnUoV5OmqjPQtRp22uBe+2vRxw0pWtcI+ndmGvJ28jbPj/ulcKtPX5lzwuiXOXsedq9XPUcPhrXKC5fP1EvundNzsllshJmmPH/AHftOt/1CyZKTHYkjojG6TkJIdis0jO6TYjRRoVouM7pJoRxLNAcSpWdqDiBxLOIHEfU9R2g2ltpto+otQ2m2l9oNodJHaDaW2gcR9K1LabaUwDA+p6ntNtHwDA+l15sWWiySRWKNa+r9lIspGRHA8SLD9nRGSHUsEIjozsP2XUxlMiuJSKJsP2UUgpgjHJWFbZFHsCRSMW2VrobO7T6NyxwMdbkOfLkqocnyPQo0qjFzsajCKy5SeEhNVrNJoMwf725f6cHy930PD1uuv1kv3ssQT+7XHhFEZzvy/XxE78ucPU1njUKk6/D1x63SX/9V/lnhzlKycp2ScpSeXJvLYBkjq8fiz4/px+TzXX2XaPGA8YAtuhSsfFL0L7/AFGF0L21x3TeEcWo1TszGP3Yf1fuJdbKyW6b9uxzTmaZx/dY68gzmc9lgJzIzkbSMLsJyJSYWwYLkRdkCkMojqI0+5YxKwiNGBaECbU3QQgdFcA1wOiEDLWi9mrgdNcAVwOmuBjrQ60IFoRDCBeMDDWmmYEYlYwGhA6a6vUx1t0Yx1OurJeMVFYQ2MIVsxt66JJlpMR8Q9TJAXehgaMRoxyWrryK6VJ0sK8nXTQ30KaehyawhdbrFSnTp397lKa6dkYXV1eRvMzM7W1WqjpU66sO3q+kf/Z5E5OTcpNtvi2wyZORv4/HMsfJ5LSyYjCxWbyMLSsVjMVlRFpGBoZgZUZWptAaHA0Ui0jQriUaNgfUWpOINpXAMD6m1PaDaVwDAdT1NxA4lGgYH0upuINpVoXA5U9TcQOJRgwUm1JoyiUwYGV2/9k=', filter: 'none' },
];

const COLOR_SCHEMES = [
  { id: 'sky', name: 'Небо', light: 'linear-gradient(135deg,#e0f2fe 0%,#bae6fd 50%,#7dd3fc 100%)', dark: 'linear-gradient(135deg,#0c4a6e 0%,#0369a1 50%,#0284c7 100%)' },
  { id: 'sunset', name: 'Закат', light: 'linear-gradient(135deg,#fef3c7 0%,#fde68a 40%,#fca5a5 100%)', dark: 'linear-gradient(135deg,#7c2d12 0%,#c2410c 50%,#ea580c 100%)' },
  { id: 'mint', name: 'Мята', light: 'linear-gradient(135deg,#d1fae5 0%,#a7f3d0 50%,#6ee7b7 100%)', dark: 'linear-gradient(135deg,#064e3b 0%,#047857 50%,#059669 100%)' },
  { id: 'lavender', name: 'Лаванда', light: 'linear-gradient(135deg,#ede9fe 0%,#ddd6fe 50%,#c4b5fd 100%)', dark: 'linear-gradient(135deg,#4c1d95 0%,#6d28d9 50%,#7c3aed 100%)' },
  { id: 'rose', name: 'Роза', light: 'linear-gradient(135deg,#fce7f3 0%,#fbcfe8 50%,#f9a8d4 100%)', dark: 'linear-gradient(135deg,#831843 0%,#be185d 50%,#db2777 100%)' },
  { id: 'ocean', name: 'Океан', light: 'linear-gradient(135deg,#ccfbf1 0%,#99f6e4 50%,#5eead4 100%)', dark: 'linear-gradient(135deg,#134e4a 0%,#0f766e 50%,#0d9488 100%)' },
  { id: 'forest', name: 'Лес', light: 'linear-gradient(135deg,#ecfccb 0%,#d9f99d 50%,#bef264 100%)', dark: 'linear-gradient(135deg,#365314 0%,#4d7c0f 50%,#65a30d 100%)' },
  { id: 'gold', name: 'Золото', light: 'linear-gradient(135deg,#fef9c3 0%,#fef08a 50%,#fde047 100%)', dark: 'linear-gradient(135deg,#713f12 0%,#a16207 50%,#ca8a04 100%)' },
  { id: 'graphite', name: 'Графит', light: 'linear-gradient(135deg,#f1f5f9 0%,#e2e8f0 50%,#cbd5e1 100%)', dark: 'linear-gradient(135deg,#1e293b 0%,#334155 50%,#475569 100%)' },
];

function applyColorScheme() {
  const hasWp = !!(state.wallpaper);
  const isDark = state.theme === 'dark';
  document.body.classList.remove('has-colorscheme');
  const layer = document.getElementById('wallpaper-layer');
  const img = document.getElementById('wallpaper-img');
  if (hasWp || !state.colorScheme) {
    document.body.style.background = '';
    document.documentElement.style.background = '';
    return;
  }
  const scheme = COLOR_SCHEMES.find(s => s.id === state.colorScheme);
  if (!scheme) return;
  document.body.classList.add('has-colorscheme');
  const bg = isDark ? scheme.dark : scheme.light;
  // Apply gradient on the fixed wallpaper layer so it covers all screens
  if (layer && img) {
    layer.classList.remove('hidden');
    img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;background:' + bg + ';pointer-events:none;';
    document.body.style.backgroundColor = 'transparent';
    document.documentElement.style.backgroundColor = 'transparent';
  } else {
    document.body.style.background = bg;
    document.documentElement.style.background = bg;
  }
  try { syncHomeHeaderColors(); } catch (e) {}
}

function renderColorSchemes() {
  const grid = document.getElementById('color-schemes-grid');
  if (!grid) return;
  const isDark = state.theme === 'dark';
  grid.innerHTML = COLOR_SCHEMES.map(function(s) {
    const on = state.colorScheme === s.id;
    const bg = isDark ? s.dark : s.light;
    return '<button type="button" data-color-scheme="' + s.id + '" class="relative h-14 rounded-xl overflow-hidden border-2 ' +
      (on ? 'border-sky-400' : 'border-black/10') + '" style="background:' + bg + '">' +
      (on ? '<span class="absolute top-1 right-1 w-5 h-5 rounded-full bg-white/90 text-sky-600 text-xs flex items-center justify-center font-bold">✓</span>' : '') +
      '<span class="absolute bottom-1 left-0 right-0 text-center text-[10px] font-semibold" style="color:' + (isDark ? '#fff' : '#1e293b') + '">' + s.name + '</span>' +
    '</button>';
  }).join('');
}

function setColorScheme(id) {
  state.colorScheme = id || null;
  saveData();
  applyColorScheme();
  renderColorSchemes();
  syncColorSchemeToggle();
}

function syncColorSchemeToggle() {
  const btn = document.getElementById('toggle-colorscheme');
  const grid = document.getElementById('color-schemes-grid');
  const on = !!(state.colorScheme);
  if (btn) {
    btn.className = 'w-12 h-7 rounded-full relative transition-colors ' + (on ? 'bg-primary-600' : 'bg-slate-600');
    const dot = btn.querySelector('span');
    if (dot) dot.style.transform = on ? 'translateX(20px)' : 'translateX(0)';
  }
  if (grid) grid.classList.toggle('hidden', !on);
}
window.syncColorSchemeToggle = syncColorSchemeToggle;


function syncOpacitySliderLock() {
  var range = document.getElementById('opacity-range');
  var hasWp = !!(state.wallpaper);
  if (range) {
    range.disabled = !hasWp;
    range.style.opacity = hasWp ? '1' : '0.4';
    range.style.pointerEvents = hasWp ? '' : 'none';
  }
  var label = document.getElementById('opacity-value');
  if (label && !hasWp) label.textContent = '100%';
}

function applyCardOpacity(skipRange) {
  let v = Number(state.cardOpacity);
  if (!Number.isFinite(v)) v = 0.55;
  v = Math.min(1, Math.max(0, v));
  state.cardOpacity = v;
  try { localStorage.setItem('fino-card-opacity', String(v)); } catch (e) {}
  const pct = Math.round(v * 100);
  document.documentElement.style.setProperty('--card-opacity-pct', pct + '%');
  document.documentElement.style.setProperty('--card-opacity', String(v));
  const blur = v >= 0.55 ? 0 : Math.round(8 + (1 - v) * 6);
  const sat = Math.round(130 + (1 - v) * 20);
  document.documentElement.style.setProperty('--glass-blur', blur + 'px');
  document.documentElement.style.setProperty('--glass-sat', sat + '%');
  const solid = v >= 0.55;
  document.body.classList.toggle('cards-solid', solid);
  document.body.classList.toggle('cards-glass', !solid);
  if (!skipRange) {
    const range = document.getElementById('opacity-range');
    if (range) range.value = String(pct);
  }
  const label = document.getElementById('opacity-value');
  if (label) label.textContent = pct + '%';
}


function lockWallpaperViewport() {
  const layer = document.getElementById('wallpaper-layer');
  if (!layer) return;
  // Tall enough that mobile browser chrome show/hide does not resize visible area
  const h = Math.max(
    window.innerHeight || 0,
    document.documentElement.clientHeight || 0,
    (window.screen && window.screen.height) || 0
  );
  const w = Math.max(window.innerWidth || 0, document.documentElement.clientWidth || 0);
  // +120px buffer against address-bar collapse/expand
  layer.style.width = w + 'px';
  layer.style.height = (h + 120) + 'px';
  layer.style.top = '0px';
  layer.style.left = '0px';
  layer.style.right = 'auto';
  layer.style.bottom = 'auto';
  layer.style.position = 'fixed';
  layer.style.transform = 'translateZ(0)';
}

function applyWallpaper() {
  lockWallpaperViewport();
  const layer = document.getElementById('wallpaper-layer');
  const img = document.getElementById('wallpaper-img');
  if (!layer || !img) return;
  const preset = BG_PRESETS.find(p => p.id === state.wallpaper);
  const pattern = document.getElementById('wallpaper-pattern');
  if (pattern) { pattern.style.opacity = '0'; pattern.style.backgroundImage = ''; }

  // Android: opaque body bg hides z-index:-1 layers — keep layer at 0, body transparent when on
  layer.style.zIndex = '0';
  layer.style.pointerEvents = 'none';

  if (preset) {
    layer.classList.remove('hidden');
    document.body.classList.add('has-wallpaper');
    document.body.style.backgroundColor = 'transparent';
    const src = preset.url || WALLPAPER_BASE;
    img.style.cssText = [
      'position:absolute',
      'inset:0',
      'width:100%',
      'height:100%',
      'background-image:url(' + src + ')',
      'background-size:cover',
      'background-position:center',
      'background-repeat:no-repeat',
      'filter:' + (preset.filter || 'none'),
      'pointer-events:none'
    ].join(';');
  } else if (state.wallpaper && String(state.wallpaper).startsWith('data:')) {
    layer.classList.remove('hidden');
    document.body.classList.add('has-wallpaper');
    document.body.style.backgroundColor = 'transparent';
    img.style.cssText = [
      'position:absolute',
      'inset:0',
      'width:100%',
      'height:100%',
      'background-image:url(' + state.wallpaper + ')',
      'background-size:cover',
      'background-position:center',
      'background-repeat:no-repeat',
      'filter:blur(' + (state.wallpaperBlur || 0) + 'px)',
      'transform:' + ((state.wallpaperBlur > 0) ? 'scale(1.08)' : 'none'),
      'pointer-events:none'
    ].join(';');
  } else {
    layer.classList.add('hidden');
    document.body.classList.remove('has-wallpaper');
    document.body.classList.remove('light-wallpaper');
    img.style.cssText = 'position:absolute;inset:0;background-image:none;';
    // Restore theme background or color scheme
    const isDark = state.theme === 'dark';
    if (state.colorScheme) {
      applyColorScheme();
    } else {
      document.body.style.backgroundColor = isDark ? '#0f172a' : '#f1f5f9';
      document.documentElement.style.backgroundColor = isDark ? '#0f172a' : '#f1f5f9';
    }
    // Update bottom fill
    const fill = document.getElementById('ios-bottom-fill');
    if (fill) fill.style.background = isDark ? '#0f172a' : '#f1f5f9';
  }
  try { renderBgPresets(); } catch (e) {}
  try { syncHomeHeaderColors(); } catch (e) {}
  try { applyTheme(); } catch (e) {}
}

function renderBgPresets() {
  const grid = document.getElementById('bg-presets-grid');
  if (!grid) return;
  grid.innerHTML = BG_PRESETS.map(function(p) {
    const on = state.wallpaper === p.id;
    const src = p.url || WALLPAPER_BASE;
    return '<button type="button" data-bg-preset="' + p.id + '" class="relative h-28 rounded-2xl overflow-hidden border-2 ' +
      (on ? 'border-sky-400' : 'border-black/10') + '">' +
      '<div class="absolute inset-0" style="background-image:url(' + src + ');background-size:cover;background-position:center;filter:' + (p.filter || 'none') + '"></div>' +
      (on ? '<span class="absolute top-2 right-2 w-6 h-6 rounded-full bg-white/90 text-sky-600 text-sm flex items-center justify-center font-bold">✓</span>' : '') +
      '<span class="absolute bottom-1.5 left-0 right-0 text-center text-[11px] font-semibold text-white" style="text-shadow:0 1px 4px rgba(0,0,0,0.7)">' + p.name + '</span>' +
    '</button>';
  }).join('');
}

function setBgPreset(id) {
  try {
    state.wallpaper = id;
    state.wallpaperBlur = 0;
    state.cardOpacity = 0;
    try { localStorage.setItem('fino-card-opacity', '0'); } catch (e) {}
    applyCardOpacity();
    saveData();
    applyWallpaper();
    try { syncOpacitySliderLock(); } catch (e) {}
    // keep wallpaper modal open; ensure it stays interactive
    const wp = document.getElementById('modal-wallpaper');
    if (wp && !wp.classList.contains('hidden')) {
      wp.style.pointerEvents = 'auto';
    }
    document.body.style.pointerEvents = '';
  } catch (e) {
    console.error(e);
    hardUnlockBody();
  }
}


function setTheme(theme) {
  state.theme = theme;
  saveData();
  applyTheme();
}

// ==================== Manage Accounts ====================

function renderManageAccounts() {
  const list = document.getElementById('manage-accounts-list');
  if (!list) return;
  list.innerHTML = state.accounts.map(a => `
    <div class="flex items-center gap-3 input-surface rounded-2xl px-3 py-3">
      <span class="text-xl">${a.icon}</span>
      <div class="flex-1 min-w-0">
        <p class="font-medium text-sm truncate text-main">${a.name}</p>
        <p class="text-xs text-muted">${formatMoneyPlain(a.balance)}</p>
      </div>
      <button onclick="openEditAccount('${a.id}')" class="px-3 py-1.5 text-xs input-surface border rounded-lg text-main">Изменить</button>
    </div>
  `).join('');
}

function openEditAccount(id) {
  const acc = getAccount(id);
  if (!acc) return;
  state.editingAccountId = id;
  state.selectedIcon = acc.icon;
  recalculateBalances();
  document.getElementById('edit-account-name').value = acc.name;
  const balEl = document.getElementById('edit-account-balance');
  if (balEl) balEl.value = (Math.round((acc.balance || 0) * 100) / 100);
  document.querySelectorAll('.edit-acc-icon').forEach(btn => {
    btn.classList.toggle('border-primary-500', btn.dataset.icon === acc.icon);
    btn.classList.toggle('border-transparent', btn.dataset.icon !== acc.icon);
  });
  openModal('modal-edit-account');
}

function saveEditAccount() {
  try {
    const nameEl = document.getElementById('edit-account-name');
    const name = (nameEl?.value || '').trim();
    if (!name) { alert('Введите название'); return; }
    if (!state.editingAccountId) { alert('Счёт не выбран'); return; }
    const acc = getAccount(state.editingAccountId);
    if (!acc) { alert('Счёт не найден'); return; }
    acc.name = name;
    acc.icon = state.selectedIcon || acc.icon;

    // Adjust balance via initialBalance so history of transactions stays intact
    recalculateBalances();
    const balEl = document.getElementById('edit-account-balance');
    if (balEl && balEl.value !== '' && balEl.value !== null) {
      const target = parseAmount(balEl.value);
      if (!isNaN(target)) {
        const current = Number(acc.balance) || 0;
        const delta = target - current;
        if (Math.abs(delta) > 0.00001) {
          if (acc.initialBalance === undefined) acc.initialBalance = 0;
          acc.initialBalance = Math.round((Number(acc.initialBalance) + delta) * 100) / 100;
        }
      }
    }
    recalculateBalances();
    saveData();
    closeModal('modal-edit-account');
    renderAccounts();
    renderSummaries();
    if (typeof renderManageAccounts === 'function') renderManageAccounts();
    openModal('modal-manage-accounts');
  } catch (e) {
    console.error(e);
    alert('Ошибка сохранения счёта: ' + e.message);
  }
}

function deleteAccount() {
  if (!state.editingAccountId) return;
  if (state.accounts.length <= 1) { alert('Должен остаться хотя бы один счёт'); return; }
  if (!confirm('Удалить счёт? Операции по нему останутся.')) return;
  state.accounts = state.accounts.filter(a => a.id !== state.editingAccountId);
  saveData();
  closeModal('modal-edit-account');
  renderAccounts();
  renderManageAccounts();
  openModal('modal-manage-accounts');
}

// ==================== Manage Categories ====================



function getCategorySortMode(tab) {
  const t = tab || state.catTab || 'expense';
  if (!state.categorySortMode) state.categorySortMode = { expense: 'alpha', income: 'alpha' };
  return state.categorySortMode[t] === 'manual' ? 'manual' : 'alpha';
}

function setCategorySortMode(mode) {
  if (!state.categorySortMode) state.categorySortMode = { expense: 'alpha', income: 'alpha' };
  const tab = state.catTab || 'expense';
  state.categorySortMode[tab] = mode === 'manual' ? 'manual' : 'alpha';
  if (mode === 'alpha') {
    const arr = [...(state.categories[tab] || [])];
    arr.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ru', { sensitivity: 'base' }));
    state.categories[tab] = arr;
  }
  saveData();
  renderManageCategories();
}

function moveCategoryItem(index, dir) {
  const tab = state.catTab || 'expense';
  const arr = [...(state.categories[tab] || [])];
  const ni = index + dir;
  if (ni < 0 || ni >= arr.length) return;
  const tmp = arr[index];
  arr[index] = arr[ni];
  arr[ni] = tmp;
  state.categories[tab] = arr;
  if (!state.categorySortMode) state.categorySortMode = { expense: 'alpha', income: 'alpha' };
  state.categorySortMode[tab] = 'manual';
  saveData();
  renderManageCategories();
}

function renderManageCategories() {
  const list = document.getElementById('manage-categories-list');
  if (!list) return;
  const tab = state.catTab || 'expense';
  let cats = [...(state.categories[tab] || [])];
  const mode = getCategorySortMode(tab);
  if (mode === 'alpha') {
    cats.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'ru', { sensitivity: 'base' }));
  }
  const btnA = document.getElementById('btn-cat-sort-alpha');
  const btnM = document.getElementById('btn-cat-sort-manual');
  const hint = document.getElementById('cat-sort-hint');
  if (btnA) btnA.className = 'flex-1 py-2 rounded-lg text-xs font-medium border ' + (mode === 'alpha' ? 'bg-primary-600 text-white border-primary-600' : 'input-surface text-main');
  if (btnM) btnM.className = 'flex-1 py-2 rounded-lg text-xs font-medium border ' + (mode === 'manual' ? 'bg-primary-600 text-white border-primary-600' : 'input-surface text-main');
  if (hint) hint.textContent = mode === 'alpha' ? 'Сортировка: по алфавиту (А → Я)' : 'Сортировка: вручную (стрелки ↑ ↓)';

  if (!cats.length) {
    list.innerHTML = '<p class="text-muted text-sm text-center py-4">Нет категорий</p>';
    return;
  }
  list.innerHTML = cats.map((c, i) => {
    const subs = (c.subcategories || []).map(s => s.name).join(', ');
    const moves = mode === 'manual'
      ? ('<div class="flex flex-col gap-0.5 shrink-0">' +
         '<button type="button" data-move-cat="' + i + '" data-move-dir="-1" class="w-7 h-7 rounded-lg card-surface border text-xs' + (i === 0 ? ' opacity-30 pointer-events-none' : '') + '">↑</button>' +
         '<button type="button" data-move-cat="' + i + '" data-move-dir="1" class="w-7 h-7 rounded-lg card-surface border text-xs' + (i === cats.length - 1 ? ' opacity-30 pointer-events-none' : '') + '">↓</button>' +
         '</div>')
      : '';
    return (
      '<div class="card-surface border rounded-2xl px-3 py-3 flex items-center gap-2">' +
        moves +
        '<span class="text-xl">' + (c.emoji || '📦') + '</span>' +
        '<div class="flex-1 min-w-0">' +
          '<p class="font-medium text-sm text-main">' + (c.name || '') + '</p>' +
          (subs ? '<p class="text-[10px] text-muted truncate">' + subs + '</p>' : '') +
        '</div>' +
        '<button type="button" data-edit-cat="' + c.id + '" data-edit-cat-type="' + tab + '" class="px-3 py-1.5 text-xs card-surface border rounded-lg shrink-0">Изменить</button>' +
      '</div>'
    );
  }).join('');
}


function openAddCategory() {
  state.editingCategoryId = null;
  state.editingCategoryIcon = state.catTab === 'expense' ? '🏷️' : '💵';
  state.editingCategorySubs = [];
  document.getElementById('cat-edit-title').textContent = 'Новая категория';
  document.getElementById('cat-edit-name').value = '';
  document.getElementById('btn-delete-category-full').classList.add('hidden');
  renderCatIconGrid();
  renderCatSubsList();
  openModal('modal-edit-category');
}

function openEditCategory(id, type) {
  const cat = (state.categories[type] || []).find(c => c.id === id);
  if (!cat) return;
  state.catTab = type;
  state.editingCategoryId = id;
  state.editingCategoryIcon = cat.emoji || '📦';
  state.editingCategorySubs = JSON.parse(JSON.stringify(cat.subcategories || []));
  document.getElementById('cat-edit-title').textContent = 'Редактировать';
  document.getElementById('cat-edit-name').value = cat.name;
  document.getElementById('btn-delete-category-full').classList.remove('hidden');
  renderCatIconGrid();
  renderCatSubsList();
  openModal('modal-edit-category');
}

function renderCatIconGrid() {
  const grid = document.getElementById('cat-icon-grid');
  if (!grid) return;
  grid.innerHTML = CAT_ICONS.map(icon => {
    const sel = state.editingCategoryIcon === icon;
    return `<button type="button" onclick="selectCatIcon('${icon}')"
      class="w-9 h-9 rounded-lg text-lg flex items-center justify-center ${sel ? 'bg-primary-600/30 ring-2 ring-primary-500' : 'input-surface'}">${icon}</button>`;
  }).join('');
}

function selectCatIcon(icon) {
  state.editingCategoryIcon = icon;
  renderCatIconGrid();
}

function renderCatSubsList() {
  const list = document.getElementById('cat-subs-list');
  if (!list) return;
  if (!state.editingCategorySubs.length) {
    list.innerHTML = '<p class="text-xs text-muted">Подкатегорий нет</p>';
    return;
  }
  list.innerHTML = state.editingCategorySubs.map((s, i) => `
    <div class="flex items-center gap-2 input-surface rounded-xl px-3 py-2">
      <span class="flex-1 text-sm text-main">${s.name}</span>
      <button onclick="removeSub(${i})" class="text-muted text-xs px-2">✕</button>
    </div>
  `).join('');
}

function addSubcategory() {
  const input = document.getElementById('cat-sub-name');
  const name = (input?.value || '').trim();
  if (!name) return;
  state.editingCategorySubs.push({ id: 'sub_' + uuid(), name });
  input.value = '';
  renderCatSubsList();
}

function removeSub(index) {
  state.editingCategorySubs.splice(index, 1);
  renderCatSubsList();
}

function saveCategory() {
  try {
  const name = (document.getElementById('cat-edit-name')?.value || '').trim();
  if (!name) { alert('Введите название'); return; }
  const type = state.catTab || 'expense';
  if (state.editingCategoryId) {
    const cat = state.categories[type].find(c => c.id === state.editingCategoryId);
    if (cat) {
      cat.name = name;
      cat.emoji = state.editingCategoryIcon;
      cat.subcategories = state.editingCategorySubs;
    }
  } else {
    state.categories[type].push({
      id: 'custom_' + uuid(),
      name,
      emoji: state.editingCategoryIcon,
      color: '#64748b',
      subcategories: state.editingCategorySubs,
    });
  }
  saveData();
  closeModal('modal-edit-category');
  renderManageCategories();
  openModal('modal-manage-categories');
  if (typeof renderCategoriesGrid === 'function') renderCategoriesGrid();
  } catch (e) {
    console.error(e);
    alert('Ошибка сохранения категории: ' + e.message);
  }
}

function deleteCategoryFull() {
  if (!state.editingCategoryId) return;
  if (!confirm('Удалить категорию и её подкатегории?')) return;
  const type = state.catTab;
  state.categories[type] = state.categories[type].filter(c => c.id !== state.editingCategoryId);
  // also remove budgets for this category
  state.budgets = (state.budgets || []).filter(b => b.categoryId !== state.editingCategoryId);
  saveData();
  closeModal('modal-edit-category');
  renderManageCategories();
  renderHomeBudgets();
}

function deleteCategory(id, type) {
  if (!confirm('Удалить категорию?')) return;
  state.categories[type] = state.categories[type].filter(c => c.id !== id);
  state.budgets = (state.budgets || []).filter(b => b.categoryId !== id);
  saveData();
  renderManageCategories();
  renderHomeBudgets();
}




// ==================== Debts ====================

function setDebtKindUI(kind) {
  state._debtKind = kind === 'borrowed' ? 'borrowed' : 'lent';
  const lent = document.getElementById('debt-kind-lent');
  const bor = document.getElementById('debt-kind-borrowed');
  if (lent) lent.className = 'flex-1 py-2.5 rounded-xl text-sm font-medium ' + (state._debtKind === 'lent' ? 'bg-amber-600 text-white' : 'input-surface text-main');
  if (bor) bor.className = 'flex-1 py-2.5 rounded-xl text-sm font-medium ' + (state._debtKind === 'borrowed' ? 'bg-sky-600 text-white' : 'input-surface text-main');
  const pl = document.getElementById('debt-person-label');
  const al = document.getElementById('debt-account-label');
  if (pl) pl.textContent = state._debtKind === 'lent' ? 'Кому дал' : 'Кто дал мне';
  if (al) al.textContent = state._debtKind === 'lent' ? 'Со счёта' : 'На счёт';
}

function fillDebtAccountSelect(selId, selectedId) {
  const sel = document.getElementById(selId);
  if (!sel) return;
  recalculateBalances();
  sel.innerHTML = (state.accounts || []).map(function(a) {
    return '<option value="' + a.id + '"' + (selectedId === a.id ? ' selected' : '') + '>' + (a.icon || '') + ' ' + a.name + ' · ' + formatMoneyPlain(a.balance || 0) + '</option>';
  }).join('');
}

function openCreateDebt() {
  state.editingDebtId = null;
  document.getElementById('debt-modal-title').textContent = 'Новый долг';
  document.getElementById('debt-person').value = '';
  document.getElementById('debt-amount').value = '';
  document.getElementById('debt-note').value = '';
  setDebtKindUI('lent');
  fillDebtAccountSelect('debt-account');
  openModal('modal-debt');
}

function saveDebt() {
  const person = (document.getElementById('debt-person').value || '').trim();
  const amount = parseAmount(document.getElementById('debt-amount').value);
  const accountId = document.getElementById('debt-account').value;
  const note = (document.getElementById('debt-note').value || '').trim();
  const kind = state._debtKind === 'borrowed' ? 'borrowed' : 'lent';
  if (!person) { alert('Укажите имя'); return; }
  if (!amount || amount <= 0) { alert('Укажите сумму'); return; }
  if (!accountId) { alert('Выберите счёт'); return; }

  const today = new Date().toISOString().slice(0, 10);
  const debtId = uuid();

  // Money movement: lent = money leaves account; borrowed = money enters
  if (kind === 'lent') {
    state.transactions.push({
      id: uuid(), type: 'expense', accountId: accountId, amount: amount,
      categoryId: null, date: today, note: 'Долг: дал ' + person + (note ? ' · ' + note : ''),
      debtId: debtId, debtEvent: 'create'
    });
  } else {
    state.transactions.push({
      id: uuid(), type: 'income', accountId: accountId, amount: amount,
      categoryId: null, date: today, note: 'Долг: взял у ' + person + (note ? ' · ' + note : ''),
      debtId: debtId, debtEvent: 'create'
    });
  }

  if (!state.debts) state.debts = [];
  state.debts.unshift({
    id: debtId,
    person: person,
    kind: kind,
    accountId: accountId,
    amount: amount,
    remaining: amount,
    note: note,
    createdAt: today,
    status: 'open'
  });

  saveData();
  closeModal('modal-debt');
  try { hardUnlockBody(); } catch (e) {}
  renderHomeDebts();
  renderAccounts();
  renderSummaries();
  renderRecent();
}

function openRepayDebt(id) {
  const d = (state.debts || []).find(function(x) { return x.id === id; });
  if (!d || d.status === 'closed') return;
  state.editingDebtId = id;
  state._repayMode = 'full';
  const title = document.getElementById('repay-debt-title');
  const sub = document.getElementById('repay-debt-sub');
  const left = document.getElementById('repay-debt-left');
  if (title) title.textContent = d.person;
  if (sub) sub.textContent = (d.kind === 'lent' ? 'Я дал · ждут возврат мне' : 'Мне дали · нужно вернуть') + (d.note ? ' · ' + d.note : '');
  if (left) left.textContent = formatMoneyPlain(d.remaining);
  setRepayModeUI('full');
  const amt = document.getElementById('repay-amount');
  if (amt) amt.value = d.remaining;
  const al = document.getElementById('repay-account-label');
  if (al) al.textContent = d.kind === 'lent' ? 'На какой счёт вернули' : 'С какого счёта возвращаю';
  fillDebtAccountSelect('repay-account', d.accountId);
  openModal('modal-debt-repay');
}

function setRepayModeUI(mode) {
  state._repayMode = mode === 'partial' ? 'partial' : 'full';
  const f = document.getElementById('repay-mode-full');
  const p = document.getElementById('repay-mode-partial');
  if (f) f.className = 'flex-1 py-2.5 rounded-xl text-sm font-medium ' + (state._repayMode === 'full' ? 'bg-primary-600 text-white' : 'input-surface text-main');
  if (p) p.className = 'flex-1 py-2.5 rounded-xl text-sm font-medium ' + (state._repayMode === 'partial' ? 'bg-primary-600 text-white' : 'input-surface text-main');
  const wrap = document.getElementById('repay-amount-wrap');
  const d = (state.debts || []).find(function(x) { return x.id === state.editingDebtId; });
  const amt = document.getElementById('repay-amount');
  if (state._repayMode === 'full') {
    if (wrap) wrap.classList.add('opacity-60');
    if (amt && d) { amt.value = d.remaining; amt.readOnly = true; }
  } else {
    if (wrap) wrap.classList.remove('opacity-60');
    if (amt) amt.readOnly = false;
  }
}

function confirmRepayDebt() {
  const d = (state.debts || []).find(function(x) { return x.id === state.editingDebtId; });
  if (!d) return;
  const accountId = document.getElementById('repay-account').value;
  let amount = state._repayMode === 'full' ? d.remaining : parseAmount(document.getElementById('repay-amount').value);
  if (!accountId) { alert('Выберите счёт'); return; }
  if (!amount || amount <= 0) { alert('Укажите сумму'); return; }
  if (amount > d.remaining + 0.001) { alert('Сумма больше остатка долга'); return; }

  const today = new Date().toISOString().slice(0, 10);
  // lent: they return money → income; borrowed: I return → expense
  if (d.kind === 'lent') {
    state.transactions.push({
      id: uuid(), type: 'income', accountId: accountId, amount: amount,
      categoryId: null, date: today,
      note: 'Возврат долга от ' + d.person,
      debtId: d.id, debtEvent: 'repay'
    });
  } else {
    state.transactions.push({
      id: uuid(), type: 'expense', accountId: accountId, amount: amount,
      categoryId: null, date: today,
      note: 'Возврат долга: ' + d.person,
      debtId: d.id, debtEvent: 'repay'
    });
  }

  d.remaining = Math.round((d.remaining - amount) * 100) / 100;
  if (d.remaining <= 0.001) {
    d.remaining = 0;
    d.status = 'closed';
    d.closedAt = today;
  }

  saveData();
  closeModal('modal-debt-repay');
  renderHomeDebts();
  renderAccounts();
  renderSummaries();
  renderRecent();
}

function deleteDebt() {
  if (!state.editingDebtId) return;
  if (!confirm('Удалить долг из списка? Операции по счетам не откатываются.')) return;
  state.debts = (state.debts || []).filter(function(d) { return d.id !== state.editingDebtId; });
  saveData();
  closeModal('modal-debt-repay');
  renderHomeDebts();
}

function renderHomeDebts() {
  const list = document.getElementById('home-debts-list');
  const empty = document.getElementById('home-debts-empty');
  if (!list) return;
  const open = (state.debts || []).filter(function(d) { return d.status !== 'closed' && (d.remaining || 0) > 0; });
  if (!open.length) {
    list.innerHTML = '';
    if (empty) empty.classList.remove('hidden');
    return;
  }
  if (empty) empty.classList.add('hidden');
  list.innerHTML = open.map(function(d) {
    const isLent = d.kind !== 'borrowed';
    const badge = isLent ? 'Дал' : 'Взял';
    const badgeCls = isLent ? 'bg-amber-500/20 text-amber-400' : 'bg-sky-500/20 text-sky-400';
    const amountCls = isLent ? 'text-amber-400' : 'text-sky-400';
    return (
      '<button type="button" data-open-debt="' + d.id + '" class="w-full card-surface border rounded-xl px-3 py-2.5 flex items-center gap-2.5 text-left active:scale-[0.98] transition">' +
        '<div class="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 ' + (isLent ? 'bg-amber-500/15' : 'bg-sky-500/15') + '">' + (isLent ? '🤝' : '📥') + '</div>' +
        '<div class="flex-1 min-w-0">' +
          '<div class="flex items-center gap-1.5 min-w-0">' +
            '<p class="font-medium text-sm text-main fit-line">' + d.person + '</p>' +
            '<span class="text-[10px] px-1.5 py-0.5 rounded-md shrink-0 ' + badgeCls + '">' + badge + '</span>' +
          '</div>' +
          '<p class="text-[10px] text-muted fit-line">' + (d.note || (isLent ? 'Ждёт возврата вам' : 'Нужно вернуть')) + '</p>' +
        '</div>' +
        '<div class="text-right shrink-0">' +
          '<p class="font-semibold text-sm tabular-nums ' + amountCls + '">' + formatMoneyPlain(d.remaining) + '</p>' +
          (d.remaining < d.amount ? '<p class="text-[10px] text-muted">из ' + formatMoneyPlain(d.amount) + '</p>' : '') +
        '</div>' +
      '</button>'
    );
  }).join('');
}


// ==================== Share ====================

function shareToTelegram() {
  var backup;
  try {
    backup = (typeof buildBackupObject === 'function') ? buildBackupObject() : {
      version: 3,
      exportedAt: new Date().toISOString(),
      accounts: state.accounts,
      transactions: state.transactions,
      categories: state.categories,
      budgets: state.budgets,
      debts: state.debts,
      userName: state.userName
    };
  } catch (e) {
    alert('Не удалось подготовить копию');
    return;
  }
  var json = JSON.stringify(backup, null, 2);
  // Always .json — never .txt (Android shows type by extension + MIME)
  var fname = 'fino_backup_' + new Date().toISOString().slice(0, 10) + '.json';
  var title = 'Фино — резервная копия';
  var blobJson = new Blob([json], { type: 'application/json' });

  function doDownload() {
    try { downloadBlob(blobJson, fname); } catch (e) {}
  }

  function onShareFail(err) {
    if (err && err.name === 'AbortError') return;
    doDownload();
    alert('Файл сохранён в «Загрузки»: ' + fname + '\\nВ Telegram: скрепка → Файл.');
  }

  function shareWith(mime) {
    try {
      var file = new File([json], fname, { type: mime, lastModified: Date.now() });
      // Double-check name ends with .json
      if (!/\.json$/i.test(file.name)) {
        file = new File([json], fname, { type: mime, lastModified: Date.now() });
      }
      var data = {
        files: [file],
        title: title,
        text: 'Резервная копия Фино. На другом телефоне: Восстановить из файла.'
      };
      if (typeof navigator.canShare === 'function') {
        try {
          if (!navigator.canShare({ files: [file] })) return false;
        } catch (e) { return false; }
      }
      navigator.share(data).then(function() {}).catch(onShareFail);
      return true;
    } catch (e) {
      return false;
    }
  }

  if (typeof navigator.share === 'function') {
    // Order matters: avoid text/plain — Android labels it TXT and may rename to .txt
    if (shareWith('application/json')) return;
    if (shareWith('application/octet-stream')) return;
    // Some Android builds only allow */* style via octet-stream already tried
  }

  doDownload();
  alert('Файл сохранён: ' + fname + '\\nПрикрепите его в Telegram через скрепку.');
}




// ==================== Render all ====================


// ==================== Budgets ====================

function currentMonthKey() {
  const now = new Date();
  return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
}
function currentYearKey() {
  return String(new Date().getFullYear());
}

function getBudgetPeriodKey(period) {
  return period === 'year' ? currentYearKey() : currentMonthKey();
}

function getBudgetSpent(categoryId, period, kind) {
  kind = kind === 'income' ? 'income' : 'expense';
  period = period === 'year' ? 'year' : 'month';
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const prefix = period === 'year' ? String(year) : (year + '-' + month);
  return (state.transactions || [])
    .filter(function(t) {
      return t.type === kind && t.categoryId === categoryId && t.date && t.date.startsWith(prefix);
    })
    .reduce(function(s, t) { return s + (Number(t.amount) || 0); }, 0);
}

function getSpentForPeriodKey(categoryId, periodKey, kind) {
  kind = kind === 'income' ? 'income' : 'expense';
  if (!periodKey) return 0;
  var key = String(periodKey);
  return (state.transactions || [])
    .filter(function(t) {
      return t.type === kind && t.categoryId === categoryId && t.date && String(t.date).startsWith(key);
    })
    .reduce(function(s, t) { return s + (Number(t.amount) || 0); }, 0);
}

/**
 * Остаток, переходящий В месяц monthIndex (0=янв..11=дек) внутри year.
 * Считается цепочкой с января этого года. Новый год всегда с 0.
 * + недорасход, − перерасход.
 */
function computeCarryIntoMonth(b, year, monthIndex) {
  // Цепочка по всем месяцам ТЕКУЩЕГО года:
  // remain = лимит + перенос_в_месяц - траты_месяца → уходит в следующий.
  // Январь (monthIndex 0) — без переноса. Новый год — с нуля.
  // Плюс и минус переносятся.
  if (!b || b.period === 'year' || !b.autoCarry) return 0;
  if (!(monthIndex > 0)) return 0;
  var kind = b.kind === 'income' ? 'income' : 'expense';
  var base = Number(b.limit) || 0;
  var carry = 0;
  for (var m = 0; m < monthIndex; m++) {
    var spent;
    if (typeof getSpentForMonth === 'function') {
      spent = getSpentForMonth(b.categoryId, year, m, kind);
    } else {
      var key = String(year) + '-' + String(m + 1).padStart(2, '0');
      spent = getSpentForPeriodKey(b.categoryId, key, kind);
    }
    carry = Math.round((base + carry - spent) * 100) / 100;
  }
  return carry;
}


function getBudgetLimitForYear(b, year) {
  if (!b) return 0;
  year = String(year || new Date().getFullYear());
  if (b.yearLimits && b.yearLimits[year] != null) return Number(b.yearLimits[year]) || 0;
  // Fallback: current limit for current year, or stored limit for past
  return Number(b.limit) || 0;
}

function setBudgetLimitForYear(b, year, limit) {
  if (!b) return;
  year = String(year || new Date().getFullYear());
  if (!b.yearLimits) b.yearLimits = {};
  b.yearLimits[year] = Number(limit) || 0;
  // Current year also updates the main limit field
  if (year === String(new Date().getFullYear())) b.limit = Number(limit) || 0;
}

function getBudgetEffectiveLimit(b) {
  var base = Number(b.limit) || 0;
  if (b.period === 'year' || !b.autoCarry) return base;
  // Актуальный перенос в текущий месяц по истории года
  try {
    var now = new Date();
    var carry = computeCarryIntoMonth(b, now.getFullYear(), now.getMonth());
    return base + carry;
  } catch (e) {
    return base + (Number(b.carryBalance) || 0);
  }
}

/**
 * On month change with autoCarry:
 *   remain = (limit + carryIntoPrevMonth) - spentInPrevMonth
 *   both positive (under budget) and negative (over budget) are carried.
 * On year change (Jan of new year): carry resets to 0 — no transfer from previous year.
 */
function rollBudgetPeriods() {
  if (!Array.isArray(state.budgets)) return;
  var changed = false;
  var now = new Date();
  var year = now.getFullYear();
  var monthIndex = now.getMonth();
  state.budgets.forEach(function(b) {
    var period = b.period === 'year' ? 'year' : 'month';
    b.period = period;
    var key = getBudgetPeriodKey(period);
    var newCarry = 0;
    if (period === 'month' && b.autoCarry) {
      // Цепочка месяцев текущего года; январь всегда 0
      newCarry = computeCarryIntoMonth(b, year, monthIndex);
    }
    if (!Number.isFinite(Number(b.carryBalance)) || Number(b.carryBalance) !== newCarry) {
      b.carryBalance = newCarry;
      changed = true;
    }
    if (b.lastPeriodKey !== key) {
      b.lastPeriodKey = key;
      changed = true;
    }
  });
  if (changed) {
    try { saveData(); } catch (e) {}
  }
}

function refreshAutoCarryBalances() {
  (state.budgets || []).forEach(function(b) {
    if (b.period === 'year' || !b.autoCarry) {
      if (!b.autoCarry) b.nextCarryBalance = null;
      return;
    }
    var spent = getBudgetSpent(b.categoryId, 'month', b.kind === 'income' ? 'income' : 'expense');
    var effective = getBudgetEffectiveLimit(b);
    b.nextCarryBalance = Math.round((effective - spent) * 100) / 100;
  });
}







function renderBudgetCardsHtml(items, isIncome) {
  return items.map(function(b) {
    const cat = getCategory(b.categoryId) || { name: '?', emoji: '📦' };
    const period = b.period === 'year' ? 'year' : 'month';
    const kind = b.kind === 'income' ? 'income' : 'expense';
    const spent = getBudgetSpent(b.categoryId, period, kind);
    const limit = getBudgetEffectiveLimit(b);
    const pct = limit > 0 ? Math.min(100, Math.round(spent / limit * 100)) : 0;
    var color;
    if (isIncome) {
      color = pct >= 100 ? '#10b981' : (pct >= 50 ? '#34d399' : '#94a3b8');
    } else {
      color = (typeof budgetProgressColor === 'function' ? budgetProgressColor(pct) : '#22c55e');
    }
    const periodTag = period === 'year' ? 'год' : 'мес';
    // перенос не показываем на главной — он есть в аналитике бюджета
    return (
      '<button type="button" data-budget-analytics="' + b.id + '" class="card-surface border rounded-xl px-2.5 py-2 min-w-0 overflow-hidden text-left w-full active:scale-[0.98] transition">' +
        '<div class="flex items-center gap-1 mb-1 min-w-0">' +
          '<span class="text-base shrink-0 leading-none">' + (cat.emoji || '📦') + '</span>' +
          '<span class="font-medium text-xs text-main fit-line flex-1">' + (cat.name || '?') + '</span>' +
        '</div>' +
        '<div class="progress-bar mb-1" style="height:4px"><div class="progress-fill" style="width:' + pct + '%;background:' + color + '"></div></div>' +
        '<div class="flex items-center gap-1 min-w-0">' +
          '<p class="text-[10px] text-muted fit-line flex-1">' + formatMoneyPlain(spent) + ' / ' + formatMoneyPlain(limit) + '</p>' +
          '<span class="text-[9px] text-muted shrink-0">' + periodTag + '</span>' +
          '<span class="text-[10px] font-semibold shrink-0 tabular-nums" style="color:' + color + '">' + pct + '%</span>' +
        '</div>' +
      '</button>'
    );
  }).join('');
}

function renderHomeBudgets() {
  rollBudgetPeriods();
  if (typeof refreshAutoCarryBalances === 'function') refreshAutoCarryBalances();
  const cols = state.budgetCols === 1 ? 1 : 2;
  const gridCls = cols === 1 ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-2 gap-2';
  const all = state.budgets || [];

  function fill(kind) {
    const list = document.getElementById(kind === 'income' ? 'home-budgets-income-list' : 'home-budgets-expense-list');
    const empty = document.getElementById(kind === 'income' ? 'home-budgets-income-empty' : 'home-budgets-expense-empty');
    const section = document.getElementById(kind === 'income' ? 'block-budgets-income' : 'block-budgets-expense');
    if (!list) return;
    const shown = all.filter(function(b) {
      const k = b.kind === 'income' ? 'income' : 'expense';
      return k === kind && b.showOnHome;
    }).slice(0, 20);
    list.className = gridCls;
    if (shown.length === 0) {
      list.innerHTML = '';
      if (empty) empty.classList.remove('hidden');
    } else {
      if (empty) empty.classList.add('hidden');
      list.innerHTML = renderBudgetCardsHtml(shown, kind === 'income');
    }
  }
  fill('expense');
  fill('income');
}


function moveBudgetItem(index, dir) {
  const arr = [...(state.budgets || [])];
  const ni = index + dir;
  if (ni < 0 || ni >= arr.length) return;
  const t = arr[index]; arr[index] = arr[ni]; arr[ni] = t;
  state.budgets = arr;
  saveData();
  renderManageBudgets();
  try { renderHomeBudgets(); } catch (e) {}
}

function renderManageBudgets() {
  const list = document.getElementById('manage-budgets-list');
  if (!list) return;
  try {
  if (!state.budgets || state.budgets.length === 0) {
    list.innerHTML = '<p class="text-muted text-sm text-center py-4">Нет бюджетов</p>';
    return;
  }
  list.innerHTML = state.budgets.map(function(b, i) {
    const cat = getCategory(b.categoryId) || { name: '?', emoji: '📦' };
    const spent = getBudgetSpent(b.categoryId, b.period === 'year' ? 'year' : 'month', b.kind === 'income' ? 'income' : 'expense');
    const pct = b.limit > 0 ? Math.min(100, Math.round(spent / b.limit * 100)) : 0;
    const color = (typeof budgetProgressColor === 'function' ? budgetProgressColor(pct) : '#22c55e');
    return '<div class="card-surface border rounded-2xl px-3 py-3 flex items-center gap-2">' +
      '<div class="flex flex-col gap-0.5 shrink-0">' +
        '<button type="button" data-move-budget="' + i + '" data-move-dir="-1" class="w-7 h-7 rounded-lg card-surface border text-xs' + (i === 0 ? ' opacity-30 pointer-events-none' : '') + '">↑</button>' +
        '<button type="button" data-move-budget="' + i + '" data-move-dir="1" class="w-7 h-7 rounded-lg card-surface border text-xs' + (i === state.budgets.length - 1 ? ' opacity-30 pointer-events-none' : '') + '">↓</button>' +
      '</div>' +
      '<span class="text-xl">' + (cat.emoji || '📦') + '</span>' +
      '<div class="flex-1 min-w-0 overflow-hidden">' +
        '<p class="font-medium text-sm text-main truncate">' + (cat.name || '?') + '</p>' +
        '<p class="text-[10px] font-normal leading-none mt-0.5 ' + (b.kind === 'income' ? 'text-emerald-500' : 'text-rose-400') + '">' + (b.kind === 'income' ? 'доход' : 'расход') + '</p>' +
        '<p class="text-[10px] text-muted">' + formatMoneyPlain(spent) + ' / ' + formatMoneyPlain(b.limit) + ' · ' + pct + '% · ' + (b.showOnHome ? 'на главной' : 'скрыт') +
        (b.autoCarry && b.period !== 'year' ? (' · перенос ' + ((Number(b.carryBalance)||0) >= 0 ? '+' : '') + formatMoneyPlain(Number(b.carryBalance)||0)) : '') +
        '</p>' +
      '</div>' +
      '<div class="flex flex-col gap-1.5 shrink-0">' +
        '<button type="button" data-budget-stats="' + b.id + '" class="px-3 py-1.5 text-xs card-surface border rounded-lg shrink-0 font-medium text-main">Статистика</button>' +
        '<button type="button" data-edit-budget="' + b.id + '" class="px-3 py-1.5 text-xs card-surface border rounded-lg shrink-0">Изменить</button>' +
      '</div>' +
    '</div>';
  }).join('');
  } catch (err) {
    console.error('renderManageBudgets', err);
    list.innerHTML = '<p class="text-rose-400 text-sm text-center py-4">Ошибка списка бюджетов</p>';
  }
}

function setBudgetPeriodUI(period) {
  state._budgetPeriod = period === 'year' ? 'year' : 'month';
  var m = document.getElementById('budget-period-month');
  var y = document.getElementById('budget-period-year');
  var label = document.getElementById('budget-limit-label');
  if (m) m.className = 'flex-1 py-2.5 rounded-xl text-sm font-medium ' + (state._budgetPeriod === 'month' ? 'bg-primary-600 text-white' : 'input-surface text-main');
  if (y) y.className = 'flex-1 py-2.5 rounded-xl text-sm font-medium ' + (state._budgetPeriod === 'year' ? 'bg-primary-600 text-white' : 'input-surface text-main');
  if (label) label.textContent = state._budgetPeriod === 'year' ? 'Лимит на год (₽)' : 'Лимит на месяц (₽)';
  var carryLabel = document.getElementById('budget-carry-label');
  if (carryLabel) {
    if (state._budgetPeriod === 'month') carryLabel.classList.remove('hidden');
    else carryLabel.classList.add('hidden');
  }
}

function setBudgetKindUI(kind) {
  state._budgetKind = kind === 'income' ? 'income' : 'expense';
  const exp = document.getElementById('budget-kind-expense');
  const inc = document.getElementById('budget-kind-income');
  if (exp) exp.className = 'flex-1 py-2.5 rounded-xl text-sm font-medium ' + (state._budgetKind === 'expense' ? 'bg-rose-600 text-white' : 'input-surface text-main');
  if (inc) inc.className = 'flex-1 py-2.5 rounded-xl text-sm font-medium ' + (state._budgetKind === 'income' ? 'bg-emerald-600 text-white' : 'input-surface text-main');
  const label = document.getElementById('budget-limit-label');
  // keep period label logic; only tweak placeholder meaning
  fillBudgetCategorySelect();
}

function fillBudgetCategorySelect(selectedId) {
  const sel = document.getElementById('budget-category');
  if (!sel) return;
  const kind = state._budgetKind === 'income' ? 'income' : 'expense';
  const cats = state.categories[kind] || [];
  sel.innerHTML = cats.map(function(c) {
    return '<option value="' + c.id + '"' + (selectedId === c.id ? ' selected' : '') + '>' + c.emoji + ' ' + c.name + '</option>';
  }).join('');
}

function openCreateBudget() {
  state.editingBudgetId = null;
  state._budgetPeriod = 'month';
  document.getElementById('budget-modal-title').textContent = 'Новый бюджет';
  document.getElementById('budget-limit').value = '';
  document.getElementById('budget-show-home').checked = true;
  const autoCarry = document.getElementById('budget-auto-carry');
  if (autoCarry) autoCarry.checked = false;
  document.getElementById('btn-delete-budget').classList.add('hidden');
  const info = document.getElementById('budget-carry-info');
  if (info) { info.classList.add('hidden'); info.textContent = ''; }
  setBudgetPeriodUI('month');
  setBudgetKindUI('expense');
  openModal('modal-budget');
}

function openEditBudget(id) {
  const b = state.budgets.find(x => x.id === id);
  if (!b) return;
  state.editingBudgetId = id;
  state._budgetPeriod = b.period === 'year' ? 'year' : 'month';
  document.getElementById('budget-modal-title').textContent = 'Редактировать бюджет';
  document.getElementById('budget-limit').value = b.limit;
  document.getElementById('budget-show-home').checked = !!b.showOnHome;
  const autoCarry = document.getElementById('budget-auto-carry');
  
  if (autoCarry) autoCarry.checked = !!b.autoCarry;
  try {
    const info = document.getElementById('budget-carry-info');
    if (info) {
      if (b.period === 'year') {
        info.classList.add('hidden');
      } else {
        const spent = getBudgetSpent(b.categoryId, 'month', b.kind === 'income' ? 'income' : 'expense');
        const effective = getBudgetEffectiveLimit(b);
        const remain = Math.round((effective - spent) * 100) / 100;
        const cb = Number(b.carryBalance) || 0;
        info.classList.remove('hidden');
        info.textContent = (cb !== 0 ? ('Уже перенесено в этот месяц: ' + (cb >= 0 ? '+' : '') + formatMoneyPlain(cb) + '. ') : '') +
          (b.autoCarry
            ? ('К переносу на следующий месяц: ' + (remain >= 0 ? '+' : '') + formatMoneyPlain(remain))
            : 'Перенос остатка выключен');
      }
    }
  } catch (e) {}
  document.getElementById('btn-delete-budget').classList.remove('hidden');
  setBudgetPeriodUI(state._budgetPeriod);
  setBudgetKindUI(b.kind === 'income' ? 'income' : 'expense');
  fillBudgetCategorySelect(b.categoryId);
  openModal('modal-budget');
}

function saveBudget() {
  const categoryId = document.getElementById('budget-category').value;
  const kind = state._budgetKind === 'income' ? 'income' : 'expense';
  const limit = parseAmount(document.getElementById('budget-limit').value);
  const showOnHome = document.getElementById('budget-show-home').checked;
  const autoCarryEl = document.getElementById('budget-auto-carry');
  const autoCarry = !!(autoCarryEl && autoCarryEl.checked);
  const period = state._budgetPeriod === 'year' ? 'year' : 'month';
  if (!categoryId) { alert('Выберите категорию'); return; }
  if (!limit || limit <= 0) { alert('Укажите лимит больше 0'); return; }
  const existing = state.budgets.find(b => b.categoryId === categoryId && (b.period || 'month') === period && b.id !== state.editingBudgetId);
  if (existing) { alert('Бюджет на эту категорию и период уже есть'); return; }
  if (state.editingBudgetId) {
    const b = state.budgets.find(x => x.id === state.editingBudgetId);
    if (b) {
      b.categoryId = categoryId;
      b.kind = kind;
      // Snapshot: if no year history yet, lock current limit to previous year
      if (!b.yearLimits || Object.keys(b.yearLimits).length === 0) {
        var prevY = String(new Date().getFullYear() - 1);
        if (!b.yearLimits) b.yearLimits = {};
        b.yearLimits[prevY] = Number(b.limit) || 0;
      }
      b.limit = limit;
      setBudgetLimitForYear(b, new Date().getFullYear(), limit);
      b.showOnHome = showOnHome;
      b.period = period;
      b.autoCarry = period === 'month' ? autoCarry : false;
      if (!b.lastPeriodKey) b.lastPeriodKey = getBudgetPeriodKey(period);
      // if auto-carry off, clear pending transfer
      if (!b.autoCarry) b.nextCarryBalance = null;
      else if (period === 'month') {
        const spent = getBudgetSpent(b.categoryId, 'month', b.kind === 'income' ? 'income' : 'expense');
        const effective = (Number(b.limit) || 0) + (Number(b.carryBalance) || 0);
        b.nextCarryBalance = Math.round((effective - spent) * 100) / 100;
      }
    }
  } else {
    var yNow = String(new Date().getFullYear());
    var yLimits = {};
    yLimits[yNow] = limit;
    state.budgets.push({
      id: uuid(),
      categoryId,
      kind,
      limit,
      yearLimits: yLimits,
      showOnHome,
      period,
      autoCarry: period === 'month' ? autoCarry : false,
      carryBalance: 0,
      nextCarryBalance: null,
      lastPeriodKey: getBudgetPeriodKey(period),
    });
  }
  saveData();
  closeModal('modal-budget');
  renderManageBudgets();
  renderHomeBudgets();
  try { var h=document.getElementById('screen-home'); if(h) h.classList.add('hidden'); } catch(e2){}
  openModal('modal-manage-budgets');
}

function carryBudgetToNextMonth() {
  if (!state.editingBudgetId) return;
  const b = state.budgets.find(x => x.id === state.editingBudgetId);
  if (!b || b.period === 'year') {
    alert('Перенос доступен только для месячных бюджетов');
    return;
  }
  const spent = getBudgetSpent(b.categoryId, 'month', b.kind === 'income' ? 'income' : 'expense');
  const effective = getBudgetEffectiveLimit(b);
  const remain = Math.round((effective - spent) * 100) / 100;
  b.nextCarryBalance = remain;
  saveData();
  const info = document.getElementById('budget-carry-info');
  if (info) {
    info.classList.remove('hidden');
    info.textContent = (remain >= 0 ? 'Остаток ' : 'Перерасход ') + formatMoneyPlain(Math.abs(remain)) +
      ' будет учтён в следующем месяце (' + (remain >= 0 ? '+' : '') + formatMoneyPlain(remain) + ')';
  }
  alert((remain >= 0 ? 'Остаток ' : 'Перерасход ') + formatMoneyPlain(Math.abs(remain)) + ' перейдёт на следующий месяц');
  renderManageBudgets();
  renderHomeBudgets();
}

function deleteBudget() {
  if (!state.editingBudgetId) return;
  if (!confirm('Удалить бюджет?')) return;
  state.budgets = state.budgets.filter(b => b.id !== state.editingBudgetId);
  saveData();
  closeModal('modal-budget');
  renderHomeBudgets();
  renderManageBudgets();
}




const MONTH_NAMES_RU = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];

function getSpentForMonth(categoryId, year, monthIndex, kind) {
  kind = kind === 'income' ? 'income' : 'expense';
  const m = String(monthIndex + 1).padStart(2, '0');
  const prefix = year + '-' + m;
  return (state.transactions || [])
    .filter(function(t) {
      return t.type === kind && t.categoryId === categoryId && t.date && t.date.startsWith(prefix);
    })
    .reduce(function(s, t) { return s + (Number(t.amount) || 0); }, 0);
}


function getCategoryTxYears(categoryId, kind) {
  kind = kind === 'income' ? 'income' : 'expense';
  const years = {};
  (state.transactions || []).forEach(function(t) {
    if (t.type !== kind || t.categoryId !== categoryId || !t.date) return;
    const y = parseInt(String(t.date).slice(0, 4), 10);
    if (y) years[y] = true;
  });
  const nowY = new Date().getFullYear();
  years[nowY] = true; // always include current year
  return Object.keys(years).map(Number).sort(function(a, b) { return b - a; });
}

function openBudgetAnalytics(budgetId) {
  try {
  const b = (state.budgets || []).find(x => x.id === budgetId);
  if (!b) return;
  if (state._baBudgetId !== budgetId) state._baYear = null;
  const cat = getCategory(b.categoryId) || { name: 'Бюджет', emoji: '📦' };
  const period = b.period === 'year' ? 'year' : 'month';
  const limit = getBudgetLimitForYear(b, state._baYear || new Date().getFullYear());
  const effective = limit + (b.autoCarry ? (Number(b.carryBalance) || 0) : 0);

  const emojiEl = document.getElementById('ba-emoji');
  const nameEl = document.getElementById('ba-name');
  const subEl = document.getElementById('ba-subtitle');
  if (emojiEl) emojiEl.textContent = cat.emoji || '📦';
  if (nameEl) nameEl.textContent = cat.name || 'Бюджет';
  if (subEl) {
    var subTxt = ((b.kind === 'income' ? 'Доход' : 'Расход') + ' · ' + (period === 'year' ? 'на год' : 'на месяц')) + ' · ' + formatMoneyPlain(limit);
    subEl.textContent = subTxt;
    var carryEl = document.getElementById('ba-carry');
    if (carryEl) {
      if (period === 'month' && b.autoCarry && Math.abs(effective - limit) > 0.001) {
        carryEl.textContent = 'с переносом: ' + formatMoneyPlain(effective);
        carryEl.classList.remove('hidden');
      } else {
        carryEl.textContent = '';
        carryEl.classList.add('hidden');
      }
    }
  }

  state._baBudgetId = budgetId;
  const now = new Date();
  const nowY = now.getFullYear();
  const nowM = now.getMonth();
  const kind = b.kind === 'income' ? 'income' : 'expense';
  const years = getCategoryTxYears(b.categoryId, kind);
  let year = Number(state._baYear) || nowY;
  if (years.indexOf(year) < 0) year = years[0] || nowY;
  state._baYear = year;

  // year chips
  const yearsWrap = document.getElementById('ba-years-wrap');
  const yearsList = document.getElementById('ba-years-list');
  if (yearsWrap && yearsList) {
    if (years.length > 1) {
      yearsWrap.classList.remove('hidden');
      yearsList.innerHTML = years.map(function(y) {
        const on = y === year;
        return '<button type="button" data-ba-year="' + y + '" class="shrink-0 px-3.5 py-1.5 rounded-full text-sm font-semibold transition ' +
          (on ? 'bg-primary-600 text-white' : 'card-surface text-main') + '">' + y + '</button>';
      }).join('');
    } else {
      yearsWrap.classList.add('hidden');
      yearsList.innerHTML = '';
    }
  }

  // Build 12 months of selected year
  const rows = [];
  let okCount = 0;
  let sumSpent = 0;
  let monthsWithData = 0;
  const monthPace = period === 'year' ? (limit / 12) : limit;
  for (let m = 0; m < 12; m++) {
    const spent = getSpentForMonth(b.categoryId, year, m, kind);
    const isFuture = (year > nowY) || (year === nowY && m > nowM);
    const isCurrent = (year === nowY && m === nowM);
    let lim = monthPace;
    var carryIn = 0;
    if (period === 'month') {
      // Перенос по цепочке месяцев года — видно у каждого месяца
      carryIn = b.autoCarry ? computeCarryIntoMonth(b, year, m) : 0;
      lim = limit + carryIn;
    }
    const pctRaw = lim > 0 ? Math.round(spent / lim * 100) : 0;
    let status = 'ok';
    let statusLabel = 'В лимите';
    if (isFuture && spent === 0) {
      status = 'future';
      statusLabel = 'Нет данных';
    } else if (spent > lim && lim > 0) {
      status = 'over';
      statusLabel = 'Превышен бюджет';
    } else if (lim > 0 && pctRaw >= 80) {
      status = 'warn';
      statusLabel = 'Почти лимит';
    }
    if (!isFuture) {
      sumSpent += spent;
      monthsWithData++;
    }
    rows.push({ m: m, spent: spent, lim: lim, carryIn: carryIn, pct: Math.min(100, pctRaw), pctRaw: pctRaw, status: status, statusLabel: statusLabel, isFuture: isFuture, isCurrent: isCurrent });
  }
  okCount = rows.filter(r => !r.isFuture && r.spent <= r.lim).length;
  const totalCounted = rows.filter(r => !r.isFuture).length;
  const avgPast = totalCounted > 0 ? sumSpent / totalCounted : 0;

  const curSpent = period === 'year'
    ? (function() {
        let s = 0;
        for (let m = 0; m < 12; m++) s += getSpentForMonth(b.categoryId, year, m, kind);
        return s;
      })()
    : getSpentForMonth(b.categoryId, year, (year === nowY ? nowM : 11), kind);
  // For past years "this period" = full year total; for current = current month
  const displaySpent = (year === nowY)
    ? (period === 'year' ? curSpent : getSpentForMonth(b.categoryId, year, nowM, kind))
    : (function() {
        let s = 0;
        for (let m = 0; m < 12; m++) s += getSpentForMonth(b.categoryId, year, m, kind);
        return s;
      })();
  const curLim = period === 'year' ? limit : (year === nowY ? effective : limit);
  const spentForPct = (year === nowY && period !== 'year')
    ? getSpentForMonth(b.categoryId, year, nowM, kind)
    : displaySpent;
  const curPct = curLim > 0 ? Math.round(spentForPct / curLim * 100) : 0;

  const curEl = document.getElementById('ba-current');
  const curPctEl = document.getElementById('ba-current-pct');
  const avgEl = document.getElementById('ba-avg');
  const okEl = document.getElementById('ba-ok');
  const okPctEl = document.getElementById('ba-ok-pct');
  if (curEl) curEl.textContent = formatMoneyPlain(typeof displaySpent === "number" ? displaySpent : curSpent);
  if (curPctEl) {
    curPctEl.textContent = curPct + '%';
    curPctEl.className = 'text-xs mt-0.5 ' + (spentForPct > curLim ? 'text-rose-400' : 'text-emerald-500');
  }
  if (avgEl) avgEl.textContent = formatMoneyPlain(Math.round(avgPast));
  if (okEl) okEl.textContent = okCount + ' из ' + totalCounted;
  if (okPctEl) {
    const op = totalCounted > 0 ? Math.round(okCount / totalCounted * 100) : 0;
    okPctEl.textContent = op + '% мес.';
  }

  const list = document.getElementById('ba-months-list');
  if (list) {
    // show current year months, current month first then older... or Jan-Dec order
    // User asked all 12 months - chronological Jan to Dec, highlight current
    list.innerHTML = rows.map(function(r) {
      const name = MONTH_NAMES_RU[r.m] + ' ' + year;
      let ringColor = '#22c55e';
      let badgeCls = 'text-emerald-400';
      let cardBg = '';
      if (r.status === 'over') {
        ringColor = '#f43f5e';
        badgeCls = 'text-rose-400';
        cardBg = 'background:rgba(244,63,94,0.08);';
      } else if (r.status === 'warn') {
        ringColor = '#f97316';
        badgeCls = 'text-orange-400';
      } else if (r.status === 'future') {
        ringColor = '#64748b';
        badgeCls = 'text-muted';
      }
      const opacity = r.isFuture && r.spent === 0 ? 'opacity:0.55;' : '';
      const curStyle = r.isCurrent
        ? 'border:2px solid ' + ringColor + ' !important;'
        : 'border:1px solid transparent;';
      const showPct = (typeof r.pctRaw === 'number') ? r.pctRaw : r.pct;
      const ringPct = Math.min(100, Math.max(0, showPct));
      const rCirc = 15.5;
      const c = 2 * Math.PI * rCirc;
      const dash = (r.status === 'future' && r.spent === 0) ? 0 : (c * ringPct / 100);
      const gap = c - dash;
      const pctLabel = (r.status === 'future' && r.spent === 0) ? '—' : (showPct + '%');
      const pctFont = String(pctLabel).length > 4 ? '9' : '11';
      return (
        '<div class="rounded-2xl px-3 py-2.5 card-surface border" style="' + opacity + curStyle + cardBg + '">' +
          '<div class="flex items-center gap-3">' +
            '<div class="relative shrink-0" style="width:56px;height:56px;">' +
              '<svg width="56" height="56" viewBox="0 0 36 36" style="transform:rotate(-90deg);">' +
                '<circle cx="18" cy="18" r="' + rCirc + '" fill="none" stroke="' + ringColor + '" stroke-width="3" opacity="0.18"></circle>' +
                '<circle cx="18" cy="18" r="' + rCirc + '" fill="none" stroke="' + ringColor + '" stroke-width="3" stroke-linecap="round" stroke-dasharray="' + dash.toFixed(2) + ' ' + gap.toFixed(2) + '"></circle>' +
              '</svg>' +
              '<div class="absolute inset-0 flex items-center justify-center">' +
                '<span class="font-bold tabular-nums leading-none" style="font-size:' + pctFont + 'px;color:' + ringColor + ';">' + pctLabel + '</span>' +
              '</div>' +
            '</div>' +
            '<div class="flex-1 min-w-0 text-left">' +
              '<p class="text-sm font-semibold text-main fit-line">' + name + '</p>' +
              '<p class="text-xs font-medium mt-0.5 ' + badgeCls + '">' + r.statusLabel + '</p>' +
              '<p class="text-sm font-semibold tabular-nums text-main mt-0.5 fit-line">' + formatMoneyPlain(r.spent) +
                ' <span class="text-muted font-normal text-xs">/ ' + formatMoneyPlain(r.lim) + '</span></p>' +
                (r.carryIn && Math.abs(r.carryIn) > 0.001
                  ? ('<p class="text-[11px] mt-0.5 tabular-nums ' + (r.carryIn >= 0 ? 'text-emerald-500' : 'text-rose-400') + '">перенос ' + (r.carryIn >= 0 ? '+' : '') + formatMoneyPlain(r.carryIn) + '</p>')
                  : '') +
            '</div>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  // Hide home and budgets list so only wallpaper shows through glass
  try {
    var home = document.getElementById('screen-home');
    var tx = document.getElementById('screen-transactions');
    var mb = document.getElementById('modal-manage-budgets');
    if (home) home.classList.add('hidden');
    if (tx) tx.classList.add('hidden');
    if (mb && !mb.classList.contains('hidden')) {
      state._reopenBudgetsList = true;
      mb.classList.add('hidden');
      mb.style.pointerEvents = 'none';
    }
  } catch (e) {}
  openModal('modal-budget-analytics');
  try { applyCardOpacity(); } catch (e) {}
  try {
    requestAnimationFrame(function() {
      requestAnimationFrame(function() {
        fitBudgetAnalyticsCards();
        const list = document.getElementById('ba-months-list');
        if (list) fitAllLines(list);
        setTimeout(fitBudgetAnalyticsCards, 80);
      });
    });
  } catch (e) {}
  } catch (err) {
    console.error('openBudgetAnalytics', err);
    try { alert('Ошибка аналитики бюджета: ' + (err && err.message ? err.message : err)); } catch (e2) {}
  }
}



function getAllTxYears() {
  var years = {};
  (state.transactions || []).forEach(function(t) {
    if (!t || !t.date) return;
    var s = String(t.date);
    var y = 0;
    // YYYY-MM-DD
    if (/^\d{4}/.test(s)) y = parseInt(s.slice(0, 4), 10);
    // DD.MM.YYYY or DD/MM/YYYY
    else {
      var m = s.match(/(\d{4})/);
      if (m) y = parseInt(m[1], 10);
    }
    if (y >= 2000 && y <= 2100) years[y] = true;
  });
  var nowY = new Date().getFullYear();
  // всегда показываем текущий год + все годы с операциями
  years[nowY] = true;
  return Object.keys(years).map(Number).sort(function(a, b) { return b - a; });
}

function getPeriodRange(period) {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  if (period === 'month') {
    const mm = String(m + 1).padStart(2, '0');
    const last = new Date(y, m + 1, 0).getDate();
    return { start: y + '-' + mm + '-01', end: y + '-' + mm + '-' + String(last).padStart(2, '0') };
  }
  if (period === 'prev_month') {
    const d = new Date(y, m - 1, 1);
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const last = new Date(yy, d.getMonth() + 1, 0).getDate();
    return { start: yy + '-' + mm + '-01', end: yy + '-' + mm + '-' + String(last).padStart(2, '0') };
  }
  if (period === 'year') {
    return { start: y + '-01-01', end: y + '-12-31' };
  }
  if (period === 'prev_year') {
    return { start: (y - 1) + '-01-01', end: (y - 1) + '-12-31' };
  }
  // конкретный год: y:2026
  if (typeof period === 'string' && period.indexOf('y:') === 0) {
    var yy = parseInt(period.slice(2), 10);
    if (yy) return { start: yy + '-01-01', end: yy + '-12-31' };
  }
  if (period === 'custom') {
    const from = state.analyticsCustomFrom || '2000-01-01';
    const to = state.analyticsCustomTo || '2100-12-31';
    return { start: from, end: to };
  }
  // all / default — всё время
  return { start: '2000-01-01', end: '2100-12-31' };
}

function openAnalytics(period) {
  if (period === 'year') period = 'y:' + new Date().getFullYear();
  state.analyticsPeriod = period || state.analyticsPeriod || 'month';
  // close any leftover modals/sheets so they cannot block analytics or home after
  document.querySelectorAll('[id^="modal-"], [id^="sheet-"]').forEach(function(m) {
    m.classList.add('hidden');
    m.style.pointerEvents = 'none';
  });
  try { renderAnalytics(); } catch (e) { console.error(e); }
  // Hide home/transactions so they do not show through transparent analytics
  try {
    var home = document.getElementById('screen-home');
    var tx = document.getElementById('screen-transactions');
    if (home) home.classList.add('hidden');
    if (tx) tx.classList.add('hidden');
  } catch (e) {}
  const screen = document.getElementById('screen-analytics');
  if (screen) {
    screen.classList.remove('hidden');
    screen.style.pointerEvents = 'auto';
    screen.style.display = '';
  }
  document.body.style.overflow = '';
  document.body.style.pointerEvents = '';
  try { applyCardOpacity(); } catch (e) {}
}

function closeAnalytics() {
  const screen = document.getElementById('screen-analytics');
  if (screen) {
    screen.classList.add('hidden');
    screen.style.pointerEvents = 'none';
  }
  // Restore home screen
  try {
    var home = document.getElementById('screen-home');
    var tx = document.getElementById('screen-transactions');
    if (home) home.classList.remove('hidden');
    if (tx) tx.classList.add('hidden');
  } catch (e) {}
  // Full unlock — analytics is a full-screen layer
  document.body.style.overflow = '';
  document.body.style.pointerEvents = '';
  document.querySelectorAll('[id^="modal-"], [id^="sheet-"]').forEach(function(m) {
    if (m.classList.contains('hidden')) m.style.pointerEvents = 'none';
  });
}

function toggleAnalyticsCat(catId) {
  if (!state.analyticsExpanded) state.analyticsExpanded = {};
  state.analyticsExpanded[catId] = !state.analyticsExpanded[catId];
  renderAnalytics();
}

function renderAnalyticsCategoryList(listEl, byCat, bySub, color) {
  if (!listEl) return;
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  if (!entries.length) {
    listEl.innerHTML = '<p class="text-muted text-sm">Нет данных за период</p>';
    return;
  }
  const max = entries[0][1] || 1;
  listEl.innerHTML = entries.map(function(pair) {
    const id = pair[0];
    const amount = pair[1];
    const cat = getCategory(id) || { name: 'Другое', emoji: '📦', subcategories: [] };
    const pct = Math.round(amount / max * 100);
    const subMap = bySub[id] || {};
    // Expand only if there are real subcategories with amounts (not only "_none")
    const realSubEntries = Object.entries(subMap).filter(function(sp) { return sp[0] !== '_none'; });
    const hasSubs = realSubEntries.length > 0;
    const expanded = !!(state.analyticsExpanded && state.analyticsExpanded[id] && hasSubs);
    let subRows = '';
    if (expanded && hasSubs) {
      const subEntries = realSubEntries.sort(function(a, b) { return b[1] - a[1]; });
      // include "_none" at end if present
      if (subMap['_none']) subEntries.push(['_none', subMap['_none']]);
      subRows = subEntries.map(function(sp) {
        const sid = sp[0];
        const samount = sp[1];
        let sname = 'Без подкатегории';
        if (sid !== '_none') {
          const found = (cat.subcategories || []).find(function(s) { return s.id === sid; });
          sname = found ? found.name : 'Подкатегория';
        }
        return '<div class="flex justify-between text-xs pl-6 py-0.5 text-muted">' +
          '<span>' + sname + '</span>' +
          '<span class="font-medium text-main">' + formatMoneyPlain(samount) + '</span></div>';
      }).join('');
    }
    const chevron = hasSubs ? (expanded ? '▾ ' : '▸ ') : '';
    const toggleAttr = hasSubs ? (' data-an-toggle="' + id + '"') : '';
    const btnClass = hasSubs ? 'w-full text-left' : 'w-full text-left pointer-events-none';
    return '<div class="an-cat-block">' +
      '<button type="button"' + toggleAttr + ' class="' + btnClass + '">' +
        '<div class="flex justify-between text-sm mb-1 gap-2">' +
          '<span class="fit-line flex-1">' + chevron + (cat.emoji || '📦') + ' ' + (cat.name || 'Другое') + '</span>' +
          '<span class="font-medium shrink-0 tabular-nums">' + formatMoneyPlain(amount) + '</span>' +
        '</div>' +
        '<div class="progress-bar mb-1"><div class="progress-fill" style="width:' + pct + '%;background:' + color + '"></div></div>' +
      '</button>' +
      (subRows ? '<div class="mb-2 space-y-0.5">' + subRows + '</div>' : '') +
    '</div>';
  }).join('');
}


function openAnalyticsCategoryPicker(kind) {
  kind = kind === 'income' ? 'income' : 'expense';
  var title = document.getElementById('an-cat-pick-title');
  if (title) title.textContent = kind === 'income' ? 'Доходы' : 'Расходы';
  var wrap = document.getElementById('an-cat-pick-grid');
  if (!wrap) return;
  var grid = wrap.querySelector('.grid') || wrap;
  var src = (state.categories && state.categories[kind]) ? state.categories[kind] : [];
  if ((!src || !src.length) && typeof DEFAULT_CATEGORIES !== 'undefined' && DEFAULT_CATEGORIES[kind]) {
    src = DEFAULT_CATEGORIES[kind];
  }
  var cats = (src || []).slice();
  var mode = (state.categorySortMode && state.categorySortMode[kind]) || 'alpha';
  if (mode === 'alpha') {
    cats.sort(function(a, b) {
      return String(a.name || '').localeCompare(String(b.name || ''), 'ru', { sensitivity: 'base' });
    });
  }
  if (!cats.length) {
    grid.innerHTML = '<p class="text-sm text-muted col-span-4 text-center py-6">Нет категорий</p>';
  } else {
    grid.innerHTML = cats.map(function(c) {
      return '<button type="button" data-an-cat="' + c.id + '" data-an-cat-kind="' + kind + '" class="flex flex-col items-center justify-center gap-1 input-surface border rounded-xl px-1 py-2.5 min-w-0 active:scale-[0.97] transition">' +
        '<span class="text-2xl leading-none">' + (c.emoji || '📦') + '</span>' +
        '<span class="text-[10px] text-main font-medium text-center leading-tight w-full truncate">' + (c.name || '') + '</span>' +
      '</button>';
    }).join('');
  }
  openModal('modal-an-cat-pick');
}

function renderAnalyticsCategoryGrids() {
  /* rows are static; picker opens on demand */
}



function fitTextToBox(el, maxPx, minPx) {
  if (!el) return;
  maxPx = maxPx || 14;
  minPx = minPx || 9;
  el.style.whiteSpace = 'nowrap';
  el.style.display = 'block';
  el.style.width = '100%';
  el.style.overflow = 'hidden';
  var size = maxPx;
  el.style.fontSize = size + 'px';
  // binary-ish shrink
  var guard = 20;
  while (guard-- > 0 && size > minPx && el.scrollWidth > el.clientWidth + 1) {
    size -= 0.5;
    el.style.fontSize = size + 'px';
  }
}

function openYearTotalsStats() {
  var year = new Date().getFullYear();
  // if analytics is on a specific year chip, use that
  var p = state.analyticsPeriod || '';
  if (typeof p === 'string' && p.indexOf('y:') === 0) {
    var yy = parseInt(p.slice(2), 10);
    if (yy) year = yy;
  }
  var nowY = new Date().getFullYear();
  var nowM = new Date().getMonth();
  var sub = document.getElementById('yt-sub');
  if (sub) sub.textContent = year + ' год · доходы, расходы и разница по месяцам';

  var totInc = 0, totExp = 0;
  var rows = [];
  for (var m = 0; m < 12; m++) {
    var prefix = year + '-' + String(m + 1).padStart(2, '0');
    var inc = 0, exp = 0;
    (state.transactions || []).forEach(function(t) {
      if (!t || !t.date || String(t.date).slice(0, 7) !== prefix) return;
      var a = Number(t.amount) || 0;
      if (t.type === 'income') inc += a;
      else if (t.type === 'expense') exp += a;
    });
    totInc += inc;
    totExp += exp;
    rows.push({
      m: m,
      inc: inc,
      exp: exp,
      diff: inc - exp,
      isFuture: year > nowY || (year === nowY && m > nowM),
      isCurrent: year === nowY && m === nowM
    });
  }
  var totDiff = totInc - totExp;
  var elI = document.getElementById('yt-income');
  var elE = document.getElementById('yt-expense');
  var elD = document.getElementById('yt-diff');
  if (elI) {
    elI.textContent = '+' + formatMoneyPlain(totInc);
    elI.className = 'text-emerald-500 font-semibold tabular-nums';
  }
  if (elE) {
    elE.textContent = '−' + formatMoneyPlain(totExp);
    elE.className = 'text-rose-500 font-semibold tabular-nums';
  }
  if (elD) {
    elD.textContent = (totDiff >= 0 ? '+' : '') + formatMoneyPlain(totDiff);
    elD.className = 'font-bold tabular-nums ' + (totDiff >= 0 ? 'text-emerald-500' : 'text-rose-500');
  }

  var list = document.getElementById('yt-months');
  if (list) {
    var maxAbs = 1;
    rows.forEach(function(r) {
      maxAbs = Math.max(maxAbs, r.inc, r.exp, Math.abs(r.diff));
    });
    list.innerHTML = rows.map(function(r) {
      var name = (typeof MONTH_NAMES_RU !== 'undefined' ? MONTH_NAMES_RU[r.m] : ('М' + (r.m + 1))) + ' ' + year;
      var opacity = r.isFuture && r.inc === 0 && r.exp === 0 ? 'opacity-50' : '';
      var border = r.isCurrent ? 'border:2px solid #0284c7;' : '';
      var dCls = r.diff >= 0 ? 'text-emerald-500' : 'text-rose-500';
      var wInc = Math.round(r.inc / maxAbs * 100);
      var wExp = Math.round(r.exp / maxAbs * 100);
      return '<div class="input-surface rounded-xl px-3 py-2.5 ' + opacity + '" style="' + border + '">' +
        '<div class="flex items-center justify-between gap-2 mb-1.5">' +
          '<span class="text-sm font-semibold text-main">' + name + (r.isCurrent ? ' · сейчас' : '') + '</span>' +
          '<span class="text-sm font-bold tabular-nums ' + dCls + '">' + (r.diff >= 0 ? '+' : '') + formatMoneyPlain(r.diff) + '</span>' +
        '</div>' +
        '<div class="flex justify-between items-center gap-2 mb-1.5 min-w-0">' +
          '<span class="text-[13px] font-medium text-emerald-500 tabular-nums min-w-0 fit-line">+' + formatMoneyPlain(r.inc) + '</span>' +
          '<span class="text-[13px] font-medium text-rose-500 tabular-nums min-w-0 fit-line text-right">−' + formatMoneyPlain(r.exp) + '</span>' +
        '</div>' +
        '<div class="h-1.5 rounded-full bg-black/5 overflow-hidden flex">' +
          '<div class="h-full" style="width:' + wInc + '%;background:#10b981;"></div>' +
          '<div class="h-full" style="width:' + wExp + '%;background:#f43f5e;"></div>' +
        '</div>' +
      '</div>';
    }).join('');
  }
  var sum = document.getElementById('yt-summary');
  if (sum) sum.classList.remove('yt-collapsed');

  openModal('modal-year-totals');

  // Плавное полное скрытие сводки при скролле (без компактных цифр)
  if (list && !list._ytScrollBound) {
    list._ytScrollBound = true;
    var ticking = false;
    var collapsed = false;
    list.addEventListener('scroll', function() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function() {
        ticking = false;
        var top = list.scrollTop;
        // hysteresis: collapse after 48px, expand only near top
        var next = collapsed ? (top > 16) : (top > 48);
        if (next === collapsed) return;
        collapsed = next;
        var s = document.getElementById('yt-summary');
        if (!s) return;
        if (collapsed) {
          s.classList.add('yt-collapsed');
        } else {
          // force reflow so expand transition always runs
          s.classList.remove('yt-collapsed');
          void s.offsetHeight;
        }
      });
    }, { passive: true });
  }
  if (list) list.scrollTop = 0;
}

function openCategoryYearStats(catId, kind, compare) {
  try { closeModal('modal-an-cat-pick'); } catch (e) {}
  kind = kind === 'income' ? 'income' : 'expense';
  var cat = getCategory(catId) || { name: 'Категория', emoji: '📦' };
  var year = new Date().getFullYear();
  var prevYear = year - 1;
  var nowM = new Date().getMonth();
  state._cysCatId = catId;
  state._cysKind = kind;
  var cmpCb = document.getElementById('cys-compare');
  if (cmpCb && compare === undefined) compare = cmpCb.checked;
  else if (cmpCb) cmpCb.checked = !!compare;
  var emojiEl = document.getElementById('cys-emoji');
  var nameEl = document.getElementById('cys-name');
  var subEl = document.getElementById('cys-sub');
  if (emojiEl) emojiEl.textContent = cat.emoji || '📦';
  if (nameEl) nameEl.textContent = cat.name || 'Категория';
  if (subEl) subEl.textContent = (kind === 'income' ? 'Доход' : 'Расход') + ' · ' + year + ' год по месяцам';

  var total = 0, maxAmt = 0, monthsWith = 0;
  var rows = [];
  for (var m = 0; m < 12; m++) {
    var spent = 0;
    try { spent = getSpentForMonth(catId, year, m, kind) || 0; } catch (e) { spent = 0; }
    total += spent;
    if (spent > maxAmt) maxAmt = spent;
    if (spent > 0) monthsWith++;
    rows.push({ m: m, spent: spent, isFuture: m > nowM });
  }
  var avg = monthsWith > 0 ? total / monthsWith : 0;
  var tEl = document.getElementById('cys-total');
  var aEl = document.getElementById('cys-avg');
  var xEl = document.getElementById('cys-max');
  if (tEl) tEl.textContent = formatMoneyPlain(total);
  if (aEl) aEl.textContent = formatMoneyPlain(avg);
  if (xEl) xEl.textContent = formatMoneyPlain(maxAmt);
  requestAnimationFrame(function() {
    fitTextToBox(tEl, 13, 8);
    fitTextToBox(aEl, 13, 8);
    fitTextToBox(xEl, 13, 8);
  });

  var list = document.getElementById('cys-months');
  if (list) {
    var maxForBar = maxAmt > 0 ? maxAmt : 1;
    var accent = kind === 'income' ? '#10b981' : '#f43f5e';
    list.innerHTML = rows.map(function(r) {
      var pct = Math.round(r.spent / maxForBar * 100);
      var name = (typeof MONTH_NAMES_RU !== 'undefined' ? MONTH_NAMES_RU[r.m] : ('М ' + (r.m + 1))) + ' ' + year;
      var opacity = r.isFuture && r.spent === 0 ? 'opacity-50' : '';
      var prevSpent = 0;
      if (compare) {
        try { prevSpent = getSpentForMonth(catId, prevYear, r.m, kind) || 0; } catch (e) { prevSpent = 0; }
      }
      var prevLine = compare ? ('<div class="flex items-center justify-between gap-2 mt-1">' +
        '<span class="text-sm font-semibold text-muted">' + (typeof MONTH_NAMES_RU !== 'undefined' ? MONTH_NAMES_RU[r.m] : '') + ' ' + prevYear + '</span>' +
        '<span class="text-sm font-bold tabular-nums text-muted">' + formatMoneyPlain(prevSpent) + '</span>' +
      '</div>') : '';
      return '<div class="input-surface rounded-xl px-3 py-2.5 ' + opacity + '">' +
        '<div class="flex items-center justify-between gap-2 mb-1.5">' +
          '<span class="text-sm font-semibold text-main">' + name + '</span>' +
          '<span class="text-sm font-bold tabular-nums text-main">' + formatMoneyPlain(r.spent) + '</span>' +
        '</div>' +
        prevLine +
        '<div class="h-1.5 rounded-full bg-black/5 overflow-hidden mt-1">' +
          '<div class="h-full rounded-full" style="width:' + pct + '%;background:' + accent + ';"></div>' +
        '</div>' +
      '</div>';
    }).join('');
  }
  openModal('modal-cat-year-stats');
}

function renderAnalytics() {
  var period = state.analyticsPeriod || 'month';
  // legacy → конкретный год
  if (period === 'year') {
    period = 'y:' + new Date().getFullYear();
    state.analyticsPeriod = period;
  } else if (period === 'prev_year') {
    period = 'y:' + (new Date().getFullYear() - 1);
    state.analyticsPeriod = period;
  }
  let start, end;
  try {
    ({ start: start, end: end } = getPeriodRange(period));
  } catch (e) {
    console.error(e);
    start = '2000-01-01';
    end = '2100-12-31';
  }

  // custom period UI
  const customBlock = document.getElementById('custom-period-block');
  if (customBlock) {
    if (period === 'custom') {
      customBlock.classList.remove('hidden');
      const fromEl = document.getElementById('an-date-from');
      const toEl = document.getElementById('an-date-to');
      if (fromEl && !fromEl.value && state.analyticsCustomFrom) fromEl.value = state.analyticsCustomFrom;
      if (toEl && !toEl.value && state.analyticsCustomTo) toEl.value = state.analyticsCustomTo;
      if (fromEl && !fromEl.value) {
        const n = new Date();
        fromEl.value = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-01';
      }
      if (toEl && !toEl.value) {
        toEl.value = new Date().toISOString().slice(0, 10);
      }
    } else {
      customBlock.classList.add('hidden');
    }
  }

  const label = document.getElementById('an-period-label');
  if (label) {
    var names = { month: 'Этот месяц', prev_month: 'Прошлый месяц', year: 'Этот год', prev_year: 'Прошлый год', all: 'Всё время', custom: 'Свой период' };
    var title = names[period] || period;
    if (typeof period === 'string' && period.indexOf('y:') === 0) title = period.slice(2) + ' год';
    label.textContent = title + ': ' + start + ' — ' + end;
  }

  const txs = (state.transactions || []).filter(function(t) {
    return t.date && t.date >= start && t.date <= end;
  });
  let income = 0, expense = 0;
  const byExpCat = {};
  const byIncCat = {};
  const byExpSub = {}; // { catId: { subId: amount } }
  const byIncSub = {};

  txs.forEach(function(t) {
    if (t.type === 'income') {
      income += t.amount;
      const cid = t.categoryId || '_none';
      byIncCat[cid] = (byIncCat[cid] || 0) + t.amount;
      if (!byIncSub[cid]) byIncSub[cid] = {};
      const sid = t.subcategoryId || '_none';
      byIncSub[cid][sid] = (byIncSub[cid][sid] || 0) + t.amount;
    } else if (t.type === 'expense') {
      expense += t.amount;
      const cid = t.categoryId || '_none';
      byExpCat[cid] = (byExpCat[cid] || 0) + t.amount;
      if (!byExpSub[cid]) byExpSub[cid] = {};
      const sid = t.subcategoryId || '_none';
      byExpSub[cid][sid] = (byExpSub[cid][sid] || 0) + t.amount;
    }
  });

  const incEl = document.getElementById('an-income');
  const expEl = document.getElementById('an-expense');
  const diffEl = document.getElementById('an-diff');
  if (incEl) incEl.textContent = '+' + formatMoneyPlain(income);
  if (expEl) expEl.textContent = '−' + formatMoneyPlain(expense);
  if (diffEl) {
    const diff = income - expense;
    diffEl.textContent = (diff >= 0 ? '+' : '') + formatMoneyPlain(diff);
    diffEl.className = 'font-bold ' + (diff >= 0 ? 'text-emerald-400' : 'text-rose-400');
  }

  renderAnalyticsCategoryList(document.getElementById('analytics-by-category'), byExpCat, byExpSub, '#f43f5e');
  renderAnalyticsCategoryList(document.getElementById('analytics-by-income'), byIncCat, byIncSub, '#10b981');

  // Полный ряд периодов: месяцы + годы с операциями + всё время + свой
  try {
    var chips = document.getElementById('an-period-chips');
    if (chips) {
      var years = getAllTxYears();
      var items = [
        { key: 'month', label: 'Этот месяц' },
        { key: 'prev_month', label: 'Прошлый месяц' }
      ];
      years.forEach(function(yy) {
        items.push({ key: 'y:' + yy, label: String(yy) });
      });
      items.push({ key: 'all', label: 'Всё время' });
      items.push({ key: 'custom', label: 'Свой период' });
      var curY = new Date().getFullYear();
      chips.innerHTML = items.map(function(it) {
        var on = (period === it.key) ||
          (period === 'year' && it.key === ('y:' + curY)) ||
          (period === 'prev_year' && it.key === ('y:' + (curY - 1)));
        return '<button type="button" data-period="' + it.key + '" class="an-period px-3 py-1.5 rounded-lg text-xs font-medium ' +
          (on ? 'bg-primary-600 text-white' : 'card-surface text-main') + '">' + it.label + '</button>';
      }).join('');
    }
  } catch (eChips) { console.error('period chips', eChips); }
  try { renderAnalyticsCategoryGrids(); } catch (eG) { console.error('cat grids', eG); }
}




const BLOCK_LABELS = {
  budgetsExpense: 'Бюджеты · Расходы',
  budgetsIncome: 'Бюджеты · Доходы',
  budgets: 'Бюджеты',
  accounts: 'Мои счета',
  debts: 'Долги',
  operations: 'Последние операции',
};


function renderAccountsOrderList() {
  const list = document.getElementById('accounts-order-list');
  if (!list) return;
  const order = ensureAccountsOrder();
  const folders = state.folders || [];
  const folderMap = Object.fromEntries(folders.map(f => [f.id, f]));
  list.innerHTML = order.map((key, i) => {
    let label = key;
    if (key.startsWith('f:')) {
      const f = folderMap[key.slice(2)];
      label = `${f?.icon || '📁'} ${f?.name || 'Папка'} (папка)`;
    } else if (key.startsWith('a:')) {
      const a = getAccount(key.slice(2));
      label = `${a?.icon || '💳'} ${a?.name || 'Счёт'}`;
    }
    return `
      <div class="flex items-center gap-2 input-surface rounded-xl px-3 py-2">
        <span class="flex-1 text-sm text-main truncate">${label}</span>
        <button type="button" data-move-acc="${i}" data-move-dir="-1" class="w-8 h-8 rounded-lg input-surface border text-sm ${i===0?'opacity-30 pointer-events-none':''}">↑</button>
        <button type="button" data-move-acc="${i}" data-move-dir="1" class="w-8 h-8 rounded-lg input-surface border text-sm ${i===order.length-1?'opacity-30 pointer-events-none':''}">↓</button>
      </div>`;
  }).join('') || '<p class="text-xs text-muted">Нет счетов</p>';
}

function moveAccountItem(index, dir) {
  try {
    const order = ensureAccountsOrder();
    const newIndex = index + dir;
    if (newIndex < 0 || newIndex >= order.length) return;
    const tmp = order[index];
    order[index] = order[newIndex];
    order[newIndex] = tmp;
    state.accountsOrder = order;
    saveData();
    renderAccountsOrderList();
    renderAccounts();
  } catch (e) {
    console.error(e);
    alert('Ошибка: ' + e.message);
  }
}



function normalizeBlockOrder(order) {
  const allowed = ['budgetsExpense', 'budgetsIncome', 'accounts', 'debts', 'operations'];
  let src = Array.isArray(order) ? order.slice() : [];
  // migrate legacy "budgets"
  if (src.indexOf('budgets') >= 0) {
    src = src.filter(function(k) { return k !== 'budgets'; });
    var i = 0;
    // insert expense+income at start of former budgets position — append if missing
    if (src.indexOf('budgetsExpense') < 0) src.splice(i++, 0, 'budgetsExpense');
    if (src.indexOf('budgetsIncome') < 0) src.splice(i++, 0, 'budgetsIncome');
  }
  var out = [];
  src.forEach(function(k) {
    if (allowed.indexOf(k) >= 0 && out.indexOf(k) < 0) out.push(k);
  });
  allowed.forEach(function(k) {
    if (out.indexOf(k) < 0) out.push(k);
  });
  return out;
}

function applyBlockOrder() {
  try {
    const main = document.querySelector('#screen-home main');
    if (!main) return;
    const blocks = {
      budgetsExpense: document.getElementById('block-budgets-expense'),
      budgetsIncome: document.getElementById('block-budgets-income'),
      accounts: document.getElementById('block-accounts'),
      debts: document.getElementById('block-debts'),
      operations: document.getElementById('block-operations'),
    };
    const order = normalizeBlockOrder(state.blockOrder);
    order.forEach(key => {
      if (blocks[key]) main.appendChild(blocks[key]);
    });
    // Visibility
    var hidden = state.hiddenBlocks || [];
    Object.keys(blocks).forEach(function(key) {
      if (blocks[key]) blocks[key].classList.toggle('hidden', hidden.indexOf(key) >= 0);
    });
    // Sync checkboxes
    ['budgetsExpense','budgetsIncome','accounts','debts','operations'].forEach(function(key) {
      var cb = document.getElementById('vis-' + key);
      if (cb) cb.checked = hidden.indexOf(key) < 0;
    });
    var hb = document.getElementById('toggle-hide-balances');
    if (hb) hb.checked = !!state.hideBalances;
    // Hide balances
    applyHideBalances();
  } catch (e) {
    console.warn('applyBlockOrder', e);
  }
}

function applyHideBalances() {
  var hide = !!state.hideBalances;
  var totalEl = document.getElementById('total-balance-amount');
  if (totalEl) totalEl.textContent = hide ? '••••' : (totalEl.dataset.real || totalEl.textContent);
  document.querySelectorAll('#accounts-list .tabular-nums, #accounts-list [class*="font-semibold"]').forEach(function(el) {
    if (!el.dataset.real && el.textContent && /[0-9]/.test(el.textContent)) el.dataset.real = el.textContent;
    if (hide && el.dataset.real) el.textContent = '••••';
    else if (!hide && el.dataset.real) el.textContent = el.dataset.real;
  });
}


function toggleOrderPanel(panelId) {
  document.querySelectorAll('.order-acc-panel').forEach(function(p) {
    if (p.id === 'order-panel-' + panelId) {
      p.classList.toggle('hidden');
    } else {
      p.classList.add('hidden');
    }
  });
  document.querySelectorAll('.order-acc-btn').forEach(function(btn) {
    var open = btn.getAttribute('data-order-panel') === panelId &&
      !document.getElementById('order-panel-' + panelId).classList.contains('hidden');
    var ch = btn.querySelector('.order-acc-chevron');
    if (ch) ch.style.transform = open ? 'rotate(180deg)' : 'rotate(0deg)';
  });
}

function renderBlockOrderList() {
  const list = document.getElementById('block-order-list');
  if (!list) return;
  const order = normalizeBlockOrder(state.blockOrder);
  state.blockOrder = order;
  list.innerHTML = order.map((key, i) => `
    <div class="flex items-center gap-2 input-surface rounded-xl px-3 py-2.5">
      <span class="flex-1 text-sm font-medium text-main">${BLOCK_LABELS[key] || key}</span>
      <button type="button" data-move-block="${i}" data-move-dir="-1" class="w-8 h-8 rounded-lg input-surface border text-sm ${i===0?'opacity-30 pointer-events-none':''}">↑</button>
      <button type="button" data-move-block="${i}" data-move-dir="1" class="w-8 h-8 rounded-lg input-surface border text-sm ${i===order.length-1?'opacity-30 pointer-events-none':''}">↓</button>
    </div>
  `).join('');
}

function moveBlock(index, dir) {
  try {
    const order = normalizeBlockOrder(state.blockOrder);
    const newIndex = index + dir;
    if (newIndex < 0 || newIndex >= order.length) return;
    const tmp = order[index];
    order[index] = order[newIndex];
    order[newIndex] = tmp;
    state.blockOrder = order;
    saveData();
    renderBlockOrderList();
    applyBlockOrder();
  } catch (e) {
    console.error(e);
    alert('Ошибка порядка блоков: ' + e.message);
  }
}



function fitTextElement(el) {
  if (!el || !el.isConnected) return;
  el.style.fontSize = '';
  el.classList.remove('fit-done');
  el.style.whiteSpace = 'nowrap';
  el.style.overflow = 'hidden';
  el.style.minWidth = '0';
  const style = window.getComputedStyle(el);
  const base = parseFloat(style.fontSize) || 16;
  // Ensure we have a measurable box
  let available = el.clientWidth;
  if (available < 8 && el.parentElement) {
    const pw = el.parentElement.clientWidth;
    const siblings = Array.from(el.parentElement.children);
    // rough: use parent width
    available = pw;
  }
  if (available < 8) return;
  let size = base;
  const min = Math.max(9, base * 0.5);
  let guard = 0;
  while (el.scrollWidth > el.clientWidth + 1 && size > min && guard < 48) {
    size -= 0.5;
    el.style.fontSize = size + 'px';
    guard++;
  }
  el.classList.add('fit-done');
}



function fitBudgetAnalyticsCards() {
  const modal = document.getElementById('modal-budget-analytics');
  if (!modal || modal.classList.contains('hidden')) return;
  function shrinkEl(el, minRatio, absMin) {
    if (!el) return;
    el.style.whiteSpace = 'nowrap';
    el.style.overflow = 'hidden';
    el.style.textOverflow = 'clip';
    el.style.minWidth = '0';
    el.style.maxWidth = '100%';
    el.style.width = '100%';
    el.style.display = 'block';
    el.style.fontSize = '';
    void el.offsetWidth;
    const base = parseFloat(window.getComputedStyle(el).fontSize) || 12;
    let size = base;
    const min = Math.max(absMin || 7, base * (minRatio || 0.4));
    el.style.fontSize = size + 'px';
    let guard = 0;
    while (el.scrollWidth > el.clientWidth + 1 && size > min && guard < 50) {
      size -= 0.5;
      el.style.fontSize = size + 'px';
      guard++;
    }
  }
  ['ba-current', 'ba-avg', 'ba-ok'].forEach(function(id) {
    shrinkEl(document.getElementById(id), 0.4, 8);
  });
  try {
    modal.querySelectorAll('.card-surface p, #ba-current-pct, #ba-ok-pct, #ba-subtitle, #ba-carry').forEach(function(el) {
      // skip amount elements already fitted
      if (el.id === 'ba-current' || el.id === 'ba-avg' || el.id === 'ba-ok') return;
      shrinkEl(el, 0.35, 6);
    });
  } catch (e) {}
}

function fitSummaryCards() {
  const ids = ['month-income', 'month-expense', 'month-diff', 'year-income', 'year-expense', 'year-diff'];
  const els = ids.map(function(id) { return document.getElementById(id); }).filter(Boolean);
  if (!els.length) return;
  // Reset and lock shared size
  els.forEach(function(el) {
    el.style.fontSize = '';
    el.style.whiteSpace = 'nowrap';
    el.style.overflow = 'hidden';
    el.style.textOverflow = 'clip';
    el.style.minWidth = '0';
    el.style.width = '100%';
    el.classList.remove('fit-done');
  });
  // force layout
  void els[0].offsetWidth;
  const base = parseFloat(window.getComputedStyle(els[0]).fontSize) || 16;
  let size = base;
  const min = Math.max(9, base * 0.45);
  let guard = 0;
  function needsShrink() {
    return els.some(function(el) {
      return el.scrollWidth > el.clientWidth + 0.5;
    });
  }
  // First apply base to all
  els.forEach(function(el) { el.style.fontSize = size + 'px'; });
  while (needsShrink() && size > min && guard < 60) {
    size -= 0.5;
    els.forEach(function(el) { el.style.fontSize = size + 'px'; });
    guard++;
  }
  // Final pass: enforce identical computed size
  els.forEach(function(el) {
    el.style.fontSize = size + 'px';
    el.classList.add('fit-done');
  });
}

var __fitRunning = false;
function fitAllLines(root) {
  if (__fitRunning) return;
  __fitRunning = true;
  try {

  const scope = root && root.querySelectorAll ? root : document;
  const skip = {
    'month-income': 1, 'month-expense': 1, 'month-diff': 1,
    'year-income': 1, 'year-expense': 1, 'year-diff': 1
  };
  const nodes = scope.querySelectorAll('.fit-line');
  nodes.forEach(function(el) {
    if (el.id && skip[el.id]) return;
    fitTextElement(el);
  });
  } finally { __fitRunning = false; }
}


function renderAll() {
  try { recalculateBalances(); } catch (e) {}
  try {
    document.documentElement.classList.remove('sheet-open');
    document.body.classList.remove('sheet-open');
  } catch (e) {}
  try { applyGreeting(); } catch (e) {}
  renderSummaries();
  renderHomeBudgets();
  renderHomeDebts();
  renderAccounts();
  renderRecent();
  applyBlockOrder();
  if (!document.getElementById('screen-transactions').classList.contains('hidden')) {
    renderAllTransactions();
  }
  try { requestAnimationFrame(function() { requestAnimationFrame(function() { fitAllLines(); fitSummaryCards(); }); }); } catch (e) {}
}

// ==================== Init ====================



function applyAutoSaveTxToggle() {
  var btn = document.getElementById('toggle-auto-save-tx');
  var knob = document.getElementById('toggle-auto-save-tx-knob');
  if (!btn || !knob) return;
  btn.style.width = '52px';
  btn.style.height = '30px';
  btn.style.borderRadius = '9999px';
  btn.style.position = 'relative';
  knob.style.width = '24px';
  knob.style.height = '24px';
  knob.style.top = '3px';
  knob.style.left = '3px';
  knob.style.position = 'absolute';
  knob.style.borderRadius = '9999px';
  knob.style.transition = 'transform 0.2s ease';
  if (state.autoSaveTx) {
    btn.style.background = '#0284c7';
    knob.style.transform = 'translateX(22px)';
  } else {
    btn.style.background = '#94a3b8';
    knob.style.transform = 'translateX(0)';
  }
}

function openSettings() {
  try { applyHapticToggle(); } catch (e) {}
  try {
    var r = document.getElementById('opacity-range');
    if (r) r.value = String(Math.round((Number(state.cardOpacity) || 0.55) * 100));
  } catch (e) {}
  try {
    try { renderBlockOrderList(); } catch (e) { console.warn('block order', e); }
    try { renderAccountsOrderList(); } catch (e) { console.warn('acc order', e); }
    try { applyBudgetCols(); } catch (e) {}
    try { applyCardOpacity(); } catch (e) {}
    try { applyGreeting(); } catch (e) {}
    try { renderActionOrderList(); } catch (e) {}
    try { applyAutoSaveTxToggle(); } catch (e) {}
    try { syncWallpaperToggle(); } catch (e) {}
    try { renderColorSchemes(); syncColorSchemeToggle(); } catch (e) {}
    openModal('modal-settings');
  } catch (e) {
    console.error(e);
    alert('Ошибка открытия настроек: ' + e.message);
  }
}
window.openSettings = openSettings;
window.setBudgetPeriodUI = setBudgetPeriodUI;

function handleSettingsClick(e) {
  const btn = e.target.closest('button');
  if (!btn || !btn.id) return;
  const id = btn.id;
  try {
    if (id === 'theme-dark') { setTheme('dark'); return; }
    if (id === 'theme-light') { setTheme('light'); return; }
    if (id === 'font-sm') { setFontScale('sm'); return; }
    if (id === 'font-md') { setFontScale('md'); return; }
    if (id === 'font-lg') { setFontScale('lg'); return; }
    if (id === 'font-xl') { setFontScale('xl'); return; }
    if (id === 'sum-sec-year') { setSummarySecondary('year'); return; }
    if (id === 'sum-sec-prev') { setSummarySecondary('prev_month'); return; }
    if (id === 'sum-ord-month') { setSummaryOrder('month_first'); return; }
    if (id === 'sum-ord-sec') { setSummaryOrder('secondary_first'); return; }
    if (id === 'budget-cols-1') { setBudgetCols(1); return; }
    if (id === 'budget-cols-2') { setBudgetCols(2); return; }
    if (id === 'btn-wallpaper') {
      closeAllModals();
      try { renderBgPresets(); } catch (e) {}
      openModal('modal-wallpaper');
      return;
    }
    if (id === 'btn-manage-accounts') { renderManageAccounts(); openModal('modal-manage-accounts'); return; }
    if (id === 'btn-manage-folders') { openManageFolders(); return; }
    if (id === 'btn-manage-categories') {
      state.catTab = 'expense';
      renderManageCategories();
      openModal('modal-manage-categories');
      return;
    }
    if (id === 'toggle-auto-save-tx') {
      state.autoSaveTx = !state.autoSaveTx;
      try { saveData(); } catch (e) {}
      applyAutoSaveTxToggle();
      return;
    }
    if (id === 'btn-manage-budgets') { try { renderManageBudgets(); } catch(e){ console.error(e); } try { var h=document.getElementById('screen-home'); if(h) h.classList.add('hidden'); } catch(e2){} openModal('modal-manage-budgets'); return; }
    if (id === 'btn-export-json') { exportJSON(); return; }
    if (id === 'btn-share-telegram') { shareToTelegram(); return; }
    if (id === 'btn-import-json') { triggerImportFile(); return; }
    if (id === 'btn-import-paste') { openImportPaste(); return; }
    if (id === 'btn-import-paste-apply') { var ta = document.getElementById('import-paste-text'); importJSONText(ta && ta.value); return; }
    if (id === 'btn-export') { exportCSV(); return; }
    if (id === 'btn-clear-data') { clearAllData(); return; }
  } catch (err) {
    console.error('settings action', id, err);
    alert('Ошибка: ' + (err.message || err));
  }
}

window.handleSettingsClick = handleSettingsClick;



document.addEventListener('input', function(e) {
  if (e.target && e.target.id === 'opacity-range' && e.isTrusted) {
    const pct = parseInt(e.target.value, 10);
    if (!Number.isFinite(pct)) return;
    state.cardOpacity = pct / 100;
    applyCardOpacity(true);
    try { saveData(); } catch (e2) {}
  }
});

document.addEventListener('click', function(e) {
  if (!e.target.closest('#toggle-haptic') && e.target.closest('button, [role="button"], .calc-btn')) haptic(12);
  // data-close (backdrop or X or cancel)
  const closeEl = e.target.closest('[data-close]');
  if (closeEl && closeEl.getAttribute('data-close')) {
    // only if click is directly on close control or backdrop, not a nested interactive that also has other actions
    if (!e.target.closest('[data-start-action], [data-move-action], [data-move-acc], [data-move-block], [data-delete-tx], [data-an-toggle]')) {
      e.preventDefault();
      e.stopPropagation();
      const target = closeEl.getAttribute('data-close');
      if (target === 'modal-settings') {
        closeAllModals();
      } else if (target === 'sheet-account' || target === 'modal-wallpaper' || target === 'modal-transaction') {
        closeModal(target);
        try { closeCalcKeypad(); } catch (e) {}
        document.documentElement.classList.remove('sheet-open');
        document.body.classList.remove('sheet-open');
        hardUnlockBody();
      } else {
        closeModal(target);
        // return to settings layer if still open underneath
        try {
          const settings = document.getElementById('modal-settings');
          if (settings && !settings.classList.contains('hidden')) {
            settings.style.pointerEvents = 'auto';
          }
        } catch (e) {}
      }
      hardUnlockBody();
      setTimeout(forceUnlockIfIdle, 0);
      return;
    }
  }

  const btn = e.target.closest('button');
  if (!btn) return;

  const anToggle = btn.getAttribute('data-an-toggle');
  if (anToggle !== null) {
    e.preventDefault();
    e.stopPropagation();
    toggleAnalyticsCat(anToggle);
    return;
  }
  const startAct = btn.getAttribute('data-start-action');
  if (startAct) {
    e.preventDefault();
    e.stopPropagation();
    startAction(startAct);
    return;
  }
  const moveBud = btn.getAttribute('data-move-budget');
  if (moveBud !== null) {
    e.preventDefault();
    e.stopPropagation();
    moveBudgetItem(parseInt(moveBud, 10), parseInt(btn.getAttribute('data-move-dir') || '0', 10));
    return;
  }
  const moveCat = btn.getAttribute('data-move-cat');
  if (moveCat !== null) {
    e.preventDefault();
    e.stopPropagation();
    moveCategoryItem(parseInt(moveCat, 10), parseInt(btn.getAttribute('data-move-dir') || '0', 10));
    return;
  }
  const moveAct = btn.getAttribute('data-move-action');
  if (moveAct !== null) {
    e.preventDefault();
    e.stopPropagation();
    moveActionItem(parseInt(moveAct, 10), parseInt(btn.getAttribute('data-move-dir') || '0', 10));
    return;
  }
  const pickSubAttr = btn.getAttribute('data-pick-sub');
  if (btn.hasAttribute('data-pick-sub')) {
    e.preventDefault();
    e.stopPropagation();
    selectSubcategory(pickSubAttr || null);
    return;
  }
  const baId = btn.getAttribute('data-budget-analytics');
  if (baId) {
    e.preventDefault();
    e.stopPropagation();
    try { openBudgetAnalytics(baId); } catch (err) {
      console.error(err);
      try { alert('Ошибка: ' + (err && err.message ? err.message : err)); } catch (e2) {}
    }
    return;
  }
  // Analytics period chips
  if (btn.id === 'btn-an-period-stats') {
    e.preventDefault();
    e.stopPropagation();
    openYearTotalsStats();
    return;
  }
  if (btn.id === 'btn-an-cats-expense') {
    e.preventDefault();
    e.stopPropagation();
    openAnalyticsCategoryPicker('expense');
    return;
  }
  if (btn.id === 'btn-an-cats-income') {
    e.preventDefault();
    e.stopPropagation();
    openAnalyticsCategoryPicker('income');
    return;
  }
  const anCat = btn.getAttribute('data-an-cat');
  if (anCat) {
    e.preventDefault();
    e.stopPropagation();
    openCategoryYearStats(anCat, btn.getAttribute('data-an-cat-kind') || 'expense');
    return;
  }
  const anPeriod = btn.getAttribute('data-period');
  if (anPeriod && btn.classList.contains('an-period')) {
    e.preventDefault();
    e.stopPropagation();
    state.analyticsPeriod = anPeriod;
    try { renderAnalytics(); } catch (err) { console.error(err); }
    return;
  }
  if (btn.id === 'btn-apply-custom-period') {
    e.preventDefault();
    e.stopPropagation();
    var fromEl = document.getElementById('an-date-from');
    var toEl = document.getElementById('an-date-to');
    if (fromEl && fromEl.value) state.analyticsCustomFrom = fromEl.value;
    if (toEl && toEl.value) state.analyticsCustomTo = toEl.value;
    state.analyticsPeriod = 'custom';
    try { renderAnalytics(); } catch (err) { console.error(err); }
    return;
  }
  const baYear = btn.getAttribute('data-ba-year');
  if (baYear) {
    e.preventDefault();
    e.stopPropagation();
    state._baYear = parseInt(baYear, 10);
    if (state._baBudgetId) openBudgetAnalytics(state._baBudgetId);
    return;
  }
  const openDebtId = btn.getAttribute('data-open-debt');
  if (openDebtId) {
    e.preventDefault();
    e.stopPropagation();
    openRepayDebt(openDebtId);
    return;
  }
  const budStats = btn.getAttribute('data-budget-stats');
  if (budStats) {
    e.preventDefault();
    e.stopPropagation();
    try { openBudgetAnalytics(budStats); } catch (err) { console.error(err); }
    return;
  }
  const editBud = btn.getAttribute('data-edit-budget');
  if (editBud) {
    e.preventDefault();
    e.stopPropagation();
    openEditBudget(editBud);
    return;
  }
  const editCat = btn.getAttribute('data-edit-cat');
  if (editCat) {
    e.preventDefault();
    e.stopPropagation();
    openEditCategory(editCat, btn.getAttribute('data-edit-cat-type') || state.catTab);
    return;
  }
  const editTx = btn.getAttribute('data-edit-tx');
  if (editTx !== null) {
    e.preventDefault();
    e.stopPropagation();
    openEditTransaction(editTx);
    return;
  }
  const bgPreset = btn.getAttribute('data-bg-preset');
  if (bgPreset) {
    e.preventDefault();
    e.stopPropagation();
    setBgPreset(bgPreset);
    return;
  }
  const delTx = btn.getAttribute('data-delete-tx');
  if (delTx !== null) {
    e.preventDefault();
    e.stopPropagation();
    deleteTransaction(delTx);
    return;
  }
  const moveAcc = btn.getAttribute('data-move-acc');
  if (moveAcc !== null) {
    e.preventDefault();
    e.stopPropagation();
    moveAccountItem(parseInt(moveAcc, 10), parseInt(btn.getAttribute('data-move-dir') || '0', 10));
    return;
  }
  const moveIdx = btn.getAttribute('data-move-block');
  if (moveIdx !== null) {
    e.preventDefault();
    e.stopPropagation();
    moveBlock(parseInt(moveIdx, 10), parseInt(btn.getAttribute('data-move-dir') || '0', 10));
    return;
  }
  const orderBtn = e.target.closest('[data-order-panel]');
  if (orderBtn) {
    e.preventDefault();
    toggleOrderPanel(orderBtn.getAttribute('data-order-panel'));
    return;
  }

  // Icon pickers
  if (btn.classList.contains('edit-acc-icon') || btn.classList.contains('acc-icon')) {
    state.selectedIcon = btn.dataset.icon || state.selectedIcon;
    document.querySelectorAll('.edit-acc-icon, .acc-icon').forEach(b => {
      const on = b.dataset.icon === state.selectedIcon;
      b.classList.toggle('border-primary-500', on);
      b.classList.toggle('border-transparent', !on);
    });
    return;
  }

  const id = btn.id;
  if (!id) return;
  try {
    if (id === 'btn-add-debt') { e.preventDefault(); openCreateDebt(); return; }
    else if (id === 'btn-save-debt') { e.preventDefault(); saveDebt(); return; }
    else if (id === 'debt-kind-lent') { e.preventDefault(); setDebtKindUI('lent'); return; }
    else if (id === 'debt-kind-borrowed') { e.preventDefault(); setDebtKindUI('borrowed'); return; }
    else if (id === 'repay-mode-full') { e.preventDefault(); setRepayModeUI('full'); return; }
    else if (id === 'repay-mode-partial') { e.preventDefault(); setRepayModeUI('partial'); return; }
    else if (id === 'btn-confirm-repay') { e.preventDefault(); confirmRepayDebt(); return; }
    else if (id === 'btn-delete-debt') { e.preventDefault(); deleteDebt(); return; }
    else if (id === 'btn-save-edit-account') { e.preventDefault(); saveEditAccount(); }
    else if (id === 'btn-delete-account') { e.preventDefault(); deleteAccount(); }
    else if (id === 'btn-save-category') { e.preventDefault(); saveCategory(); }
    else if (id === 'btn-delete-category-full') { e.preventDefault(); deleteCategoryFull(); }
    else if (id === 'btn-save-budget') { e.preventDefault(); saveBudget(); }
    else if (id === 'budget-kind-expense') { e.preventDefault(); setBudgetKindUI('expense'); }
    else if (id === 'budget-kind-income') { e.preventDefault(); setBudgetKindUI('income'); }
    else if (id === 'btn-delete-budget') { e.preventDefault(); deleteBudget(); }
    else if (id === 'btn-save-folder') { e.preventDefault(); saveFolder(); }
    else if (id === 'btn-create-folder') { e.preventDefault(); closeModal('modal-manage-folders'); openCreateFolder(); }
    else if (id === 'btn-open-add-category') { e.preventDefault(); openAddCategory(); }
    else if (id === 'btn-add-sub') { e.preventDefault(); addSubcategory(); }
    else if (id === 'btn-create-budget') { e.preventDefault(); closeModal('modal-manage-budgets'); openCreateBudget(); }
    else if (id === 'btn-save-account') { e.preventDefault(); saveAccount(); }
    else if (id === 'btn-save-tx') { e.preventDefault(); saveTransaction(); }
    else if (id === 'btn-back-from-analytics') { e.preventDefault(); closeAnalytics(); }
    else if (id === 'btn-cat-sort-alpha') { e.preventDefault(); setCategorySortMode('alpha'); }
    else if (id === 'btn-cat-sort-manual') { e.preventDefault(); setCategorySortMode('manual'); }
    else if (id === 'budget-period-month') { e.preventDefault(); setBudgetPeriodUI('month'); }
    else if (id === 'budget-period-year') { e.preventDefault(); setBudgetPeriodUI('year'); }
    
  } catch (err) {
    console.error('click', id, err);
    alert('Ошибка: ' + (err.message || err));
  }
});


function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', function() {
    navigator.serviceWorker.register('./sw.js').then(function(reg){ try{ reg.update(); }catch(e){} return reg; }).then(function(reg) {
      try { reg.update(); } catch (e) {}
    }).catch(function(err) {
      console.warn('SW register failed', err);
    });
  });
}
registerServiceWorker();

document.addEventListener('DOMContentLoaded', () => {
  try { bindImportFileInput(); } catch (e) { console.warn(e); }
  try { checkLaunchQueue(); } catch (e) {}
  try { loadSharedFileIfAny(); } catch (e) {}
  try { hardUnlockBody(); } catch (e) {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  }

  loadData();
  try { state.blockOrder = normalizeBlockOrder(state.blockOrder); } catch (e) {}
  try { rollBudgetPeriods(); renderAll(); } catch (e) { console.error('renderAll', e); }
  // sheet actions built on open

  // Ensure all modals start non-interactive when hidden
  document.querySelectorAll('[id^="modal-"], [id^="sheet-"]').forEach(m => {
    if (m.classList.contains('hidden')) m.style.pointerEvents = 'none';
  });


  // data-close handled by document click delegation

  document.getElementById('btn-settings')?.addEventListener('click', openSettings);



  var hapticBtn = document.getElementById('toggle-haptic');
  if (hapticBtn) hapticBtn.addEventListener('click', function() {
    state.haptic = !state.haptic;
    applyHapticToggle();
    try { saveData(); } catch (e) {}
    if (state.haptic) haptic(20);
    try { localStorage.setItem('fino-haptic', state.haptic ? '1' : '0'); } catch (e) {}
  });


  var cysCmp = document.getElementById('cys-compare');
  if (cysCmp) cysCmp.addEventListener('change', function() {
    if (state._cysCatId) openCategoryYearStats(state._cysCatId, state._cysKind, this.checked);
  });


  // Calculator
  var amt = document.getElementById('input-amount');
  if (amt) amt.addEventListener('click', function(e) { e.preventDefault(); openCalcKeypad(); });
  document.getElementById('calc-done')?.addEventListener('click', closeCalcKeypad);
  document.querySelectorAll('[data-calc]').forEach(function(btn) {
    btn.addEventListener('click', function() { calcPress(this.getAttribute('data-calc')); });
  });


  // Visibility toggles
  ['budgetsExpense','budgetsIncome','accounts','debts','operations'].forEach(function(key) {
    var cb = document.getElementById('vis-' + key);
    if (cb) cb.addEventListener('change', function() {
      if (!state.hiddenBlocks) state.hiddenBlocks = [];
      var idx = state.hiddenBlocks.indexOf(key);
      if (this.checked && idx >= 0) state.hiddenBlocks.splice(idx, 1);
      else if (!this.checked && idx < 0) state.hiddenBlocks.push(key);
      try { saveData(); } catch (e) {}
      try { applyBlockOrder(); } catch (e) {}
    });
  });
  var hb = document.getElementById('toggle-hide-balances');
  if (hb) hb.addEventListener('change', function() {
    state.hideBalances = !!this.checked;
    try { saveData(); } catch (e) {}
    try { renderSummaries(); renderAccounts(); applyHideBalances(); } catch (e) {}
  });

  document.getElementById('toggle-total-balance')?.addEventListener('change', function(e) {
    state.showTotalBalance = !!e.target.checked;
    try { saveData(); } catch (e2) {}
    try { renderSummaries(); } catch (e3) {}
  });
  const nameInp = document.getElementById('input-user-name');
  if (nameInp) {
    nameInp.addEventListener('input', function() {
      state.userName = String(nameInp.value || '').slice(0, 20);
      var el = document.getElementById('home-greeting');
      if (el) el.textContent = 'Привет, ' + ((state.userName && state.userName.trim()) || 'друг');
    });
    nameInp.addEventListener('change', function() {
      state.userName = (String(nameInp.value || '').trim() || 'друг').slice(0, 20);
      applyGreeting();
      saveData();
    });
  }

  window.addEventListener('orientationchange', function() {
    setTimeout(lockWallpaperViewport, 50);
    setTimeout(lockWallpaperViewport, 300);
  });
  // Avoid resize-on-scroll jump: only relock when width changes
  var __wpW = window.innerWidth;
  window.addEventListener('resize', function() {
    if (Math.abs(window.innerWidth - __wpW) > 2) {
      __wpW = window.innerWidth;
      lockWallpaperViewport();
    }
  }, { passive: true });

  document.getElementById('modal-settings')?.addEventListener('click', handleSettingsClick);

  


  document.getElementById('btn-import-json')?.addEventListener('click', function(e) {
    e.preventDefault();
    e.stopPropagation();
    // Synchronous path required for installed PWA
    triggerImportFile();
  });
  document.getElementById('btn-import-paste')?.addEventListener('click', function(e) {
    e.preventDefault();
    e.stopPropagation();
    openImportPaste();
  });
  document.getElementById('btn-import-paste-apply')?.addEventListener('click', function(e) {
    e.preventDefault();
    var ta = document.getElementById('import-paste-text');
    importJSONText(ta && ta.value);
  });
  try { bindImportFileInput(); } catch (e) {}


  const opacityRange = document.getElementById('opacity-range');
  if (opacityRange) {
    opacityRange.addEventListener('input', function(e) {
      if (!e.isTrusted) return;
      const pct = parseInt(e.target.value, 10);
      if (!Number.isFinite(pct)) return;
      state.cardOpacity = pct / 100;
      applyCardOpacity(true);
      try { saveData(); } catch (e2) {}
    });
  }
  document.getElementById('btn-wallpaper')?.addEventListener('click', () => {
    closeModal('modal-settings');
    renderBgPresets();
    syncWallpaperToggle();
    openModal('modal-wallpaper');
  });
  document.getElementById('blur-range')?.addEventListener('input', (e) => {
    state.wallpaperBlur = parseInt(e.target.value, 10);
    const val = document.getElementById('blur-value');
    if (val) val.textContent = state.wallpaperBlur + ' px';
    applyWallpaper();
  });
  document.getElementById('blur-range')?.addEventListener('change', () => saveData());
  document.getElementById('toggle-wallpaper')?.addEventListener('click', () => {
    const hasWp = !!(state.wallpaper);
    if (hasWp) {
      // Turn off
      state.wallpaper = null;
      state.wallpaperBlur = 0;
      state.cardOpacity = 1;
      try { localStorage.setItem('fino-card-opacity', '1'); } catch (e) {}
      try { localStorage.removeItem(STORAGE_KEY + '_wp'); } catch (e) {}
      try { localStorage.removeItem('fino_data_v3_wp'); } catch (e) {}
    } else {
      // Turn on - select first preset
      if (BG_PRESETS.length) state.wallpaper = BG_PRESETS[0].id;
    }
    saveData();
    applyWallpaper();
    syncOpacitySliderLock();
    syncWallpaperToggle();
    renderBgPresets();
  });
  
  function syncWallpaperToggle() {
    const btn = document.getElementById('toggle-wallpaper');
    const grid = document.getElementById('bg-presets-grid');
    const hasWp = !!(state.wallpaper);
    if (btn) {
      btn.className = 'w-12 h-7 rounded-full relative transition-colors ' + (hasWp ? 'bg-primary-600' : 'bg-slate-600');
      const dot = btn.querySelector('span');
      if (dot) dot.style.transform = hasWp ? 'translateX(20px)' : 'translateX(0)';
    }
    if (grid) grid.classList.toggle('hidden', !hasWp);
    // Show/hide color schemes based on wallpaper
    const csSection = document.getElementById('color-schemes-section');
    if (csSection) csSection.classList.toggle('hidden', hasWp);
    if (!hasWp) renderColorSchemes();
  }
  window.syncWallpaperToggle = syncWallpaperToggle;

  // Color scheme toggle
  document.getElementById('toggle-colorscheme')?.addEventListener('click', function() {
    if (state.colorScheme) {
      setColorScheme(null);
    } else {
      // Turn on with first scheme
      setColorScheme(COLOR_SCHEMES[0].id);
    }
  });
  // Color scheme selection
  document.getElementById('color-schemes-grid')?.addEventListener('click', function(e) {
    const btn = e.target.closest('[data-color-scheme]');
    if (!btn) return;
    setColorScheme(btn.dataset.colorScheme);
  });

  document.getElementById('btn-manage-accounts')?.addEventListener('click', () => {
    renderManageAccounts();
    openModal('modal-manage-accounts');
  });
  document.getElementById('btn-add-account')?.addEventListener('click', function(e) {
    e.preventDefault();
    e.stopPropagation();
    try { openAddAccount(); } catch (err) { console.error(err); }
  });
  document.getElementById('btn-add-account-from-manage')?.addEventListener('click', () => {
    closeModal('modal-manage-accounts');
    openAddAccount();
  });
  
  document.querySelectorAll('.edit-acc-icon').forEach(btn => {
    btn.addEventListener('click', () => {
      state.selectedIcon = btn.dataset.icon;
      document.querySelectorAll('.edit-acc-icon').forEach(b => {
        b.classList.toggle('border-primary-500', b.dataset.icon === state.selectedIcon);
        b.classList.toggle('border-transparent', b.dataset.icon !== state.selectedIcon);
      });
    });
  });

  document.getElementById('btn-manage-categories')?.addEventListener('click', () => {
    state.catTab = 'expense';
    const te = document.getElementById('cat-tab-expense');
    const ti = document.getElementById('cat-tab-income');
    if (te) te.className = 'cat-tab flex-1 py-2 rounded-lg text-sm font-medium bg-rose-600 text-white';
    if (ti) ti.className = 'cat-tab flex-1 py-2 rounded-lg text-sm font-medium input-surface text-main';
    renderManageCategories();
    openModal('modal-manage-categories');
  });
  document.getElementById('btn-cat-sort-alpha')?.addEventListener('click', () => setCategorySortMode('alpha'));
  document.getElementById('btn-cat-sort-manual')?.addEventListener('click', () => setCategorySortMode('manual'));
  document.getElementById('cat-tab-expense')?.addEventListener('click', () => {
    state.catTab = 'expense';
    document.getElementById('cat-tab-expense').className = 'cat-tab flex-1 py-2 rounded-lg text-sm font-medium bg-rose-600 text-white';
    document.getElementById('cat-tab-income').className = 'cat-tab flex-1 py-2 rounded-lg text-sm font-medium input-surface text-main';
    renderManageCategories();
  });
  document.getElementById('cat-tab-income')?.addEventListener('click', () => {
    state.catTab = 'income';
    document.getElementById('cat-tab-income').className = 'cat-tab flex-1 py-2 rounded-lg text-sm font-medium bg-emerald-600 text-white';
    document.getElementById('cat-tab-expense').className = 'cat-tab flex-1 py-2 rounded-lg text-sm font-medium input-surface text-main';
    renderManageCategories();
  });

  
  

  document.querySelectorAll('.acc-icon').forEach(btn => {
    btn.addEventListener('click', () => {
      state.selectedIcon = btn.dataset.icon;
      document.querySelectorAll('.acc-icon').forEach(b => {
        b.classList.toggle('border-primary-500', b.dataset.icon === state.selectedIcon);
        b.classList.toggle('border-transparent', b.dataset.icon !== state.selectedIcon);
      });
    });
  });

  document.getElementById('btn-all-transactions')?.addEventListener('click', () => {
    try { var h=document.getElementById('screen-home'); if(h) h.classList.add('hidden'); } catch(e2){}
    state.txFilter = 'all';
    document.querySelectorAll('.tx-filter').forEach(b => {
      b.className = 'tx-filter px-3 py-1.5 rounded-lg text-xs font-medium input-surface text-muted';
    });
    const allBtn = document.querySelector('[data-filter="all"]');
    if (allBtn) allBtn.className = 'tx-filter px-3 py-1.5 rounded-lg text-xs font-medium bg-primary-600 text-white';
    renderAllTransactions();
    showScreen('transactions');
  });
  document.getElementById('btn-back-home')?.addEventListener('click', () => showScreen('home'));

  document.querySelectorAll('.tx-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      state.txFilter = btn.dataset.filter;
      document.querySelectorAll('.tx-filter').forEach(b => {
        b.className = 'tx-filter px-3 py-1.5 rounded-lg text-xs font-medium input-surface text-muted';
      });
      btn.className = 'tx-filter px-3 py-1.5 rounded-lg text-xs font-medium bg-primary-600 text-white';
      renderAllTransactions();
    });
  });

  document.getElementById('btn-manage-budgets')?.addEventListener('click', () => {
    renderManageBudgets();
    try { var h=document.getElementById('screen-home'); if(h) h.classList.add('hidden'); } catch(e2){}
    openModal('modal-manage-budgets');
  });

  document.querySelectorAll('.btn-all-budgets').forEach(function(btn) {
    btn.addEventListener('click', function() {
      renderManageBudgets();
      try { var h=document.getElementById('screen-home'); if(h) h.classList.add('hidden'); } catch(e2){}
      openModal('modal-manage-budgets');
    });
  });
  document.getElementById('btn-create-budget')?.addEventListener('click', function() {
    openCreateBudget();
  });

  window.addEventListener('resize', function() {
    try { fitAllLines(); } catch (e) {}
  });
  document.getElementById('card-month')?.addEventListener('click', () => openAnalytics('month'));
  document.getElementById('card-year')?.addEventListener('click', () => openAnalytics(state.summarySecondary === 'prev_month' ? 'prev_month' : 'year'));
  document.getElementById('btn-back-from-analytics')?.addEventListener('click', closeAnalytics);
});

window.openAccountSheet = openAccountSheet;

function fixIosViewportGap() {
  try {
    var bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#020617';
    var hasWp = document.body.classList.contains('has-wallpaper');
    document.documentElement.style.backgroundColor = hasWp ? '#0f172a' : bg;
    document.body.style.backgroundColor = hasWp ? 'transparent' : bg;
    var fill = document.getElementById('ios-bottom-fill');
    if (fill) {
      if (hasWp) fill.style.display = 'none';
      else {
        fill.style.display = '';
        fill.style.background = bg;
        fill.style.height = '';
      }
    }
    var layer = document.getElementById('wallpaper-layer');
    if (layer) {
      layer.style.zIndex = '0';
      layer.style.bottom = '0';
      layer.style.height = '100%';
      layer.style.minHeight = '-webkit-fill-available';
    }
  } catch (e) {}
}

window.addEventListener('pageshow', function() { fixIosViewportGap(); });
window.addEventListener('orientationchange', function() { setTimeout(fixIosViewportGap, 100); });
document.addEventListener('visibilitychange', function() {
  if (document.visibilityState === 'visible') setTimeout(fixIosViewportGap, 50);
});

try { if (window.syncWallpaperToggle) window.syncWallpaperToggle(); } catch (e) {}
try { applyColorScheme(); renderColorSchemes(); syncColorSchemeToggle(); } catch (e) {}

window.openBudgetAnalytics = openBudgetAnalytics;
window.openAddAccount = openAddAccount;
window.openCreateDebt = openCreateDebt;
window.openRepayDebt = openRepayDebt;
window.selectCategory = selectCategory;
window.openEditAccount = openEditAccount;
window.deleteCategory = deleteCategory;
window.openEditBudget = openEditBudget;
window.moveBlock = moveBlock;
window.openEditCategory = openEditCategory;
window.selectCatIcon = selectCatIcon;
window.removeSub = removeSub;
window.openAddCategory = openAddCategory;
window.openSettings = openSettings;
window.setBudgetPeriodUI = setBudgetPeriodUI;
window.toggleFolder = toggleFolder;
window.openEditFolder = openEditFolder;
window.deleteFolder = deleteFolder;
window.openManageFolders = openManageFolders;
window.moveAccountItem = moveAccountItem;
window.closeAllModals = closeAllModals;
window.selectSubcategory = selectSubcategory;
window.deleteTransaction = deleteTransaction;
window.shareToTelegram = shareToTelegram;
window.exportJSON = exportJSON;
