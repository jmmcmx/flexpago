import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav'

const API = '/api'

function fmt(n) {
  return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n || 0)
}

export default function Dashboard() {
  const navigate    = useNavigate()
  const user        = JSON.parse(localStorage.getItem('fp_user') || '{}')
  const [wallet, setWallet] = useState(JSON.parse(localStorage.getItem('fp_wallet') || 'null'))
  const [txs, setTxs]       = useState([])
  const [loading, setLoading] = useState(true)
  const [balanceVisible, setBalanceVisible] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const [wRes, hRes] = await Promise.all([
          fetch(`${API}/wallet/balance/${user.id}`),
          fetch(`${API}/wallet/history/${user.id}?limit=4`)
        ])
        const wData = await wRes.json()
        const hData = await hRes.json()
        if (wData.wallet) { setWallet(wData.wallet); localStorage.setItem('fp_wallet', JSON.stringify(wData.wallet)) }
        if (hData.transactions) setTxs(hData.transactions)
      } catch(e) { console.error(e) }
      finally { setLoading(false) }
    }
    if (user.id) load()
  }, [])

  function logout() {
    localStorage.clear()
    navigate('/login')
  }

  const balance = wallet ? parseFloat(wallet.balance_mxn) : 0

  return (
    <div style={s.page}>
      {/* Header */}
      <div style={s.header}>
        <div>
          <p style={s.greeting}>Hola, {user.name || 'Usuario'} 👋</p>
          <p style={s.subGreeting}>{user.phone}</p>
        </div>
        <button style={s.logoutBtn} onClick={logout} title="Cerrar sesión">⎋</button>
      </div>

      {/* Balance Card */}
      <div style={s.balanceCard}>
        <div style={s.balanceHeader}>
          <span style={s.balanceLabel}>Saldo disponible</span>
          <button style={s.eyeBtn} onClick={() => setBalanceVisible(v => !v)}>
            {balanceVisible ? '👁' : '🙈'}
          </button>
        </div>
        <div style={s.balanceAmount}>
          {loading ? '...' : balanceVisible ? fmt(balance) : '••••••'}
        </div>
        <div style={s.balanceSub}>MXN · Actualizado ahora</div>
      </div>

      {/* Acciones rápidas */}
      <div style={s.actions}>
        {[
          { icon: '📤', label: 'Enviar',   path: '/send'     },
          { icon: '📥', label: 'Cobrar',   path: '/qr'       },
          { icon: '💳', label: 'Recargar', path: '/recharge' },
          { icon: '📋', label: 'Historial',path: '/history'  },
        ].map(a => (
          <button key={a.path} style={s.actionBtn} onClick={() => navigate(a.path)}>
            <span style={s.actionIcon}>{a.icon}</span>
            <span style={s.actionLabel}>{a.label}</span>
          </button>
        ))}
      </div>

      {/* Últimas transacciones */}
      <div style={s.section}>
        <div style={s.sectionHeader}>
          <span style={s.sectionTitle}>Últimos movimientos</span>
          <button style={s.seeAll} onClick={() => navigate('/history')}>Ver todo →</button>
        </div>

        {loading ? (
          <p style={s.empty}>Cargando...</p>
        ) : txs.length === 0 ? (
          <div style={s.emptyState}>
            <span style={{ fontSize: '40px' }}>💸</span>
            <p>Aún no hay movimientos</p>
            <p style={{ fontSize: '13px', color: '#a0aec0' }}>¡Envía o recibe tu primer pago!</p>
          </div>
        ) : txs.map(tx => (
          <div key={tx.id} style={s.txRow}>
            <div style={s.txIcon}>
              {tx.type === 'recharge' ? '💳' : tx.direction === 'in' ? '📥' : '📤'}
            </div>
            <div style={s.txInfo}>
              <span style={s.txDesc}>{tx.description || tx.type}</span>
              <span style={s.txDate}>{new Date(tx.created_at).toLocaleDateString('es-MX', { day:'2-digit', month:'short' })}</span>
            </div>
            <span style={{ ...s.txAmount, color: tx.direction === 'in' ? '#00c853' : '#e53e3e' }}>
              {tx.direction === 'in' ? '+' : '-'}{fmt(tx.amount)}
            </span>
          </div>
        ))}
      </div>

      <BottomNav active="home" />
    </div>
  )
}

const s = {
  page:         { minHeight: '100vh', background: '#f0f4f8', paddingBottom: '80px' },
  header:       { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 20px 16px' },
  greeting:     { fontSize: '20px', fontWeight: '700', color: '#1a202c' },
  subGreeting:  { fontSize: '13px', color: '#a0aec0', marginTop: '2px' },
  logoutBtn:    { background: 'none', border: 'none', fontSize: '22px', cursor: 'pointer', color: '#718096' },
  balanceCard:  {
    margin: '0 20px 24px', padding: '28px 24px', borderRadius: '20px',
    background: 'linear-gradient(135deg, #00c853 0%, #00963f 100%)',
    color: '#fff', boxShadow: '0 8px 32px rgba(0,200,83,0.3)'
  },
  balanceHeader:{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' },
  balanceLabel: { fontSize: '13px', opacity: 0.85, fontWeight: '500' },
  eyeBtn:       { background: 'none', border: 'none', cursor: 'pointer', fontSize: '18px' },
  balanceAmount:{ fontSize: '38px', fontWeight: '800', letterSpacing: '-1px' },
  balanceSub:   { fontSize: '12px', opacity: 0.7, marginTop: '4px' },
  actions:      { display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '12px', padding: '0 20px', marginBottom: '28px' },
  actionBtn:    {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px',
    padding: '16px 8px', borderRadius: '16px', background: '#fff',
    border: 'none', cursor: 'pointer', boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
    transition: 'transform .15s'
  },
  actionIcon:   { fontSize: '24px' },
  actionLabel:  { fontSize: '11px', fontWeight: '600', color: '#4a5568' },
  section:      { margin: '0 20px', background: '#fff', borderRadius: '20px', padding: '20px', boxShadow: '0 2px 12px rgba(0,0,0,0.05)' },
  sectionHeader:{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' },
  sectionTitle: { fontSize: '15px', fontWeight: '700', color: '#1a202c' },
  seeAll:       { fontSize: '13px', color: '#00c853', background: 'none', border: 'none', cursor: 'pointer', fontWeight: '600' },
  txRow:        { display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 0', borderBottom: '1px solid #f0f4f8' },
  txIcon:       { width: '40px', height: '40px', borderRadius: '12px', background: '#f0f4f8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', flexShrink: 0 },
  txInfo:       { flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' },
  txDesc:       { fontSize: '13px', fontWeight: '600', color: '#2d3748' },
  txDate:       { fontSize: '11px', color: '#a0aec0' },
  txAmount:     { fontSize: '14px', fontWeight: '700' },
  empty:        { color: '#a0aec0', textAlign: 'center', padding: '20px' },
  emptyState:   { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', padding: '30px 0', color: '#718096', fontSize: '14px' }
}
