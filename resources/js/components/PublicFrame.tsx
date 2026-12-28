import { ReactNode } from 'react'
import { FileText } from 'lucide-react'
import { useApp } from '../context/AppContext'

/** Wide, print-friendly wrapper for the public contract and invoice pages. */
export default function PublicFrame({ children, hideBrand = false }: { children: ReactNode; hideBrand?: boolean }) {
  const { branding } = useApp()
  return (
    <div className="min-h-full p-4 sm:p-8 print:p-0">
      <div className="mx-auto max-w-4xl">
        <div className={`mb-5 flex justify-center print:hidden ${hideBrand ? 'hidden' : ''}`}>
          {branding.logo_url
            ? <img src={branding.logo_url} alt={branding.app_name} className="h-9 max-w-[200px] object-contain" />
            : <span className="flex items-center gap-2 text-lg font-extrabold"><span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-white"><FileText size={18} /></span>{branding.app_name}</span>}
        </div>
        {children}
      </div>
    </div>
  )
}
