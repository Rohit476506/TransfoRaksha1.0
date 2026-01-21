/**
 * Transforaksha 1.0 - Core Logic
 */

const STORAGE_KEYS = {
    USER: 'transforaksha_user',
    TRANSFORMERS: 'transforaksha_transformers'
};

// Engineering Thresholds
const THRESHOLDS = {
    oilTemp: { warning: 80, critical: 90 },
    windingTemp: { warning: 85, critical: 95 },
    loadCurrent: { warning: 80, critical: 100 }, // Percentage of capacity (normalized)
    oilLevel: { warning: 30, critical: 20 }      // Percentage (Lower is worse)
};

document.addEventListener('DOMContentLoaded', () => {
    const path = window.location.pathname;
    const isDashboard = path.includes('dashboard.html');

    if (isDashboard) {
        checkAuth();
        initDashboard();
    } else {
        // Login Page Logic
        initAuth();
    }
});

/* ================= AUTHENTICATION ================= */

function initAuth() {
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');

    // Toggle between Login and Signup (if implemented in UI)
    // For now assuming simple forms or tab switching

    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const mobile = document.getElementById('loginMobile').value;

            const user = JSON.parse(localStorage.getItem(STORAGE_KEYS.USER));

            if (user && user.mobile === mobile) {
                window.location.href = 'dashboard.html';
            } else {
                alert('User not found or Invalid Mobile Number');
            }
        });
    }

    if (signupForm) {
        signupForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const user = {
                fullName: document.getElementById('fullName').value,
                mobile: document.getElementById('regMobile').value,
                board: document.getElementById('board').value,
                designation: document.getElementById('designation').value
            };

            localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
            alert('Registration Successful! Please Login.');
            // Switch to login tab or reload (handled by UI logic)
            // For simplicity, reload to clear forms or better, hide signup show login
            toggleAuthMode('login');
        });
    }
}

function checkAuth() {
    const user = localStorage.getItem(STORAGE_KEYS.USER);
    if (!user) {
        window.location.href = 'index.html';
    } else {
        const userData = JSON.parse(user);
        const profileName = document.getElementById('profileName');
        const profileRole = document.getElementById('profileRole');
        if (profileName) profileName.textContent = userData.fullName;
        if (profileRole) profileRole.textContent = userData.designation;
    }
}

function logout() {
    // localStorage.removeItem(STORAGE_KEYS.USER); // Optional: keep data, just redirect
    window.location.href = 'index.html';
}

/* ================= DASHBOARD & LOGIC ================= */


function initDashboard() {
    seedDataIfEmpty();
    renderStats();
    renderTransformerList();
    renderCharts();

    // Add Transformer Form
    const addForm = document.getElementById('addTransformerForm');
    if (addForm) {
        addForm.addEventListener('submit', handleAddTransformer);
    }
}

function seedDataIfEmpty() {
    const transformers = getTransformers();
    if (transformers.length > 0) return;

    const sampleData = [
        {
            id: '1701234567891',
            transformerName: 'TR-North-Zone-01',
            location: 'Sector 45, Power Station',
            capacity: '1000',
            voltage: '11',
            loadCurrent: '1200', // High load
            oilTemp: '88', // Warning
            windingTemp: '75',
            oilLevel: '45',
            score: 75,
            status: 'Warning',
            faults: ['High Oil Temp', 'High Load'],
            maintenance: 'Schedule Maintenance Soon',
            loadPercentage: 85,
            timestamp: new Date().toISOString()
        },
        {
            id: '1701234567892',
            transformerName: 'TR-East-Ind-Area',
            location: 'Industrial Estate Ph-2',
            capacity: '2000',
            voltage: '33',
            loadCurrent: '1800',
            oilTemp: '95', // Critical
            windingTemp: '98', // Critical
            oilLevel: '25', // Warning
            score: 40,
            status: 'Critical',
            faults: ['Critical Oil Temp', 'Critical Winding Temp'],
            maintenance: 'Immediate Action Required',
            loadPercentage: 55,
            timestamp: new Date().toISOString()
        },
        {
            id: '1701234567893',
            transformerName: 'TR-South-Res-05',
            location: 'Green Valley Apts',
            capacity: '500',
            voltage: '11',
            loadCurrent: '300',
            oilTemp: '65',
            windingTemp: '60',
            oilLevel: '80',
            score: 100,
            status: 'Healthy',
            faults: [],
            maintenance: 'Functioning Normally',
            loadPercentage: 60,
            timestamp: new Date().toISOString()
        }
    ];

    localStorage.setItem(STORAGE_KEYS.TRANSFORMERS, JSON.stringify(sampleData));
}


function getTransformers() {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.TRANSFORMERS) || '[]');
}

function handleAddTransformer(e) {
    e.preventDefault();

    // Gather Data
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData.entries());

    // Analyze Health
    const analysis = analyzeTransformer(data);

    const newTransformer = {
        id: Date.now().toString(), // Simple ID
        ...data,
        ...analysis,
        timestamp: new Date().toISOString()
    };

    // Save
    const transformers = getTransformers();
    transformers.push(newTransformer);
    localStorage.setItem(STORAGE_KEYS.TRANSFORMERS, JSON.stringify(transformers));

    // Reset & Update UI
    e.target.reset();
    closeModal(); // If modal exists
    renderStats();
    renderTransformerList();
    renderCharts();
    alert('Transformer Added Successfully!');
}

function analyzeTransformer(data) {
    let score = 100;
    let status = 'Healthy';
    let faults = [];
    let maintenance = 'Routine Check';

    const oilTemp = parseFloat(data.oilTemp);
    const windingTemp = parseFloat(data.windingTemp);
    const loadCurrent = parseFloat(data.loadCurrent);
    const capacity = parseFloat(data.capacity); // kVA
    const voltage = parseFloat(data.voltage);
    const oilLevel = parseFloat(data.oilLevel);

    // Calculate Load % (Simplified: Current * Voltage approx power / Capacity)
    // Or just assuming user inputs raw load current and we compare to rated.
    // Let's assume input is raw Amps. Rated Current I = P / (V * sqrt(3)) roughly
    // For simplicity, let's treat 'loadCurrent' as % Load if user enters it, OR
    // if user enters Amps, we need detailed calculation. 
    // PROMPT says "Load Current", usually Amps. Let's assume user inputs % Loading for simplicity 
    // OR we just use raw current. Let's assume data.loadCurrent is Amps.
    // without Rated Current, we can't judge Overload accurately. 
    // *** FIX: Let's assume the user enters Load Percentage directly 
    // OR we add a field "Rated Current" in form. 
    // Let's stick to the prompt's simplicity -> "Load Current". 
    // I will assume for the logic that 'loadCurrent' is compared to a comprehensive threshold 
    // or simply ask user for Load % in the form. 
    // Let's use Load (Amps) and Capacity (kVA) -> I_rated = Capacity / (Voltage * 1.732).

    const ratedCurrent = (capacity * 1000) / (voltage * 1.732);
    const loadPercentage = (loadCurrent / ratedCurrent) * 100;

    // Rules
    if (oilTemp > THRESHOLDS.oilTemp.critical) {
        score -= 30;
        faults.push('Critical Oil Temp');
        status = 'Critical';
    } else if (oilTemp > THRESHOLDS.oilTemp.warning) {
        score -= 10;
        faults.push('High Oil Temp');
        if (status !== 'Critical') status = 'Warning';
    }

    if (windingTemp > THRESHOLDS.windingTemp.critical) {
        score -= 30;
        faults.push('Critical Winding Temp');
        status = 'Critical';
    } else if (windingTemp > THRESHOLDS.windingTemp.warning) {
        score -= 10;
        faults.push('High Winding Temp');
        if (status !== 'Critical') status = 'Warning';
    }

    if (loadPercentage > THRESHOLDS.loadCurrent.critical) {
        score -= 25;
        faults.push('Overloaded');
        status = 'Critical';
    } else if (loadPercentage > THRESHOLDS.loadCurrent.warning) {
        score -= 10;
        faults.push('High Load');
        if (status !== 'Critical') status = 'Warning';
    }

    if (oilLevel < THRESHOLDS.oilLevel.critical) {
        score -= 25;
        faults.push('Low Oil Level (Crit)');
        status = 'Critical';
    } else if (oilLevel < THRESHOLDS.oilLevel.warning) {
        score -= 10;
        faults.push('Low Oil Level');
        if (status !== 'Critical') status = 'Warning';
    }

    // Cap Score
    if (score < 0) score = 0;

    // Maintenance Logic
    if (score < 40) maintenance = 'Immediate Action Required';
    else if (score < 70) maintenance = 'Schedule Maintenance Soon';
    else maintenance = 'Functioning Normally';

    return { score, status, faults, maintenance, loadPercentage };
}

function renderStats() {
    const transformers = getTransformers();
    const total = transformers.length;
    const critical = transformers.filter(t => t.status === 'Critical').length;
    const warning = transformers.filter(t => t.status === 'Warning').length;
    const healthy = total - critical - warning;

    setupCounter('stat-total', total);
    setupCounter('stat-critical', critical);
    setupCounter('stat-warning', warning);
    setupCounter('stat-healthy', healthy);
}

function setupCounter(id, target) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerText = target;
    // Could add simple count-up animation here
}

function renderTransformerList() {
    const list = document.getElementById('transformerList');
    if (!list) return;

    const transformers = getTransformers();
    list.innerHTML = '';

    if (transformers.length === 0) {
        list.innerHTML = '<p style="text-align:center; color:#888;">No Transformers Added Yet.</p>';
        return;
    }

    transformers.forEach(t => {
        const card = document.createElement('div');
        card.className = `card transformer-card ${t.status.toLowerCase()}`;
        card.innerHTML = `
            <div class="card-header">
                <div>
                    <strong>${t.transformerName}</strong>
                    <div style="font-size:0.8rem; color:#666;">${t.location}</div>
                </div>
                <span class="status-badge status-${t.status.toLowerCase()}">${t.status}</span>
            </div>
            <div class="readings-grid">
                <div class="reading-item">
                    <div class="reading-label">Load</div>
                    <div class="reading-value">${Math.round(t.loadPercentage)}%</div>
                </div>
                <div class="reading-item">
                    <div class="reading-label">Oil Temp</div>
                    <div class="reading-value">${t.oilTemp}°C</div>
                </div>
                <div class="reading-item">
                    <div class="reading-label">Winding</div>
                    <div class="reading-value">${t.windingTemp}°C</div>
                </div>
                 <div class="reading-item">
                    <div class="reading-label">Predicted Faults</div>
                    <div class="reading-value" style="color: ${t.faults.length > 0 ? 'red' : 'green'}; font-size: 0.7rem;">
                        ${t.faults.length > 0 ? t.faults.slice(0, 2).join(', ') : 'None'}
                    </div>
                </div>
            </div>
            <div class="health-score">
                <div style="display:flex; justify-content:space-between; font-size:0.8rem;">
                    <span>Health Score</span>
                    <strong>${t.score}/100</strong>
                </div>
                <div class="health-bar-container">
                    <div class="health-bar" style="width: ${t.score}%; background: ${getColorForScore(t.score)}"></div>
                </div>
                <div style="margin-top:10px; font-size:0.8rem; color: #555;">
                   <strong>Action:</strong> ${t.maintenance}
                </div>
            </div>
        `;
        list.appendChild(card);
    });
}

function getColorForScore(score) {
    if (score > 80) return '#2e7d32'; // Green
    if (score > 50) return '#ed6c02'; // Orange
    return '#d32f2f'; // Red
}

/* ================= CHARTS (NO BUILD TOOLS) ================= */

let healthChartInstance = null;
let loadChartInstance = null;

function renderCharts() {
    const transformers = getTransformers();
    if (transformers.length === 0) return;

    // Aggregates
    const statusCounts = { Healthy: 0, Warning: 0, Critical: 0 };
    transformers.forEach(t => {
        if (statusCounts[t.status] !== undefined) statusCounts[t.status]++;
    });

    const ctxHealth = document.getElementById('healthChart');
    if (ctxHealth) {
        if (healthChartInstance) healthChartInstance.destroy(); // Clear old
        healthChartInstance = new Chart(ctxHealth, {
            type: 'doughnut',
            data: {
                labels: ['Healthy', 'Warning', 'Critical'],
                datasets: [{
                    data: [statusCounts.Healthy, statusCounts.Warning, statusCounts.Critical],
                    backgroundColor: ['#2e7d32', '#ed6c02', '#d32f2f']
                }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });
    }

    // Top 5 Loaded Transformers Line Chart
    const ctxLoad = document.getElementById('loadChart');
    if (ctxLoad) {
        const topLoaded = transformers
            .sort((a, b) => b.loadPercentage - a.loadPercentage)
            .slice(0, 5);

        if (loadChartInstance) loadChartInstance.destroy();
        loadChartInstance = new Chart(ctxLoad, {
            type: 'bar',
            data: {
                labels: topLoaded.map(t => t.transformerName),
                datasets: [{
                    label: 'Load Percentage (%)',
                    data: topLoaded.map(t => t.loadPercentage),
                    backgroundColor: '#0056b3',
                    borderRadius: 5
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: { beginAtZero: true, max: 100 }
                }
            }
        });
    }
}

/* ================= UTILS ================= */

function toggleAuthMode(mode) {
    const loginForm = document.getElementById('login-section');
    const signupForm = document.getElementById('signup-section');
    const tabLogin = document.getElementById('tab-login');
    const tabSignup = document.getElementById('tab-signup');

    if (mode === 'login') {
        loginForm.style.display = 'block';
        signupForm.style.display = 'none';
        tabLogin.classList.add('active');
        tabSignup.classList.remove('active');
    } else {
        loginForm.style.display = 'none';
        signupForm.style.display = 'block';
        tabLogin.classList.remove('active');
        tabSignup.classList.add('active');
    }
}

function openModal() {
    document.getElementById('addTransformerModal').style.display = 'flex';
}

function closeModal() {
    document.getElementById('addTransformerModal').style.display = 'none';
}

function printReport() {
    window.print();
}

// Global scope for HTML onclick access
window.toggleAuthMode = toggleAuthMode;
window.openModal = openModal;
window.closeModal = closeModal;
window.printReport = printReport;
window.logout = logout;
