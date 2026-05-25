// ================================================================
//  UNIVERSAL KHATA — VIBE CODED, NO REGRETS
//  Features hacked in: Search, CSV Export, Analytics Bar, Delete
// ================================================================

let entries = JSON.parse(localStorage.getItem('khataEntries')) || [];

const form             = document.getElementById('khataForm');
const tableBody        = document.getElementById('entriesTableBody');
const netBalanceDisplay = document.getElementById('netBalance');

// Default date to today
document.getElementById('date').valueAsDate = new Date();

// ── FORM SUBMIT ──────────────────────────────────────────────────
form.addEventListener('submit', function(e) {
    e.preventDefault();
    const entry = {
        id:        Date.now(),
        partyName: document.getElementById('partyName').value.trim(),
        amount:    parseFloat(document.getElementById('amount').value),
        type:      document.getElementById('entryType').value,
        date:      document.getElementById('date').value,
        note:      document.getElementById('note').value.trim()
    };
    entries.push(entry);
    localStorage.setItem('khataEntries', JSON.stringify(entries));
    form.reset();
    document.getElementById('date').valueAsDate = new Date();
    updateUI();
});

// ── UPDATE UI ────────────────────────────────────────────────────
// Rebuilds table + balance + analytics bar from the entries array.
function updateUI() {
    tableBody.innerHTML = '';
    let totalBalance = 0, totalGive = 0, totalTake = 0;

    const sorted = [...entries].sort((a, b) => new Date(b.date) - new Date(a.date));

    sorted.forEach(entry => {
        if (entry.type === 'take') {
            totalBalance += entry.amount;
            totalTake    += entry.amount;
        } else {
            totalBalance -= entry.amount;
            totalGive    += entry.amount;
        }

        const row       = document.createElement('tr');
        const typeClass = entry.type === 'take' ? 'badge-take' : 'badge-give';
        const typeText  = entry.type === 'take' ? 'Take (+)' : 'Give (−)';
        const amtClass  = entry.type === 'take' ? 'positive' : 'negative';
        const prefix    = entry.type === 'take' ? '+ ' : '− ';

        row.setAttribute('data-id', entry.id);

        row.innerHTML = `
            <td>${entry.date}</td>
            <td><strong>${entry.partyName}</strong></td>
            <td class="note-cell">${entry.note || '—'}</td>
            <td><span class="type-badge ${typeClass}">${typeText}</span></td>
            <td class="amount-cell ${amtClass}">${prefix}₹${entry.amount.toFixed(2)}</td>
            <td>
                <!-- FEATURE 4: Delete button — removes the TR from DOM, then recalcs from DOM -->
                <button class="delete-btn" onclick="deleteEntry(${entry.id}, this)" title="Delete entry">✕</button>
            </td>
        `;
        tableBody.appendChild(row);
    });

    // Balance display
    const absBalance = Math.abs(totalBalance);
    netBalanceDisplay.textContent = (totalBalance >= 0 ? '+ ' : '− ') + '₹' + absBalance.toFixed(2);
    netBalanceDisplay.className   = 'balance-amount'
        + (totalBalance > 0 ? ' positive' : totalBalance < 0 ? ' negative' : '');

    // FEATURE 3: Analytics bar — math is done inline right here, width slapped straight onto style
    const grand    = totalGive + totalTake;
    const givePct  = grand === 0 ? 50 : (totalGive / grand) * 100;
    const takePct  = grand === 0 ? 50 : (totalTake / grand) * 100;
    document.getElementById('giveBar').style.width  = givePct + '%';
    document.getElementById('takeBar').style.width  = takePct + '%';
    document.getElementById('totalGive').textContent = '₹' + totalGive.toFixed(2);
    document.getElementById('totalTake').textContent = '₹' + totalTake.toFixed(2);

    // If a search is active, re-apply it so new rows get filtered too
    const q = document.getElementById('searchInput').value;
    if (q) filterRows(q);

    // Toggle empty state message
    const visible = [...document.querySelectorAll('#entriesTableBody tr')]
        .filter(r => r.style.display !== 'none').length;
    document.getElementById('emptyState').style.display =
        (entries.length === 0 || visible === 0) ? 'block' : 'none';
}

// ── FEATURE 1: SEARCH / FILTER ───────────────────────────────────
// No touching of the entries array — just querySelectorAll on <tr>s
// and toggle style.display based on whether text matches.
function filterRows(query) {
    const q    = query.toLowerCase().trim();
    const rows = document.querySelectorAll('#entriesTableBody tr');
    let visible = 0;

    rows.forEach(row => {
        // Search across all cell text in the row
        const rowText = row.innerText.toLowerCase();
        if (!q || rowText.includes(q)) {
            row.style.display = '';
            visible++;
        } else {
            row.style.display = 'none';
        }
    });

    // Show empty state only when filter hides everything
    document.getElementById('emptyState').style.display =
        (visible === 0) ? 'block' : 'none';
}

// ── FEATURE 2: EXPORT CSV ────────────────────────────────────────
// Scrapes text directly from visible DOM table rows.
// The entries array is NOT consulted — pure DOM scraping, vibe mode.
function exportCSV() {
    let csv   = 'Date,Party,Note,Type,Amount\n';
    let count = 0;

    // Only grab rows that are currently visible (respects active search filter)
    document.querySelectorAll('#entriesTableBody tr').forEach(row => {
        if (row.style.display === 'none') return;
        const cells = row.querySelectorAll('td');
        if (cells.length < 5) return;

        // Pull text out of each cell, escape double-quotes for CSV safety
        const date  = cells[0].innerText.trim();
        const party = cells[1].innerText.trim().replace(/"/g, '""');
        const note  = cells[2].innerText.trim().replace(/"/g, '""');
        const type  = cells[3].innerText.trim().replace(/"/g, '""');
        const amt   = cells[4].innerText.trim().replace(/"/g, '""');

        csv += `"${date}","${party}","${note}","${type}","${amt}"\n`;
        count++;
    });

    if (count === 0) {
        alert('No visible entries to export!');
        return;
    }

    // Trigger download with a fake <a> tag — classic trick
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href     = url;
    link.download = 'khata_' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

// ── FEATURE 4: DELETE ENTRY ──────────────────────────────────────
// Removes the row element straight from the DOM first (fast!),
// then recalculates balance by reading the *remaining HTML elements*
// rather than going back to the array. Classic DOM-first vibe coding.
function deleteEntry(id, btn) {
    const row = btn.closest('tr');

    // Fade it out and nuke it
    row.style.transition = 'opacity 0.2s, transform 0.2s';
    row.style.opacity    = '0';
    row.style.transform  = 'translateX(8px)';

    setTimeout(() => {
        row.remove();

        // Sync the actual data array + localStorage (minimal housekeeping)
        entries = entries.filter(e => e.id !== id);
        localStorage.setItem('khataEntries', JSON.stringify(entries));

        // ↓↓ Vibe-coded balance recalc: read the surviving DOM rows, not the array ↓↓
        let newBalance = 0, newGive = 0, newTake = 0;

        document.querySelectorAll('#entriesTableBody tr').forEach(r => {
            const amtCell = r.querySelector('.amount-cell');
            if (!amtCell) return;

            // Strip currency symbols and signs, then parse
            const rawText = amtCell.innerText.replace(/[₹\s,]/g, '').replace('−', '').replace('+', '');
            const val     = parseFloat(rawText) || 0;
            const isGive  = amtCell.classList.contains('negative');

            if (isGive) { newBalance -= val; newGive += val; }
            else        { newBalance += val; newTake += val; }
        });

        // Slam recalculated values back into the DOM
        const absNew = Math.abs(newBalance);
        netBalanceDisplay.textContent = (newBalance >= 0 ? '+ ' : '− ') + '₹' + absNew.toFixed(2);
        netBalanceDisplay.className   = 'balance-amount'
            + (newBalance > 0 ? ' positive' : newBalance < 0 ? ' negative' : '');

        // Recompute analytics bar from DOM-derived totals — inline math, no helpers
        const grand   = newGive + newTake;
        document.getElementById('giveBar').style.width   = (grand === 0 ? 50 : (newGive / grand) * 100) + '%';
        document.getElementById('takeBar').style.width   = (grand === 0 ? 50 : (newTake / grand) * 100) + '%';
        document.getElementById('totalGive').textContent = '₹' + newGive.toFixed(2);
        document.getElementById('totalTake').textContent = '₹' + newTake.toFixed(2);

        // Toggle empty state
        const remaining = document.querySelectorAll('#entriesTableBody tr').length;
        document.getElementById('emptyState').style.display = remaining === 0 ? 'block' : 'none';
    }, 220);
}

// ── BOOT ─────────────────────────────────────────────────────────
updateUI();
