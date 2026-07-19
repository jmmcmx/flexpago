import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

const API = '/api'

export default function Login() {
  const [phase, setPhase]   = useState('phone')   // phone | otp
  const [phone, setPhone]   = useState('')
  const [otp, setOtp]       = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError]   = useState('')
  const navigate = useNavigate()

  async function requestOTP(e) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const r = await fetch(`${API}/auth/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone })
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      setPhase('otp')
    } catch(e) { setError(e.message) }
    finally { setLoading(false) }
  }

  async function verifyOTP(e) {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const r = await fetch(`${API}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code: otp })
      })
      const d = await r.json()
      if (!r.ok) throw new Error(d.error)
      localStorage.setItem('fp_user',   JSON.stringify(d.user))
      localStorage.setItem('fp_wallet', JSON.stringify(d.wallet))
      localStorage.setItem('fp_token',  d.token)
      navigate('/')
    } catch(e) { setError(e.message) }
    finally { setLoading(false) }
  }

  return (
    <div style={styles.page}>
      <div style={styles.card}>
        {/* Logo */}
        <div style={styles.logo}>
          <span style={styles.logoIcon}>💳</span>
          <span style={styles.logoText}>FlexPago</span>
        </div>
        <p style={styles.tagline}>Tu wallet digital, sin banco.</p>

        {phase === 'phone' ? (
          <form onSubmit={requestOTP} style={styles.form}>
            <label style={styles.label}>Número de WhatsApp</label>
            <input
              style={styles.input}
              type="tel"
              placeholder="+52 81 1234 5678"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              required
            />
            <p style={styles.hint}>Recibirás un código por WhatsApp para ingresar.</p>
            {error && <p style={styles.error}>{error}</p>}
            <button style={styles.btn} type="submit" disabled={loading}>
              {loading ? 'Enviando...' : '📲 Enviar código'}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyOTP} style={styles.form}>
            <label style={styles.label}>Código de 6 dígitos</label>
            <input
              style={{ ...styles.input, letterSpacing: '6px', fontSize: '24px', textAlign: 'center' }}
              type="number"
              placeholder="000000"
              maxLength={6}
              value={otp}
              onChange={e => setOtp(e.target.value)}
              required
            />
            <p style={styles.hint}>Revisa tu WhatsApp en {phone}</p>
            {error && <p style={styles.error}>{error}</p>}
            <button style={styles.btn} type="submit" disabled={loading}>
              {loading ? 'Verificando...' : '✅ Ingresar'}
            </button>
            <button style={styles.btnGhost} type="button" onClick={() => setPhase('phone')}>
              ← Cambiar número
            </button>
          </form>
        )}

        <p style={styles.footer}>Al ingresar aceptas los Términos de Uso de FlexPago</p>
      </div>
    </div>
  )
}

const styles = {
  page: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #00c853 0%, #00963f 40%, #1a202c 100%)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '20px'
  },
  card: {
    background: '#fff',
    borderRadius: '24px',
    padding: '48px 40px',
    width: '100%', maxWidth: '420px',
    boxShadow: '0 24px 80px rgba(0,0,0,0.15)',
    textAlign: 'center'
  },
  logo: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', marginBottom: '8px' },
  logoIcon: { fontSize: '40px' },
  logoText: { fontSize: '32px', fontWeight: '800', color: '#1a202c' },
  tagline: { color: '#718096', fontSize: '15px', marginBottom: '36px' },
  form: { display: 'flex', flexDirection: 'column', gap: '12px', textAlign: 'left' },
  label: { fontSize: '13px', fontWeight: '600', color: '#4a5568' },
  input: {
    padding: '14px 16px', fontSize: '16px', borderRadius: '12px',
    border: '2px solid #e2e8f0', outline: 'none', width: '100%',
    transition: 'border-color .2s',
  },
  hint: { fontSize: '12px', color: '#a0aec0' },
  error: { fontSize: '13px', color: '#e53e3e', background: '#fff5f5', padding: '10px', borderRadius: '8px' },
  btn: {
    padding: '16px', fontSize: '16px', fontWeight: '700',
    background: 'linear-gradient(135deg, #00c853, #00963f)',
    color: '#fff', border: 'none', borderRadius: '12px', marginTop: '8px',
    cursor: 'pointer', transition: 'opacity .2s',
  },
  btnGhost: {
    padding: '12px', fontSize: '14px', fontWeight: '500',
    background: 'transparent', color: '#718096', border: 'none',
    cursor: 'pointer',
  },
  footer: { fontSize: '11px', color: '#cbd5e0', marginTop: '24px' }
}
