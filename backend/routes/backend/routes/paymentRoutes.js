require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./config/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares សម្រាប់ទទួលទិន្នន័យ JSON និងអនុញ្ញាត CORS
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// បម្រើឯកសារ Frontend (HTML, CSS, JS, Images, Unity WebGL)
app.use(express.static(path.join(__dirname, '../frontend')));

// API Health Check ដើម្បីពិនិត្យថាម៉ាស៊ីនមេដំណើរការធម្មតា
app.get('/api/health', (req, res) => {
    db.get('SELECT COUNT(*) as totalUsers FROM users', (err, userRow) => {
        if (err) {
            return res.status(500).json({
                success: false,
                status: 'ERROR',
                message: 'Database connection failed',
                error: err.message
            });
        }
        db.get('SELECT COUNT(*) as totalGames FROM games', (gErr, gameRow) => {
            res.json({
                success: true,
                status: 'ONLINE',
                platform: 'GD8688 Virtual Game Platform',
                version: '1.0.0',
                database: {
                    connected: true,
                    usersCount: userRow ? userRow.totalUsers : 0,
                    gamesCount: gameRow ? gameRow.totalGames : 0
                },
                timestamp: new Date().toISOString()
            });
        });
    });
});

// ទីតាំងសម្រាប់ភ្ជាប់ Routes ក្នុង Phase បន្តបន្ទាប់៖
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/wallet', require('./routes/walletRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
// app.use('/api/games', require('./routes/gameRoutes'));
// app.use('/api/admin', require('./routes/adminRoutes'));

// ករណីរកមិនឃើញ API Route
app.use('/api/*', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'រកមិនឃើញចំណុចតភ្ជាប់ API នេះទេ!'
    });
});

// បញ្ជូនរាល់ការចូលមើលទំព័រផ្សេងៗទៅកាន់ index.html
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

// Global Error Handler
app.use((err, req, res, next) => {
    console.error('🔥 Server Error:', err.stack);
    res.status(500).json({
        success: false,
        message: 'មានបញ្ហាបច្ចេកទេសនៅលើ Server សូមព្យាយាមម្ដងទៀត!'
    });
});

// ចាប់ផ្ដើមដំណើរការ Server
app.listen(PORT, () => {
    console.log('====================================================');
    console.log(`🚀 GD8688 Game Platform Server កំពុងដំណើរការលើ Port ${PORT}`);
    console.log(`🌐 បើក Browser ទៅកាន់៖ http://localhost:${PORT}`);
    console.log(`🩺 ពិនិត្យ API Health៖ http://localhost:${PORT}/api/health`);
    console.log('====================================================');
});
