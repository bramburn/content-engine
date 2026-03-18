import { Worker, type ConnectionOptions } from 'bullmq'
import IORedis from 'ioredis'
import { prisma } from '../lib/db'

const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
}) as unknown as ConnectionOptions

const mediaWorker = new Worker(
  'media-generation',
  async (job) => {
    const { postId } = job.data

    try {
      const { runMediaGeneration } = await import('../lib/ai/media-workflow')
      await runMediaGeneration(postId)

      if (job.data.jobId) {
        await prisma.backgroundJob.update({
          where: { id: job.data.jobId },
          data: { status: 'COMPLETED', progress: 100 },
        })
      }

      return { success: true, postId }
    } catch (error) {
      if (job.data.jobId) {
        await prisma.backgroundJob.update({
          where: { id: job.data.jobId },
          data: { status: 'FAILED', error: String(error) },
        })
      }
      throw error
    }
  },
  { connection, concurrency: 2 }
)

mediaWorker.on('completed', (job) => {
  console.log(`Media generation completed for job ${job.id}`)
})

mediaWorker.on('failed', (job, err) => {
  console.error(`Media generation failed for job ${job?.id}:`, err)
})

export default mediaWorker
