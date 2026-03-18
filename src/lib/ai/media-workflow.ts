import { StateGraph, Annotation, END, START } from '@langchain/langgraph'
import { prisma } from '../db'

const MediaState = Annotation.Root({
  postId: Annotation<string>,
  postContent: Annotation<string>({ reducer: (_, y) => y, default: () => '' }),
  mediaPrompts: Annotation<{ type: string; promptText: string; style: string; theme: string }[]>({
    reducer: (_, y) => y,
    default: () => [],
  }),
  generatedAssets: Annotation<{ promptId: string; assetUrl: string; youtubeUrl?: string }[]>({
    reducer: (x, y) => [...x, ...y],
    default: () => [],
  }),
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
    max_tokens: 2048,
    temperature: 0.7,
  }

  const endpoint = process.env.OPENROUTER_API_KEY ? `${baseUrl}/chat/completions` : `${baseUrl}/v1/chat/completions`
  const response = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(body) })
  const data = await response.json()
  return data.choices?.[0]?.message?.content || ''
}

async function analyzerNode(state: typeof MediaState.State) {
  const prompt = `Analyze the following article and identify 3 sections that would benefit from visual media.
For each section, generate:
1. One image prompt (detailed, suitable for AI image generation)
2. Two video prompts (short motion graphics or explainer concepts)

Return as JSON array with objects containing:
- "type": "IMAGE" or "VIDEO"
- "promptText": detailed generation prompt
- "style": visual style (e.g., "photorealistic", "illustration", "infographic")
- "theme": color theme or mood

Return ONLY valid JSON, no markdown fences.

Article content (first 5000 chars):
${state.postContent.substring(0, 5000)}`

  const result = await callLLM(prompt, 'You are a creative director specializing in content media. Always return valid JSON.')
  let mediaPrompts: { type: string; promptText: string; style: string; theme: string }[] = []
  try {
    mediaPrompts = JSON.parse(result)
  } catch {
    const match = result.match(/\[[\s\S]*\]/)
    if (match) mediaPrompts = JSON.parse(match[0])
  }

  return { mediaPrompts, progress: 30 }
}

async function freepikNode(state: typeof MediaState.State) {
  const generatedAssets: { promptId: string; assetUrl: string; youtubeUrl?: string }[] = []

  for (const prompt of state.mediaPrompts) {
    const mediaPrompt = await prisma.mediaPrompt.create({
      data: {
        postId: state.postId,
        type: prompt.type === 'VIDEO' ? 'VIDEO' : 'IMAGE',
        promptText: prompt.promptText,
        style: prompt.style,
        theme: prompt.theme,
        status: 'PROMPT_GENERATED',
      },
    })

    if (process.env.FREEPIK_API_KEY) {
      try {
        const response = await fetch('https://api.freepik.com/v1/ai/text-to-image', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-freepik-api-key': process.env.FREEPIK_API_KEY,
          },
          body: JSON.stringify({
            prompt: prompt.promptText,
            negative_prompt: 'blurry, low quality, distorted',
            guidance_scale: 7,
            num_images: 1,
          }),
        })
        const data = await response.json()
        const assetUrl = data.data?.[0]?.base64 ? `data:image/png;base64,${data.data[0].base64}` : ''

        await prisma.mediaPrompt.update({
          where: { id: mediaPrompt.id },
          data: { assetUrl, status: 'SENT_TO_FREEPIK' },
        })

        generatedAssets.push({ promptId: mediaPrompt.id, assetUrl })
      } catch (error) {
        console.error('Freepik API error:', error)
        generatedAssets.push({ promptId: mediaPrompt.id, assetUrl: '' })
      }
    } else {
      generatedAssets.push({ promptId: mediaPrompt.id, assetUrl: '(Freepik API key not configured)' })
    }
  }

  return { generatedAssets, progress: 70 }
}

async function youtubeUploadNode(state: typeof MediaState.State) {
  const videoAssets = state.generatedAssets.filter((_, i) => state.mediaPrompts[i]?.type === 'VIDEO')

  for (const asset of videoAssets) {
    if (process.env.YOUTUBE_API_KEY && asset.assetUrl && !asset.assetUrl.startsWith('(')) {
      await prisma.mediaPrompt.update({
        where: { id: asset.promptId },
        data: { status: 'UPLOADED_TO_YOUTUBE', youtubeUrl: '(YouTube upload placeholder)' },
      })
    }
  }

  return { progress: 90 }
}

async function assemblerNode(state: typeof MediaState.State) {
  const post = await prisma.post.findUnique({ where: { id: state.postId } })
  if (!post?.content) return { progress: 100 }

  let updatedContent = post.content
  for (const asset of state.generatedAssets) {
    if (asset.assetUrl && !asset.assetUrl.startsWith('(')) {
      updatedContent += `\n\n![Generated Media](${asset.assetUrl})`
    }
    if (asset.youtubeUrl) {
      updatedContent += `\n\n[Watch Video](${asset.youtubeUrl})`
    }

    await prisma.mediaPrompt.update({
      where: { id: asset.promptId },
      data: { status: 'EMBEDDED' },
    })
  }

  await prisma.post.update({
    where: { id: state.postId },
    data: { content: updatedContent },
  })

  return { progress: 100 }
}

const workflow = new StateGraph(MediaState)
  .addNode('analyzer', analyzerNode)
  .addNode('freepik', freepikNode)
  .addNode('youtubeUpload', youtubeUploadNode)
  .addNode('assembler', assemblerNode)
  .addEdge(START, 'analyzer')
  .addEdge('analyzer', 'freepik')
  .addEdge('freepik', 'youtubeUpload')
  .addEdge('youtubeUpload', 'assembler')
  .addEdge('assembler', END)

export const mediaGraph = workflow.compile()

export async function runMediaGeneration(postId: string): Promise<void> {
  const post = await prisma.post.findUniqueOrThrow({ where: { id: postId } })

  await mediaGraph.invoke({
    postId,
    postContent: post.content || '',
    mediaPrompts: [],
    generatedAssets: [],
    progress: 0,
  })
}
