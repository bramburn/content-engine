import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { contentQueue } from '@/lib/queue'

export async function POST(request: NextRequest) {
  try {
    const { postIds } = await request.json()

    if (!Array.isArray(postIds) || postIds.length === 0) {
      return NextResponse.json({ error: 'postIds array required' }, { status: 400 })
    }

    const jobs = []

    for (const postId of postIds) {
      const bgJob = await prisma.backgroundJob.create({
        data: {
          type: 'content-generation',
          payload: { postId },
        },
      })

      await contentQueue.add('generate-content', { postId, jobId: bgJob.id })
      jobs.push(bgJob)
    }

    return NextResponse.json({ queued: jobs.length, jobs })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
