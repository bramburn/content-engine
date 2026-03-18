import { Worker, type ConnectionOptions } from 'bullmq'
import IORedis from 'ioredis'
import { prisma } from '../lib/db'

const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
}) as unknown as ConnectionOptions

const contentWorker = new Worker(
  'content-generation',
  async (job) => {
    const { postId } = job.data

    await prisma.post.update({
      where: { id: postId },
      data: { status: 'GENERATING' },
    })

    await prisma.backgroundJob.update({
      where: { id: job.data.jobId },
      data: { status: 'RUNNING' },
    })

    try {
      const { runContentGeneration } = await import('../lib/ai/graph')
      const result = await runContentGeneration(postId, async (progress: number) => {
        await job.updateProgress(progress)
        await prisma.backgroundJob.update({
          where: { id: job.data.jobId },
          data: { progress },
        })
      })

      await prisma.post.update({
        where: { id: postId },
        data: {
          content: result.content,
          status: 'REVIEW',
        },
      })

      await prisma.backgroundJob.update({
        where: { id: job.data.jobId },
        data: { status: 'COMPLETED', progress: 100, result: { wordCount: result.content.length } },
      })

      const { mediaQueue } = await import('../lib/queue')
      await mediaQueue.add('generate-media', { postId, jobId: job.data.jobId })

      return { success: true, postId }
    } catch (error) {
      await prisma.post.update({
        where: { id: postId },
        data: { status: 'DRAFTED' },
      })

      await prisma.backgroundJob.update({
        where: { id: job.data.jobId },
        data: { status: 'FAILED', error: String(error) },
      })

      throw error
    }
  },
  { connection, concurrency: 2 }
)

contentWorker.on('completed', (job) => {
  console.log(`Content generation completed for job ${job.id}`)
})

contentWorker.on('failed', (job, err) => {
  console.error(`Content generation failed for job ${job?.id}:`, err)
})

export default contentWorker
