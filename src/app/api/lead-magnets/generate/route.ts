import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { leadMagnetQueue } from '@/lib/queue'

export async function POST(request: NextRequest) {
  try {
    const { leadMagnetIds } = await request.json()

    if (!Array.isArray(leadMagnetIds) || leadMagnetIds.length === 0) {
      return NextResponse.json({ error: 'leadMagnetIds array required' }, { status: 400 })
    }

    const jobs = []

    for (const leadMagnetId of leadMagnetIds) {
      const bgJob = await prisma.backgroundJob.create({
        data: {
          type: 'lead-magnet-generation',
          payload: { leadMagnetId },
        },
      })

      await leadMagnetQueue.add('generate-lead-magnet', { leadMagnetId, jobId: bgJob.id })
      jobs.push(bgJob)
    }

    return NextResponse.json({ queued: jobs.length, jobs })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
