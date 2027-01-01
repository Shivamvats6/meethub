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
    <span className="inline-flex w-fit items-center rounded-2xl bg-white/90 px-4 py-2.5 shadow-card backdrop-blur">
      <img src={logoUrl} alt={title} style={{ height: Math.round(logoSize * 1.1) }} className="max-w-[220px] object-contain" />
    </span>
  ) : (
    <span className="inline-flex items-center gap-2.5 rounded-2xl bg-white/90 px-3.5 py-2 text-lg font-extrabold tracking-tight text-ink shadow-card backdrop-blur"><BrandIcon size={34} />{title}</span>
  )
}

function HeroImage({ tall = false }: { tall?: boolean }) {
  return (
    <picture>
      <source srcSet="/images/login-hero.webp" type="image/webp" />
      <img src="/images/login-hero.jpg" alt="" className={`absolute left-0 top-0 w-full object-cover ${tall ? 'h-[64%] object-[50%_25%]' : 'h-full object-center'}`} />
    </picture>
  )
}

/** Two-panel frame shared by every sign-in screen (workspace + platform admin): brand image on the left, form on the right. */
export default function AuthShell({ perks: list = perks, title, logoUrl, logoSize, tagline = 'Your time, beautifully booked.', sub = 'The scheduling suite for teams who treat every meeting like it matters.', children }: Props) {
  return (
    <div className="grid min-h-full bg-[#fbf7f6] lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[#fdf2f1] lg:block">
        <HeroImage tall />
        <div className="absolute inset-x-0 top-[calc(64%-110px)] h-[110px] bg-gradient-to-b from-transparent to-[#fdf2f1]" />
        <div className="relative flex h-full min-h-screen flex-col justify-between p-10 xl:p-14">
          <Mark title={title} logoUrl={logoUrl} logoSize={logoSize} />
          <div className="max-w-lg">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-white/80 px-3 py-1 text-[11px] font-bold uppercase tracking-[.16em] text-brand-700 backdrop-blur"><Sparkles size={12} /> Premium scheduling</span>
            <h2 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-ink xl:text-4xl">{tagline}</h2>
            <p className="mt-2 text-sm font-medium text-ink-soft">{sub}</p>
            <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
              {list.map(([Icon, h, p]) => (
                <li key={h} className="flex gap-3 rounded-2xl border border-white bg-white/80 p-3 shadow-card backdrop-blur">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon size={17} /></span>
                  <span className="min-w-0"><b className="block text-[13px] font-bold leading-tight text-ink">{h}</b><span className="text-xs text-ink-soft">{p}</span></span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </aside>

      <main className="relative flex min-h-full flex-col">
        <div className="relative h-44 overflow-hidden lg:hidden">
          <HeroImage />
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#fbf7f6] to-transparent" />
          <div className="relative p-5"><Mark title={title} logoUrl={logoUrl} logoSize={logoSize} /></div>
        </div>
        <div className="grid flex-1 place-items-center px-4 pb-10 sm:px-8 lg:py-10">
          <div className="relative z-10 -mt-8 w-full max-w-[440px] lg:mt-0">{children}</div>
        </div>
      </main>
    </div>
  )
}

/** The white card every form sits in. */
export function AuthCard({ children }: { children: ReactNode }) {
  return <div className="rounded-[28px] border border-white bg-white p-7 shadow-[0_30px_80px_-30px_rgba(15,23,42,.35),0_0_0_1px_rgba(15,23,42,.04)] sm:p-9">{children}</div>
}
