const express  = require('express');
const router   = express.Router();
const { v4: uuidv4 } = require('uuid');
const supabase = require('../db/supabase');

// ── POST /api/qr/create ───────────────────────────────────
router.post('/create', async (req, res) => {
  try {
    const { user_id, amount, description } = req.body;
    if (!user_id) return res.status(400).json({ error: 'user_id requerido' });

    const qr_id      = uuidv4();
    const qr_payload = `${process.env.APP_URL}/pay/${qr_id}`;

    const { data } = await supabase
      .from('payment_requests')
      .insert({
        merchant_id: user_id,
        amount:      amount || null,
        description: description || 'Cobro FlexPago',
        qr_payload,
        expires_at:  new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      })
      .select()
      .single();

    res.json({ ok: true, payment_request: data, qr_url: qr_payload });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── GET /api/qr/:id ───────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const { data } = await supabase
      .from('payment_requests')
      .select('*, merchant:merchant_id(name, phone)')
      .eq('id', req.params.id)
      .single();

    if (!data) return res.status(404).json({ error: 'Cobro no encontrado' });

    res.json({ ok: true, payment_request: data });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/qr/:id/pay ──────────────────────────────────
router.post('/:id/pay', async (req, res) => {
  try {
    const { payer_user_id, amount } = req.body;
    const { data: pr } = await supabase
      .from('payment_requests')
      .select('*, merchant:merchant_id(id)')
      .eq('id', req.params.id)
      .single();

    if (!pr) return res.status(404).json({ error: 'Cobro no encontrado' });
    if (pr.status !== 'active') return res.status(400).json({ error: 'Este cobro ya fue pagado o expiró' });
    if (new Date(pr.expires_at) < new Date()) return res.status(400).json({ error: 'Cobro expirado' });

    const finalAmount = pr.amount || parseFloat(amount);
    if (!finalAmount || finalAmount <= 0) return res.status(400).json({ error: 'Monto requerido' });

    // Verificar saldo del pagador
    const { data: payerWallet } = await supabase
      .from('wallets').select('balance_mxn').eq('user_id', payer_user_id).single();

    if (!payerWallet || parseFloat(payerWallet.balance_mxn) < finalAmount) {
      return res.status(400).json({ error: 'Saldo insuficiente' });
    }

    const { data: merchantWallet } = await supabase
      .from('wallets').select('balance_mxn').eq('user_id', pr.merchant_id).single();

    // Mover dinero
    await supabase.from('wallets')
      .update({ balance_mxn: parseFloat(payerWallet.balance_mxn) - finalAmount })
      .eq('user_id', payer_user_id);

    await supabase.from('wallets')
      .update({ balance_mxn: parseFloat(merchantWallet.balance_mxn) + finalAmount })
      .eq('user_id', pr.merchant_id);

    // Registrar tx
    await supabase.from('transactions').insert({
      from_user_id: payer_user_id,
      to_user_id:   pr.merchant_id,
      amount:       finalAmount,
      currency:     'MXN',
      type:         'payment',
      status:       'completed',
      description:  pr.description,
      completed_at: new Date().toISOString()
    });

    // Cerrar cobro
    await supabase.from('payment_requests')
      .update({ status: 'paid', paid_by: payer_user_id, paid_at: new Date().toISOString() })
      .eq('id', req.params.id);

    res.json({ ok: true, message: `Pago de ${finalAmount} MXN procesado exitosamente` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
