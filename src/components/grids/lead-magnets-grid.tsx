'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-grid.css'
import 'ag-grid-community/styles/ag-theme-alpine.css'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface LeadMagnetRow {
  id: string
  post: { id: string; title: string } | null
  topic: string
  formatType: string
  markdownContent: string | null
  pdfUrl: string | null
  status: string
  createdAt: string
}

function StatusCellRenderer(params: { value: string }) {
  const variantMap: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    QUEUED: 'secondary',
    MD_GENERATED: 'outline',
    SENT_TO_GAMMA: 'default',
    UPLOADED_TO_S3: 'default',
  }
  return <Badge variant={variantMap[params.value] || 'secondary'}>{params.value}</Badge>
}

function FormatCellRenderer(params: { value: string }) {
  return <Badge variant="outline">{params.value}</Badge>
}

export function LeadMagnetsGrid() {
  const gridRef = useRef<AgGridReact>(null)
  const [rowData, setRowData] = useState<LeadMagnetRow[]>([])
  const [loading, setLoading] = useState(false)
  const [previewContent, setPreviewContent] = useState<string | null>(null)

  const columnDefs = useMemo<ColDef[]>(
    () => [
      { headerCheckboxSelection: true, checkboxSelection: true, width: 50, pinned: 'left' as const },
      { field: 'topic', headerName: 'Topic', flex: 2, filter: true },
      { field: 'formatType', headerName: 'Format', width: 150, cellRenderer: FormatCellRenderer },
      { field: 'post.title', headerName: 'Linked Post', flex: 1, filter: true },
      { field: 'status', headerName: 'Status', flex: 1, cellRenderer: StatusCellRenderer },
      {
        field: 'createdAt',
        headerName: 'Created At',
        flex: 1,
        valueFormatter: (params: { value: string }) =>
          params.value ? new Date(params.value).toLocaleDateString() : '',
      },
    ],
    []
  )

  const defaultColDef = useMemo(() => ({ sortable: true, resizable: true }), [])

  const fetchLeadMagnets = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/lead-magnets')
      const data = await res.json()
      setRowData(data.leadMagnets || [])
    } catch (error) {
      console.error('Failed to fetch lead magnets:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchLeadMagnets()
  }, [fetchLeadMagnets])

  const getSelectedIds = (): string[] => {
    const selectedNodes = gridRef.current?.api.getSelectedNodes() || []
    return selectedNodes.map((node) => node.data.id)
  }

  const handleGenerate = async () => {
    const ids = getSelectedIds()
    if (ids.length === 0) return alert('Select lead magnets first')
    await fetch('/api/lead-magnets/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ leadMagnetIds: ids }),
    })
    fetchLeadMagnets()
  }

  const handleUploadCSV = async (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    await fetch('/api/lead-magnets/upload-csv', { method: 'POST', body: formData })
    fetchLeadMagnets()
  }

  const handlePreview = () => {
    const selected = gridRef.current?.api.getSelectedNodes() || []
    if (selected.length === 0) return alert('Select a lead magnet first')
    setPreviewContent(selected[0].data.markdownContent)
  }

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="flex items-center gap-2">
        <Button onClick={() => document.getElementById('csv-upload-lead-magnets')?.click()}>
          Upload CSV
        </Button>
        <input
          id="csv-upload-lead-magnets"
          type="file"
          accept=".csv"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleUploadCSV(e.target.files[0])}
        />
        <Button onClick={handleGenerate}>Generate</Button>
        <Button variant="secondary" onClick={handlePreview}>
          Preview Markdown
        </Button>
      </div>

      <div className="ag-theme-alpine flex-1" style={{ minHeight: 500 }}>
        <AgGridReact
          ref={gridRef}
          rowData={rowData}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          rowSelection="multiple"
          suppressRowClickSelection={true}
          pagination={true}
          paginationPageSize={50}
          animateRows={true}
          loading={loading}
        />
      </div>

      {previewContent && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-8">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[80vh] overflow-auto p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold">Markdown Preview</h3>
              <Button variant="secondary" onClick={() => setPreviewContent(null)}>
                Close
              </Button>
            </div>
            <div className="prose max-w-none whitespace-pre-wrap">{previewContent || 'No content generated yet.'}</div>
          </div>
        </div>
      )}
    </div>
  )
}
