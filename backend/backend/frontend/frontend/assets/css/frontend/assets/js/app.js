// ==========================================
// GD8688 PREMIUM VIRTUAL GAME PLATFORM - UI & LOBBY ENGINE
// ==========================================

const AppState = {
    user: null,
    token: localStorage.getItem('gd_token') || null,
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

// បង្កើតសំឡេង Click & Coin ដោយប្រើ Web Audio API (មិនបាច់ត្រូវការ File MP3)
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

// ចាប់ផ្ដើមពេលបើកទំព័រ
document.addEventListener('DOMContentLoaded', () => {
    renderGames('ALL');
    const savedUser = localStorage.getItem('gd_user');
    if (savedUser) {
        AppState.user = JSON.parse(savedUser);
        enterLobby();
    }
});

function dismissRotateNotice() {
    document.getElementById('rotateNotice').classList.add('dismissed');
}

// បើក / បិទ Modal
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

// បង្ហាញ Loading
function showLoading(text = 'Loading...') {
    document.getElementById('loadingText').innerText = text;
    document.getElementById('loadingOverlay').classList.add('show');
}

function hideLoading() {
    document.getElementById('loadingOverlay').classList.remove('show');
}

// បង្ហាញសារ Toast
function showToast(msg) {
    const container = document.getElementById('toastContainer');
    const div = document.createElement('div');
    div.className = 'toast-msg';
    div.innerText = msg;
    container.appendChild(div);
    setTimeout(() => div.remove(), 3000);
}

// ចូលប្រព័ន្ធ (Login)
function handleLogin(e) {
    e.preventDefault();
    playBeep('click');
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value.trim();

    closeModal('loginModal');
    showLoading('កំពុងភ្ជាប់ទៅកាន់គណនី...');

    setTimeout(() => {
        hideLoading();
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
        showToast(`សូមស្វាគមន៍ ${AppState.user.display_name}!`);
        enterLobby();
    }, 800);
}

// ចុះឈ្មោះគណនីថ្មី
function handleRegister(e) {
    e.preventDefault();
    const displayName = document.getElementById('regDisplayName').value.trim();
    const username = document.getElementById('regUsername').value.trim();
    const randomId = Math.floor(10000000 + Math.random() * 90000000).toString();

    closeModal('registerModal');
    showLoading('កំពុងបង្កើតគណនីថ្មី...');

    setTimeout(() => {
        hideLoading();
        AppState.user = {
            account_id: randomId,
            username: username,
            display_name: displayName,
            coins: 200,
            vip_level: 1,
            role: 'player'
        };
        localStorage.setItem('gd_user', JSON.stringify(AppState.user));
        playBeep('coin');
        showToast('ចុះឈ្មោះជោគជ័យ! ទទួលបាន 200 កាក់និម្មិត!');
        enterLobby();
    }, 800);
}

// លេងសាកល្បងភ្លាមៗ
function quickDemoLogin() {
    playBeep('click');
    showLoading('កំពុងរៀបចំគណនីសាកល្បង...');
    setTimeout(() => {
        hideLoading();
        AppState.user = {
            account_id: '00902286',
            username: 'player01',
            display_name: 'VIP Player 009',
            coins: 500,
            vip_level: 3,
            role: 'player'
        };
        localStorage.setItem('gd_user', JSON.stringify(AppState.user));
        playBeep('coin');
        enterLobby();
    }, 600);
}

// ចូលទៅកាន់ Game Lobby
function enterLobby() {
    document.getElementById('loginScreen').classList.remove('active');
    document.getElementById('lobbyScreen').classList.add('active');
    document.getElementById('btnLogout').classList.remove('hidden');
    updateUserUI();
}

// ចាកចេញពីគណនី
function handleLogout() {
    playBeep('click');
    localStorage.removeItem('gd_user');
    localStorage.removeItem('gd_token');
    AppState.user = null;
    closeModal('settingsModal');
    document.getElementById('lobbyScreen').classList.remove('active');
    document.getElementById('loginScreen').classList.add('active');
    document.getElementById('btnLogout').classList.add('hidden');
    showToast('អ្នកបានចាកចេញពីគណនីរួចរាល់!');
}

// អាប់ដេតព័ត៌មានលើអេក្រង់
function updateUserUI() {
    if (!AppState.user) return;
    document.getElementById('headerDisplayName').innerText = AppState.user.display_name;
    document.getElementById('headerAccountId').innerText = AppState.user.account_id;
    document.getElementById('headerCoinBalance').innerText = Number(AppState.user.coins).toLocaleString('en-US', { minimumFractionDigits: 2 });
    document.getElementById('userVipBadge').innerText = `VIP ${AppState.user.vip_level}`;

    document.getElementById('profileModalName').innerText = AppState.user.display_name;
    document.getElementById('profileModalId').innerText = AppState.user.account_id;
    document.getElementById('profileModalCoins').innerText = AppState.user.coins;

    if (AppState.user.role === 'admin') {
        document.getElementById('adminPanelLink').classList.remove('hidden');
    } else {
        document.getElementById('adminPanelLink').classList.add('hidden');
    }
}

// បង្ហាញកាតហ្គេមតាមប្រភេទ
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

// បើកហ្គេម (នឹងតភ្ជាប់ Game Engine ពេញលេញក្នុង Phase 05)
function launchGame(game) {
    playBeep('click');
    showLoading(`កំពុងផ្ទុកហ្គេម ${game.title}...`);
    setTimeout(() => {
        hideLoading();
        showToast(`🎮 ត្រៀមរួចរាល់សម្រាប់ហ្គេម ${game.title}! (នឹងបើកលេងពេញលេញក្នុង Phase 05)`);
    }, 900);
}

// ទទួលកាក់និម្មិតសាកល្បង
function claimFreeCoins(amount) {
    if (!AppState.user) return;
    playBeep('coin');
    AppState.user.coins += amount;
    localStorage.setItem('gd_user', JSON.stringify(AppState.user));
    updateUserUI();
    closeModal('walletModal');
    showToast(`🎉 អ្នកទទួលបាន +${amount} កាក់និម្មិតឥតគិតថ្លៃ!`);
}

// កែប្រែឈ្មោះ Profile
function updateProfileName() {
    const newName = document.getElementById('editDisplayNameInput').value.trim();
    if (!newName) return showToast('សូមបញ្ចូលឈ្មោះថ្មីជាមុនសិន!');
    AppState.user.display_name = newName;
    localStorage.setItem('gd_user', JSON.stringify(AppState.user));
    updateUserUI();
    closeModal('profileModal');
    showToast('✅ បានកែប្រែឈ្មោះដោយជោគជ័យ!');
}

// បិទ/បើកសំឡេង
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

// ប្ដូរភាសា
function changeLanguage(lang, el) {
    playBeep('click');
    AppState.lang = lang;
    document.querySelectorAll('.lang-item').forEach(b => b.classList.remove('active'));
    el.classList.add('active');
    const labels = { km: 'ខ្មែរ', en: 'English', zh: '中文' };
    document.getElementById('currentLangLabel').innerText = labels[lang];
    showToast(`បានប្ដូរភាសាទៅជា ${labels[lang]}`);
}
