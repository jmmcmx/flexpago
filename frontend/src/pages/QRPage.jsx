import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import BottomNav from '../components/BottomNav'

const API = '/api'

export default function QRPage() {
  const navigate  = useNavigate()
  const user      = JSON.parse(localStorage.getItem('fp_user') || '{}')
  const [amount, setAmount]   = useState('')
  const [desc, setDesc]       = useState('')
  const [qrData, setQrData]   = useState(null)
  const [loading, setLoading] = useState(false)

  async function createQR(e) {
    e.preventDefault()
    setLoading(true)
    try {
      const r = await fetch(`${API}/qr/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: user.id, amount: amount ? parseFloat(amount) : null, description: desc || 'Cobro FlexPago' })
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      setQrData(d)
    } catch(e) { console.error(e) }
    finally { setLoading(false) }
  }

  return (
    <div style={s.page}>
      <div style={s.header}>
        <button style={s.back} onClick={() => navigate('/')}>←</button>
        <span style={s.title}>Cobrar con QR</span>
        <span />
      </div>

      <div style={s.body}>
        {!qrData ? (
          <form onSubmit={createQR} style={s.form}>
            <div style={s.card}>
              <p style={s.label}>Monto a cobrar (opcional)</p>
              <div style={s.amountRow}>
                <span style={s.sign}>$</span>
                <input style={s.amountInput} type="number" placeholder="0.00" step="0.01" min="0"
                  value={amount} onChange={e => setAmount(e.target.value)} />
                <span style={s.curr}>MXN</span>
              </div>
              <p style={{ fontSize: '12px', color: '#a0aec0', marginTop: '4px' }}>Si lo dejas vacío, el pagador elige el monto.</p>
            </div>
            <input style={s.input} type="text" placeholder="Descripción (ej: Tacos de canasta)"
              value={desc} onChange={e => setDesc(e.target.value)} />
            <button style={s.btn} type="submit" disabled={loading}>
              {loading ? 'Generando...' : '📲 Generar QR de cobro'}
            </button>
          </form>
        ) : (
          <div style={s.qrResult}>
            <p style={s.qrTitle}>¡Listo para cobrar!</p>
            {amount && <p style={s.qrAmt}>${parseFloat(amount).toFixed(2)} MXN</p>}
            <p style={{ color: '#718096', fontSize: '14px', marginBottom: '24px' }}>{desc || 'Cobro FlexPago'}</p>
            <div style={s.qrBox}>
              <QRCodeSVG value={qrData.qr_url} size={220} level="H"
                imageSettings={{ src: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">💳</text></svg>', height: 30, width: 30, excavate: true }} />
            </div>
            <p style={s.qrLink}>{qrData.qr_url}</p>
            <div style={s.qrActions}>
              <button style={s.btn} onClick={() => navigator.clipboard.writeText(qrData.qr_url)}>📋 Copiar link</button>
              <button style={s.btnGhost} onClick={() => setQrData(null)}>Nuevo QR</button>
            </div>
          </div>
        )}
      </div>
      <BottomNav active="qr" />
    </div>
  )
}

const s = {
  page:        { minHeight:'100vh', background:'#f0f4f8', paddingBottom:'80px' },
  header:      { display:'flex', justifyContent:'space-between', alignItems:'center', padding:'24px 20px 16px' },
  back:        { background:'none', border:'none', fontSize:'22px', cursor:'pointer', color:'#4a5568' },
  title:       { fontSize:'17px', fontWeight:'700', color:'#1a202c' },
  body:        { padding:'0 20px' },
  form:        { display:'flex', flexDirection:'column', gap:'14px' },
  card:        { background:'#fff', borderRadius:'16px', padding:'20px' },
  label:       { fontSize:'13px', fontWeight:'600', color:'#4a5568', marginBottom:'8px' },
  amountRow:   { display:'flex', alignItems:'center', gap:'8px' },
  sign:        { fontSize:'28px', fontWeight:'700', color:'#a0aec0' },
  amountInput: { flex:1, fontSize:'32px', fontWeight:'800', border:'none', outline:'none', color:'#1a202c' },
  curr:        { fontSize:'14px', color:'#a0aec0', fontWeight:'600' },
  input:       { padding:'14px 16px', fontSize:'16px', borderRadius:'12px', border:'2px solid #e2e8f0', outline:'none' },
  btn:         { padding:'16px', fontSize:'16px', fontWeight:'700', background:'linear-gradient(135deg,#00c853,#00963f)', color:'#fff', border:'none', borderRadius:'12px', cursor:'pointer' },
  btnGhost:    { padding:'14px', fontSize:'14px', fontWeight:'600', background:'transparent', color:'#718096', border:'2px solid #e2e8f0', borderRadius:'12px', cursor:'pointer' },
  qrResult:    { display:'flex', flexDirection:'column', alignItems:'center', textAlign:'center' },
  qrTitle:     { fontSize:'24px', fontWeight:'800', color:'#1a202c', marginBottom:'4px' },
  qrAmt:       { fontSize:'36px', fontWeight:'800', color:'#00c853', marginBottom:'4px' },
  qrBox:       { background:'#fff', padding:'24px', borderRadius:'20px', marginBottom:'16px', boxShadow:'0 4px 24px rgba(0,0,0,0.08)' },
  qrLink:      { fontSize:'11px', color:'#a0aec0', marginBottom:'20px', wordBreak:'break-all' },
  qrActions:   { display:'flex', flexDirection:'column', gap:'10px', width:'100%' }
}
