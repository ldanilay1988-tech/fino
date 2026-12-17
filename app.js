
// ==================== Calculator keypad ====================
var calcExpr = '';

function openCalcKeypad() {
  var kp = document.getElementById('calc-keypad');
  if (!kp) return;
  var inp = document.getElementById('input-amount');
  calcExpr = inp ? (inp.value || '') : '';
  updateCalcDisplay();
  kp.classList.remove('hidden');
}

function closeCalcKeypad() {
  var kp = document.getElementById('calc-keypad');
  if (kp) kp.classList.add('hidden');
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
      if (data.wallpaper !== undefined) state.wallpaper = data.wallpaper;
      else state.wallpaper = localStorage.getItem(STORAGE_KEY + '_wp') || null;
      if (data.wallpaperBlur !== undefined) state.wallpaperBlur = data.wallpaperBlur;
      if (data.cardOpacity !== undefined) state.cardOpacity = data.cardOpacity;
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
    // Force unlock — don't wait for other layers
    try {
      document.body.classList.remove('modal-open');
      document.documentElement.classList.remove('sheet-open');
      document.body.classList.remove('sheet-open');
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      document.body.style.position = '';
      document.body.style.top = '';
      document.body.style.pointerEvents = '';
    } catch (e) {}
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
  focusAmountInput();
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
  try { applyWallpaper(); } catch (e) {}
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
    var cache = await caches.open('fino-v319672-share');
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
  syncHomeHeaderColors();

  const darkBtn = document.getElementById('theme-dark');
  const lightBtn = document.getElementById('theme-light');
  if (darkBtn && lightBtn) {
    darkBtn.className = `theme-btn px-3 py-1.5 rounded-md text-xs font-medium ${isDark ? 'bg-primary-600 text-white' : 'text-muted'}`;
    lightBtn.className = `theme-btn px-3 py-1.5 rounded-md text-xs font-medium ${!isDark ? 'bg-primary-600 text-white' : 'text-muted'}`;
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0f172a' : '#f1f5f9');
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

  { id: 'ios9', light: true, name: 'Рассвет', url: 'data:image/jpeg;base64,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', filter: 'none' },
  { id: 'ios10', light: true, name: 'Тропики', url: 'data:image/jpeg;base64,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', filter: 'none' },
  { id: 'ios11', light: true, name: 'Солнце', url: 'data:image/jpeg;base64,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', filter: 'none' },
  { id: 'ios12', light: true, name: 'Небо', url: 'data:image/jpeg;base64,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', filter: 'none' },
];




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
    document.body.style.backgroundColor = '';
    img.style.cssText = 'position:absolute;inset:0;';
  }
  try { renderBgPresets(); } catch (e) {}
  try { syncHomeHeaderColors(); } catch (e) {}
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
    saveData();
    applyWallpaper();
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

function openCategoryYearStats(catId, kind) {
  try { closeModal('modal-an-cat-pick'); } catch (e) {}
  kind = kind === 'income' ? 'income' : 'expense';
  var cat = getCategory(catId) || { name: 'Категория', emoji: '📦' };
  var year = new Date().getFullYear();
  var nowM = new Date().getMonth();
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
      return '<div class="input-surface rounded-xl px-3 py-2.5 ' + opacity + '">' +
        '<div class="flex items-center justify-between gap-2 mb-1.5">' +
          '<span class="text-sm font-semibold text-main">' + name + '</span>' +
          '<span class="text-sm font-bold tabular-nums text-main">' + formatMoneyPlain(r.spent) + '</span>' +
        '</div>' +
        '<div class="h-1.5 rounded-full bg-black/5 overflow-hidden">' +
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
    openModal('modal-wallpaper');
  });
  document.getElementById('blur-range')?.addEventListener('input', (e) => {
    state.wallpaperBlur = parseInt(e.target.value, 10);
    const val = document.getElementById('blur-value');
    if (val) val.textContent = state.wallpaperBlur + ' px';
    applyWallpaper();
  });
  document.getElementById('blur-range')?.addEventListener('change', () => saveData());
  document.getElementById('btn-remove-wallpaper')?.addEventListener('click', () => {
    state.wallpaper = null;
    state.wallpaperBlur = 0;
    saveData();
    applyWallpaper();
    closeModal('modal-wallpaper');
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
