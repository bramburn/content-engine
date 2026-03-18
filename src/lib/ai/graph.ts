import { StateGraph, Annotation, END, START } from '@langchain/langgraph'
import { prisma } from '../db'

const ContentState = Annotation.Root({
  postId: Annotation<string>,
  topic: Annotation<string>,
  outline: Annotation<Record<string, unknown>[]>({ reducer: (_, y) => y, default: () => [] }),
  researchContext: Annotation<Record<string, string>>({ reducer: (x, y) => ({ ...x, ...y }), default: () => ({}) }),
  draftContent: Annotation<string>({ reducer: (_, y) => y, default: () => '' }),
  currentChunkIndex: Annotation<number>({ reducer: (_, y) => y, default: () => 0 }),
  errors: Annotation<string[]>({ reducer: (x, y) => [...x, ...y], default: () => [] }),
  progress: Annotation<number>({ reducer: (_, y) => y, default: () => 0 }),
})

async function callLLM(prompt: string, systemPrompt?: string): Promise<string> {
  const baseUrl = process.env.OPENROUTER_API_KEY
    ? 'https://openrouter.ai/api/v1'
    : process.env.LLAMA_CPP_URL || 'http://localhost:8080'

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (process.env.OPENROUTER_API_KEY) {
    headers['Authorization'] = `Bearer ${process.env.OPENROUTER_API_KEY}`
  }

  const body = {
    model: process.env.OPENROUTER_API_KEY ? 'qwen/qwen-2.5-72b-instruct' : undefined,
    messages: [
      ...(systemPrompt ? [{ role: 'system' as const, content: systemPrompt }] : []),
      { role: 'user' as const, content: prompt },
    ],
    max_tokens: 4096,
    temperature: 0.7,
  }

  const endpoint = process.env.OPENROUTER_API_KEY ? `${baseUrl}/chat/completions` : `${baseUrl}/v1/chat/completions`
  const response = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(body) })
  const data = await response.json()
  return data.choices?.[0]?.message?.content || ''
}

async function outlineNode(state: typeof ContentState.State) {
  const prompt = `Create a detailed, multi-chapter JSON outline for a comprehensive 10,000-20,000 word article about: "${state.topic}".

Return a JSON array of chapters, each with:
- "title": chapter title
- "sections": array of section objects with "heading" and "keyPoints" (array of strings)
- "estimatedWords": target word count for this chapter

Target 8-12 chapters. Be thorough and cover the topic exhaustively.
Return ONLY valid JSON, no markdown fences.`

  const result = await callLLM(prompt, 'You are an expert content strategist. Always return valid JSON.')
  let outline: Record<string, unknown>[] = []
  try {
    outline = JSON.parse(result)
  } catch {
    const match = result.match(/\[[\s\S]*\]/)
    if (match) outline = JSON.parse(match[0])
  }

  return { outline, progress: 10 }
}

async function researchNode(state: typeof ContentState.State) {
  const researchContext: Record<string, string> = {}

  for (let i = 0; i < state.outline.length; i++) {
    const chapter = state.outline[i] as { title: string }
    try {
      if (process.env.TAVILY_API_KEY) {
        const response = await fetch('https://api.tavily.com/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            api_key: process.env.TAVILY_API_KEY,
            query: `${state.topic} ${chapter.title}`,
            max_results: 5,
            include_answer: true,
          }),
        })
        const data = await response.json()
        researchContext[chapter.title] = data.answer || data.results?.map((r: { content: string }) => r.content).join('\n\n') || ''
      } else {
        researchContext[chapter.title] = '(No research API configured - using LLM knowledge only)'
      }
    } catch (error) {
      researchContext[chapter.title] = `Research error: ${error}`
    }
  }

  return { researchContext, progress: 40 }
}

async function writerNode(state: typeof ContentState.State) {
  let draftContent = ''
  const totalChapters = state.outline.length

  for (let i = 0; i < totalChapters; i++) {
    const chapter = state.outline[i] as { title: string; sections: { heading: string; keyPoints: string[] }[] }
    const research = state.researchContext[chapter.title] || ''

    let brandContext = ''
    try {
      brandContext = '(Brand context from /Docs would be injected here via pgvector RAG)'
    } catch {
      brandContext = ''
    }

    const prompt = `Write a detailed, comprehensive chapter for an article about "${state.topic}".

Chapter: ${chapter.title}
Sections to cover: ${JSON.stringify(chapter.sections)}

Research context:
${research}

Brand guidelines context:
${brandContext}

Requirements:
- Write 1,500-2,500 words for this chapter
- Use markdown formatting (## for chapter title, ### for sections)
- Include specific data, examples, and actionable insights
- Write in an authoritative but accessible tone
- End with a smooth transition to the next topic

Write the complete chapter now:`

    const chapterContent = await callLLM(prompt, 'You are an expert long-form content writer. Write detailed, well-researched content.')
    draftContent += chapterContent + '\n\n'
  }

  return { draftContent, currentChunkIndex: totalChapters, progress: 80 }
}

async function editorNode(state: typeof ContentState.State) {
  const prompt = `Review and polish the following long-form article draft. Fix any:
- Inconsistencies in tone or style
- Repetitive content across chapters
- Awkward transitions
- Factual contradictions
- Grammar and clarity issues

Add a compelling introduction and conclusion if missing.

IMPORTANT: Return the COMPLETE edited article, not a summary of changes.

Article draft:
${state.draftContent.substring(0, 30000)}`

  const editedContent = await callLLM(prompt, 'You are a senior editor at a major publication. Polish content while preserving the author voice.')

  return { draftContent: editedContent, progress: 100 }
}

function shouldContinueAfterOutline(state: typeof ContentState.State) {
  if (state.outline.length === 0) return 'error'
  return 'research'
}

const workflow = new StateGraph(ContentState)
  .addNode('outline', outlineNode)
  .addNode('research', researchNode)
  .addNode('writer', writerNode)
  .addNode('editor', editorNode)
  .addEdge(START, 'outline')
  .addConditionalEdges('outline', shouldContinueAfterOutline, {
    research: 'research',
    error: END,
  })
  .addEdge('research', 'writer')
  .addEdge('writer', 'editor')
  .addEdge('editor', END)

export const contentGraph = workflow.compile()

export async function runContentGeneration(
  postId: string,
  _onProgress?: (progress: number) => Promise<void>
): Promise<{ content: string }> {
  const post = await prisma.post.findUniqueOrThrow({
    where: { id: postId },
    include: { keyword: true },
  })

  const result = await contentGraph.invoke({
    postId,
    topic: `${post.title} (keyword: ${post.keyword.term})`,
    outline: [],
    researchContext: {},
    draftContent: '',
    currentChunkIndex: 0,
    errors: [],
    progress: 0,
  })

  return { content: result.draftContent }
}
