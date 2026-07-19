import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav'

export default function Recharge() {
  const navigate = useNavigate()
  const user     = JSON.parse(localStorage.getItem('fp_user') || '{}')
  const [amount, setAmount]   = useState('')
  const [method, setMethod]   = useState('stripe')
  const [loading, setLoading] = useState(false)

  const AMOUNTS = [100, 200, 500, 1000]

  async function startRecharge() {
    if (!amount || parseFloat(amount) < 50) return
    setLoading(true)
    try {
      const r = await fetch('/api/wallet/recharge/stripe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id, amount_cents: Math.round(parseFloat(amount) * 100) })
      })
      const d = await r.json()
      if (d.checkout_url) window.location.href = d.checkout_url
    } catch(e) { console.error(e) }
    finally { setLoading(false) }
  }

  return (
    <div style={s.page}>
      <div style={s.header}>
        <button style={s.back} onClick={() => navigate('/')}>←</button>
        <span style={s.title}>Recargar saldo</span>
        <span />
      </div>

      <div style={s.body}>
        {/* Métodos */}
        <div style={s.methods}>
          {[['stripe','💳 Tarjeta'],['spei','🏦 SPEI']].map(([k,l]) => (
            <button key={k} style={{ ...s.method, ...(method===k ? s.methodActive : {}) }} onClick={() => setMethod(k)}>{l}</button>
          ))}
        </div>

        {method === 'stripe' && (
          <div style={s.card}>
            <p style={s.label}>Monto a recargar</p>
            <div style={s.quickAmounts}>
              {AMOUNTS.map(a => (
                <button key={a} style={{ ...s.quickBtn, ...(parseFloat(amount)===a ? s.quickBtnActive : {}) }}
                  onClick={() => setAmount(a.toString())}>${a}</button>
              ))}
            </div>
            <div style={s.customWrap}>
              <span style={s.sign}>$</span>
              <input style={s.amountInput} type="number" placeholder="Otro monto" min="50"
                value={amount} onChange={e => setAmount(e.target.value)} />
            </div>
            <p style={s.hint}>Mínimo $50 MXN · Pago seguro con Stripe</p>
            <button style={s.btn} onClick={startRecharge} disabled={loading || !amount || parseFloat(amount) < 50}>
              {loading ? 'Redirigiendo...' : `💳 Recargar $${amount || '0'} MXN`}
            </button>
          </div>
        )}

        {method === 'spei' && (
          <div style={s.card}>
            <p style={s.label}>Depósito por SPEI</p>
            <div style={s.speiInfo}>
              <div style={s.speiRow}><span>Banco</span><strong>BBVA (próximamente STP)</strong></div>
              <div style={s.speiRow}><span>CLABE</span><strong>012345678901234567</strong></div>
              <div style={s.speiRow}><span>Beneficiario</span><strong>FlexPago SA de CV</strong></div>
              <div style={s.speiRow}><span>Referencia</span><strong style={{color:'#00c853'}}>{user.id?.slice(0,8).toUpperCase()}</strong></div>
            </div>
            <p style={{ fontSize:'12px', color:'#a0aec0', marginTop:'12px' }}>
              ⚠️ Usa exactamente tu referencia para que el depósito se acredite automáticamente. Tiempo estimado: 1-5 minutos.
            </p>
          </div>
        )}
      </div>
      <BottomNav active="recharge" />
    </div>
  )
}

const s = {
  page:          { minHeight:'100vh', background:'#f0f4f8', paddingBottom:'80px' },
  header:        { display:'flex', justifyContent:'space-between', alignItems:'center', padding:'24px 20px 16px' },
  back:          { background:'none', border:'none', fontSize:'22px', cursor:'pointer', color:'#4a5568' },
  title:         { fontSize:'17px', fontWeight:'700', color:'#1a202c' },
  body:          { padding:'0 20px' },
  methods:       { display:'flex', gap:'12px', marginBottom:'20px' },
  method:        { flex:1, padding:'12px', borderRadius:'12px', border:'2px solid #e2e8f0', background:'#fff', fontSize:'14px', fontWeight:'600', color:'#718096', cursor:'pointer' },
  methodActive:  { background:'#00c853', borderColor:'#00c853', color:'#fff' },
  card:          { background:'#fff', borderRadius:'20px', padding:'24px', display:'flex', flexDirection:'column', gap:'16px', boxShadow:'0 4px 16px rgba(0,0,0,0.06)' },
  label:         { fontSize:'15px', fontWeight:'700', color:'#1a202c' },
  quickAmounts:  { display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:'8px' },
  quickBtn:      { padding:'12px 8px', borderRadius:'10px', border:'2px solid #e2e8f0', background:'#f7fafc', fontSize:'14px', fontWeight:'600', color:'#4a5568', cursor:'pointer' },
  quickBtnActive:{ background:'#00c853', borderColor:'#00c853', color:'#fff' },
  customWrap:    { display:'flex', alignItems:'center', gap:'8px', background:'#f7fafc', padding:'12px 16px', borderRadius:'12px', border:'2px solid #e2e8f0' },
  sign:          { fontSize:'22px', fontWeight:'700', color:'#a0aec0' },
  amountInput:   { flex:1, fontSize:'24px', fontWeight:'800', border:'none', outline:'none', background:'transparent', color:'#1a202c' },
  hint:          { fontSize:'12px', color:'#a0aec0' },
  btn:           { padding:'16px', fontSize:'16px', fontWeight:'700', background:'linear-gradient(135deg,#00c853,#00963f)', color:'#fff', border:'none', borderRadius:'12px', cursor:'pointer' },
  speiInfo:      { background:'#f7fafc', borderRadius:'12px', padding:'16px', display:'flex', flexDirection:'column', gap:'12px' },
  speiRow:       { display:'flex', justifyContent:'space-between', alignItems:'center', fontSize:'14px', color:'#718096', borderBottom:'1px solid #e2e8f0', paddingBottom:'8px' },
}
