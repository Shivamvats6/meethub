/** Contract text is plain text. Lines starting with "# " become headings. Never rendered as HTML. */
export default function ContractText({ body }: { body: string }) {
  return (
    <div className="space-y-2.5 text-[15px] leading-[1.75] text-ink">
      {body.split('\n').map((line, i) =>
        line.startsWith('# ')
          ? <h3 key={i} className="mt-4 border-l-4 border-brand-500 pl-3 text-base font-extrabold tracking-tight">{line.slice(2)}</h3>
          : line.trim() === '' ? <div key={i} className="h-1" /> : <p key={i} className="whitespace-pre-wrap">{line}</p>,
      )}
    </div>
  )
}
