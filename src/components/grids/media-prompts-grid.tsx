'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-grid.css'
import 'ag-grid-community/styles/ag-theme-alpine.css'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface MediaPromptRow {
  id: string
  post: { id: string; title: string }
  type: string
  promptText: string
  style: string | null
  theme: string | null
  status: string
  assetUrl: string | null
  youtubeUrl: string | null
  createdAt: string
}

function StatusCellRenderer(params: { value: string }) {
  const variantMap: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    PROMPT_GENERATED: 'secondary',
    SENT_TO_FREEPIK: 'outline',
    UPLOADED_TO_YOUTUBE: 'default',
    EMBEDDED: 'default',
  }
  return <Badge variant={variantMap[params.value] || 'secondary'}>{params.value}</Badge>
}

function TypeCellRenderer(params: { value: string }) {
  return (
    <Badge variant={params.value === 'IMAGE' ? 'default' : 'outline'}>
      {params.value}
    </Badge>
  )
}

export function MediaPromptsGrid() {
  const gridRef = useRef<AgGridReact>(null)
  const [rowData, setRowData] = useState<MediaPromptRow[]>([])
  const [loading, setLoading] = useState(false)

  const columnDefs = useMemo<ColDef[]>(
    () => [
      { headerCheckboxSelection: true, checkboxSelection: true, width: 50, pinned: 'left' as const },
      { field: 'post.title', headerName: 'Post Title', flex: 2, filter: true },
      { field: 'type', headerName: 'Type', width: 120, cellRenderer: TypeCellRenderer },
      { field: 'promptText', headerName: 'Prompt', flex: 2, filter: true },
      { field: 'style', headerName: 'Style', flex: 1 },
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

  const fetchMediaPrompts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/media-prompts')
      const data = await res.json()
      setRowData(data.mediaPrompts || [])
    } catch (error) {
      console.error('Failed to fetch media prompts:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchMediaPrompts()
  }, [fetchMediaPrompts])

  const handleGenerateMedia = async () => {
    const selectedNodes = gridRef.current?.api.getSelectedNodes() || []
    const postIds = [...new Set(selectedNodes.map((node) => node.data.post.id))]
    if (postIds.length === 0) return alert('Select media prompts first')

    await fetch('/api/media-prompts/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postIds }),
    })
    fetchMediaPrompts()
  }

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="flex items-center gap-2">
        <Button onClick={handleGenerateMedia}>Generate Media</Button>
        <Button variant="secondary" onClick={fetchMediaPrompts}>
          Refresh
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
    </div>
  )
}
