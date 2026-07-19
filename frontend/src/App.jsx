import { Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Send from './pages/Send'
import History from './pages/History'
import Recharge from './pages/Recharge'
import QRPage from './pages/QRPage'
import PayQR from './pages/PayQR'

// Simple auth check
function useAuth() {
  const user = localStorage.getItem('fp_user')
  return user ? JSON.parse(user) : null
}

function PrivateRoute({ children }) {
  const auth = useAuth()
  return auth ? children : <Navigate to="/login" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login"       element={<Login />} />
      <Route path="/pay/:qr_id"  element={<PayQR />} />
      <Route path="/" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
      <Route path="/send"     element={<PrivateRoute><Send /></PrivateRoute>} />
      <Route path="/history"  element={<PrivateRoute><History /></PrivateRoute>} />
      <Route path="/recharge" element={<PrivateRoute><Recharge /></PrivateRoute>} />
      <Route path="/qr"       element={<PrivateRoute><QRPage /></PrivateRoute>} />
      <Route path="*"         element={<Navigate to="/" replace />} />
    </Routes>
  )
}
