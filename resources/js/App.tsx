import { useEffect, useState } from 'react'
import { Loader2, Lock } from 'lucide-react'
import { get, post } from './lib/api'
import PlanPicker, { Period, PlanInfo } from './components/PlanPicker'
import Billing from './pages/Billing'
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { AppProvider, useApp } from './context/AppContext'
import Availability from './pages/Availability'
import Bookings from './pages/Bookings'
import CalendarPage from './pages/CalendarPage'
import Dashboard from './pages/Dashboard'
import EventTypes from './pages/EventTypes'
import Integrations from './pages/Integrations'
import Login from './pages/Login'
import Placeholder from './pages/Placeholder'
import Contacts from './pages/Contacts'
import Analytics from './pages/Analytics'
import Contracts from './pages/Contracts'
import AddOns from './pages/AddOns'
import Invoices from './pages/Invoices'
import { SignContract } from './pages/SignContract'
import { InvoiceView } from './pages/InvoiceView'
import RoutingForms from './pages/RoutingForms'
import { RoutingPublic } from './pages/RoutingPublic'
import { BookingFlow, HostPage, ManageBooking } from './pages/PublicBooking'
import Settings from './pages/Settings'
import Team from './pages/Team'
import Workflows from './pages/Workflows'

function Splash() {
  return (
    <div className="grid h-full place-items-center text-brand-600">
      <Loader2 className="animate-spin" size={28} />
    </div>
  )
}

function RequireAuth({ admin, children }: { admin?: boolean; children: JSX.Element }) {
  const { user, loading } = useApp()
  if (loading) return <Splash />
  if (!user) return <Navigate to="/login" replace />
  if (admin && user.role !== 'admin') return <Navigate to="/" replace />
  return children
}

function RenewPlans() {
  const [d, setD] = useState<{ live: boolean; plans: PlanInfo[] } | null>(null)
  const [busy, setBusy] = useState<number | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => { get<{ live: boolean; plans: PlanInfo[] }>('/api/billing/public').then(setD).catch(() => setD({ live: false, plans: [] })) }, [])
  async function pay(planId: number, period: Period, coupon?: string) {
    setBusy(planId); setErr('')
    try { window.location.href = (await post<{ url: string }>('/api/billing/public/checkout', { plan_id: planId, period, coupon })).url } catch (e: any) { setErr(e.message); setBusy(null) }
  }
  if (!d || !d.live || !d.plans.length) return null
  return (
    <div className="mt-8 text-left">
      <p className="mb-4 text-center text-sm font-bold">Renew now to get your workspace back</p>
      {err && <p className="mb-3 rounded-2xl bg-red-50 p-3 text-sm font-semibold text-red-700">{err}</p>}
      <PlanPicker plans={d.plans} onPay={pay} busy={busy} couponPath="/api/billing/public/coupon" />
    </div>
  )
}

function InactiveScreen() {
  const { branding } = useApp()
  const expired = branding.inactive === 'expired'
  return (
    <div className="grid min-h-full place-items-center p-6">
      <div className={`card p-8 text-center ${expired ? 'w-full max-w-5xl' : 'max-w-md'}`}>
        <span className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><Lock size={26} /></span>
        <h1 className="text-xl font-extrabold">{expired ? 'Subscription expired' : 'Workspace unavailable'}</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">{branding.inactive_message}</p>
        {expired && <RenewPlans />}
      </div>
    </div>
  )
}

function AppRoutes() {
  const { loading, branding } = useApp()
  if (loading) return <Splash />
  if (branding.inactive) return <InactiveScreen />

  return (
    <Routes>
      {/* Public */}
      <Route path="/login" element={<Login />} />
      <Route path="/book/:host" element={<HostPage />} />
      <Route path="/book/:host/:event" element={<BookingFlow />} />
      <Route path="/booking/:uuid" element={<ManageBooking />} />
      <Route path="/r/:slug" element={<RoutingPublic />} />
      <Route path="/c/:token" element={<SignContract />} />
      <Route path="/i/:token" element={<InvoiceView />} />

      {/* Signed-in app */}
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/event-types" element={<EventTypes />} />
        <Route path="/availability" element={<Availability />} />
        <Route path="/bookings" element={<Bookings />} />
        <Route path="/contacts" element={<Contacts />} />
        <Route path="/forms" element={<RequireAuth admin><RoutingForms /></RequireAuth>} />
        <Route path="/contracts" element={<Contracts />} />
        <Route path="/invoices" element={<Invoices />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/integrations" element={<Integrations />} />
        <Route path="/workflows" element={<RequireAuth admin><Workflows /></RequireAuth>} />
        <Route path="/addons" element={<RequireAuth admin><AddOns /></RequireAuth>} />
        <Route path="/team" element={<RequireAuth admin><Team /></RequireAuth>} />
        <Route path="/settings" element={<RequireAuth admin><Settings /></RequireAuth>} />
        <Route path="/billing" element={<RequireAuth admin><Billing /></RequireAuth>} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <AppProvider>
      <AppRoutes />
    </AppProvider>
  )
}
