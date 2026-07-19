import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import BottomNav from '../components/BottomNav'

const API = '/api'
function fmt(n) { return new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN'}).format(n||0) }

const TX_ICONS = { recharge:'💳', send:'📤', receive:'📥', payment:'🛍️' }

export default function History() {
  const navigate = useNavigate()
  const user     = JSON.parse(localStorage.getItem('fp_user') || '{}')
  const [txs, setTxs]         = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter]   = useState('all')

  useEffect(() => {
    async function load() {
      try {
        const r = await fetch(`${API}/wallet/history/${user.id}?limit=50`)
        const d = await r.json()
        if (d.transactions) setTxs(d.transactions)
      } catch(e) { console.error(e) }
      finally { setLoading(false) }
    }
    if (user.id) load()
  }, [])

  const filtered = txs.filter(tx => {
    if (filter === 'in')  return tx.direction === 'in'
    if (filter === 'out') return tx.direction === 'out'
    return true
  })

  // Agrupar por fecha
  const grouped = filtered.reduce((acc, tx) => {
    const date = new Date(tx.created_at).toLocaleDateString('es-MX', { weekday:'long', year:'numeric', month:'long', day:'numeric' })
    if (!acc[date]) acc[date] = []
    acc[date].push(tx)
    return acc
  }, {})

  return (
    <div style={s.page}>
      <div style={s.header}>
        <button style={s.back} onClick={() => navigate('/')}>←</button>
        <span style={s.title}>Movimientos</span>
        <span />
      </div>

      {/* Filtros */}
      <div style={s.filters}>
        {[['all','Todos'],['in','Recibidos'],['out','Enviados']].map(([k,l]) => (
          <button key={k} style={{ ...s.filterBtn, ...(filter===k ? s.filterActive : {}) }} onClick={() => setFilter(k)}>{l}</button>
        ))}
      </div>

      {/* Lista */}
      <div style={s.list}>
        {loading ? (
          <p style={s.empty}>Cargando historial...</p>
        ) : filtered.length === 0 ? (
          <div style={s.emptyState}>
            <span style={{ fontSize: '48px' }}>📋</span>
            <p>No hay movimientos</p>
          </div>
        ) : Object.entries(grouped).map(([date, items]) => (
          <div key={date}>
            <p style={s.dateLabel}>{date}</p>
            {items.map(tx => (
              <div key={tx.id} style={s.txCard}>
                <div style={s.txIcon}>{TX_ICONS[tx.type] || '💸'}</div>
                <div style={s.txInfo}>
                  <span style={s.txDesc}>{tx.description || tx.type}</span>
                  <span style={s.txRef}>Ref: {tx.reference?.slice(0,8)}...</span>
                </div>
                <div style={s.txRight}>
                  <span style={{ ...s.txAmount, color: tx.direction === 'in' ? '#00c853' : '#e53e3e' }}>
                    {tx.direction === 'in' ? '+' : '-'}{fmt(tx.amount)}
                  </span>
                  <span style={s.txStatus}>{tx.status === 'completed' ? '✅' : '⏳'}</span>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
      <BottomNav active="history" />
    </div>
  )
}

const s = {
  page:       { minHeight: '100vh', background: '#f0f4f8', paddingBottom: '80px' },
  header:     { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '24px 20px 16px' },
  back:       { background: 'none', border: 'none', fontSize: '22px', cursor: 'pointer', color: '#4a5568' },
  title:      { fontSize: '17px', fontWeight: '700', color: '#1a202c' },
  filters:    { display: 'flex', gap: '8px', padding: '0 20px 16px' },
  filterBtn:  { padding: '8px 16px', borderRadius: '20px', border: '2px solid #e2e8f0', background: '#fff', fontSize: '13px', fontWeight: '600', color: '#718096', cursor: 'pointer' },
  filterActive:{ background: '#00c853', borderColor: '#00c853', color: '#fff' },
  list:       { padding: '0 20px' },
  dateLabel:  { fontSize: '12px', fontWeight: '600', color: '#a0aec0', textTransform: 'capitalize', padding: '8px 0 4px' },
  txCard:     { display: 'flex', alignItems: 'center', gap: '12px', background: '#fff', borderRadius: '14px', padding: '14px', marginBottom: '8px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' },
  txIcon:     { width: '44px', height: '44px', borderRadius: '12px', background: '#f0f4f8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '20px', flexShrink: 0 },
  txInfo:     { flex: 1 },
  txDesc:     { display: 'block', fontSize: '14px', fontWeight: '600', color: '#2d3748' },
  txRef:      { fontSize: '11px', color: '#a0aec0' },
  txRight:    { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px' },
  txAmount:   { fontSize: '15px', fontWeight: '700' },
  txStatus:   { fontSize: '12px' },
  empty:      { color: '#a0aec0', textAlign: 'center', padding: '40px 0' },
  emptyState: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', padding: '60px 0', color: '#718096' }
}
