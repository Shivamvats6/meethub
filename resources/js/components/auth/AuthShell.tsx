import { ReactNode } from 'react'
import { Banknote, CalendarCheck, FileSignature, ShieldCheck, Sparkles, Users, Video } from 'lucide-react'
import BrandIcon from '../BrandIcon'

export const adminPerks: [typeof Video, string, string][] = [
  [Users, 'Every customer in one place', 'Workspaces, plans, trials and status at a glance.'],
  [Banknote, 'Payments and plans', 'Stripe or Razorpay, renewals and order history.'],
  [FileSignature, 'Your marketing site', 'Edit the public website and read new leads.'],
  [ShieldCheck, 'Locked down', 'Google sign-in, email codes and isolated data.'],
]

type Props = { perks?: typeof adminPerks; title: string; logoUrl?: string | null; logoSize?: number; tagline?: string; sub?: string; children: ReactNode }

const perks: [typeof Video, string, string][] = [
  [CalendarCheck, 'Booking pages that convert', 'Share one link. Clients pick a time that works.'],
  [Video, 'Meet, Zoom & Teams built in', 'Calendar sync and video links, automatically.'],
  [FileSignature, 'Contracts, invoices & CRM', 'From first call to signed and paid.'],
  [ShieldCheck, 'Private by design', 'Your own isolated workspace and database.'],
]

function Mark({ title, logoUrl, logoSize = 36 }: Pick<Props, 'title' | 'logoUrl' | 'logoSize'>) {
  return logoUrl ? (
    <span className="inline-flex w-fit items-center rounded-2xl bg-white px-4 py-2.5 shadow-[0_10px_40px_-12px_rgba(0,0,0,.6)]">
      <img src={logoUrl} alt={title} style={{ height: Math.round(logoSize * 1.1) }} className="max-w-[220px] object-contain" />
    </span>
  ) : (
    <span className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-white"><BrandIcon size={36} />{title}</span>
  )
}

/** Dark "luxury" two-panel frame shared by every sign-in screen (workspace + platform admin). */
export default function AuthShell({ perks: list = perks, title, logoUrl, logoSize, tagline = 'Your time, beautifully booked.', sub = 'The scheduling suite for teams who treat every meeting like it matters.', children }: Props) {
  return (
    <div className="grid min-h-full bg-[#f6f5f3] lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[#0a0d16] text-white lg:block">
        <div className="pointer-events-none absolute -left-32 -top-32 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(220,38,38,.55),transparent_65%)] blur-2xl" />
        <div className="pointer-events-none absolute -bottom-40 right-[-120px] h-[560px] w-[560px] rounded-full bg-[radial-gradient(circle,rgba(212,175,55,.22),transparent_65%)] blur-2xl" />
        <div className="pointer-events-none absolute inset-0 opacity-[.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:56px_56px]" />
        <div className="relative flex h-full min-h-screen flex-col justify-between p-12 xl:p-16">
          <Mark title={title} logoUrl={logoUrl} logoSize={logoSize} />
          <div className="max-w-lg">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4af37]/40 bg-[#d4af37]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[.18em] text-[#e9cf78]"><Sparkles size={12} /> Premium scheduling</span>
            <h2 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight xl:text-[44px]">{tagline}</h2>
            <p className="mt-4 text-[15px] leading-relaxed text-slate-300">{sub}</p>
            <ul className="mt-9 space-y-5">
              {list.map(([Icon, h, p]) => (
                <li key={h} className="flex gap-4">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-white/10 bg-white/[.06] text-[#e9cf78] backdrop-blur"><Icon size={20} /></span>
                  <span><b className="block text-[15px] font-bold">{h}</b><span className="text-sm text-slate-400">{p}</span></span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-slate-500">Encrypted sessions · Email verification · Google sign-in</p>
        </div>
      </aside>

      <main className="relative flex min-h-full flex-col">
        <div className="relative overflow-hidden bg-[#0a0d16] px-6 pb-16 pt-7 lg:hidden">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(220,38,38,.55),transparent_65%)] blur-xl" />
          <div className="relative"><Mark title={title} logoUrl={logoUrl} logoSize={logoSize} /></div>
          <p className="relative mt-4 max-w-xs text-sm text-slate-300">{tagline}</p>
        </div>
        <div className="grid flex-1 place-items-center px-4 pb-10 sm:px-8 lg:py-10">
          <div className="relative z-10 -mt-10 w-full max-w-[440px] lg:mt-0">{children}</div>
        </div>
      </main>
    </div>
  )
}

/** The white card every form sits in. */
export function AuthCard({ children }: { children: ReactNode }) {
  return <div className="rounded-[28px] border border-white bg-white p-7 shadow-[0_30px_80px_-30px_rgba(15,23,42,.35),0_0_0_1px_rgba(15,23,42,.04)] sm:p-9">{children}</div>
}
