import { useNavigate } from 'react-router-dom'

const NAV_ITEMS = [
  { key:'home',    icon:'🏠', label:'Inicio',   path:'/'         },
  { key:'send',    icon:'📤', label:'Enviar',   path:'/send'     },
  { key:'qr',      icon:'📲', label:'Cobrar',   path:'/qr'       },
  { key:'history', icon:'📋', label:'Historial',path:'/history'  },
  { key:'recharge',icon:'💳', label:'Recargar', path:'/recharge' },
]

export default function BottomNav({ active }) {
  const navigate = useNavigate()
  return (
    <nav style={s.nav}>
      {NAV_ITEMS.map(item => (
        <button key={item.key} style={{ ...s.btn, ...(active===item.key ? s.active : {}) }}
          onClick={() => navigate(item.path)}>
          <span style={s.icon}>{item.icon}</span>
          <span style={{ ...s.label, ...(active===item.key ? s.activeLabel : {}) }}>{item.label}</span>
        </button>
      ))}
    </nav>
  )
}

const s = {
  nav:         { position:'fixed', bottom:0, left:0, right:0, background:'#fff', display:'flex', borderTop:'1px solid #e2e8f0', paddingBottom:'env(safe-area-inset-bottom)', boxShadow:'0 -4px 20px rgba(0,0,0,0.08)' },
  btn:         { flex:1, display:'flex', flexDirection:'column', alignItems:'center', gap:'2px', padding:'10px 4px', background:'none', border:'none', cursor:'pointer', transition:'transform .15s' },
  active:      { },
  icon:        { fontSize:'22px' },
  label:       { fontSize:'10px', fontWeight:'600', color:'#a0aec0' },
  activeLabel: { color:'#00c853' },
}
