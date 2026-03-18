import { StateGraph, Annotation, END, START } from '@langchain/langgraph'
import { prisma } from '../db'

const RefreshState = Annotation.Root({
  postId: Annotation<string>,
  existingContent: Annotation<string>({ reducer: (_, y) => y, default: () => '' }),
  newResearch: Annotation<string>({ reducer: (_, y) => y, default: () => '' }),
  updatedContent: Annotation<string>({ reducer: (_, y) => y, default: () => '' }),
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
    temperature: 0.5,
  }

  const endpoint = process.env.OPENROUTER_API_KEY ? `${baseUrl}/chat/completions` : `${baseUrl}/v1/chat/completions`
  const response = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(body) })
  const data = await response.json()
  return data.choices?.[0]?.message?.content || ''
}

async function researchNewInfoNode(state: typeof RefreshState.State) {
  let newResearch = ''

  if (process.env.TAVILY_API_KEY) {
    try {
      const post = await prisma.post.findUnique({
        where: { id: state.postId },
        include: { keyword: true },
      })

      const response = await fetch('https://api.tavily.com/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          api_key: process.env.TAVILY_API_KEY,
          query: `${post?.keyword.term} latest updates ${new Date().getFullYear()}`,
          max_results: 10,
          include_answer: true,
        }),
      })
      const data = await response.json()
      newResearch = data.answer || data.results?.map((r: { content: string }) => r.content).join('\n\n') || ''
    } catch (error) {
      newResearch = `Research error: ${error}`
    }
  } else {
    newResearch = '(No research API configured)'
  }

  return { newResearch, progress: 40 }
}

async function spliceUpdatesNode(state: typeof RefreshState.State) {
  const prompt = `You are updating an existing article with new information. Do NOT rewrite the entire article.
Instead, identify sections that need updating and splice in new data.

Existing article (first 15000 chars):
${state.existingContent.substring(0, 15000)}

New research findings:
${state.newResearch}

Instructions:
1. Identify 2-4 sections that should be updated with the new information
2. Return the COMPLETE updated article with changes integrated naturally
3. Add a "Last Updated" note at the top
4. Preserve the original structure and tone
5. Only modify sections where new information is relevant

Return the complete updated article:`

  const updatedContent = await callLLM(
    prompt,
    'You are a content refresh specialist. Update articles with new information while preserving their structure.'
  )

  return { updatedContent, progress: 80 }
}

async function saveRefreshedNode(state: typeof RefreshState.State) {
  await prisma.post.update({
    where: { id: state.postId },
    data: {
      content: state.updatedContent,
      lastRefreshedAt: new Date(),
    },
  })

  return { progress: 100 }
}

const workflow = new StateGraph(RefreshState)
  .addNode('researchNewInfo', researchNewInfoNode)
  .addNode('spliceUpdates', spliceUpdatesNode)
  .addNode('saveRefreshed', saveRefreshedNode)
  .addEdge(START, 'researchNewInfo')
  .addEdge('researchNewInfo', 'spliceUpdates')
  .addEdge('spliceUpdates', 'saveRefreshed')
  .addEdge('saveRefreshed', END)

export const refreshGraph = workflow.compile()

export async function runContentRefresh(postId: string): Promise<void> {
  const post = await prisma.post.findUniqueOrThrow({ where: { id: postId } })

  await refreshGraph.invoke({
    postId,
    existingContent: post.content || '',
    newResearch: '',
    updatedContent: '',
    progress: 0,
  })
}
