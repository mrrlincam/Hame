// ==========================================
// GD8688 PREMIUM VIRTUAL GAME PLATFORM - CLIENT ENGINE (PHASE 04)
// ==========================================

const API_BASE = window.location.origin.includes('github.io') ? '' : '/api';

const AppState = {
    user: null,
    token: localStorage.getItem('gd_token') || sessionStorage.getItem('gd_token') || null,
    currentCategory: 'ALL',
    soundEnabled: true,
    musicEnabled: true,
    lang: 'km',
    games: [
        { id: 1, code: 'GOLD_BUFFALO', title: 'GOLD BUFFALO', category: 'SLOT', is_hot: 1, icon: '🦬', bg: 'linear-gradient(160deg, #b45309, #451a03)', min_coins: 5 },
        { id: 2, code: 'GOD_OF_WEALTH', title: 'GOD OF WEALTH', category: 'SLOT', is_hot: 1, icon: '🧧', bg: 'linear-gradient(160deg, #dc2626, #7f1d1d)', min_coins: 5 },
        { id: 3, code: 'MAHJONG_WAYS', title: 'MAHJONG WAYS', category: 'SLOT', is_hot: 1, icon: '🀄', bg: 'linear-gradient(160deg, #059669, #064e3b)', min_coins: 10 },
        { id: 4, code: 'GOLD_TREE', title: 'GOLD TREE', category: 'SLOT', is_hot: 1, icon: '🌳', bg: 'linear-gradient(160deg, #d97706, #78350f)', min_coins: 5 },
        { id: 5, code: 'FENG_SHEN', title: 'FENG SHEN', category: 'SLOT', is_hot: 0, icon: '⚔️', bg: 'linear-gradient(160deg, #7c3aed, #2e1065)', min_coins: 5 },
        { id: 6, code: 'GOLDEN_FISHER', title: 'GOLDEN FISHER', category: 'FISH', is_hot: 1, icon: '🦈', bg: 'linear-gradient(160deg, #0284c7, #0c4a6e)', min_coins: 2 },
        { id: 7, code: 'OCEAN_KING', title: 'OCEAN KING 3D', category: 'FISH', is_hot: 0, icon: '🐉', bg: 'linear-gradient(160deg, #2563eb, #1e1b4b)', min_coins: 5 },
        { id: 8, code: 'ROYAL_WHEEL', title: 'ROYAL WHEEL', category: 'OTHER', is_hot: 0, icon: '🎡', bg: 'linear-gradient(160deg, #db2777, #500724)', min_coins: 10 }
    ]
};

// មុខងារហៅ Backend API ដោយភ្ជាប់ Token ស្វ័យប្រវត្តិ
async function apiRequest(endpoint, method = 'GET', body = null) {
    if (!API_BASE) return null; // ករណីបើកលើ GitHub Pages Static
    const headers = { 'Content-Type': 'application/json' };
    if (AppState.token) {
        headers['Authorization'] = `Bearer ${AppState.token}`;
    }
    const options = { method, headers };
    if (body) options.body = JSON.stringify(body);

    const response = await fetch(`${API_BASE}${endpoint}`, options);
    return await response.json();
}

function playBeep(type = 'click') {
    if (!AppState.soundEnabled) return;
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        if (type === 'coin') {
            osc.type = 'sine';
            osc.frequency.setValueAtTime(980, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(1450, ctx.currentTime + 0.15);
            gain.gain.setValueAtTime(0.15, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
            osc.start();
            osc.stop(ctx.currentTime + 0.2);
        } else {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(520, ctx.currentTime);
            gain.gain.setValueAtTime(0.08, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);
            osc.start();
            osc.stop(ctx.currentTime + 0.08);
        }
    } catch (e) {}
}

// ពិនិត្យស្ថានភាពចូលប្រព័ន្ធពេលបើកទំព័រ
document.addEventListener('DOMContentLoaded', async () => {
    renderGames('ALL');

    if (AppState.token && API_BASE) {
        try {
            const res = await apiRequest('/auth/me');
            if (res && res.success) {
                AppState.user = res.user;
                enterLobby();
                return;
            }
        } catch (e) {
            console.warn('Token expired or server offline');
        }
    }

    const savedUser = localStorage.getItem('gd_user');
    if (savedUser) {
        AppState.user = JSON.parse(savedUser);
        enterLobby();
    }
});

function dismissRotateNotice() {
    document.getElementById('rotateNotice').classList.add('dismissed');
}

function openModal(id) {
    playBeep('click');
    document.getElementById(id).classList.add('open');
}

function closeModal(id) {
    playBeep('click');
    document.getElementById(id).classList.remove('open');
}

function switchModal(closeId, openId) {
    closeModal(closeId);
    openModal(openId);
}

function showLoading(text = 'Loading...') {
    document.getElementById('loadingText').innerText = text;
    document.getElementById('loadingOverlay').classList.add('show');
}

function hideLoading() {
    document.getElementById('loadingOverlay').classList.remove('show');
}

function showToast(msg) {
    const container = document.getElementById('toastContainer');
    const div = document.createElement('div');
    div.className = 'toast-msg';
    div.innerText = msg;
    container.appendChild(div);
    setTimeout(() => div.remove(), 3200);
}

// ចូលប្រព័ន្ធពិតប្រាកដ (Login via Backend API)
async function handleLogin(e) {
    e.preventDefault();
    playBeep('click');
    const loginId = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value.trim();
    const remember = document.getElementById('rememberMe').checked;

    closeModal('loginModal');
    showLoading('កំពុងផ្ទៀងផ្ទាត់គណនី...');

    try {
        const res = await apiRequest('/auth/login', 'POST', { login_id: loginId, password });
        hideLoading();

        if (res && res.success) {
            AppState.user = res.user;
            AppState.token = res.token;
            if (remember) {
                localStorage.setItem('gd_token', res.token);
                localStorage.setItem('gd_user', JSON.stringify(res.user));
            } else {
                sessionStorage.setItem('gd_token', res.token);
            }
            playBeep('coin');
            showToast(`🎉 ${res.message} សូមស្វាគមន៍ ${res.user.display_name}`);
            enterLobby();
        } else if (res) {
            showToast(`❌ ${res.message}`);
            openModal('loginModal');
        } else {
            fallbackLocalLogin(loginId);
        }
    } catch (error) {
        hideLoading();
        fallbackLocalLogin(loginId);
    }
}

function fallbackLocalLogin(username) {
    const isAdmin = username.toLowerCase() === 'admin';
    AppState.user = {
        account_id: isAdmin ? '8888888' : '00902286',
        username: username,
        display_name: isAdmin ? 'System Admin' : 'VIP Player 009',
        coins: isAdmin ? 99999 : 500,
        vip_level: isAdmin ? 10 : 3,
        role: isAdmin ? 'admin' : 'player'
    };
    localStorage.setItem('gd_user', JSON.stringify(AppState.user));
    playBeep('coin');
    enterLobby();
}

// ចុះឈ្មោះគណនីថ្មីពិតប្រាកដ (Register via Backend API)
async function handleRegister(e) {
    e.preventDefault();
    playBeep('click');
    const displayName = document.getElementById('regDisplayName').value.trim();
    const username = document.getElementById('regUsername').value.trim();
    const password = document.getElementById('regPassword').value.trim();

    closeModal('registerModal');
    showLoading('កំពុងបង្កើតគណនីថ្មី...');

    try {
        const res = await apiRequest('/auth/register', 'POST', {
            display_name: displayName,
            username: username,
            password: password
        });
        hideLoading();

        if (res && res.success) {
            AppState.user = res.user;
            AppState.token = res.token;
            localStorage.setItem('gd_token', res.token);
            localStorage.setItem('gd_user', JSON.stringify(res.user));
            playBeep('coin');
            showToast(`🎉 ${res.message} ទទួលបាន 200 កាក់!`);
            enterLobby();
        } else if (res) {
            showToast(`❌ ${res.message}`);
            openModal('registerModal');
        }
    } catch (error) {
        hideLoading();
        showToast('❌ មិនអាចភ្ជាប់ទៅកាន់ Server បានទេ!');
    }
}

function quickDemoLogin() {
    document.getElementById('loginUsername').value = '00902286';
    document.getElementById('loginPassword').value = '123456';
    handleLogin(new Event('submit'));
}

function enterLobby() {
    document.getElementById('loginScreen').classList.remove('active');
    document.getElementById('lobbyScreen').classList.add('active');
    document.getElementById('btnLogout').classList.remove('hidden');
    updateUserUI();
}

function handleLogout() {
    playBeep('click');
    localStorage.removeItem('gd_user');
    localStorage.removeItem('gd_token');
    sessionStorage.removeItem('gd_token');
    AppState.user = null;
    AppState.token = null;
    closeModal('settingsModal');
    document.getElementById('lobbyScreen').classList.remove('active');
    document.getElementById('loginScreen').classList.add('active');
    document.getElementById('btnLogout').classList.add('hidden');
    showToast('អ្នកបានចាកចេញពីគណនីរួចរាល់!');
}

function updateUserUI() {
    if (!AppState.user) return;
    document.getElementById('headerDisplayName').innerText = AppState.user.display_name;
    document.getElementById('headerAccountId').innerText = AppState.user.account_id;
    document.getElementById('headerCoinBalance').innerText = Number(AppState.user.coins).toLocaleString('en-US', { minimumFractionDigits: 2 });
    document.getElementById('userVipBadge').innerText = `VIP ${AppState.user.vip_level}`;

    document.getElementById('profileModalName').innerText = AppState.user.display_name;
    document.getElementById('profileModalId').innerText = AppState.user.account_id;
    document.getElementById('profileModalCoins').innerText = AppState.user.coins;
    document.getElementById('editDisplayNameInput').value = AppState.user.display_name;

    if (AppState.user.role === 'admin') {
        document.getElementById('adminPanelLink').classList.remove('hidden');
    } else {
        document.getElementById('adminPanelLink').classList.add('hidden');
    }
}

function renderGames(category) {
    const grid = document.getElementById('gamesGrid');
    grid.innerHTML = '';

    const filtered = AppState.games.filter(g => {
        if (category === 'ALL') return true;
        if (category === 'HOT') return g.is_hot === 1;
        return g.category === category;
    });

    filtered.forEach(game => {
        const card = document.createElement('div');
        card.className = 'game-card-3d';
        card.style.background = game.bg;
        card.onclick = () => launchGame(game);

        card.innerHTML = `
            ${game.is_hot ? '<div class="hot-ribbon">🔥 HOT</div>' : ''}
            <div class="card-art">${game.icon}</div>
            <div class="card-footer-title">
                <h4>${game.title}</h4>
                <span>Min: ${game.min_coins} 🪙</span>
            </div>
        `;
        grid.appendChild(card);
    });
}

function filterGames(category, btnEl) {
    playBeep('click');
    AppState.currentCategory = category;
    document.querySelectorAll('.cat-pill').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
    renderGames(category);
}

function launchGame(game) {
    playBeep('click');
    showLoading(`កំពុងផ្ទុកហ្គេម ${game.title}...`);
    setTimeout(() => {
        hideLoading();
        showToast(`🎮 ត្រៀមរួចរាល់សម្រាប់ហ្គេម ${game.title}! (នឹងបើកលេងពេញលេញក្នុង Phase 05)`);
    }, 800);
}

function claimFreeCoins(amount) {
    if (!AppState.user) return;
    playBeep('coin');
    AppState.user.coins += amount;
    localStorage.setItem('gd_user', JSON.stringify(AppState.user));
    updateUserUI();
    closeModal('walletModal');
    showToast(`🎉 អ្នកទទួលបាន +${amount} កាក់និម្មិតឥតគិតថ្លៃ!`);
}

// កែប្រែឈ្មោះ Profile ទៅកាន់ Backend API
async function updateProfileName() {
    const newName = document.getElementById('editDisplayNameInput').value.trim();
    if (!newName) return showToast('សូមបញ្ចូលឈ្មោះថ្មីជាមុនសិន!');

    try {
        const res = await apiRequest('/auth/profile', 'PUT', { display_name: newName });
        if (res && res.success) {
            AppState.user.display_name = res.display_name;
            localStorage.setItem('gd_user', JSON.stringify(AppState.user));
            updateUserUI();
            closeModal('profileModal');
            showToast(`✅ ${res.message}`);
            return;
        }
    } catch (e) {}

    AppState.user.display_name = newName;
    localStorage.setItem('gd_user', JSON.stringify(AppState.user));
    updateUserUI();
    closeModal('profileModal');
    showToast('✅ បានកែប្រែឈ្មោះដោយជោគជ័យ!');
}

function toggleAudio(type) {
    if (type === 'sound') {
        AppState.soundEnabled = !AppState.soundEnabled;
        document.getElementById('btnToggleSound').classList.toggle('active', AppState.soundEnabled);
    } else {
        AppState.musicEnabled = !AppState.musicEnabled;
        document.getElementById('btnToggleMusic').classList.toggle('active', AppState.musicEnabled);
    }
    playBeep('click');
}

function changeLanguage(lang, el) {
    playBeep('click');
    AppState.lang = lang;
    document.querySelectorAll('.lang-item').forEach(b => b.classList.remove('active'));
    el.classList.add('active');
    const labels = { km: 'ខ្មែរ', en: 'English', zh: '中文' };
    document.getElementById('currentLangLabel').innerText = labels[lang];
    showToast(`បានប្ដូរភាសាទៅជា ${labels[lang]}`);
}
