import { EmptyState } from '@/components/ui'
export default function ComingSoonPage({ name }) {
  return (
    <div className="card">
      <EmptyState
        title={`${name} is coming soon`}
        text="This screen is not part of the first design round."
      />
    </div>
  )
}
