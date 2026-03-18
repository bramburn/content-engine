import { StateGraph, Annotation, END, START } from '@langchain/langgraph'
import { prisma } from '../db'

const LeadMagnetState = Annotation.Root({
  leadMagnetId: Annotation<string>,
  topic: Annotation<string>,
  formatType: Annotation<string>,
  postContent: Annotation<string>({ reducer: (_, y) => y, default: () => '' }),
  markdownContent: Annotation<string>({ reducer: (_, y) => y, default: () => '' }),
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

async function generateMarkdownNode(state: typeof LeadMagnetState.State) {
  const formatInstructions: Record<string, string> = {
    CHECKLIST: 'Create a comprehensive checklist with checkboxes (- [ ]) organized into logical categories. Include 20-30 actionable items.',
    PRESENTATION: 'Create a slide deck using --- as slide separators. Each slide should have a title (##) and 3-5 bullet points. Create 12-15 slides.',
    BOOK: 'Create a short ebook with chapters (##), sections (###), and detailed content. Include an introduction, 5-7 chapters, and a conclusion.',
    GUIDE: 'Create a step-by-step guide with numbered sections, tips, warnings, and best practices. Include 8-12 major steps.',
  }

  const prompt = `Create a lead magnet about: "${state.topic}"

Format: ${state.formatType}
${formatInstructions[state.formatType] || formatInstructions['GUIDE']}

${state.postContent ? `Reference content:\n${state.postContent.substring(0, 3000)}` : ''}

Requirements:
- Use clean markdown formatting optimized for Gamma.ai import
- Use --- as page/slide breaks
- Include a compelling title on the first page
- Add visual cues with emoji where appropriate
- Make content actionable and valuable

Generate the complete markdown now:`

  const markdownContent = await callLLM(
    prompt,
    'You are an expert content creator specializing in lead magnets. Create high-value, visually appealing content in markdown.'
  )

  return { markdownContent, progress: 80 }
}

async function saveNode(state: typeof LeadMagnetState.State) {
  await prisma.leadMagnet.update({
    where: { id: state.leadMagnetId },
    data: {
      markdownContent: state.markdownContent,
      status: 'MD_GENERATED',
    },
  })

  return { progress: 100 }
}

const workflow = new StateGraph(LeadMagnetState)
  .addNode('generateMarkdown', generateMarkdownNode)
  .addNode('save', saveNode)
  .addEdge(START, 'generateMarkdown')
  .addEdge('generateMarkdown', 'save')
  .addEdge('save', END)

export const leadMagnetGraph = workflow.compile()

export async function runLeadMagnetGeneration(leadMagnetId: string): Promise<void> {
  const leadMagnet = await prisma.leadMagnet.findUniqueOrThrow({
    where: { id: leadMagnetId },
    include: { post: true },
  })

  await leadMagnetGraph.invoke({
    leadMagnetId,
    topic: leadMagnet.topic,
    formatType: leadMagnet.formatType,
    postContent: leadMagnet.post?.content || '',
    markdownContent: '',
    progress: 0,
  })
}
