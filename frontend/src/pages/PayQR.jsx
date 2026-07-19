import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'

const API = '/api'
function fmt(n) { return new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(n||0) }

export default function PayQR() {
  const { qr_id } = useParams()
  const navigate  = useNavigate()
  const user      = JSON.parse(localStorage.getItem('fp_user') || 'null')
  const wallet    = JSON.parse(localStorage.getItem('fp_wallet') || 'null')

  const [pr, setPr]         = useState(null)
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)
  const [done, setDone]     = useState(false)
  const [error, setError]   = useState('')

  useEffect(() => {
    async function load() {
      try {
        const r = await fetch(`${API}/qr/${qr_id}`)
        const d = await r.json()
        if (d.payment_request) {
          setPr(d.payment_request)
          if (d.payment_request.amount) setAmount(d.payment_request.amount.toString())
        }
      } catch(e) { setError('No se pudo cargar el cobro') }
      finally { setLoading(false) }
    }
    load()
  }, [qr_id])

  async function pay() {
    if (!user) { navigate('/login'); return }
    setPaying(true); setError('')
    try {
      const r = await fetch(`${API}/qr/${qr_id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payer_user_id: user.id, amount: parseFloat(amount) })
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      setDone(true)
    } catch(e) { setError(e.message) }
    finally { setPaying(false) }
  }

  if (loading) return <div style={s.center}><p>Cargando...</p></div>

  return (
    <div style={s.page}>
      <div style={s.logo}>💳 <strong>FlexPago</strong></div>

      {done ? (
        <div style={s.center}>
          <span style={{ fontSize: '64px' }}>🎉</span>
          <p style={s.doneTitle}>¡Pago exitoso!</p>
          <p style={s.doneAmt}>{fmt(amount)}</p>
          <p style={{ color:'#718096', marginBottom:'24px' }}>a {pr?.merchant?.name}</p>
          {user ? <button style={s.btn} onClick={() => navigate('/')}>Ver mi wallet</button>
                : <button style={s.btn} onClick={() => navigate('/login')}>Crear cuenta</button>}
        </div>
      ) : pr ? (
        <div style={s.card}>
          <div style={s.merchantInfo}>
            <div style={s.merchantIcon}>🏪</div>
            <div>
              <p style={s.merchantName}>{pr.merchant?.name || 'Comercio FlexPago'}</p>
              <p style={s.merchantPhone}>{pr.merchant?.phone}</p>
            </div>
          </div>

          {pr.description && <p style={s.desc}>{pr.description}</p>}

          {pr.amount ? (
            <div style={s.fixedAmount}>{fmt(pr.amount)}</div>
          ) : (
            <div style={s.amountRow}>
              <span style={s.sign}>$</span>
              <input style={s.amountInput} type="number" placeholder="0.00" min="1"
                value={amount} onChange={e => setAmount(e.target.value)} />
              <span style={s.curr}>MXN</span>
            </div>
          )}

          {error && <p style={s.error}>{error}</p>}

          {user ? (
            <>
              <p style={s.balanceHint}>Tu saldo: {fmt(wallet?.balance_mxn)}</p>
              <button style={s.btn} onClick={pay} disabled={paying || !amount}>
                {paying ? 'Procesando...' : `✅ Pagar ${amount ? fmt(amount) : ''}`}
              </button>
            </>
          ) : (
            <button style={s.btn} onClick={() => navigate('/login')}>
              Ingresar para pagar
            </button>
          )}
        </div>
      ) : (
        <div style={s.center}><p style={{ color:'#e53e3e' }}>Cobro no encontrado o expirado.</p></div>
      )}
    </div>
  )
}

const s = {
  page:          { minHeight:'100vh', background:'linear-gradient(135deg,#00c853,#00963f,#1a202c)', display:'flex', flexDirection:'column', alignItems:'center', padding:'32px 20px' },
  logo:          { fontSize:'22px', color:'#fff', marginBottom:'24px', display:'flex', alignItems:'center', gap:'8px' },
  card:          { background:'#fff', borderRadius:'24px', padding:'32px 28px', width:'100%', maxWidth:'420px', display:'flex', flexDirection:'column', gap:'20px' },
  merchantInfo:  { display:'flex', alignItems:'center', gap:'16px' },
  merchantIcon:  { fontSize:'40px', background:'#f0f4f8', width:'56px', height:'56px', display:'flex', alignItems:'center', justifyContent:'center', borderRadius:'16px', flexShrink:0 },
  merchantName:  { fontSize:'18px', fontWeight:'700', color:'#1a202c' },
  merchantPhone: { fontSize:'13px', color:'#a0aec0' },
  desc:          { fontSize:'14px', color:'#718096', textAlign:'center' },
  fixedAmount:   { fontSize:'42px', fontWeight:'800', color:'#00c853', textAlign:'center' },
  amountRow:     { display:'flex', alignItems:'center', gap:'8px', background:'#f7fafc', padding:'16px', borderRadius:'14px', border:'2px solid #e2e8f0' },
  sign:          { fontSize:'28px', fontWeight:'700', color:'#a0aec0' },
  amountInput:   { flex:1, fontSize:'32px', fontWeight:'800', border:'none', outline:'none', background:'transparent', color:'#1a202c' },
  curr:          { fontSize:'14px', color:'#a0aec0', fontWeight:'600' },
  balanceHint:   { fontSize:'12px', color:'#a0aec0', textAlign:'center' },
  btn:           { padding:'16px', fontSize:'16px', fontWeight:'700', background:'linear-gradient(135deg,#00c853,#00963f)', color:'#fff', border:'none', borderRadius:'12px', cursor:'pointer' },
  error:         { fontSize:'13px', color:'#e53e3e', background:'#fff5f5', padding:'10px', borderRadius:'8px' },
  center:        { display:'flex', flexDirection:'column', alignItems:'center', gap:'12px', paddingTop:'60px', color:'#fff', textAlign:'center' },
  doneTitle:     { fontSize:'28px', fontWeight:'800', color:'#fff' },
  doneAmt:       { fontSize:'40px', fontWeight:'800', color:'#69f0ae' },
}
