import { ChangeEvent, DragEvent, ReactNode, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ArrowRight, CheckCircle2, FileSpreadsheet, Loader2, UploadCloud, X } from 'lucide-react'
import { parseCsv } from '../lib/csv'

export type ImportField = { key: string; label: string; required?: boolean; aliases: string[] }
export type ImportResult = { created: number; updated: number; skipped: number; error_count: number; errors: { line: number; message: string }[] }

type Props = {
  title: string
  fields: ImportField[]
  sample: string               // sample CSV text for the download link
  sampleName: string
  noun: string                 // "contacts"
  onClose: () => void
  onImport: (rows: Record<string, string>[], opts: { mode: 'skip' | 'update'; extra: Record<string, string> }) => Promise<ImportResult>
  extra?: ReactNode            // extra option controls (rendered on the review step)
  extraDefaults?: Record<string, string>
  renderExtra?: (extra: Record<string, string>, set: (k: string, v: string) => void) => ReactNode
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Upload → match columns → review → import. Parsing happens in the browser, the server receives clean rows. */
export default function ImportModal({ title, fields, sample, sampleName, noun, onClose, onImport, extraDefaults = {}, renderExtra }: Props) {
  const [step, setStep] = useState<'pick' | 'map' | 'done'>('pick')
  const [fileName, setFileName] = useState('')
  const [rows, setRows] = useState<string[][]>([])
  const [map, setMap] = useState<Record<string, number>>({})
  const [mode, setMode] = useState<'skip' | 'update'>('skip')
  const [extra, setExtra] = useState<Record<string, string>>(extraDefaults)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<ImportResult | null>(null)
  const [drag, setDrag] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const header = rows[0] ?? []
  const body = useMemo(() => rows.slice(1), [rows])

  const readFile = async (file?: File) => {
    if (!file) return
    setError('')
    if (file.size > 5 * 1024 * 1024) { setError('That file is over 5 MB. Split it into smaller files.'); return }
    if (!/\.(csv|txt|tsv)$/i.test(file.name)) { setError('Please upload a .csv file. In Excel or Google Sheets choose File → Save as / Download → CSV.'); return }
    const parsed = parseCsv(await file.text())
    if (parsed.length < 2) { setError('The file has no data rows. The first row must be column headings.'); return }
    if (parsed.length - 1 > 3000) { setError('A single import can have up to 3,000 rows. Split the file and import it in parts.'); return }
    const auto: Record<string, number> = {}
    fields.forEach((f) => {
      const idx = parsed[0].findIndex((h) => [f.key, f.label, ...f.aliases].map(norm).includes(norm(h)))
      if (idx >= 0) auto[f.key] = idx
    })
    setRows(parsed); setMap(auto); setFileName(file.name); setStep('map')
  }

  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); readFile(e.dataTransfer.files?.[0]) }
  const missing = fields.filter((f) => f.required && map[f.key] === undefined)

  const run = async () => {
    setBusy(true); setError('')
    const payload = body.map((r) => {
      const o: Record<string, string> = {}
      fields.forEach((f) => { if (map[f.key] !== undefined) o[f.key] = (r[map[f.key]] ?? '').trim() })
      return o
    })
    try { setResult(await onImport(payload, { mode, extra })); setStep('done') } catch (e: any) { setError(e.message) } finally { setBusy(false) }
  }

  const downloadSample = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([sample], { type: 'text/csv' }))
    a.download = sampleName; a.click(); URL.revokeObjectURL(a.href)
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-extrabold">{title}</h2>
            <p className="text-xs text-ink-soft">{step === 'pick' ? 'Step 1 of 3 · Choose a file' : step === 'map' ? 'Step 2 of 3 · Match columns and review' : 'Step 3 of 3 · Done'}</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-2 hover:bg-slate-100"><X size={18} /></button>
        </div>

        <div className="space-y-4 p-6">
          {error && <p className="flex items-start gap-2 rounded-xl bg-brand-50 p-3 text-sm font-semibold text-brand-700"><AlertTriangle size={16} className="mt-0.5 shrink-0" /> {error}</p>}

          {step === 'pick' && (<>
            <div
              onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
              onClick={() => inputRef.current?.click()}
              className={`grid cursor-pointer place-items-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition ${drag ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:border-brand-300 hover:bg-slate-50'}`}>
              <span className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><UploadCloud size={28} /></span>
              <p className="font-bold">Drop your CSV here, or click to browse</p>
              <p className="mt-1 text-sm text-ink-soft">First row = column headings. Up to 3,000 rows.</p>
              <input ref={inputRef} type="file" accept=".csv,.txt,.tsv,text/csv" className="hidden" onChange={(e: ChangeEvent<HTMLInputElement>) => { readFile(e.target.files?.[0]); e.target.value = '' }} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm">
              <span className="text-ink-soft">Not sure about the layout? Start from the sample file.</span>
              <button onClick={downloadSample} className="inline-flex items-center gap-1.5 font-bold text-brand-600 hover:underline"><FileSpreadsheet size={16} /> Download sample CSV</button>
            </div>
            <p className="text-xs text-ink-mute">Tip: exports from this page can be edited and imported back. Existing emails are matched, so nothing is duplicated.</p>
          </>)}

          {step === 'map' && (<>
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-2.5 text-sm"><FileSpreadsheet size={16} className="text-brand-600" /><b className="truncate">{fileName}</b><span className="text-ink-soft">· {body.length} rows</span></div>

            <div>
              <p className="mb-2 text-sm font-bold">Match your columns</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {fields.map((f) => (
                  <label key={f.key} className="text-sm font-semibold">{f.label}{f.required && <span className="text-brand-600"> *</span>}
                    <select value={map[f.key] ?? ''} onChange={(e) => setMap((m) => { const n = { ...m }; if (e.target.value === '') delete n[f.key]; else n[f.key] = Number(e.target.value); return n })}
                      className={`mt-1 w-full rounded-xl border bg-white px-3 py-2 text-sm font-normal outline-none focus:border-brand-400 ${f.required && map[f.key] === undefined ? 'border-brand-300' : 'border-slate-200'}`}>
                      <option value="">— skip —</option>
                      {header.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
                    </select>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-bold">Preview</p>
              <div className="overflow-x-auto rounded-xl border border-slate-100">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-ink-mute"><tr>{fields.filter((f) => map[f.key] !== undefined).map((f) => <th key={f.key} className="whitespace-nowrap p-2">{f.label}</th>)}</tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {body.slice(0, 4).map((r, i) => <tr key={i}>{fields.filter((f) => map[f.key] !== undefined).map((f) => <td key={f.key} className="max-w-[180px] truncate p-2">{r[map[f.key]] ?? ''}</td>)}</tr>)}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-sm font-bold">If the email already exists</p>
                <div className="space-y-1.5">
                  {([['skip', 'Skip it', 'Keep the current record as is'], ['update', 'Update it', 'Fill in blanks and overwrite with file values']] as const).map(([v, t, d]) => (
                    <label key={v} className={`flex cursor-pointer items-start gap-2 rounded-xl border-2 px-3 py-2 text-sm ${mode === v ? 'border-brand-600 bg-brand-50' : 'border-slate-200'}`}>
                      <input type="radio" className="mt-1 accent-brand-600" checked={mode === v} onChange={() => setMode(v)} /><span><b>{t}</b><br /><span className="text-xs text-ink-soft">{d}</span></span>
                    </label>
                  ))}
                </div>
              </div>
              {renderExtra && <div>{renderExtra(extra, (k, v) => setExtra((x) => ({ ...x, [k]: v })))}</div>}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
              <button className="btn-ghost" onClick={() => setStep('pick')}>Choose another file</button>
              <button className="btn-primary" disabled={busy || missing.length > 0} onClick={run}>
                {busy ? <Loader2 size={16} className="animate-spin" /> : <>Import {body.length} {noun} <ArrowRight size={16} /></>}
              </button>
            </div>
            {missing.length > 0 && <p className="text-xs font-semibold text-brand-700">Match the required column: {missing.map((f) => f.label).join(', ')}.</p>}
          </>)}

          {step === 'done' && result && (<>
            <div className="grid place-items-center py-4 text-center">
              <span className="mb-2 grid h-14 w-14 place-items-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 size={30} /></span>
              <p className="text-lg font-extrabold">Import finished</p>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([['Added', result.created, 'text-emerald-600'], ['Updated', result.updated, 'text-sky-600'], ['Skipped', result.skipped, 'text-ink-soft'], ['Problems', result.error_count, 'text-brand-600']] as const).map(([l, v, c]) => (
                <div key={l} className="rounded-xl bg-slate-50 p-3 text-center"><p className={`text-2xl font-extrabold tabular ${c}`}>{v}</p><p className="text-xs text-ink-soft">{l}</p></div>
              ))}
            </div>
            {result.errors.length > 0 && (
              <div className="max-h-40 overflow-y-auto rounded-xl border border-brand-100 bg-brand-50/50 p-3 text-xs text-brand-800">
                <p className="mb-1 font-bold">Rows that were not imported</p>
                {result.errors.map((e, i) => <p key={i}>Line {e.line}: {e.message}</p>)}
                {result.error_count > result.errors.length && <p>…and {result.error_count - result.errors.length} more.</p>}
              </div>
            )}
            <div className="flex justify-end"><button className="btn-primary" onClick={onClose}>Done</button></div>
          </>)}
        </div>
      </div>
    </div>
  )
}
