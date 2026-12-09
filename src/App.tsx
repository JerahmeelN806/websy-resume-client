import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import GuestRoute from './components/GuestRoute'
import ProtectedRoute from './components/ProtectedRoute'
import Landing from './pages/Landing'
import Signup from './pages/Signup'
import Login from './pages/Login'
import Legal from './pages/Legal'
import './pages/dashboard.css'
import './pages/editor.css'

const Dashboard = lazy(() => import('./pages/Dashboard'))
const Editor = lazy(() => import('./pages/Editor'))
const PublicResume = lazy(() => import('./pages/PublicResume'))
const CoverLetters = lazy(() => import('./pages/CoverLetters'))
const Applications = lazy(() => import('./pages/Applications'))
const Career = lazy(() => import('./pages/Career'))
const Settings = lazy(() => import('./pages/Settings'))
const AccountRecovery = lazy(() => import('./pages/AccountRecovery'))

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<main className="websy-public wre-message"><p role="status">Loading Websy Resume…</p></main>}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/privacy" element={<Legal kind="privacy" />} />
          <Route path="/terms" element={<Legal kind="terms" />} />
          <Route path="/shared/:slug" element={<PublicResume />} />
          <Route path="/forgot-password" element={<AccountRecovery key="forgot" mode="forgot" />} />
          <Route path="/reset-password" element={<AccountRecovery key="reset" mode="reset" />} />
          <Route path="/verify-email" element={<AccountRecovery key="verify" mode="verify" />} />
          <Route element={<GuestRoute />}>
            <Route path="/signup" element={<Signup />} />
            <Route path="/login" element={<Login />} />
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/editor" element={<Editor />} />
            <Route path="/cover-letters/:id?" element={<CoverLetters />} />
            <Route path="/applications" element={<Applications />} />
            <Route path="/career" element={<Career />} />
            <Route path="/settings" element={<Settings />} />
          </Route>
        </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
