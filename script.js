// 1. Initialize data from LocalStorage or create an empty array
let entries = JSON.parse(localStorage.getItem('khataEntries')) || [];

// 2. DOM Elements
const form = document.getElementById('khataForm');
const tableBody = document.getElementById('entriesTableBody');
const netBalanceDisplay = document.getElementById('netBalance');

// Set today's date as default on page load
document.getElementById('date').valueAsDate = new Date();

// 3. Handle Form Submission
form.addEventListener('submit', function(e) {
    e.preventDefault();

    // Gather values from the form
    const entry = {
        id: Date.now(),
        partyName: document.getElementById('partyName').value,
        amount: parseFloat(document.getElementById('amount').value),
        type: document.getElementById('entryType').value,
        date: document.getElementById('date').value,
        note: document.getElementById('note').value
    };

    // Add to array and save to storage
    entries.push(entry);
    saveData();
    
    // Reset form, but keep today's date filled
    form.reset();
    document.getElementById('date').valueAsDate = new Date();
    
    // Refresh the UI
    updateUI();
});

// 4. Save to LocalStorage
function saveData() {
    localStorage.setItem('khataEntries', JSON.stringify(entries));
}

// 5. Update UI (Table & Balance)
function updateUI() {
    // Clear the current table rows
    tableBody.innerHTML = '';
    
    let totalBalance = 0;

    // Sort entries newest first
    const sortedEntries = [...entries].sort((a, b) => new Date(b.date) - new Date(a.date));

    // Rebuild the table
    sortedEntries.forEach(entry => {
        // Calculate balance
        if (entry.type === 'take') {
            totalBalance += entry.amount;
        } else {
            totalBalance -= entry.amount;
        }

        // Create HTML row
        const row = document.createElement('tr');
        
        const typeText = entry.type === 'take' ? 'Take (+)' : 'Give (-)';
        const typeClass = entry.type === 'take' ? 'positive' : 'negative';

        row.innerHTML = `
            <td>${entry.date}</td>
            <td><strong>${entry.partyName}</strong></td>
            <td>${entry.note || '-'}</td>
            <td class="${typeClass}">${typeText}</td>
            <td class="${typeClass}">${entry.amount.toFixed(2)}</td>
        `;
        
        tableBody.appendChild(row);
    });

    // Update the Net Balance Display
    netBalanceDisplay.textContent = totalBalance.toFixed(2);
    
    // Assign color based on balance (positive/negative/neutral)
    if (totalBalance > 0) {
        netBalanceDisplay.className = 'balance-amount positive';
    } else if (totalBalance < 0) {
        netBalanceDisplay.className = 'balance-amount negative';
    } else {
        netBalanceDisplay.className = 'balance-amount'; 
    }
}

// 6. Initial render on script load
updateUI();