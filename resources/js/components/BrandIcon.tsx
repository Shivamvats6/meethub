/** The BookMe21 calendar-check mark. Used wherever a workspace has not uploaded its own logo. */
export default function BrandIcon({ size = 36, className = '' }: { size?: number; className?: string }) {
  return <img src="/brand/bookme21-icon.png" alt="" width={size} height={size} style={{ width: size, height: size }} className={`shrink-0 object-contain ${className}`} />
}
