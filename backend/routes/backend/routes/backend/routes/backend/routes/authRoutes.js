const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const { authenticateToken, JWT_SECRET } = require('../middleware/authMiddleware');

// ១. ចុះឈ្មោះគណនីថ្មី (POST /api/auth/register)
router.post('/register', async (req, res) => {
    try {
        const username = String(req.body.username || '').trim().toLowerCase();
        const displayName = String(req.body.display_name || username).trim();
        const password = String(req.body.password || '');

        if (!username || username.length < 3) {
            return res.status(400).json({ success: false, message: 'ឈ្មោះគណនីត្រូវមានយ៉ាងតិច ៣ តួអក្សរ!' });
        }
        if (password.length < 6) {
            return res.status(400).json({ success: false, message: 'ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច ៦ តួអក្សរ!' });
        }

        db.get('SELECT id FROM users WHERE username = ?', [username], async (err, existing) => {
            if (err) return res.status(500).json({ success: false, message: 'កំហុស Database!' });
            if (existing) {
                return res.status(409).json({ success: false, message: 'ឈ្មោះគណនីនេះមានរួចហើយ!' });
            }

            const accountId = String(Math.floor(10000000 + Math.random() * 90000000));
            const passwordHash = await bcrypt.hash(password, 10);
            const initialCoins = 500;

            db.run(
                `INSERT INTO users (account_id, username, display_name, password_hash, coins, role, status)
                 VALUES (?, ?, ?, ?, ?, 'player', 'active')`,
                [accountId, username, displayName, passwordHash, initialCoins],
                function (insErr) {
                    if (insErr) {
                        return res.status(500).json({ success: false, message: 'មិនអាចបង្កើតគណនីបានទេ!' });
                    }

                    const userId = this.lastID;
                    db.run(
                        `INSERT INTO transactions (user_id, type, amount, balance_after, description)
                         VALUES (?, 'WELCOME_BONUS', ?, ?, 'កាក់និម្មិតស្វាគមន៍គណនីថ្មី')`,
                        [userId, initialCoins, initialCoins]
                    );

                    const token = jwt.sign({ id: userId, role: 'player' }, JWT_SECRET, { expiresIn: '7d' });

                    res.status(201).json({
                        success: true,
                        message: 'ចុះឈ្មោះជោគជ័យ!',
                        token,
                        user: {
                            id: userId,
                            account_id: accountId,
                            username,
                            display_name: displayName,
                            avatar: 'avatar_1.png',
                            coins: initialCoins,
                            vip_level: 1,
                            role: 'player'
                        }
                    });
                }
            );
        });
    } catch (error) {
        res.status(500).json({ success: false, message: 'មានបញ្ហាក្នុងការចុះឈ្មោះ!' });
    }
});

// ២. ចូលប្រព័ន្ធ (POST /api/auth/login) — គាំទ្រទាំង account_id និង username
router.post('/login', (req, res) => {
    const identifier = String(req.body.identifier || req.body.account_id || req.body.username || '').trim();
    const password = String(req.body.password || '');

    if (!identifier || !password) {
        return res.status(400).json({ success: false, message: 'សូមបញ្ចូលគណនី និងពាក្យសម្ងាត់!' });
    }

    db.get(
        `SELECT * FROM users WHERE account_id = ? OR LOWER(username) = LOWER(?)`,
        [identifier, identifier],
        async (err, user) => {
            if (err) return res.status(500).json({ success: false, message: 'កំហុស Database!' });
            if (!user) {
                return res.status(401).json({ success: false, message: 'គណនី ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ!' });
            }

            if (user.status === 'banned') {
                return res.status(403).json({ success: false, message: 'គណនីនេះត្រូវបានផ្អាកដំណើរការ!' });
            }

            const match = await bcrypt.compare(password, user.password_hash);
            if (!match) {
                return res.status(401).json({ success: false, message: 'គណនី ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ!' });
            }

            const token = jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });

            res.json({
                success: true,
                message: 'ចូលប្រព័ន្ធជោគជ័យ!',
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

// ៣. ពិនិត្យ Profile បច្ចុប្បន្ន (GET /api/auth/me)
router.get('/me', authenticateToken, (req, res) => {
    db.get(
        `SELECT id, account_id, username, display_name, avatar, coins, vip_level, role, status, created_at
         FROM users WHERE id = ?`,
        [req.user.id],
        (err, user) => {
            if (err || !user) return res.status(404).json({ success: false, message: 'រកមិនឃើញគណនី!' });
            res.json({ success: true, user });
        }
    );
});

// ៤. កែប្រែ Profile (PUT /api/auth/profile)
router.put('/profile', authenticateToken, (req, res) => {
    const displayName = String(req.body.display_name || '').trim();
    const avatar = String(req.body.avatar || '').trim();

    if (!displayName && !avatar) {
        return res.status(400).json({ success: false, message: 'គ្មានទិន្នន័យសម្រាប់កែប្រែទេ!' });
    }

    db.get('SELECT display_name, avatar FROM users WHERE id = ?', [req.user.id], (err, current) => {
        if (err || !current) return res.status(404).json({ success: false, message: 'រកមិនឃើញគណនី!' });

        const nextName = displayName || current.display_name;
        const nextAvatar = avatar || current.avatar;

        db.run(
            'UPDATE users SET display_name = ?, avatar = ? WHERE id = ?',
            [nextName, nextAvatar, req.user.id],
            function (updErr) {
                if (updErr) return res.status(500).json({ success: false, message: 'មិនអាចកែប្រែ Profile បានទេ!' });
                res.json({
                    success: true,
                    message: 'បានធ្វើបច្ចុប្បន្នភាព Profile!',
                    user: { id: req.user.id, display_name: nextName, avatar: nextAvatar }
                });
            }
        );
    });
});

module.exports = router;
