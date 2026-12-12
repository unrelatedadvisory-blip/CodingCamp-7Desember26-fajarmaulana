/* ===================================================
   Expense & Budget Visualizer — app.js
   Storage: LocalStorage
   Chart: Pure SVG Pie Chart (no library)
=================================================== */

// ─── Config ──────────────────────────────────────
const STORAGE_KEY    = 'ebv_transactions';
const THEME_KEY      = 'ebv_theme';
const SPENDING_LIMIT = 1_000_000; // Rp1.000.000

const CATEGORY_COLORS = {
  Food:      '#4f46e5',
  Transport: '#7c3aed',
  Fun:       '#f59e0b',
  Other:     '#10b981',
};

const CATEGORY_ICONS = {
  Food:      '🍔',
  Transport: '🚗',
  Fun:       '🎮',
  Other:     '📦',
};

// Palette for custom categories (cycles through these)
const CUSTOM_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#14b8a6',
  '#06b6d4', '#3b82f6', '#a855f7', '#ec4899',
];
let customColorIndex = 0;
const customCategoryColors = {};

function getCategoryColor(cat) {
  if (CATEGORY_COLORS[cat]) return CATEGORY_COLORS[cat];
  if (!customCategoryColors[cat]) {
    customCategoryColors[cat] = CUSTOM_COLORS[customColorIndex % CUSTOM_COLORS.length];
    customColorIndex++;
  }
  return customCategoryColors[cat];
}

// ─── State ───────────────────────────────────────
let transactions = loadTransactions();
let sortMode     = 'default'; // 'default' | 'asc' | 'desc'

// ─── DOM refs ────────────────────────────────────
const btnAdd        = document.getElementById('btn-add');
const inputName     = document.getElementById('item-name');
const inputAmount   = document.getElementById('amount');
const inputCategory = document.getElementById('category');
const formError     = document.getElementById('form-error');
const listEl        = document.getElementById('transaction-list');
const chartWrapper  = document.getElementById('chart-wrapper');
const themeToggle   = document.getElementById('theme-toggle');
const toggleLabel   = document.getElementById('toggle-label');

// ─── Init ─────────────────────────────────────────
initTheme();
render();

// ─── Event Listeners ─────────────────────────────
btnAdd.addEventListener('click', handleAdd);
themeToggle.addEventListener('click', toggleTheme);

document.querySelectorAll('.sort-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    sortMode = btn.dataset.sort;
    document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderList();
  });
});

[inputName, inputAmount, inputCategory].forEach(el => {
  el.addEventListener('input', () => clearError());
});

// ─── Dark Mode ───────────────────────────────────
function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  // Apply saved preference, or fall back to OS preference
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = saved ? saved === 'dark' : prefersDark;
  setTheme(isDark);
}

function toggleTheme() {
  const isDark = document.documentElement.classList.contains('dark');
  setTheme(!isDark);
}

function setTheme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light');
  if (toggleLabel) toggleLabel.textContent = dark ? 'Light Mode' : 'Dark Mode';
}

// ─── Handlers ────────────────────────────────────
function handleAdd() {
  const name     = inputName.value.trim();
  const amount   = parseFloat(inputAmount.value);
  const category = inputCategory.value;

  if (!name)                      return showError('Item name cannot be empty.');
  if (!amount || amount <= 0)     return showError('Amount must be a positive number.');
  if (!category)                  return showError('Please choose a category.');

  const tx = {
    id:        Date.now(),
    name,
    amount,
    category,
    date:      new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
  };

  transactions.unshift(tx);
  saveTransactions();
  render();
  resetForm();
}

function handleDelete(id) {
  transactions = transactions.filter(tx => tx.id !== id);
  saveTransactions();
  render();
}

// ─── Render orchestrator ─────────────────────────
function render() {
  renderBalance();
  renderList();
  renderPieChart();
}

// ─── Balance + Limit Check ───────────────────────
function renderBalance() {
  const balanceEl = document.getElementById('balance-amount');
  const bannerEl  = document.getElementById('balance-banner');
  const alertEl   = document.getElementById('limit-alert');

  const total    = transactions.reduce((sum, tx) => sum + tx.amount, 0);
  const overLimit = total >= SPENDING_LIMIT;

  if (balanceEl) balanceEl.textContent = formatRupiah(total);

  // Toggle banner warning state
  if (bannerEl) bannerEl.classList.toggle('over-limit', overLimit);

  // Show / hide alert bar
  if (alertEl) {
    if (overLimit) {
      const pct  = ((total / SPENDING_LIMIT) * 100).toFixed(0);
      const over = formatRupiah(total - SPENDING_LIMIT);
      alertEl.innerHTML = `
        <div class="limit-alert-inner">
          <span class="limit-icon">⚠️</span>
          <span class="limit-text">
            Pengeluaran telah melewati batas <strong>Rp1.000.000</strong> —
            kelebihan <strong>${over}</strong> (${pct}% dari limit)
          </span>
        </div>
      `;
      alertEl.style.display = 'block';
    } else {
      alertEl.style.display = 'none';
    }
  }
}

// ─── Transaction List ─────────────────────────────
function renderList() {
  if (transactions.length === 0) {
    listEl.innerHTML = '<p class="empty-state" id="empty-state">No transactions yet. Add one above!</p>';
    return;
  }

  // Sort a shallow copy — jangan mutasi array asli
  const sorted = [...transactions];
  if (sortMode === 'asc')  sorted.sort((a, b) => a.amount - b.amount);
  if (sortMode === 'desc') sorted.sort((a, b) => b.amount - a.amount);
  // 'default' = urutan input (terbaru di atas), tidak perlu sort

  listEl.innerHTML = sorted.map(tx => {
    const itemOver = tx.amount >= SPENDING_LIMIT;
    return `
    <div class="transaction-item${itemOver ? ' item-over-limit' : ''}" data-id="${tx.id}">
      <div class="item-dot" style="background-color:${getCategoryColor(tx.category)}"></div>
      <div class="item-info">
        <div class="item-name">${escapeHtml(tx.name)}${itemOver ? ' <span class="item-limit-badge">Over limit</span>' : ''}</div>
        <div class="item-meta">${CATEGORY_ICONS[tx.category] ?? '📦'} ${tx.category} · ${tx.date}</div>
      </div>
      <div class="item-right">
        <div class="item-amount${itemOver ? ' amount-over' : ''}">Rp${formatNumber(tx.amount)}</div>
        <button class="btn-delete" aria-label="Hapus transaksi" onclick="handleDelete(${tx.id})">✕</button>
      </div>
    </div>
  `}).join('');
}

// ─── Pie Chart ────────────────────────────────────
function renderPieChart() {
  if (transactions.length === 0) {
    chartWrapper.innerHTML = '<p class="empty-state">No spending data yet.</p>';
    return;
  }

  // Aggregate per category
  const totals = {};
  transactions.forEach(tx => {
    totals[tx.category] = (totals[tx.category] ?? 0) + tx.amount;
  });

  const categories = Object.keys(totals);
  const grandTotal  = Object.values(totals).reduce((a, b) => a + b, 0);

  // Build SVG slices
  const SIZE    = 160;   // viewBox size
  const CX      = SIZE / 2;
  const CY      = SIZE / 2;
  const RADIUS  = 68;
  const HOLE    = 38;    // donut hole radius

  let startAngle = -90; // start from top
  const slices = categories.map(cat => {
    const pct        = totals[cat] / grandTotal;
    const angle      = pct * 360;
    const sliceStart = startAngle;
    const sliceEnd   = startAngle + angle;
    startAngle       = sliceEnd;
    return { cat, pct, sliceStart, sliceEnd, color: getCategoryColor(cat) };
  });

  const paths = slices.map(s => buildSlicePath(CX, CY, RADIUS, HOLE, s.sliceStart, s.sliceEnd, s.color, s.cat, s.pct)).join('');

  const legend = categories.map(cat => `
    <div class="legend-item">
      <span class="legend-dot" style="background:${getCategoryColor(cat)}"></span>
      <span class="legend-label">${CATEGORY_ICONS[cat] ?? '📦'} ${cat}</span>
      <span class="legend-value">${formatRupiah(totals[cat])}</span>
    </div>
  `).join('');

  chartWrapper.innerHTML = `
    <div class="pie-layout">
      <svg viewBox="0 0 ${SIZE} ${SIZE}" class="pie-svg" aria-label="Spending by category pie chart">
        ${paths}
        <!-- Center label -->
        <text x="${CX}" y="${CY - 6}" text-anchor="middle" class="pie-center-label">Total</text>
        <text x="${CX}" y="${CY + 14}" text-anchor="middle" class="pie-center-amount">${formatRupiahShort(grandTotal)}</text>
      </svg>
      <div class="pie-legend">${legend}</div>
    </div>
  `;
}

/** Build an SVG donut slice path */
function buildSlicePath(cx, cy, r, innerR, startDeg, endDeg, color, cat, pct) {
  // Clamp full-circle edge case (single category = 100%)
  const delta = endDeg - startDeg;
  const sweep = delta >= 360 ? 359.999 : delta;

  const start  = polarToCart(cx, cy, r,      startDeg);
  const end    = polarToCart(cx, cy, r,      startDeg + sweep);
  const iStart = polarToCart(cx, cy, innerR, startDeg + sweep);
  const iEnd   = polarToCart(cx, cy, innerR, startDeg);
  const large  = sweep > 180 ? 1 : 0;

  const d = [
    `M ${start.x} ${start.y}`,
    `A ${r} ${r} 0 ${large} 1 ${end.x} ${end.y}`,
    `L ${iStart.x} ${iStart.y}`,
    `A ${innerR} ${innerR} 0 ${large} 0 ${iEnd.x} ${iEnd.y}`,
    'Z',
  ].join(' ');

  const pctLabel = (pct * 100).toFixed(1);
  return `<path d="${d}" fill="${color}" stroke="#fff" stroke-width="2.5">
    <title>${cat}: ${pctLabel}%</title>
  </path>`;
}

function polarToCart(cx, cy, r, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

// ─── Helpers ─────────────────────────────────────
function formatRupiah(n) {
  return 'Rp' + formatNumber(n);
}

function formatRupiahShort(n) {
  if (n >= 1_000_000) return 'Rp' + (n / 1_000_000).toFixed(1) + 'jt';
  if (n >= 1_000)     return 'Rp' + (n / 1_000).toFixed(0) + 'rb';
  return 'Rp' + n;
}

function formatNumber(n) {
  return n.toLocaleString('id-ID');
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function showError(msg) {
  formError.textContent = msg;
  formError.style.display = 'block';
}

function clearError() {
  formError.textContent = '';
  formError.style.display = 'none';
}

function resetForm() {
  inputName.value     = '';
  inputAmount.value   = '';
  inputCategory.value = '';
  clearError();
}

// ─── LocalStorage ────────────────────────────────
function loadTransactions() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
  } catch {
    return [];
  }
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}
