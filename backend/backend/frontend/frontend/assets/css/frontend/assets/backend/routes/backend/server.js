require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./config/database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../frontend')));

// Health Check API
app.get('/api/health', (req, res) => {
    db.get('SELECT COUNT(*) as totalUsers FROM users', (err, userRow) => {
        if (err) {
            return res.status(500).json({ success: false, status: 'ERROR', error: err.message });
        }
        db.get('SELECT COUNT(*) as totalGames FROM games', (gErr, gameRow) => {
            res.json({
                success: true,
                status: 'ONLINE',
                platform: 'GD8688 Virtual Game Platform',
                usersCount: userRow ? userRow.totalUsers : 0,
                gamesCount: gameRow ? gameRow.totalGames : 0
            });
        });
    });
});

// ភ្ជាប់ API Routes
app.use('/api/auth', require('./routes/authRoutes'));

app.use('/api/*', (req, res) => {
    res.status(404).json({ success: false, message: 'រកមិនឃើញចំណុចតភ្ជាប់ API នេះទេ!' });
});

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.use((err, req, res, next) => {
    console.error('🔥 Server Error:', err.stack);
    res.status(500).json({ success: false, message: 'មានបញ្ហាបច្ចេកទេសនៅលើ Server!' });
});

app.listen(PORT, () => {
    console.log(`🚀 GD8688 Server running on port ${PORT}`);
});
