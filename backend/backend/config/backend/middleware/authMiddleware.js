const jwt = require('jsonwebtoken');
const db = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'GD8688_PREMIUM_SECRET_KEY_2026';

function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ success: false, message: 'សូមចូលប្រព័ន្ធ (Login) ជាមុនសិន!' });
    }

    jwt.verify(token, JWT_SECRET, (err, decoded) => {
        if (err) {
            return res.status(403).json({ success: false, message: 'សម័យប្រើប្រាស់ផុតកំណត់ សូមចូលប្រព័ន្ធម្ដងទៀត!' });
        }

        db.get('SELECT id, account_id, username, display_name, role, status FROM users WHERE id = ?', [decoded.id], (dbErr, user) => {
            if (dbErr || !user) {
                return res.status(404).json({ success: false, message: 'រកមិនឃើញគណនីអ្នកប្រើប្រាស់ឡើយ!' });
            }
            if (user.status === 'banned') {
                return res.status(403).json({ success: false, message: 'គណនីរបស់អ្នកត្រូវបានផ្អាកដំណើរការបណ្ដោះអាសន្ន!' });
            }
            req.user = user;
            next();
        });
    });
}

function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'បដិសេធសិទ្ធិ! មានតែ Admin ប៉ុណ្ណោះដែលអាចប្រើមុខងារនេះបាន។' });
    }
    next();
}

module.exports = { authenticateToken, requireAdmin, JWT_SECRET };
