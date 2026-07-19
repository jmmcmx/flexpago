require('dotenv').config();
const express      = require('express');
const cors         = require('cors');
const helmet       = require('helmet');
const rateLimit    = require('express-rate-limit');

const authRoutes   = require('./routes/auth');
const walletRoutes = require('./routes/wallet');
const waRoutes     = require('./routes/whatsapp');
const qrRoutes     = require('./routes/qr');

const app = express();

// ── Seguridad ─────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));

// Rate limiting global
app.use(rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 100,
  message: { error: 'Demasiadas solicitudes, intenta en 15 minutos.' }
}));

// Body parser — webhook de Twilio llega como form-urlencoded
app.use('/webhook', express.urlencoded({ extended: false }));
app.use(express.json());

// ── Rutas ─────────────────────────────────────────────────
app.use('/api/auth',    authRoutes);
app.use('/api/wallet',  walletRoutes);
app.use('/api/qr',      qrRoutes);
app.use('/webhook',     waRoutes);

// ── Health check ──────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    app:     'FlexPago API',
    version: '1.0.0',
    status:  'running',
    time:    new Date().toISOString()
  });
});

// ── Error handler ─────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[ERROR]', err.message);
  res.status(err.status || 500).json({
    error: err.message || 'Error interno del servidor'
  });
});

// ── Start ─────────────────────────────────────────────────
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`✅ FlexPago API corriendo en puerto ${PORT}`);
  console.log(`   Env: ${process.env.NODE_ENV || 'development'}`);
});
