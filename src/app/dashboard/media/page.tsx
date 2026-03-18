import { MediaPromptsGrid } from '@/components/grids/media-prompts-grid'

export default function MediaPage() {
  return (
    <div className="h-full flex flex-col gap-4">
      <div>
        <h2 className="text-2xl font-bold">Media Prompts</h2>
        <p className="text-muted-foreground">
          View and manage AI-generated media prompts for images and videos.
        </p>
      </div>
      <div className="flex-1">
        <MediaPromptsGrid />
      </div>
    </div>
  )
}
