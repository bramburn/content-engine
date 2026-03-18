'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AgGridReact } from 'ag-grid-react'
import type { ColDef } from 'ag-grid-community'
import 'ag-grid-community/styles/ag-grid.css'
import 'ag-grid-community/styles/ag-theme-alpine.css'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface KeywordRow {
  id: string
  term: string
  searchVolume: number | null
  status: string
  createdAt: string
}

function StatusCellRenderer(params: { value: string }) {
  const variantMap: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    PENDING: 'secondary',
    FILTERED: 'destructive',
    QUEUED: 'outline',
    PROCESSING: 'default',
    COMPLETED: 'default',
  }
  return <Badge variant={variantMap[params.value] || 'secondary'}>{params.value}</Badge>
}

export function KeywordsGrid() {
  const gridRef = useRef<AgGridReact>(null)
  const [rowData, setRowData] = useState<KeywordRow[]>([])
  const [loading, setLoading] = useState(false)

  const columnDefs = useMemo<ColDef[]>(
    () => [
      { headerCheckboxSelection: true, checkboxSelection: true, width: 50, pinned: 'left' as const },
      { field: 'term', headerName: 'Keyword Term', flex: 2, filter: true },
      { field: 'searchVolume', headerName: 'Search Volume', flex: 1, filter: true },
      {
        field: 'status',
        headerName: 'Status',
        flex: 1,
        cellRenderer: StatusCellRenderer,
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

  const fetchKeywords = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/keywords')
      const data = await res.json()
      setRowData(data.keywords || [])
    } catch (error) {
      console.error('Failed to fetch keywords:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchKeywords()
  }, [fetchKeywords])

  const getSelectedIds = (): string[] => {
    const selectedNodes = gridRef.current?.api.getSelectedNodes() || []
    return selectedNodes.map((node) => node.data.id)
  }

  const handleUploadCSV = async (file: File) => {
    const formData = new FormData()
    formData.append('file', file)
    await fetch('/api/keywords/upload-csv', { method: 'POST', body: formData })
    fetchKeywords()
  }

  const handleRAGFilter = async () => {
    const ids = getSelectedIds()
    if (ids.length === 0) return alert('Select keywords first')
    await fetch('/api/keywords/rag-filter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keywordIds: ids }),
    })
    fetchKeywords()
  }

  const handleQueue = async () => {
    const ids = getSelectedIds()
    if (ids.length === 0) return alert('Select keywords first')
    await fetch('/api/keywords/queue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ keywordIds: ids }),
    })
    fetchKeywords()
  }

  return (
    <div className="flex flex-col gap-4 h-full">
      <div className="flex items-center gap-2">
        <Button onClick={() => document.getElementById('csv-upload-keywords')?.click()}>
          Upload CSV
        </Button>
        <input
          id="csv-upload-keywords"
          type="file"
          accept=".csv"
          className="hidden"
          onChange={(e) => e.target.files?.[0] && handleUploadCSV(e.target.files[0])}
        />
        <Button variant="secondary" onClick={handleRAGFilter}>
          Run RAG Filter
        </Button>
        <Button variant="secondary" onClick={handleQueue}>
          Queue for Generation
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
