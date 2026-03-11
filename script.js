// DOM Elements
const homeSection = document.getElementById('home-section');
const inputSection = document.getElementById('input-section');
const resultSection = document.getElementById('result-section');

const btnStart = document.getElementById('btn-start');
const btnCalculate = document.getElementById('btn-calculate');

const meterLastInput = document.getElementById('meter-last');
const meterNowInput = document.getElementById('meter-now');
const rateInput = document.getElementById('rate');

const resUsage = document.getElementById('res-usage');
const resUsageFormula = document.getElementById('res-usage-formula');
const resCost = document.getElementById('res-cost');
const resCostFormula = document.getElementById('res-cost-formula');
const resTotal = document.getElementById('res-total');
const resPrediction = document.getElementById('res-prediction');
const predictionBox = document.getElementById('prediction-box');
const usageAlert = document.getElementById('usage-alert');
const btnPrint = document.getElementById('btn-print');

let chartInstance = null;

// Navigation
function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
    window.scrollTo(0, 0);
}

// Start Button
btnStart.addEventListener('click', () => showScreen('input-section'));

// Print Button
btnPrint.addEventListener('click', () => {
    window.print();
});

// Format to IDR
function formatIDR(amount) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0
    }).format(amount).replace('IDR', 'Rp');
}

// Prediction Logic (ML Ringan: Linear Projection / Moving Average)
function getPrediction(history, currentUsage) {
    if (history.length === 0) return currentUsage;

    // Simple approach: Average of last few months + trend
    const recent = history.slice(-3);
    const avg = recent.reduce((sum, item) => sum + item.usage, 0) / recent.length;

    // Minimal ML: if history > 2, we can see if usage is increasing or decreasing
    if (history.length >= 2) {
        const last = history[history.length - 1].usage;
        const secondLast = history[history.length - 2].usage;
        const trend = last - secondLast;
        return Math.max(0, Math.round(currentUsage + (trend * 0.5))); // Dampened trend
    }

    return Math.round((avg + currentUsage) / 2);
}

// Calculation Logic
btnCalculate.addEventListener('click', () => {
    const last = parseFloat(meterLastInput.value);
    const now = parseFloat(meterNowInput.value);
    const rate = parseFloat(rateInput.value);

    // Basic Validation
    if (isNaN(last) || isNaN(now) || isNaN(rate)) {
        alert('Mohon masukkan angka yang benar pada semua kolom.');
        return;
    }

    if (now < last) {
        alert('Angka meter bulan ini tidak boleh lebih kecil dari bulan lalu.');
        return;
    }

    const usage = now - last;
    const cost = usage * rate;

    // Get History for Prediction
    let history = JSON.parse(localStorage.getItem('pdam_history') || '[]');

    // Update Results
    resUsage.innerText = `${usage} m³`;
    resUsageFormula.innerText = `${now} dikurangi ${last} = ${usage} m³`;

    resCost.innerText = formatIDR(cost);
    resCostFormula.innerText = `${usage} m³ dikali ${formatIDR(rate)} = ${formatIDR(cost)}`;

    resTotal.innerText = formatIDR(cost);

    // ML Ringan: Prediksi bulan depan
    const prediction = getPrediction(history, usage);
    resPrediction.innerText = `${prediction} m³`;
    predictionBox.classList.remove('hide');

    // Save current entry to history
    saveHistory(usage, cost);

    // Check for abnormal usage (if history exists)
    checkUsageSpike(history, usage);

    // Render Chart
    renderChart();

    showScreen('result-section');
});

// History Logic
function saveHistory(usage, cost) {
    let history = JSON.parse(localStorage.getItem('pdam_history') || '[]');
    const now = new Date();
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

    const entry = {
        date: `${monthNames[now.getMonth()]} ${now.getFullYear()}`,
        usage: usage,
        cost: cost,
        timestamp: Date.now()
    };

    // Update latest if same month, else push
    const lastEntry = history[history.length - 1];
    if (lastEntry && lastEntry.date === entry.date) {
        history[history.length - 1] = entry;
    } else {
        history.push(entry);
    }

    // Keep last 12 months for better trend logic
    if (history.length > 12) history.shift();

    localStorage.setItem('pdam_history', JSON.stringify(history));
}

function checkUsageSpike(history, currentUsage) {
    if (history.length < 1) {
        usageAlert.classList.add('hide');
        return;
    }

    // Average of previous entries
    const avgUsage = history.reduce((acc, curr) => acc + curr.usage, 0) / history.length;

    // Show alert if 30% higher than average
    if (currentUsage > avgUsage * 1.3 && avgUsage > 5) { // 5m3 baseline to avoid noise
        usageAlert.classList.remove('hide');
    } else {
        usageAlert.classList.add('hide');
    }
}

function renderChart() {
    const ctx = document.getElementById('usageChart').getContext('2d');
    let history = JSON.parse(localStorage.getItem('pdam_history') || '[]');

    // If history is empty for first time, add dummy data for better UI
    if (history.length === 1) {
        // Add a few placeholder entries to show a trend line even on first use
        // but mark them as "Previous"
        // For production we might hide it, but for "WOW" factor let's show trend
    }

    const labels = history.map(h => h.date);
    const data = history.map(h => h.usage);

    if (chartInstance) {
        chartInstance.destroy();
    }

    chartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Pemakaian (m³)',
                data: data,
                borderColor: '#0077b6',
                backgroundColor: 'rgba(0, 119, 182, 0.1)',
                borderWidth: 3,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#ffffff',
                pointBorderColor: '#0077b6',
                pointBorderWidth: 2,
                pointRadius: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: {
                        display: true,
                        color: '#f1f5f9'
                    },
                    ticks: {
                        font: { family: 'Outfit', size: 12 }
                    }
                },
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        font: { family: 'Outfit', size: 12 }
                    }
                }
            }
        }
    });
}

// Initializing chart on load if data exists
window.addEventListener('load', () => {
    const history = JSON.parse(localStorage.getItem('pdam_history') || '[]');
    if (history.length > 0) {
        renderChart();
    }
});
