const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.resolve(__dirname, '../game_platform.db');

const db = new sqlite3.Database(dbPath, (err) => {
    if (err) {
        console.error('❌ Database Error:', err.message);
    } else {
        console.log('✅ Connected to SQLite Database:', dbPath);
        initializeDatabase();
    }
});

function initializeDatabase() {
    db.serialize(() => {
        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            account_id TEXT UNIQUE NOT NULL,
            username TEXT UNIQUE NOT NULL,
            display_name TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            avatar TEXT DEFAULT 'avatar_1.png',
            coins INTEGER DEFAULT 100,
            vip_level INTEGER DEFAULT 1,
            role TEXT DEFAULT 'player',
            status TEXT DEFAULT 'active',
            last_daily_claim TEXT DEFAULT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        db.run(`CREATE TABLE IF NOT EXISTS games (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            game_code TEXT UNIQUE NOT NULL,
            title TEXT NOT NULL,
            category TEXT NOT NULL,
            thumbnail TEXT NOT NULL,
            is_hot INTEGER DEFAULT 0,
            is_active INTEGER DEFAULT 1,
            game_type TEXT DEFAULT 'builtin',
            webgl_path TEXT DEFAULT '',
            min_coins INTEGER DEFAULT 1,
            sort_order INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        db.run(`CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            type TEXT NOT NULL,
            amount INTEGER NOT NULL,
            balance_after INTEGER NOT NULL,
            description TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )`);

        db.run(`CREATE TABLE IF NOT EXISTS game_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            game_id INTEGER NOT NULL,
            game_title TEXT NOT NULL,
            coins_spent INTEGER NOT NULL,
            coins_won INTEGER NOT NULL,
            net_result INTEGER NOT NULL,
            played_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id),
            FOREIGN KEY (game_id) REFERENCES games(id)
        )`);

        db.run(`CREATE TABLE IF NOT EXISTS notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER DEFAULT NULL,
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            is_read INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        seedInitialUsers();
        seedInitialGames();
        seedInitialNotifications();
    });
}

function seedInitialUsers() {
    db.get("SELECT COUNT(*) as count FROM users", async (err, row) => {
        if (err) return console.error(err);
        if (row.count === 0) {
            const adminHash = await bcrypt.hash('admin123', 10);
            const playerHash = await bcrypt.hash('123456', 10);

            db.run(
                `INSERT INTO users (account_id, username, display_name, password_hash, avatar, coins, vip_level, role) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                ['8888888', 'admin', 'System Admin', adminHash, 'avatar_admin.png', 99999, 10, 'admin']
            );

            db.run(
                `INSERT INTO users (account_id, username, display_name, password_hash, avatar, coins, vip_level, role) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                ['00902286', 'player01', 'VIP Player 009', playerHash, 'avatar_1.png', 500, 3, 'player']
            );
        }
    });
}

function seedInitialGames() {
    db.get("SELECT COUNT(*) as count FROM games", (err, row) => {
        if (err) return console.error(err);
        if (row.count === 0) {
            const initialGames = [
                { game_code: 'GOLD_BUFFALO', title: 'GOLD BUFFALO', category: 'SLOT', thumbnail: 'buffalo', is_hot: 1, game_type: 'builtin', min_coins: 5, sort_order: 1 },
                { game_code: 'GOD_OF_WEALTH', title: 'GOD OF WEALTH', category: 'SLOT', thumbnail: 'wealth', is_hot: 1, game_type: 'builtin', min_coins: 5, sort_order: 2 },
                { game_code: 'MAHJONG_WAYS', title: 'MAHJONG WAYS', category: 'SLOT', thumbnail: 'mahjong', is_hot: 1, game_type: 'builtin', min_coins: 10, sort_order: 3 },
                { game_code: 'GOLD_TREE', title: 'GOLD TREE', category: 'SLOT', thumbnail: 'goldtree', is_hot: 1, game_type: 'builtin', min_coins: 5, sort_order: 4 },
                { game_code: 'FENG_SHEN', title: 'FENG SHEN', category: 'SLOT', thumbnail: 'fengshen', is_hot: 0, game_type: 'builtin', min_coins: 5, sort_order: 5 },
                { game_code: 'GOLDEN_FISHER', title: 'GOLDEN FISHER', category: 'FISH', thumbnail: 'fisher', is_hot: 1, game_type: 'builtin', min_coins: 2, sort_order: 6 },
                { game_code: 'OCEAN_KING', title: 'OCEAN KING 3D', category: 'FISH', thumbnail: 'oceanking', is_hot: 0, game_type: 'unity', webgl_path: '/games/unity-webgl/index.html', min_coins: 5, sort_order: 7 },
                { game_code: 'FORTUNE_WHEEL', title: 'ROYAL WHEEL', category: 'OTHER', thumbnail: 'wheel', is_hot: 0, game_type: 'builtin', min_coins: 10, sort_order: 8 }
            ];

            const stmt = db.prepare(`INSERT INTO games (game_code, title, category, thumbnail, is_hot, game_type, webgl_path, min_coins, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
            initialGames.forEach(g => {
                stmt.run(g.game_code, g.title, g.category, g.thumbnail, g.is_hot, g.game_type, g.webgl_path || '', g.min_coins, g.sort_order);
            });
            stmt.finalize();
        }
    });
}

function seedInitialNotifications() {
    db.get("SELECT COUNT(*) as count FROM notifications", (err, row) => {
        if (err) return console.error(err);
        if (row.count === 0) {
            db.run(
                `INSERT INTO notifications (user_id, title, message) VALUES (?, ?, ?)`,
                [null, 'សូមស្វាគមន៍មកកាន់ GD8688 Virtual Platform!', 'អ្នកទទួលបានកាក់និម្មិតឥតគិតថ្លៃសម្រាប់លេងសាកល្បងគ្រប់ហ្គេមទាំងអស់។']
            );
        }
    });
}

module.exports = db;
