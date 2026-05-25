/* ==========================================================================
   Mini Khata — Model-View-Controller
   Single source of truth: State.entries + State.searchQuery
   ========================================================================== */

// ==================== MODEL (State & Data Logic) ====================

const STORAGE_KEY = 'khataEntries';

const State = {
  entries: [],
  searchQuery: ''
};

const Model = {
  init() {
    const stored = localStorage.getItem(STORAGE_KEY);
    State.entries = stored ? JSON.parse(stored) : [];
    State.searchQuery = '';
  },

  persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(State.entries));
  },

  setSearchQuery(query) {
    State.searchQuery = query.trim().toLowerCase();
  },

  addEntry(entry) {
    State.entries.push(entry);
    this.persist();
  },

  deleteEntry(id) {
    State.entries = State.entries.filter((e) => e.id !== id);
    this.persist();
  },

  getFilteredEntries() {
    const q = State.searchQuery;
    if (!q) return [...State.entries];
    return State.entries.filter((entry) => {
      const haystack = [
        entry.partyName,
        entry.note || '',
        entry.type === 'take' ? 'take jama' : 'give udhar',
        entry.date,
        String(entry.amount)
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  },

  getSortedFilteredEntries() {
    return this.getFilteredEntries().sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );
  },

  computeNetBalance() {
    return State.entries.reduce((total, entry) => {
      return entry.type === 'take' ? total + entry.amount : total - entry.amount;
    }, 0);
  },

  computeAnalytics() {
    let jamaTotal = 0;
    let udharTotal = 0;

    State.entries.forEach((entry) => {
      if (entry.type === 'take') {
        jamaTotal += entry.amount;
      } else {
        udharTotal += entry.amount;
      }
    });

    const combined = jamaTotal + udharTotal;
    if (combined === 0) {
      return { jamaPercent: 0, udharPercent: 0, jamaTotal: 0, udharTotal: 0 };
    }

    return {
      jamaPercent: (jamaTotal / combined) * 100,
      udharPercent: (udharTotal / combined) * 100,
      jamaTotal,
      udharTotal
    };
  },

  buildRenderPayload() {
    const netBalance = this.computeNetBalance();
    const analytics = this.computeAnalytics();

    return {
      netBalance,
      balanceTone:
        netBalance > 0 ? 'positive' : netBalance < 0 ? 'negative' : 'neutral',
      analytics,
      entries: this.getSortedFilteredEntries(),
      searchQuery: State.searchQuery,
      isEmpty: State.entries.length === 0,
      isFilterEmpty:
        State.entries.length > 0 && this.getFilteredEntries().length === 0
    };
  },

  generateCSV() {
    const headers = ['Date', 'Party', 'Note', 'Type', 'Amount'];
    const rows = this.getSortedFilteredEntries().map((entry) => {
      const typeLabel = entry.type === 'take' ? 'Jama/Take' : 'Udhar/Give';
      const note = (entry.note || '').replace(/"/g, '""');
      const party = entry.partyName.replace(/"/g, '""');
      return [
        entry.date,
        `"${party}"`,
        `"${note}"`,
        typeLabel,
        entry.amount.toFixed(2)
      ].join(',');
    });

    return [headers.join(','), ...rows].join('\n');
  },

  createEntryFromForm(formData) {
    return {
      id: Date.now(),
      partyName: formData.partyName.trim(),
      amount: parseFloat(formData.amount),
      type: formData.type,
      date: formData.date,
      note: formData.note.trim()
    };
  }
};

// ==================== VIEW (UI Rendering & DOM Updates) ====================

const View = {
  elements: {},

  cacheElements() {
    this.elements = {
      form: document.getElementById('khataForm'),
      dateInput: document.getElementById('date'),
      searchInput: document.getElementById('searchInput'),
      netBalance: document.getElementById('netBalance'),
      entriesTableBody: document.getElementById('entriesTableBody'),
      emptyState: document.getElementById('emptyState'),
      jamaBar: document.getElementById('jamaBar'),
      udharBar: document.getElementById('udharBar'),
      jamaLabel: document.getElementById('jamaLabel'),
      udharLabel: document.getElementById('udharLabel'),
      entryCount: document.getElementById('entryCount')
    };
  },

  setDefaultDate() {
    this.elements.dateInput.valueAsDate = new Date();
  },

  resetForm() {
    this.elements.form.reset();
    this.setDefaultDate();
  },

  render(payload) {
    this.renderBalance(payload);
    this.renderAnalytics(payload.analytics);
    this.renderEntryMeta(payload);
    this.renderTable(payload.entries);
  },

  renderBalance({ netBalance, balanceTone }) {
    const el = this.elements.netBalance;
    el.textContent = netBalance.toFixed(2);
    el.className = 'balance-amount';
    if (balanceTone === 'positive') el.classList.add('positive');
    if (balanceTone === 'negative') el.classList.add('negative');
  },

  renderAnalytics({ jamaPercent, udharPercent, jamaTotal, udharTotal }) {
    this.elements.jamaBar.style.width = `${jamaPercent}%`;
    this.elements.udharBar.style.width = `${udharPercent}%`;
    this.elements.jamaLabel.textContent = `Jama / Take: ${jamaTotal.toFixed(2)} (${jamaPercent.toFixed(1)}%)`;
    this.elements.udharLabel.textContent = `Udhar / Give: ${udharTotal.toFixed(2)} (${udharPercent.toFixed(1)}%)`;
  },

  renderEntryMeta({ entries, isEmpty, isFilterEmpty, searchQuery }) {
    const countEl = this.elements.entryCount;
    const emptyEl = this.elements.emptyState;

    if (isEmpty) {
      countEl.textContent = 'No transactions yet';
      emptyEl.hidden = false;
      emptyEl.textContent = 'Add your first entry above to get started.';
      return;
    }

    if (isFilterEmpty) {
      countEl.textContent = '0 matches';
      emptyEl.hidden = false;
      emptyEl.textContent = searchQuery
        ? `No entries match "${searchQuery}".`
        : 'No entries to display.';
      return;
    }

    emptyEl.hidden = true;
    const label = entries.length === 1 ? 'entry' : 'entries';
    countEl.textContent = `${entries.length} ${label}${searchQuery ? ' (filtered)' : ''}`;
  },

  renderTable(entries) {
    const tbody = this.elements.entriesTableBody;
    tbody.innerHTML = '';

    entries.forEach((entry) => {
      const row = document.createElement('tr');
      const isTake = entry.type === 'take';
      const typeText = isTake ? 'Jama / Take (+)' : 'Udhar / Give (-)';
      const typeClass = isTake ? 'positive' : 'negative';

      row.innerHTML = `
        <td data-label="Date">${entry.date}</td>
        <td data-label="Party"><strong>${this.escapeHtml(entry.partyName)}</strong></td>
        <td data-label="Note">${this.escapeHtml(entry.note || '—')}</td>
        <td data-label="Type" class="${typeClass}">${typeText}</td>
        <td data-label="Amount" class="${typeClass}">${entry.amount.toFixed(2)}</td>
        <td data-label="Actions">
          <button type="button" class="btn-delete" data-id="${entry.id}" aria-label="Delete entry for ${this.escapeHtml(entry.partyName)}">Delete</button>
        </td>
      `;

      tbody.appendChild(row);
    });
  },

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
};

// ==================== CONTROLLER (Event Listeners & User Actions) ====================

const Controller = {
  init() {
    Model.init();
    View.cacheElements();
    View.setDefaultDate();
    this.bindEvents();
    this.syncUI();
  },

  syncUI() {
    View.render(Model.buildRenderPayload());
  },

  bindEvents() {
    const { form, searchInput, entriesTableBody } = View.elements;

    form.addEventListener('submit', (e) => this.handleSubmit(e));

    searchInput.addEventListener('input', (e) => {
      Model.setSearchQuery(e.target.value);
      this.syncUI();
    });

    entriesTableBody.addEventListener('click', (e) => {
      const btn = e.target.closest('.btn-delete');
      if (!btn) return;
      const id = Number(btn.dataset.id);
      this.handleDelete(id);
    });

    document.getElementById('downloadCsv').addEventListener('click', () => {
      this.handleDownloadCsv();
    });
  },

  handleSubmit(e) {
    e.preventDefault();

    const form = View.elements.form;
    const entry = Model.createEntryFromForm({
      partyName: form.partyName.value,
      amount: form.amount.value,
      type: form.entryType.value,
      date: form.date.value,
      note: form.note.value
    });

    Model.addEntry(entry);
    View.resetForm();
    this.syncUI();
  },

  handleDelete(id) {
    Model.deleteEntry(id);
    this.syncUI();
  },

  handleDownloadCsv() {
    const csv = Model.generateCSV();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mini-khata-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }
};

document.addEventListener('DOMContentLoaded', () => Controller.init());
