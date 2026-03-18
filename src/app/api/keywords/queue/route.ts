import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const { keywordIds } = await request.json()

    if (!Array.isArray(keywordIds) || keywordIds.length === 0) {
      return NextResponse.json({ error: 'keywordIds array required' }, { status: 400 })
    }

    const result = await prisma.keyword.updateMany({
      where: {
        id: { in: keywordIds },
        status: { in: ['PENDING', 'FILTERED'] },
      },
      data: { status: 'QUEUED' },
    })

    return NextResponse.json({ queued: result.count })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
