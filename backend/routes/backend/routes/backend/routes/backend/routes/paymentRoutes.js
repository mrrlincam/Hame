const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/authMiddleware');

// កូនសោសម្ងាត់សម្រាប់ផ្ទៀងផ្ទាត់ Webhook Signature ពី Payment Gateway
const WEBHOOK_SECRET = process.env.PAYMENT_WEBHOOK_SECRET || 'CHANGE_THIS_WEBHOOK_SECRET';

// ព័ត៌មានគណនី KHQR ទទួលប្រាក់របស់ម្ចាស់ប្រព័ន្ធ
const KHQR_MERCHANT = {
    account_name: 'ឈីន សុខលីន',
    account_khr: '088 381 4499',
    account_usd: '088 381 4499',
    provider: 'BAKONG_KHQR'
};

// បញ្ជីកញ្ចប់កាក់និម្មិតសម្រាប់ការបញ្ជាទិញពិតប្រាកដ (តម្លៃ USD & KHR)
const COIN_PACKAGES = {
    PKG_50: { code: 'PKG_50', coins: 50, price_usd: 1.99, price_khr: 8000, label: 'Starter 50 🪙' },
    PKG_100: { code: 'PKG_100', coins: 100, price_usd: 3.49, price_khr: 14000, label: 'Silver 100 🪙' },
    PKG_250: { code: 'PKG_250', coins: 250, price_usd: 7.99, price_khr: 32000, label: 'Gold 250 🪙' },
    PKG_500: { code: 'PKG_500', coins: 500, price_usd: 14.99, price_khr: 60000, label: 'VIP 500 🪙' }
};

// ធានាថាមានតារាង payment_orders សម្រាប់រក្សាទុកការបញ្ជាទិញពិតប្រាកដ
db.run(`CREATE TABLE IF NOT EXISTS payment_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_ref TEXT UNIQUE NOT NULL,
    user_id INTEGER NOT NULL,
    package_code TEXT NOT NULL,
    coins_amount INTEGER NOT NULL,
    amount_usd REAL NOT NULL DEFAULT 0,
    amount_khr INTEGER NOT NULL DEFAULT 0,
    currency TEXT DEFAULT 'USD',
    provider TEXT DEFAULT 'BAKONG_KHQR',
    provider_txn_id TEXT DEFAULT NULL,
    status TEXT DEFAULT 'PENDING',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    paid_at DATETIME DEFAULT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
)`);

// ១. ទាញបញ្ជីកញ្ចប់កាក់ (GET /api/payments/packages)
router.get('/packages', authenticateToken, (req, res) => {
    res.json({
        success: true,
        mode: 'LIVE_CHECKOUT_READY',
        packages: Object.values(COIN_PACKAGES)
    });
});

// ២. បង្កើតការបញ្ជាទិញពិតប្រាកដ (POST /api/payments/create-order)
router.post('/create-order', authenticateToken, (req, res) => {
    const packageCode = String(req.body.package_code || '').toUpperCase();
    const currency = String(req.body.currency || 'USD').toUpperCase() === 'KHR' ? 'KHR' : 'USD';
    const allowedProviders = ['BAKONG_KHQR', 'STRIPE', 'PAYWAY_ABA'];
    const providerInput = String(req.body.provider || 'BAKONG_KHQR').toUpperCase();
    const provider = allowedProviders.includes(providerInput) ? providerInput : 'BAKONG_KHQR';

    const pkg = COIN_PACKAGES[packageCode];

    if (!pkg) {
        return res.status(400).json({
            success: false,
            message: 'កញ្ចប់កាក់មិនត្រឹមត្រូវ!'
        });
    }

    const orderRef = 'ORD-' + crypto.randomBytes(5).toString('hex').toUpperCase();

    db.run(
        `INSERT INTO payment_orders (
            order_ref, user_id, package_code, coins_amount, amount_usd, amount_khr, currency, provider, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
        [orderRef, req.user.id, pkg.code, pkg.coins, pkg.price_usd, pkg.price_khr, currency, provider],
        function (err) {
            if (err) {
                return res.status(500).json({
                    success: false,
                    message: 'មិនអាចបង្កើតការបញ្ជាទិញបានទេ!'
                });
            }

            res.status(201).json({
                success: true,
                order: {
                    id: this.lastID,
                    order_ref: orderRef,
                    package_code: pkg.code,
                    coins_amount: pkg.coins,
                    amount: currency === 'KHR' ? pkg.price_khr : pkg.price_usd,
                    currency,
                    provider,
                    status: 'PENDING',
                    // ទិន្នន័យ QR សម្រាប់ឱ្យអ្នកប្រើប្រាស់ Scan ទូទាត់ (ប្រើ KHQR/Gateway Payload ពិតនៅ Production)
                    qr_payment: {
                        format: provider === 'BAKONG_KHQR' ? 'KHQR_EMV' : 'PAYMENT_QR',
                        merchant_name: KHQR_MERCHANT.account_name,
                        receiving_account: currency === 'KHR' ? KHQR_MERCHANT.account_khr : KHQR_MERCHANT.account_usd,
                        accounts: {
                            KHR: KHQR_MERCHANT.account_khr,
                            USD: KHQR_MERCHANT.account_usd
                        },
                        payload: `${provider}|NAME:${KHQR_MERCHANT.account_name}|ACCT:0883814499|REF:${orderRef}|AMT:${currency === 'KHR' ? pkg.price_khr : pkg.price_usd}|CCY:${currency}`,
                        expires_in_seconds: 900,
                        callback_url: '/api/payments/webhook'
                    }
                }
            });
        }
    );
});

// ៣. Webhook ទទួលការបញ្ជាក់ទូទាត់ពិតប្រាកដពី Payment Gateway (POST /api/payments/webhook)
router.post('/webhook', (req, res) => {
    const signature = String(req.headers['x-webhook-signature'] || '');
    const rawBody = JSON.stringify(req.body || {});
    const expectedSig = crypto.createHmac('sha256', WEBHOOK_SECRET).update(rawBody).digest('hex');

    if (!signature || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSig))) {
        return res.status(401).json({
            success: false,
            message: 'ហត្ថលេខា Webhook មិនត្រឹមត្រូវ!'
        });
    }

    const orderRef = String(req.body.order_ref || '').trim();
    const providerTxnId = String(req.body.provider_txn_id || '').trim();
    const status = String(req.body.status || '').toUpperCase();

    if (!orderRef || status !== 'PAID') {
        return res.status(400).json({ success: false, message: 'ទិន្នន័យ Webhook មិនគ្រប់គ្រាន់!' });
    }

    db.get('SELECT * FROM payment_orders WHERE order_ref = ?', [orderRef], (err, order) => {
        if (err || !order) {
            return res.status(404).json({ success: false, message: 'រកមិនឃើញវិក្កយបត្រ!' });
        }

        // Idempotency: បើ Paid រួចហើយ កុំបូកកាក់ជាន់គ្នា
        if (order.status === 'PAID') {
            return res.json({ success: true, idempotent: true, order_ref: orderRef });
        }

        db.serialize(() => {
            db.run('BEGIN TRANSACTION');

            db.run(
                `UPDATE payment_orders
                 SET status = 'PAID', provider_txn_id = ?, paid_at = CURRENT_TIMESTAMP
                 WHERE id = ? AND status = 'PENDING'`,
                [providerTxnId || null, order.id],
                function (updErr) {
                    if (updErr || this.changes === 0) {
                        db.run('ROLLBACK');
                        return res.status(409).json({ success: false, message: 'មិនអាចបញ្ជាក់ការទូទាត់បានទេ!' });
                    }

                    db.get('SELECT coins FROM users WHERE id = ?', [order.user_id], (uErr, user) => {
                        if (uErr || !user) {
                            db.run('ROLLBACK');
                            return res.status(404).json({ success: false, message: 'រកមិនឃើញគណនី!' });
                        }

                        const newBalance = user.coins + order.coins_amount;
                        db.run('UPDATE users SET coins = ? WHERE id = ?', [newBalance, order.user_id], (coinErr) => {
                            if (coinErr) {
                                db.run('ROLLBACK');
                                return res.status(500).json({ success: false, message: 'កំហុសបញ្ចូលកាក់!' });
                            }

                            db.run(
                                `INSERT INTO transactions (user_id, type, amount, balance_after, description)
                                 VALUES (?, 'REAL_PURCHASE', ?, ?, ?)`,
                                [
                                    order.user_id,
                                    order.coins_amount,
                                    newBalance,
                                    `បញ្ជាទិញពិត ${order.order_ref} (${order.provider}) +${order.coins_amount} 🪙`
                                ],
                                (txErr) => {
                                    if (txErr) {
                                        db.run('ROLLBACK');
                                        return res.status(500).json({ success: false, message: 'កំហុសកត់ត្រាប្រតិបត្តិការ!' });
                                    }

                                    db.run('COMMIT');
                                    res.json({
                                        success: true,
                                        order_ref: order.order_ref,
                                        coins: newBalance
                                    });
                                }
                            );
                        });
                    });
                }
            );
        });
    });
});

// ៤. ពិនិត្យស្ថានភាពការបញ្ជាទិញ (GET /api/payments/orders/:orderRef)
router.get('/orders/:orderRef', authenticateToken, (req, res) => {
    const orderRef = String(req.params.orderRef || '').trim();
    db.get(
        `SELECT id, order_ref, package_code, coins_amount, amount_usd, amount_khr, currency, provider, provider_txn_id, status, created_at, paid_at
         FROM payment_orders WHERE order_ref = ? AND user_id = ?`,
        [orderRef, req.user.id],
        (err, order) => {
            if (err) return res.status(500).json({ success: false, message: 'កំហុស Database!' });
            if (!order) return res.status(404).json({ success: false, message: 'រកមិនឃើញការបញ្ជាទិញ!' });
            res.json({ success: true, order });
        }
    );
});

// ៥. ប្រវត្តិវិក្កយបត្រទូទាត់ (GET /api/payments/orders)
router.get('/orders', authenticateToken, (req, res) => {
    db.all(
        `SELECT id, order_ref, package_code, coins_amount, amount_usd, amount_khr, currency, provider, provider_txn_id, status, created_at, paid_at
         FROM payment_orders WHERE user_id = ? ORDER BY id DESC LIMIT 30`,
        [req.user.id],
        (err, rows) => {
            if (err) {
                return res.status(500).json({ success: false, message: 'កំហុស Database!' });
            }
            res.json({ success: true, orders: rows || [] });
        }
    );
});

module.exports = router;
