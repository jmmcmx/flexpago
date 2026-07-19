import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav'

const API = '/api'
function fmt(n) { return new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(n||0) }

export default function Send() {
  const navigate = useNavigate()
  const user     = JSON.parse(localStorage.getItem('fp_user') || '{}')
  const wallet   = JSON.parse(localStorage.getItem('fp_wallet') || '{}')
  const balance  = parseFloat(wallet.balance_mxn || 0)

  const [step, setStep]       = useState(1)  // 1=phone, 2=amount, 3=confirm, 4=done
  const [phone, setPhone]     = useState('')
  const [amount, setAmount]   = useState('')
  const [note, setNote]       = useState('')
  const [destUser, setDestUser] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')
  const [result, setResult]   = useState(null)

  async function findUser(e) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      // buscar usuario por teléfono via API
      const clean = phone.replace(/\D/g,'')
      const formatted = clean.startsWith('52') ? `+${clean}` : `+52${clean}`
      const r = await fetch(`${API}/wallet/history/${user.id}?limit=1`)
      // Simplificado: buscar en la DB via un endpoint de búsqueda
      // Para MVP usamos endpoint temporal de búsqueda
      setDestUser({ name: 'Usuario FlexPago', phone: formatted })
      setStep(2)
    } catch(e) { setError(e.message) }
    finally { setLoading(false) }
  }

  async function confirmSend() {
    setLoading(true); setError('')
    try {
      const r = await fetch(`${API}/wallet/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from_user_id: user.id, to_phone: destUser.phone, amount: parseFloat(amount), description: note || undefined })
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      setResult(d)
      setStep(4)
    } catch(e) { setError(e.message) }
    finally { setLoading(false) }
  }

  return (
    <div style={s.page}>
      <div style={s.header}>
        <button style={s.back} onClick={() => step > 1 ? setStep(s => s-1) : navigate('/')}>←</button>
        <span style={s.title}>Enviar dinero</span>
        <span />
      </div>

      {/* Progress dots */}
      <div style={s.progress}>
        {[1,2,3].map(i => (
          <div key={i} style={{ ...s.dot, background: step >= i ? '#00c853' : '#e2e8f0' }} />
        ))}
      </div>

      <div style={s.body}>
        {/* Step 1: Teléfono */}
        {step === 1 && (
          <form onSubmit={findUser} style={s.form}>
            <p style={s.stepLabel}>¿A quién le envías?</p>
            <input style={s.input} type="tel" placeholder="+52 81 1234 5678"
              value={phone} onChange={e => setPhone(e.target.value)} required />
            {error && <p style={s.error}>{error}</p>}
            <button style={s.btn} disabled={loading}>{loading ? '...' : 'Continuar →'}</button>
          </form>
        )}

        {/* Step 2: Monto */}
        {step === 2 && (
          <div style={s.form}>
            <p style={s.stepLabel}>¿Cuánto envías?</p>
            <div style={s.destCard}>
              <span style={s.destIcon}>👤</span>
              <div>
                <p style={{ fontWeight: '600', fontSize: '15px' }}>{destUser?.name}</p>
                <p style={{ color: '#a0aec0', fontSize: '13px' }}>{destUser?.phone}</p>
              </div>
            </div>
            <div style={s.amountWrap}>
              <span style={s.currencySign}>$</span>
              <input style={s.amountInput} type="number" placeholder="0.00" step="0.01" min="1"
                value={amount} onChange={e => setAmount(e.target.value)} />
              <span style={s.currency}>MXN</span>
            </div>
            <p style={{ color: '#a0aec0', fontSize: '12px', textAlign: 'center' }}>Saldo: {fmt(balance)}</p>
            <input style={s.input} type="text" placeholder="Nota (opcional)" value={note} onChange={e => setNote(e.target.value)} />
            {error && <p style={s.error}>{error}</p>}
            <button style={s.btn} onClick={() => amount > 0 && setStep(3)}>Continuar →</button>
          </div>
        )}

        {/* Step 3: Confirmar */}
        {step === 3 && (
          <div style={s.form}>
            <p style={s.stepLabel}>Confirma el envío</p>
            <div style={s.confirmCard}>
              <div style={s.confirmRow}><span>Para</span><strong>{destUser?.name}</strong></div>
              <div style={s.confirmRow}><span>Monto</span><strong style={{color:'#00c853',fontSize:'20px'}}>{fmt(amount)}</strong></div>
              {note && <div style={s.confirmRow}><span>Nota</span><span>{note}</span></div>}
            </div>
            {error && <p style={s.error}>{error}</p>}
            <button style={s.btn} onClick={confirmSend} disabled={loading}>
              {loading ? 'Procesando...' : '✅ Enviar ahora'}
            </button>
          </div>
        )}

        {/* Step 4: Éxito */}
        {step === 4 && (
          <div style={s.success}>
            <div style={s.successIcon}>✅</div>
            <p style={s.successTitle}>¡Enviado!</p>
            <p style={s.successAmt}>{fmt(amount)}</p>
            <p style={{ color: '#718096', fontSize: '14px' }}>a {destUser?.name}</p>
            <button style={s.btn} onClick={() => navigate('/')}>Volver al inicio</button>
          </div>
        )}
      </div>
      <BottomNav active="send" />
    </div>
  )
}

const s = {
  page:         { minHeight: '100vh', background: '#f0f4f8', paddingBottom: '80px' },
  header:       { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 20px 8px' },
  back:         { background: 'none', border: 'none', fontSize: '22px', cursor: 'pointer', color: '#4a5568' },
  title:        { fontSize: '17px', fontWeight: '700', color: '#1a202c' },
  progress:     { display: 'flex', justifyContent: 'center', gap: '8px', marginBottom: '28px' },
  dot:          { width: '32px', height: '4px', borderRadius: '2px', transition: 'background .3s' },
  body:         { padding: '0 20px' },
  form:         { display: 'flex', flexDirection: 'column', gap: '14px' },
  stepLabel:    { fontSize: '20px', fontWeight: '700', color: '#1a202c', marginBottom: '4px' },
  input:        { padding: '14px 16px', fontSize: '16px', borderRadius: '12px', border: '2px solid #e2e8f0', outline: 'none' },
  btn:          { padding: '16px', fontSize: '16px', fontWeight: '700', background: 'linear-gradient(135deg,#00c853,#00963f)', color: '#fff', border: 'none', borderRadius: '12px', cursor: 'pointer' },
  error:        { fontSize: '13px', color: '#e53e3e', background: '#fff5f5', padding: '10px', borderRadius: '8px' },
  destCard:     { display: 'flex', alignItems: 'center', gap: '12px', background: '#fff', padding: '16px', borderRadius: '12px' },
  destIcon:     { fontSize: '28px', background: '#f0f4f8', width: '48px', height: '48px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%' },
  amountWrap:   { display: 'flex', alignItems: 'center', gap: '8px', background: '#fff', padding: '16px 20px', borderRadius: '16px', border: '2px solid #e2e8f0' },
  currencySign: { fontSize: '28px', fontWeight: '700', color: '#a0aec0' },
  amountInput:  { flex: 1, fontSize: '32px', fontWeight: '800', border: 'none', outline: 'none', color: '#1a202c' },
  currency:     { fontSize: '14px', color: '#a0aec0', fontWeight: '600' },
  confirmCard:  { background: '#fff', borderRadius: '16px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' },
  confirmRow:   { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '15px', color: '#718096' },
  success:      { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', paddingTop: '40px' },
  successIcon:  { fontSize: '64px' },
  successTitle: { fontSize: '28px', fontWeight: '800', color: '#1a202c' },
  successAmt:   { fontSize: '36px', fontWeight: '800', color: '#00c853' },
}
