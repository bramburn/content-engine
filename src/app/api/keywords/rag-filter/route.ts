import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST(request: NextRequest) {
  try {
    const { keywordIds } = await request.json()

    if (!Array.isArray(keywordIds) || keywordIds.length === 0) {
      return NextResponse.json({ error: 'keywordIds array required' }, { status: 400 })
    }

    const keywords = await prisma.keyword.findMany({
      where: { id: { in: keywordIds } },
    })

    let filteredCount = 0

    for (const keyword of keywords) {
      try {
        // Check for similar existing post titles using pgvector similarity
        const similar = await prisma.$queryRawUnsafe<{ id: string; content: string }[]>(
          `SELECT id, content FROM "Embedding"
           WHERE vector <=> (
             SELECT vector FROM "Embedding" LIMIT 1
           )::vector < 0.3
           AND content ILIKE $1
           LIMIT 1`,
          `%${keyword.term}%`
        )

        if (similar.length > 0) {
          await prisma.keyword.update({
            where: { id: keyword.id },
            data: { status: 'FILTERED' },
          })
          filteredCount++
        }
      } catch {
        // If RAG query fails (e.g., no embeddings), skip filtering
        continue
      }
    }

    return NextResponse.json({
      processed: keywords.length,
      filtered: filteredCount,
      passed: keywords.length - filteredCount,
    })
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 })
  }
}
