import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { parse } from 'csv-parse/sync'

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    const text = await file.text()
    const records = parse(text, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as Record<string, string>[]

    const keywords = records.map((record) => ({
      term: record.keyword || record.term || record.Keyword || record.Term || Object.values(record)[0] || '',
      searchVolume: parseInt(record.search_volume || record.searchVolume || record.volume || '0') || null,
    })).filter((k) => k.term.trim() !== '')

    const result = await prisma.keyword.createMany({
      data: keywords,
    })

    return NextResponse.json({ created: result.count, total: keywords.length }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
