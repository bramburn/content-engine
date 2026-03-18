import { Queue, type ConnectionOptions } from 'bullmq'
import IORedis from 'ioredis'
import type { Job } from 'bullmq'

let _connection: ConnectionOptions | null = null

function getConnection(): ConnectionOptions {
  if (!_connection) {
    _connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
      maxRetriesPerRequest: null,
    }) as unknown as ConnectionOptions
  }
  return _connection
}

export function getContentQueue() {
  return new Queue('content-generation', { connection: getConnection() })
}

export function getMediaQueue() {
  return new Queue('media-generation', { connection: getConnection() })
}

export function getLeadMagnetQueue() {
  return new Queue('lead-magnet-generation', { connection: getConnection() })
}

export function getRefreshQueue() {
  return new Queue('content-refresh', { connection: getConnection() })
}

// Convenience aliases for backwards compat
export const contentQueue = { add: async (...args: Parameters<Queue['add']>) => getContentQueue().add(...args) }
export const mediaQueue = { add: async (...args: Parameters<Queue['add']>) => getMediaQueue().add(...args) }
export const leadMagnetQueue = { add: async (...args: Parameters<Queue['add']>) => getLeadMagnetQueue().add(...args) }
export const refreshQueue = { add: async (...args: Parameters<Queue['add']>) => getRefreshQueue().add(...args) }

export { getConnection as connection }
export type { Job }
