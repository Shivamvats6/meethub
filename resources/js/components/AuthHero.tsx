import { CalendarCheck, FileSignature, Video } from 'lucide-react'

/** Left half of the sign-in pages (desktop only): brand image + name + short pitch. */
export default function AuthHero({ title, logoUrl, logoSize = 36, tagline = 'Schedule smarter. Meet better.' }: { title: string; logoUrl?: string | null; logoSize?: number; tagline?: string }) {
  return (
    <aside className="relative hidden overflow-hidden lg:block">
      <picture>
        <source srcSet="/images/login-hero.webp" type="image/webp" />
        <img src="/images/login-hero.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-center" />
      </picture>
      {/* soft fade so the text below stays readable on any screen height */}
      <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-white/95 via-white/70 to-transparent" />
      <div className="relative flex h-full min-h-screen flex-col justify-between p-10 xl:p-14">
        {logoUrl ? (
          <span className="inline-flex w-fit items-center rounded-2xl bg-white/85 px-4 py-2.5 shadow-card backdrop-blur">
            <img src={logoUrl} alt={title} style={{ height: Math.round(logoSize * 1.2) }} className="max-w-[280px] object-contain" />
          </span>
        ) : (
          <span className="inline-flex w-fit items-center gap-2 rounded-2xl bg-white/80 px-3.5 py-2 text-lg font-extrabold tracking-tight shadow-card backdrop-blur">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-600 text-white"><CalendarCheck size={18} /></span>
            {title}
          </span>
        )}
        <div>
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight text-ink xl:text-4xl">{tagline}</h2>
          <p className="mt-2 max-w-md text-sm font-medium text-ink-soft">Booking pages, calendar sync, reminders, contracts and invoices, all in one place.</p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold text-brand-700">
            {[[CalendarCheck, 'Easy booking'], [Video, 'Video meetings'], [FileSignature, 'Contracts & invoices']].map(([Icon, label]: any) => (
              <span key={label} className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 shadow-card"><Icon size={14} />{label}</span>
            ))}
          </div>
        </div>
      </div>
    </aside>
  )
}
