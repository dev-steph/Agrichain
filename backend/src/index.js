require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const app = express();
const PORT = process.env.PORT || 3001;

// Middlewares
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Ensure Firebase is initialized
require('./firebase');

// Route Imports
const authRoutes = require('./routes/auth');
const farmersRoutes = require('./routes/farmers');
const fispRoutes = require('./routes/fisp');
const logisticsRoutes = require('./routes/logistics');
const paymentsRoutes = require('./routes/payments');
const analyticsRoutes = require('./routes/analytics');
const usersRoutes = require('./routes/users');

// Health Check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Mount Routes
app.use('/auth', authRoutes);
app.use('/api/v1/farmers', farmersRoutes);
app.use('/api/v1/fisp', fispRoutes);
app.use('/api/v1/logistics', logisticsRoutes);
app.use('/api/v1/payments', paymentsRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/users', usersRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[Global Error]', err);
  res.status(500).json({ success: false, message: 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log(`[server] 🚀 AgroChain Backend running on http://localhost:${PORT}`);
  console.log(`[server] 🔥 Firebase Admin SDK initialized.`);
});
