import { LeadMagnetsGrid } from '@/components/grids/lead-magnets-grid'

export default function LeadMagnetsPage() {
  return (
    <div className="h-full flex flex-col gap-4">
      <div>
        <h2 className="text-2xl font-bold">Lead Magnets</h2>
        <p className="text-muted-foreground">
          Create lead magnets from topics or linked posts. Supports checklists, presentations, books, and guides.
        </p>
      </div>
      <div className="flex-1">
        <LeadMagnetsGrid />
      </div>
    </div>
  )
}
