'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface CSVUploadDialogProps {
  title: string
  description: string
  uploadUrl: string
  onSuccess?: () => void
}

export function CSVUploadDialog({ title, description, uploadUrl, onSuccess }: CSVUploadDialogProps) {
  const [open, setOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  const handleUpload = async (file: File) => {
    setUploading(true)
    setResult(null)
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch(uploadUrl, { method: 'POST', body: formData })
      const data = await res.json()
      setResult(`Created ${data.created} records`)
      onSuccess?.()
    } catch (error) {
      setResult(`Error: ${error}`)
    } finally {
      setUploading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <Button>Upload CSV</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          <Input
            type="file"
            accept=".csv"
            disabled={uploading}
            onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
          />
          {uploading && <p className="text-sm text-muted-foreground">Uploading...</p>}
          {result && <p className="text-sm font-medium">{result}</p>}
        </div>
      </DialogContent>
    </Dialog>
  )
}
