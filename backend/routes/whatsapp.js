const express  = require('express');
const router   = express.Router();
const twilio   = require('twilio');
const supabase = require('../db/supabase');

// ── Helpers ───────────────────────────────────────────────
function twimlReply(res, message) {
  const twiml = new twilio.twiml.MessagingResponse();
  twiml.message(message);
  res.type('text/xml').send(twiml.toString());
}

async function getSession(phone) {
  const { data } = await supabase
    .from('wa_sessions')
    .select('*')
    .eq('phone', phone)
    .single();
  return data || { phone, step: 'MENU', context: {} };
}

async function setSession(phone, step, context = {}) {
  await supabase.from('wa_sessions').upsert({
    phone, step, context, updated_at: new Date().toISOString()
  }, { onConflict: 'phone' });
}

async function getUserByPhone(phone) {
  const { data } = await supabase
    .from('users')
    .select('*, wallets(*)')
    .eq('phone', phone)
    .single();
  return data;
}

function formatMXN(n) {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n);
}

// ── MENÚ PRINCIPAL ────────────────────────────────────────
const MENU_TEXT = `💳 *FlexPago* — Tu dinero, donde estés

Elige una opción:
1️⃣ Ver mi saldo
2️⃣ Enviar dinero
3️⃣ Historial
4️⃣ Cobrar / QR
5️⃣ Recargar saldo

Responde con el número de la opción.`;

// ── POST /webhook/whatsapp ─────────────────────────────────
router.post('/whatsapp', async (req, res) => {
  const body  = req.body;
  const phone = body.From?.replace('whatsapp:', ''); // +521234567890
  const msg   = (body.Body || '').trim();

  if (!phone) return res.status(400).send('No phone');

  try {
    const session = await getSession(phone);
    const user    = await getUserByPhone(phone);

    // ── Usuario nuevo → Registro ──────────────────────────
    if (!user) {
      if (session.step === 'REGISTER_NAME') {
        // Guardar nombre
        await supabase.from('users').insert({ phone, name: msg, kyc_level: 1 });
        await setSession(phone, 'MENU');
        return twimlReply(res,
          `🎉 ¡Bienvenido, ${msg}! Tu cuenta FlexPago está lista.\n\n` + MENU_TEXT);
      } else {
        await setSession(phone, 'REGISTER_NAME');
        return twimlReply(res,
          `👋 ¡Hola! Soy *FlexPago* 💳\n\nTu wallet de pagos sin banco.\n\n` +
          `Para comenzar, ¿cuál es tu nombre?`);
      }
    }

    // ── Reset / Menú ──────────────────────────────────────
    const resetWords = ['menu', 'menú', 'inicio', 'hola', 'hi', 'hey', 'start', '0'];
    if (resetWords.includes(msg.toLowerCase())) {
      await setSession(phone, 'MENU');
      return twimlReply(res, `Hola ${user.name || ''} 👋\n\n` + MENU_TEXT);
    }

    const wallet  = user.wallets?.[0];
    const balance = wallet ? parseFloat(wallet.balance_mxn) : 0;

    // ── FLUJOS ────────────────────────────────────────────
    switch (session.step) {

      // ── MENÚ PRINCIPAL ───────────────────────────────────
      case 'MENU':
        if (msg === '1') {
          return twimlReply(res,
            `💰 *Tu saldo actual*\n\n` +
            `MXN: *${formatMXN(balance)}*\n` +
            `Actualizado: ${new Date().toLocaleString('es-MX')}\n\n` +
            `Responde *menu* para volver.`);
        }
        if (msg === '2') {
          await setSession(phone, 'SEND_PHONE');
          return twimlReply(res,
            `📤 *Enviar dinero*\n\n` +
            `¿A qué número de teléfono quieres enviar?\n` +
            `(Ej: 8121234567 o +528121234567)\n\n` +
            `Responde *cancelar* para salir.`);
        }
        if (msg === '3') {
          // Historial
          const { data: txs } = await supabase
            .from('transactions')
            .select('amount, type, description, created_at, from_user_id')
            .or(`from_user_id.eq.${user.id},to_user_id.eq.${user.id}`)
            .order('created_at', { ascending: false })
            .limit(5);

          if (!txs || txs.length === 0) {
            return twimlReply(res, `📋 No tienes transacciones aún.\n\nResponde *menu* para volver.`);
          }
          let histText = `📋 *Últimas 5 transacciones:*\n\n`;
          txs.forEach(tx => {
            const dir  = tx.from_user_id === user.id ? '📤' : '📥';
            const sign = tx.from_user_id === user.id ? '-' : '+';
            const fecha = new Date(tx.created_at).toLocaleDateString('es-MX');
            histText += `${dir} ${sign}${formatMXN(tx.amount)} — ${tx.description || tx.type}\n${fecha}\n\n`;
          });
          histText += `Responde *menu* para volver.`;
          return twimlReply(res, histText);
        }
        if (msg === '4') {
          return twimlReply(res,
            `📲 *Cobrar con QR*\n\n` +
            `Visita nuestra web para generar tu código QR de cobro:\n` +
            `${process.env.APP_URL}/qr/${user.id}\n\n` +
            `Responde *menu* para volver.`);
        }
        if (msg === '5') {
          return twimlReply(res,
            `💳 *Recargar saldo*\n\n` +
            `Visita este link para recargar con tarjeta o SPEI:\n` +
            `${process.env.APP_URL}/recharge?u=${user.id}\n\n` +
            `Responde *menu* para volver.`);
        }
        return twimlReply(res, `No entendí 🤔\n\n` + MENU_TEXT);

      // ── ENVIAR — Paso 1: pedir teléfono destino ──────────
      case 'SEND_PHONE': {
        if (msg.toLowerCase() === 'cancelar') {
          await setSession(phone, 'MENU');
          return twimlReply(res, `Cancelado ✅\n\n` + MENU_TEXT);
        }
        const cleanPhone = msg.replace(/\D/g, '');
        const destPhone  = cleanPhone.startsWith('52')
          ? `+${cleanPhone}`
          : `+52${cleanPhone}`;

        const { data: destUser } = await supabase
          .from('users').select('id, name, phone')
          .eq('phone', destPhone).single();

        if (!destUser) {
          return twimlReply(res,
            `❌ No encontré un usuario con el número ${destPhone}.\n\n` +
            `Intenta de nuevo o responde *cancelar*.`);
        }
        if (destUser.id === user.id) {
          return twimlReply(res, `❌ No puedes enviarte dinero a ti mismo.\n\nIntenta con otro número:`);
        }

        await setSession(phone, 'SEND_AMOUNT', { dest_id: destUser.id, dest_name: destUser.name, dest_phone: destPhone });
        return twimlReply(res,
          `✅ Destinatario: *${destUser.name || destPhone}*\n\n` +
          `¿Cuánto quieres enviar? (en pesos MXN)\n` +
          `Tu saldo: *${formatMXN(balance)}*\n\n` +
          `Responde *cancelar* para salir.`);
      }

      // ── ENVIAR — Paso 2: pedir monto ─────────────────────
      case 'SEND_AMOUNT': {
        if (msg.toLowerCase() === 'cancelar') {
          await setSession(phone, 'MENU');
          return twimlReply(res, `Cancelado ✅\n\n` + MENU_TEXT);
        }
        const amount = parseFloat(msg.replace(/[^0-9.]/g, ''));
        if (isNaN(amount) || amount <= 0) {
          return twimlReply(res, `❌ Monto inválido. Escribe solo el número. Ej: *200*`);
        }
        if (amount > balance) {
          return twimlReply(res,
            `❌ Saldo insuficiente.\nTu saldo: *${formatMXN(balance)}*\n\n` +
            `Escribe un monto menor o responde *cancelar*.`);
        }
        const ctx = session.context;
        await setSession(phone, 'SEND_CONFIRM', { ...ctx, amount });
        return twimlReply(res,
          `⚠️ *Confirma tu envío:*\n\n` +
          `Para: *${ctx.dest_name || ctx.dest_phone}*\n` +
          `Monto: *${formatMXN(amount)}*\n\n` +
          `Responde *SI* para confirmar o *NO* para cancelar.`);
      }

      // ── ENVIAR — Paso 3: confirmar ────────────────────────
      case 'SEND_CONFIRM': {
        const ctx = session.context;
        if (msg.toUpperCase() !== 'SI') {
          await setSession(phone, 'MENU');
          return twimlReply(res, `Envío cancelado ✅\n\n` + MENU_TEXT);
        }
        // Ejecutar transferencia
        const fromWallet = wallet;
        const { data: toWallet } = await supabase
          .from('wallets').select('balance_mxn').eq('user_id', ctx.dest_id).single();

        await supabase.from('wallets')
          .update({ balance_mxn: balance - ctx.amount }).eq('user_id', user.id);
        await supabase.from('wallets')
          .update({ balance_mxn: parseFloat(toWallet.balance_mxn) + ctx.amount })
          .eq('user_id', ctx.dest_id);

        await supabase.from('transactions').insert({
          from_user_id: user.id,
          to_user_id:   ctx.dest_id,
          amount:       ctx.amount,
          currency:     'MXN',
          type:         'send',
          status:       'completed',
          description:  `Transferencia de ${user.name || phone}`,
          completed_at: new Date().toISOString()
        });

        await setSession(phone, 'MENU');
        return twimlReply(res,
          `✅ *Enviado exitosamente*\n\n` +
          `${formatMXN(ctx.amount)} → ${ctx.dest_name || ctx.dest_phone}\n` +
          `Nuevo saldo: *${formatMXN(balance - ctx.amount)}*\n\n` +
          `Responde *menu* para volver.`);
      }

      default:
        await setSession(phone, 'MENU');
        return twimlReply(res, MENU_TEXT);
    }

  } catch (err) {
    console.error('[webhook/whatsapp]', err.message);
    return twimlReply(res, `⚠️ Ocurrió un error. Responde *menu* para continuar.`);
  }
});

module.exports = router;
