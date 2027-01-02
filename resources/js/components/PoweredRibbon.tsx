/** Calendly-style corner ribbon for public booking cards: "Powered by BookMe21". The parent must be `relative overflow-hidden`. */
export default function PoweredRibbon() {
  return (
    <a
      href="https://bookme21.com"
      target="_blank"
      rel="noopener"
      aria-label="Powered by BookMe21"
      title="Powered by BookMe21"
      className="absolute right-0 top-0 z-20 block h-[92px] w-[92px] bg-slate-700 transition-colors hover:bg-slate-800 print:hidden sm:h-[108px] sm:w-[108px]"
      style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%)' }}
    >
      <span
        className="absolute left-[66%] top-[33%] block w-[86px] text-center leading-none text-white"
        style={{ transform: 'translate(-50%, -50%) rotate(45deg)' }}
      >
        <span className="block text-[7px] font-bold uppercase tracking-[0.14em] opacity-80 sm:text-[8px]">Powered by</span>
        <span className="mt-[3px] block text-[12px] font-extrabold tracking-tight sm:text-[13.5px]">BookMe<span className="text-brand-300">21</span></span>
      </span>
    </a>
  )
}
