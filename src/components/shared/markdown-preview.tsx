'use client'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface MarkdownPreviewProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  content: string
}

export function MarkdownPreview({ open, onOpenChange, title, content }: MarkdownPreviewProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="prose max-w-none whitespace-pre-wrap text-sm">{content || 'No content available.'}</div>
      </DialogContent>
    </Dialog>
  )
}
