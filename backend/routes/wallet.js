const express  = require('express');
const router   = express.Router();
const supabase = require('../db/supabase');

// ── GET /api/wallet/balance ───────────────────────────────
router.get('/balance/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;

    const { data: wallet, error } = await supabase
      .from('wallets')
      .select('balance_mxn, balance_xtoken, updated_at')
      .eq('user_id', user_id)
      .single();

    if (error || !wallet) return res.status(404).json({ error: 'Wallet no encontrada' });

    res.json({ ok: true, wallet });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/wallet/send ─────────────────────────────────
router.post('/send', async (req, res) => {
  try {
    const { from_user_id, to_phone, amount, description } = req.body;

    if (!from_user_id || !to_phone || !amount) {
      return res.status(400).json({ error: 'from_user_id, to_phone y amount son requeridos' });
    }
    if (amount <= 0) return res.status(400).json({ error: 'Monto debe ser mayor a 0' });
    if (amount > 50000) return res.status(400).json({ error: 'Monto máximo por transacción: $50,000' });

    // Buscar destinatario por teléfono
    const { data: toUser } = await supabase
      .from('users')
      .select('id, name, phone')
      .eq('phone', to_phone)
      .single();

    if (!toUser) return res.status(404).json({ error: 'Usuario destinatario no encontrado' });
    if (toUser.id === from_user_id) return res.status(400).json({ error: 'No puedes enviarte dinero a ti mismo' });

    // Verificar saldo del remitente
    const { data: fromWallet } = await supabase
      .from('wallets')
      .select('balance_mxn, id')
      .eq('user_id', from_user_id)
      .single();

    if (!fromWallet || parseFloat(fromWallet.balance_mxn) < parseFloat(amount)) {
      return res.status(400).json({ error: 'Saldo insuficiente' });
    }

    const amountFloat = parseFloat(amount);

    // ── Transacción atómica via RPC ───────────────────────
    // Debitar al remitente
    await supabase.from('wallets')
      .update({ balance_mxn: parseFloat(fromWallet.balance_mxn) - amountFloat })
      .eq('user_id', from_user_id);

    // Acreditar al destinatario
    const { data: toWallet } = await supabase
      .from('wallets').select('balance_mxn').eq('user_id', toUser.id).single();

    await supabase.from('wallets')
      .update({ balance_mxn: parseFloat(toWallet.balance_mxn) + amountFloat })
      .eq('user_id', toUser.id);

    // Registrar transacción
    const { data: tx } = await supabase.from('transactions').insert({
      from_user_id,
      to_user_id:  toUser.id,
      amount:      amountFloat,
      currency:    'MXN',
      type:        'send',
      status:      'completed',
      description: description || `Transferencia a ${toUser.name || toUser.phone}`,
      completed_at: new Date().toISOString()
    }).select().single();

    res.json({
      ok: true,
      message: `✅ Enviaste $${amountFloat.toFixed(2)} MXN a ${toUser.name || toUser.phone}`,
      transaction: tx
    });

  } catch (err) {
    console.error('[wallet/send]', err.message);
    res.status(500).json({ error: 'Error procesando transferencia' });
  }
});

// ── GET /api/wallet/history ───────────────────────────────
router.get('/history/:user_id', async (req, res) => {
  try {
    const { user_id } = req.params;
    const limit = parseInt(req.query.limit) || 20;
    const page  = parseInt(req.query.page)  || 0;

    const { data: txs } = await supabase
      .from('transactions')
      .select(`
        id, amount, currency, type, status, description, reference, created_at,
        from_user:from_user_id(name, phone),
        to_user:to_user_id(name, phone)
      `)
      .or(`from_user_id.eq.${user_id},to_user_id.eq.${user_id}`)
      .order('created_at', { ascending: false })
      .range(page * limit, (page + 1) * limit - 1);

    // Enriquecer: marcar dirección de cada tx
    const enriched = (txs || []).map(tx => ({
      ...tx,
      direction: tx.from_user_id === user_id ? 'out' : 'in',
      sign:      tx.from_user_id === user_id ? '-' : '+'
    }));

    res.json({ ok: true, transactions: enriched, page, limit });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/wallet/recharge/stripe ──────────────────────
router.post('/recharge/stripe', async (req, res) => {
  try {
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    const { user_id, amount_cents } = req.body; // amount en centavos

    if (amount_cents < 5000) { // mínimo $50 MXN
      return res.status(400).json({ error: 'Recarga mínima: $50 MXN' });
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [{
        price_data: {
          currency:     'mxn',
          unit_amount:  amount_cents,
          product_data: { name: 'Recarga FlexPago' }
        },
        quantity: 1
      }],
      mode: 'payment',
      success_url: `${process.env.APP_URL}/recharge/success?session_id={CHECKOUT_SESSION_ID}&user_id=${user_id}`,
      cancel_url:  `${process.env.APP_URL}/recharge/cancel`,
      metadata:    { user_id, amount_mxn: (amount_cents / 100).toString() }
    });

    res.json({ ok: true, checkout_url: session.url, session_id: session.id });
  } catch (err) {
    console.error('[wallet/recharge/stripe]', err.message);
    res.status(500).json({ error: 'Error creando sesión de pago' });
  }
});

// ── POST /webhook/stripe ───────────────────────────────────
// Acreditar saldo al completarse pago Stripe
router.post('/stripe-webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  try {
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    const sig    = req.headers['stripe-signature'];
    const event  = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);

    if (event.type === 'checkout.session.completed') {
      const session    = event.data.object;
      const user_id    = session.metadata.user_id;
      const amount_mxn = parseFloat(session.metadata.amount_mxn);

      // Acreditar wallet
      const { data: wallet } = await supabase
        .from('wallets').select('balance_mxn').eq('user_id', user_id).single();

      await supabase.from('wallets')
        .update({ balance_mxn: parseFloat(wallet.balance_mxn) + amount_mxn })
        .eq('user_id', user_id);

      // Registrar transacción de recarga
      await supabase.from('transactions').insert({
        to_user_id:  user_id,
        amount:      amount_mxn,
        currency:    'MXN',
        type:        'recharge',
        status:      'completed',
        stripe_id:   session.payment_intent,
        description: `Recarga Stripe $${amount_mxn} MXN`,
        completed_at: new Date().toISOString()
      });
    }
    res.json({ received: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
