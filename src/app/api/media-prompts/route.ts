import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const page = parseInt(searchParams.get('page') || '1')
    const pageSize = parseInt(searchParams.get('pageSize') || '50')

    const [mediaPrompts, total] = await Promise.all([
      prisma.mediaPrompt.findMany({
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: { post: { select: { id: true, title: true } } },
      }),
      prisma.mediaPrompt.count(),
    ])

    return NextResponse.json({ mediaPrompts, total, page, pageSize })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const mediaPrompt = await prisma.mediaPrompt.create({
      data: {
        postId: body.postId,
        type: body.type,
        promptText: body.promptText,
        style: body.style || null,
        theme: body.theme || null,
      },
    })

    return NextResponse.json(mediaPrompt, { status: 201 })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
