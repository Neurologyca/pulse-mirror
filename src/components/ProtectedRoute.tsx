import { Navigate, Outlet } from 'react-router-dom'
import { usePulseAuthStore } from '../store/pulseAuthStore'

// The session is an httpOnly cookie owned by the Pulse backend: the page only
// knows whether a user signed in. When the cookie expires the next backend call
// answers 401 and clears the user (engine2/auth.ts), which redirects here.
export default function ProtectedRoute() {
  const user = usePulseAuthStore((s) => s.user)
  return user ? <Outlet /> : <Navigate to="/" replace />
}
