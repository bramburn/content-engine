import { Worker, Queue, type ConnectionOptions } from 'bullmq'
import IORedis from 'ioredis'
import { prisma } from '../lib/db'

const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
}) as unknown as ConnectionOptions

const refreshQueue = new Queue('content-refresh', { connection })

// Add repeatable job - runs daily at midnight
refreshQueue.add(
  'daily-refresh',
  {},
  {
    repeat: { pattern: '0 0 * * *' },
  }
)

const refreshWorker = new Worker(
  'content-refresh',
  async (job) => {
    console.log('Starting daily content refresh check...')

    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    const stalePosts = await prisma.post.findMany({
      where: {
        status: 'PUBLISHED',
        OR: [
          { lastRefreshedAt: null, publishedAt: { lt: thirtyDaysAgo } },
          { lastRefreshedAt: { lt: thirtyDaysAgo } },
        ],
      },
    })

    console.log(`Found ${stalePosts.length} posts needing refresh`)

    for (const post of stalePosts) {
      try {
        const bgJob = await prisma.backgroundJob.create({
          data: {
            type: 'content-refresh',
            status: 'RUNNING',
            payload: { postId: post.id },
          },
        })

        const { runContentRefresh } = await import('../lib/ai/refresh-workflow')
        await runContentRefresh(post.id)

        await prisma.backgroundJob.update({
          where: { id: bgJob.id },
          data: { status: 'COMPLETED', progress: 100 },
        })

        console.log(`Refreshed post: ${post.title}`)
      } catch (error) {
        console.error(`Failed to refresh post ${post.id}:`, error)
      }
    }

    return { refreshed: stalePosts.length }
  },
  { connection, concurrency: 1 }
)

refreshWorker.on('completed', (job) => {
  console.log(`Content refresh completed for job ${job.id}`)
})

refreshWorker.on('failed', (job, err) => {
  console.error(`Content refresh failed for job ${job?.id}:`, err)
})

export default refreshWorker
