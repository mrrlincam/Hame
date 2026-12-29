const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { authenticateToken, JWT_SECRET } = require('../middleware/authMiddleware');

// បង្កើតលេខសម្គាល់គណនី 8 ខ្ទង់ស្វ័យប្រវត្តិ (ឧ. 0090XXXX)
function generateAccountId() {
    return Math.floor(10000000 + Math.random() * 90000000).toString();
}

// ១. ចុះឈ្មោះគណនីថ្មី (POST /api/auth/register)
router.post('/register', async (req, res) => {
    try {
        const { username, display_name, password } = req.body;

        if (!username || !display_name || !password) {
            return res.status(400).json({ success: false, message: 'សូមបំពេញព័ត៌មានឱ្យបានគ្រប់គ្រាន់!' });
        }
        if (password.length < 6) {
            return res.status(400).json({ success: false, message: 'ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៦ តួអក្សរ!' });
        }

        db.get('SELECT id FROM users WHERE username = ?', [username.trim()], async (err, existing) => {
            if (err) return res.status(500).json({ success: false, message: 'កំហុស Database!' });
            if (existing) {
                return res.status(400).json({ success: false, message: 'ឈ្មោះគណនី (Username) នេះមានអ្នកប្រើរួចហើយ!' });
            }

            const passwordHash = await bcrypt.hash(password, 10);
            const accountId = generateAccountId();
            const initialCoins = 200; // ផ្ដល់កាក់និម្មិត 200 ពេលចុះឈ្មោះថ្មី

            db.run(
                `INSERT INTO users (account_id, username, display_name, password_hash, coins, vip_level, role) 
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [accountId, username.trim(), display_name.trim(), passwordHash, initialCoins, 1, 'player'],
                function (insertErr) {
                    if (insertErr) {
                        return res.status(500).json({ success: false, message: 'មិនអាចបង្កើតគណនីបានទេ!' });
                    }

                    const newUserId = this.lastID;
                    // កត់ត្រាប្រវត្តិទទួលកាក់ស្វាគមន៍
                    db.run(
                        `INSERT INTO transactions (user_id, type, amount, balance_after, description) VALUES (?, ?, ?, ?, ?)`,
                        [newUserId, 'REGISTER_BONUS', initialCoins, initialCoins, 'ប្រាក់រង្វាន់ស្វាគមន៍សមាជិកថ្មី']
                    );

                    const token = jwt.sign({ id: newUserId, role: 'player' }, JWT_SECRET, { expiresIn: '7d' });

                    res.status(201).json({
                        success: true,
                        message: 'ចុះឈ្មោះគណនីថ្មីបានជោគជ័យ!',
                        token,
                        user: {
                            id: newUserId,
                            account_id: accountId,
                            username: username.trim(),
                            display_name: display_name.trim(),
                            coins: initialCoins,
                            vip_level: 1,
                            role: 'player'
                        }
                    });
                }
            );
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'មានបញ្ហាបច្ចេកទេសនៅលើ Server!' });
    }
});

// ២. ចូលប្រព័ន្ធ (POST /api/auth/login)
router.post('/login', (req, res) => {
    const { login_id, password } = req.body;

    if (!login_id || !password) {
        return res.status(400).json({ success: false, message: 'សូមបញ្ចូលគណនី និងពាក្យសម្ងាត់!' });
    }

    // អាចចូលបានទាំងតាមរយៈ Username ឬ Account ID (ឧ. 00902286)
    db.get(
        'SELECT * FROM users WHERE username = ? OR account_id = ?',
        [login_id.trim(), login_id.trim()],
        async (err, user) => {
            if (err) return res.status(500).json({ success: false, message: 'កំហុស Database!' });
            if (!user) {
                return res.status(401).json({ success: false, message: 'គណនី ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ!' });
            }
            if (user.status === 'banned') {
                return res.status(403).json({ success: false, message: 'គណនីរបស់អ្នកត្រូវបានផ្អាកដំណើរការ!' });
            }

            const isMatch = await bcrypt.compare(password, user.password_hash);
            if (!isMatch) {
                return res.status(401).json({ success: false, message: 'គណនី ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ!' });
            }

            const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

            res.json({
                success: true,
                message: 'ចូលប្រព័ន្ធបានជោគជ័យ!',
                token,
                user: {
                    id: user.id,
                    account_id: user.account_id,
                    username: user.username,
                    display_name: user.display_name,
                    avatar: user.avatar,
                    coins: user.coins,
                    vip_level: user.vip_level,
                    role: user.role
                }
            });
        }
    );
});

// ៣. ទាញយកព័ត៌មានអ្នកប្រើប្រាស់បច្ចុប្បន្ន (GET /api/auth/me)
router.get('/me', authenticateToken, (req, res) => {
    db.get(
        'SELECT id, account_id, username, display_name, avatar, coins, vip_level, role, created_at FROM users WHERE id = ?',
        [req.user.id],
        (err, user) => {
            if (err || !user) {
                return res.status(404).json({ success: false, message: 'រកមិនឃើញទិន្នន័យគណនី!' });
            }
            res.json({ success: true, user });
        }
    );
});

// ៤. កែប្រែឈ្មោះបង្ហាញ (PUT /api/auth/profile)
router.put('/profile', authenticateToken, (req, res) => {
    const { display_name } = req.body;
    if (!display_name || display_name.trim().length < 2) {
        return res.status(400).json({ success: false, message: 'ឈ្មោះបង្ហាញត្រូវមានយ៉ាងតិច ២ តួអក្សរ!' });
    }

    db.run(
        'UPDATE users SET display_name = ? WHERE id = ?',
        [display_name.trim(), req.user.id],
        function (err) {
            if (err) return res.status(500).json({ success: false, message: 'មិនអាចកែប្រែឈ្មោះបានទេ!' });
            res.json({ success: true, message: 'បានកែប្រែព័ត៌មានគណនីដោយជោគជ័យ!', display_name: display_name.trim() });
        }
    );
});

// ៥. ប្ដូរពាក្យសម្ងាត់ (PUT /api/auth/password)
router.put('/password', authenticateToken, (req, res) => {
    const { old_password, new_password } = req.body;
    if (!old_password || !new_password || new_password.length < 6) {
        return res.status(400).json({ success: false, message: 'ពាក្យសម្ងាត់ថ្មីត្រូវមានយ៉ាងតិច ៦ តួអក្សរ!' });
    }

    db.get('SELECT password_hash FROM users WHERE id = ?', [req.user.id], async (err, user) => {
        if (err || !user) return res.status(404).json({ success: false, message: 'រកមិនឃើញគណនី!' });

        const isMatch = await bcrypt.compare(old_password, user.password_hash);
        if (!isMatch) {
            return res.status(400).json({ success: false, message: 'ពាក្យសម្ងាត់ចាស់មិនត្រឹមត្រូវទេ!' });
        }

        const newHash = await bcrypt.hash(new_password, 10);
        db.run('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id], (uErr) => {
            if (uErr) return res.status(500).json({ success: false, message: 'កំហុសក្នុងការប្ដូរពាក្យសម្ងាត់!' });
            res.json({ success: true, message: 'បានផ្លាស់ប្ដូរពាក្យសម្ងាត់ដោយជោគជ័យ!' });
        });
    });
});

module.exports = router;
