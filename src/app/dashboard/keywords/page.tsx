import { KeywordsGrid } from '@/components/grids/keywords-grid'

export default function KeywordsPage() {
  return (
    <div className="h-full flex flex-col gap-4">
      <div>
        <h2 className="text-2xl font-bold">Keywords</h2>
        <p className="text-muted-foreground">
          Upload keywords via CSV, filter duplicates with RAG, and queue for content generation.
        </p>
      </div>
      <div className="flex-1">
        <KeywordsGrid />
      </div>
    </div>
  )
}
