import { TitlesGrid } from '@/components/grids/titles-grid'

export default function TitlesPage() {
  return (
    <div className="h-full flex flex-col gap-4">
      <div>
        <h2 className="text-2xl font-bold">Titles / Posts</h2>
        <p className="text-muted-foreground">
          Manage generated articles, trigger multi-pass content generation, and preview results.
        </p>
      </div>
      <div className="flex-1">
        <TitlesGrid />
      </div>
    </div>
  )
}
