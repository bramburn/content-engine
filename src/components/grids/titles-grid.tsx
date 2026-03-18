'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-grid.css'
import 'ag-grid-community/styles/ag-theme-alpine.css'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface PostRow {
  id: string
  title: string
  keyword: { term: string }
  status: string
  content: string | null
  publishedAt: string | null
  createdAt: string
}

function StatusCellRenderer(params: { value: string }) {
  const variantMap: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    DRAFTED: 'secondary',
    GENERATING: 'outline',
    REVIEW: 'default',
    PUBLISHED: 'default',
  }
  return <Badge variant={variantMap[params.value] || 'secondary'}>{params.value}</Badge>
}

export function TitlesGrid() {
  const gridRef = useRef<AgGridReact>(null)
  const [rowData, setRowData] = useState<PostRow[]>([])
  const [loading, setLoading] = useState(false)
  const [previewContent, setPreviewContent] = useState<string | null>(null)

  const columnDefs = useMemo<ColDef[]>(
    () => [
      { headerCheckboxSelection: true, checkboxSelection: true, width: 50, pinned: 'left' as const },
      { field: 'title', headerName: 'Title', flex: 2, filter: true },
      {
        field: 'keyword.term',
        headerName: 'Keyword',
        flex: 1,
        filter: true,
      },
      {
        field: 'status',
        headerName: 'Status',
        flex: 1,
        cellRenderer: StatusCellRenderer,
      },
      {
        field: 'content',
        headerName: 'Words',
        flex: 1,
        valueFormatter: (params: { value: string | null }) =>
          params.value ? `${params.value.split(/\s+/).length} words` : '—',
      },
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

  const fetchPosts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/posts')
      const data = await res.json()
      setRowData(data.posts || [])
    } catch (error) {
      console.error('Failed to fetch posts:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPosts()
  }, [fetchPosts])

  const getSelectedIds = (): string[] => {
    const selectedNodes = gridRef.current?.api.getSelectedNodes() || []
    return selectedNodes.map((node) => node.data.id)
  }

  const handleGenerate = async () => {
    const ids = getSelectedIds()
    if (ids.length === 0) return alert('Select posts first')
    await fetch('/api/posts/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postIds: ids }),
    })
    fetchPosts()
  }

  const handlePreview = () => {
    const selected = gridRef.current?.api.getSelectedNodes() || []
    if (selected.length === 0) return alert('Select a post first')
    setPreviewContent(selected[0].data.content)
  }

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="flex items-center gap-2">
        <Button onClick={handleGenerate}>Generate Content</Button>
        <Button variant="secondary" onClick={handlePreview}>
          Preview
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
              <h3 className="text-lg font-bold">Content Preview</h3>
              <Button variant="secondary" onClick={() => setPreviewContent(null)}>
                Close
              </Button>
            </div>
            <div className="prose max-w-none whitespace-pre-wrap">{previewContent}</div>
          </div>
        </div>
      )}
    </div>
  )
}
