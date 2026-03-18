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

    const leadMagnets = records.map((record) => ({
      topic: record.topic || record.Topic || Object.values(record)[0] || '',
      formatType: (record.format || record.formatType || record.Format || 'GUIDE').toUpperCase() as 'CHECKLIST' | 'PRESENTATION' | 'BOOK' | 'GUIDE',
    })).filter((lm) => lm.topic.trim() !== '')

    const result = await prisma.leadMagnet.createMany({
      data: leadMagnets,
    })

    return NextResponse.json({ created: result.count }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
