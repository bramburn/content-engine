import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const pageSize = parseInt(searchParams.get('pageSize') || '50')

    const [leadMagnets, total] = await Promise.all([
      prisma.leadMagnet.findMany({
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: { post: { select: { id: true, title: true } } },
      }),
      prisma.leadMagnet.count(),
    ])

    return NextResponse.json({ leadMagnets, total, page, pageSize })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const leadMagnet = await prisma.leadMagnet.create({
      data: {
        topic: body.topic,
        formatType: body.formatType,
        postId: body.postId || null,
      },
    })

    return NextResponse.json(leadMagnet, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
