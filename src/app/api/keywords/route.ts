import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const pageSize = parseInt(searchParams.get('pageSize') || '50')
    const status = searchParams.get('status')

    const where = status ? { status: status as 'PENDING' | 'FILTERED' | 'QUEUED' | 'PROCESSING' | 'COMPLETED' } : {}

    const [keywords, total] = await Promise.all([
      prisma.keyword.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.keyword.count({ where }),
    ])

    return NextResponse.json({ keywords, total, page, pageSize })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    if (Array.isArray(body.keywords)) {
      const keywords = await prisma.keyword.createMany({
        data: body.keywords.map((k: { term: string; searchVolume?: number }) => ({
          term: k.term,
          searchVolume: k.searchVolume || null,
        })),
      })
      return NextResponse.json({ created: keywords.count }, { status: 201 })
    }

    const keyword = await prisma.keyword.create({
      data: {
        term: body.term,
        searchVolume: body.searchVolume || null,
      },
    })

    return NextResponse.json(keyword, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
