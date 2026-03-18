import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const pageSize = parseInt(searchParams.get('pageSize') || '50')
    const status = searchParams.get('status')

    const where = status ? { status: status as 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' } : {}

    const [jobs, total] = await Promise.all([
      prisma.backgroundJob.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.backgroundJob.count({ where }),
    ])

    return NextResponse.json({ jobs, total, page, pageSize })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
