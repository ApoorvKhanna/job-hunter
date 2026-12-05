import type { QA } from '@/lib/faq'

/** Questions as plain disclosure rows; the first `open` start open. */
export default function FaqList({ items, open = 1 }: { items: readonly QA[]; open?: number }) {
  return (
    <div className="faq">
      {items.map(([q, a], i) => (
        <details key={q} open={i < open}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </div>
  )
}
