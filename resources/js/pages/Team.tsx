import { FormEvent, useEffect, useState } from 'react'
import { Mail, Plus, Search, Shield, Trash2, User as UserIcon, Users, X } from 'lucide-react'
import { del, get, post, put } from '../lib/api'
import { User, useApp } from '../context/AppContext'

const input =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100'

export default function Team() {
  const { user: me } = useApp()
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'member', job_title: '' })

  const load = async () => {
    const r = await get<{ users: User[] }>('/api/users')
    setUsers(r.users)
    setLoading(false)
  }
  useEffect(() => { load().catch(() => setLoading(false)) }, [])

  const create = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await post('/api/users', form)
      setForm({ name: '', email: '', password: '', role: 'member', job_title: '' })
      setAdding(false)
      await load()
    } catch (err: any) {
      setError(err.message)
    }
  }

  const changeRole = async (u: User, role: string) => {
    setError('')
    try {
      await put(`/api/users/${u.id}`, { role })
      await load()
    } catch (err: any) {
      setError(err.message)
    }
  }

  const remove = async (u: User) => {
    if (!confirm(`Remove ${u.name}?`)) return
    setError('')
    try {
      await del(`/api/users/${u.id}`)
      await load()
    } catch (err: any) {
      setError(err.message)
    }
  }

  const admins = users.filter((u) => u.role === 'admin').length
  const shown = users.filter((u) => `${u.name} ${u.email} ${u.job_title ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  const ini = (n: string) => n.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase()

  const tiles = [
    { label: 'Team members', value: users.length, icon: Users },
    { label: 'Administrators', value: admins, icon: Shield },
    { label: 'Members', value: users.length - admins, icon: UserIcon },
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Team</h1>
          <p className="text-sm text-ink-soft">Administrators manage settings; members manage their own scheduling.</p>
        </div>
        <button className="btn-primary" onClick={() => setAdding(!adding)}>{adding ? <><X size={16} /> Close</> : <><Plus size={16} /> Add member</>}</button>
      </div>

      <div className="stagger grid grid-cols-3 gap-3 sm:gap-4">
        {tiles.map(({ label, value, icon: Icon }) => (
          <div key={label} className="lift card flex flex-col items-start gap-2 p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 sm:h-12 sm:w-12 sm:rounded-2xl"><Icon size={22} /></span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-ink-soft sm:text-sm">{label}</p>
              <p className="text-2xl font-extrabold tabular sm:text-3xl">{loading ? '–' : value}</p>
            </div>
          </div>
        ))}
      </div>

      {error && <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-700">{error}</p>}

      {adding && (
        <form onSubmit={create} className="page-in card relative grid gap-4 overflow-hidden p-5 sm:grid-cols-2 sm:p-6">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand-400 to-brand-700" />
          <div className="sm:col-span-2"><h2 className="text-lg font-extrabold">New team member</h2><p className="text-sm text-ink-soft">They can sign in with this email and password, or with Google if you enabled it.</p></div>
          <input className={input} placeholder="Full name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input className={input} type="email" placeholder="Email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input className={input} type="password" placeholder="Temporary password (min 8)" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <select className={input} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="member">Member</option>
            <option value="admin">Administrator</option>
          </select>
          <input className={`${input} sm:col-span-2`} placeholder="Job title (optional)" value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} />
          <div className="flex gap-2 sm:col-span-2"><button className="btn-primary">Create account</button><button type="button" className="btn-ghost" onClick={() => setAdding(false)}>Cancel</button></div>
        </form>
      )}

      <div className="relative max-w-md">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-mute" />
        <input className={`${input} !rounded-full !py-2.5 pl-10`} placeholder="Search team by name, email or title" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {loading && <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-44 rounded-3xl" />)}</div>}
      {!loading && shown.length === 0 && <div className="card p-10 text-center text-sm text-ink-soft">No team members match “{q}”.</div>}

      <div className="stagger grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((u) => {
          const isMe = u.id === me?.id
          return (
            <article key={u.id} className="lift group relative flex flex-col overflow-hidden rounded-3xl border border-white/70 bg-white shadow-card">
              <div className={`h-20 ${u.role === 'admin' ? 'bg-gradient-to-br from-brand-500 to-brand-700' : 'bg-gradient-to-br from-slate-200 to-slate-300'}`}>
                <div className="h-full w-full bg-[radial-gradient(circle_at_80%_0%,rgba(255,255,255,.35),transparent_55%)]" />
              </div>
              <div className="relative flex flex-1 flex-col px-5 pb-5">
                <div className="-mt-8 flex items-end justify-between">
                  <div className={`grid h-16 w-16 place-items-center rounded-2xl text-xl font-extrabold shadow-lg ring-4 ring-white transition-transform duration-300 group-hover:scale-105 ${u.role === 'admin' ? 'bg-brand-600 text-white' : 'bg-slate-800 text-white'}`}>{ini(u.name)}</div>
                  <button className="rounded-xl p-2 text-ink-mute opacity-100 transition hover:bg-brand-50 hover:text-brand-700 disabled:invisible md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100" disabled={isMe} onClick={() => remove(u)} aria-label={`Remove ${u.name}`}>
                    <Trash2 size={17} />
                  </button>
                </div>

                <div className="mt-3 min-w-0">
                  <p className="flex items-center gap-2 truncate text-base font-extrabold">{u.name}{isMe && <span className="chip bg-slate-100 !py-0.5 text-ink-soft">You</span>}</p>
                  <p className="truncate text-sm text-ink-soft">{u.job_title || (u.role === 'admin' ? 'Administrator' : 'Team member')}</p>
                  <a href={`mailto:${u.email}`} className="mt-2 flex items-center gap-1.5 truncate text-xs font-medium text-ink-soft hover:text-brand-700"><Mail size={13} className="shrink-0" /> <span className="truncate">{u.email}</span></a>
                </div>

                {/* role switch */}
                <div className="mt-4 flex rounded-xl bg-slate-100 p-1 text-xs font-bold" role="group" aria-label="Role">
                  {(['member', 'admin'] as const).map((r) => (
                    <button key={r} disabled={isMe} onClick={() => u.role !== r && changeRole(u, r)}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 transition ${u.role === r ? 'bg-white text-brand-700 shadow-sm' : 'text-ink-soft hover:text-ink'} disabled:cursor-not-allowed`}>
                      {r === 'admin' ? <Shield size={13} /> : <UserIcon size={13} />}{r === 'admin' ? 'Admin' : 'Member'}
                    </button>
                  ))}
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
