import { readFileSync, readdirSync, statSync } from 'fs'
import { join } from 'path'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

const OLLAMA_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434'
const EMBEDDING_MODEL = 'nomic-embed-text'
const CHUNK_SIZE = 500
const CHUNK_OVERLAP = 50

function chunkText(text: string, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP): string[] {
  const chunks: string[] = []
  const words = text.split(/\s+/)

  for (let i = 0; i < words.length; i += chunkSize - overlap) {
    const chunk = words.slice(i, i + chunkSize).join(' ')
    if (chunk.trim().length > 0) chunks.push(chunk)
  }

  return chunks
}

async function getEmbedding(text: string): Promise<number[]> {
  const response = await fetch(`${OLLAMA_URL}/api/embeddings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: EMBEDDING_MODEL, prompt: text }),
  })
  const data = await response.json()
  return data.embedding
}

function getMarkdownFiles(dir: string): string[] {
  const files: string[] = []
  const entries = readdirSync(dir)

  for (const entry of entries) {
    const fullPath = join(dir, entry)
    const stat = statSync(fullPath)
    if (stat.isDirectory()) {
      files.push(...getMarkdownFiles(fullPath))
    } else if (entry.endsWith('.md') || entry.endsWith('.mdx')) {
      files.push(fullPath)
    }
  }

  return files
}

async function main() {
  const docsDir = join(process.cwd(), 'Docs')
  console.log(`Scanning ${docsDir} for markdown files...`)

  const files = getMarkdownFiles(docsDir)
  console.log(`Found ${files.length} markdown files`)

  // Clear existing embeddings
  await prisma.$executeRawUnsafe('DELETE FROM "Embedding"')

  for (const file of files) {
    console.log(`Processing: ${file}`)
    const content = readFileSync(file, 'utf-8')
    const chunks = chunkText(content)

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i]
      const embedding = await getEmbedding(chunk)
      const vectorStr = `[${embedding.join(',')}]`

      await prisma.$executeRawUnsafe(
        `INSERT INTO "Embedding" (id, content, metadata, vector, "createdAt")
         VALUES (gen_random_uuid(), $1, $2, $3::vector, NOW())`,
        chunk,
        JSON.stringify({ file, chunkIndex: i }),
        vectorStr
      )

      console.log(`  Embedded chunk ${i + 1}/${chunks.length}`)
    }
  }

  console.log('Done! All documents ingested.')
  await prisma.$disconnect()
}

main().catch(console.error)
