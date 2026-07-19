const express  = require('express');
const router   = express.Router();
const supabase = require('../db/supabase');
const twilio   = require('twilio')(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// Generar OTP de 6 dígitos
function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Formatear número a E.164
function formatPhone(phone) {
  const clean = phone.replace(/\D/g, '');
  if (clean.startsWith('52')) return `+${clean}`;
  if (clean.length === 10) return `+52${clean}`;
  return `+${clean}`;
}

// ── POST /api/auth/request-otp ────────────────────────────
// Envía OTP por WhatsApp para login/registro
router.post('/request-otp', async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ error: 'Teléfono requerido' });

    const formattedPhone = formatPhone(phone);
    const code = generateOTP();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    // Guardar OTP en DB
    await supabase.from('otp_codes').insert({
      phone: formattedPhone,
      code,
      expires_at: expiresAt
    });

    // Enviar por WhatsApp (Twilio sandbox)
    await twilio.messages.create({
      from: process.env.TWILIO_WHATSAPP_FROM,
      to:   `whatsapp:${formattedPhone}`,
      body: `🔐 Tu código FlexPago es: *${code}*\nExpira en 10 minutos. No lo compartas.`
    });

    res.json({ ok: true, message: 'Código enviado por WhatsApp' });
  } catch (err) {
    console.error('[auth/request-otp]', err.message);
    res.status(500).json({ error: 'Error enviando OTP' });
  }
});

// ── POST /api/auth/verify-otp ─────────────────────────────
// Verifica OTP y retorna user + token session
router.post('/verify-otp', async (req, res) => {
  try {
    const { phone, code } = req.body;
    if (!phone || !code) return res.status(400).json({ error: 'Teléfono y código requeridos' });

    const formattedPhone = formatPhone(phone);
    const now = new Date().toISOString();

    // Verificar OTP
    const { data: otps } = await supabase
      .from('otp_codes')
      .select('*')
      .eq('phone', formattedPhone)
      .eq('code', code)
      .eq('used', false)
      .gt('expires_at', now)
      .order('created_at', { ascending: false })
      .limit(1);

    if (!otps || otps.length === 0) {
      return res.status(401).json({ error: 'Código inválido o expirado' });
    }

    // Marcar OTP como usado
    await supabase.from('otp_codes').update({ used: true }).eq('id', otps[0].id);

    // Buscar o crear usuario
    let { data: user } = await supabase
      .from('users')
      .select('*, wallets(*)')
      .eq('phone', formattedPhone)
      .single();

    if (!user) {
      // Nuevo usuario — registro automático
      const { data: newUser } = await supabase
        .from('users')
        .insert({ phone: formattedPhone, kyc_level: 1 })
        .select('*, wallets(*)')
        .single();
      user = newUser;
    }

    res.json({
      ok: true,
      user: {
        id:        user.id,
        phone:     user.phone,
        name:      user.name,
        kyc_level: user.kyc_level,
      },
      wallet: user.wallets?.[0] || null,
      token:  Buffer.from(`${user.id}:${Date.now()}`).toString('base64') // simple token MVP
    });
  } catch (err) {
    console.error('[auth/verify-otp]', err.message);
    res.status(500).json({ error: 'Error verificando código' });
  }
});

// ── POST /api/auth/update-profile ─────────────────────────
router.post('/update-profile', async (req, res) => {
  try {
    const { user_id, name, email } = req.body;
    if (!user_id) return res.status(400).json({ error: 'user_id requerido' });

    const { data } = await supabase
      .from('users')
      .update({ name, email, updated_at: new Date().toISOString() })
      .eq('id', user_id)
      .select()
      .single();

    res.json({ ok: true, user: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
