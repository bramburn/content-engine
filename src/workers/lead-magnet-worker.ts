import { Worker, type ConnectionOptions } from 'bullmq'
import IORedis from 'ioredis'
import { prisma } from '../lib/db'

const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
}) as unknown as ConnectionOptions

const leadMagnetWorker = new Worker(
  'lead-magnet-generation',
  async (job) => {
    const { leadMagnetId, jobId } = job.data

    await prisma.backgroundJob.update({
      where: { id: jobId },
      data: { status: 'RUNNING' },
    })

    try {
      const { runLeadMagnetGeneration } = await import('../lib/ai/lead-magnet-workflow')
      await runLeadMagnetGeneration(leadMagnetId)

      await prisma.backgroundJob.update({
        where: { id: jobId },
        data: { status: 'COMPLETED', progress: 100 },
      })

      return { success: true, leadMagnetId }
    } catch (error) {
      await prisma.backgroundJob.update({
        where: { id: jobId },
        data: { status: 'FAILED', error: String(error) },
      })
      throw error
    }
  },
  { connection, concurrency: 2 }
)

leadMagnetWorker.on('completed', (job) => {
  console.log(`Lead magnet generation completed for job ${job.id}`)
})

leadMagnetWorker.on('failed', (job, err) => {
  console.error(`Lead magnet generation failed for job ${job?.id}:`, err)
})

export default leadMagnetWorker
