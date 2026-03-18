import './content-worker'
import './media-worker'
import './lead-magnet-worker'
import './refresh-worker'

console.log('All workers started successfully!')
console.log('Listening for jobs on queues:')
console.log('  - content-generation')
console.log('  - media-generation')
console.log('  - lead-magnet-generation')
console.log('  - content-refresh (daily at midnight)')
