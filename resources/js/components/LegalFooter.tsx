import { SP } from '../lib/sp'

// Privacy / Terms are server-rendered pages (not SPA routes), so these are plain links.
// Inside a workspace they live at /{slug}/privacy; on the platform admin at /privacy.
const legalBase = SP.mode === 'super' ? '' : SP.base

export const privacyUrl = `${legalBase}/privacy`
export const termsUrl = `${legalBase}/terms`

/** Small "Made by Devobyte" credit pill. */
export function MadeBy({ className = '' }: { className?: string }) {
  return (
    <a
      href="https://devobyte.com" target="_blank" rel="noopener noreferrer"
      className={`inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-ink-soft transition hover:border-brand-200 hover:text-brand-700 ${className}`}
    >
      Made by <b className="text-brand-600">Devobyte</b>
    </a>
  )
}

export function LegalLinks({ className = '', short = false, platform = false }: { className?: string; short?: boolean; platform?: boolean }) {
  const priv = platform ? '/privacy-policy' : privacyUrl
  const terms = platform ? '/terms-and-conditions' : termsUrl
  return (
    <span className={`whitespace-nowrap text-xs font-semibold text-ink-mute ${className}`}>
      <a href={priv} target="_blank" rel="noopener noreferrer" className="hover:text-brand-700 hover:underline">{short ? 'Privacy' : 'Privacy Policy'}</a>
      <span className="mx-1.5">·</span>
      <a href={terms} target="_blank" rel="noopener noreferrer" className="hover:text-brand-700 hover:underline">{short ? 'Terms' : 'Terms & Conditions'}</a>
    </span>
  )
}

/** Centered footer for standalone pages (sign-in, public booking, contracts, invoices). */
export default function LegalFooter({ platform = false }: { platform?: boolean }) {
  return (
    <div className="mt-6 flex flex-col items-center gap-2 pb-2 text-center">
      <LegalLinks platform={platform} />
      <MadeBy />
    </div>
  )
}
