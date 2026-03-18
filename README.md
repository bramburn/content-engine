# Content Engine

Multi-agent AI content generation system for bulk creating 10,000-20,000+ token long-form articles.

## Tech Stack

- **Frontend/Backend**: Next.js 15 (App Router), TypeScript, Tailwind CSS
- **UI**: shadcn/ui + AG Grid (community edition)
- **Database**: PostgreSQL + Prisma (with pgvector for RAG)
- **Background Jobs**: BullMQ + Redis
- **AI/Orchestration**: LangGraph.js, MCP SDK
- **LLMs**: Ollama (nomic-embed-text for embeddings), Qwen 2.5 via llama.cpp/OpenRouter

## Features

- **CSV keyword upload** with RAG-based duplicate filtering
- **Multi-pass content generation**: outline → research → writing → editor review
- **Media generation**: AI image/video prompts via Freepik + YouTube hosting
- **Lead magnets**: Markdown generation optimized for Gamma.ai import
- **30-day auto-refresh**: Keeps published content up to date
- **4 AG Grid dashboards**: Keywords, Titles, Media Prompts, Lead Magnets

## Prerequisites

- Node.js 20+
- PostgreSQL with pgvector extension
- Redis
- Ollama (for local embeddings)
- llama.cpp or OpenRouter API key (for Qwen 2.5)

## Setup

1. Clone and install dependencies:

```bash
git clone https://github.com/bramburn/content-engine.git
cd content-engine
npm install
```

2. Copy the environment file and configure:

```bash
cp .env.example .env
# Edit .env with your database URL, Redis URL, and API keys
```

3. Set up the database:

```bash
npx prisma db push
```

4. (Optional) Ingest brand documents for RAG:

```bash
# Place .md files in the Docs/ folder, then:
npx tsx scripts/ingest-docs.ts
```

5. Start the development server:

```bash
npm run dev
```

6. Start background workers (in a separate terminal):

```bash
npx tsx src/workers/start-workers.ts
```

7. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
content-engine/
├── prisma/schema.prisma          # Database schema with pgvector
├── scripts/ingest-docs.ts        # RAG document ingestion
├── Docs/                         # Brand docs for RAG embeddings
├── src/
│   ├── app/
│   │   ├── api/                  # REST API routes
│   │   └── dashboard/            # Dashboard pages
│   ├── components/
│   │   ├── ui/                   # shadcn/ui components
│   │   ├── grids/                # AG Grid components
│   │   ├── dashboard/            # Sidebar, nav
│   │   └── shared/               # CSV upload, markdown preview
│   ├── lib/
│   │   ├── db.ts                 # Prisma client singleton
│   │   ├── queue.ts              # BullMQ queue definitions
│   │   └── ai/                   # LangGraph workflows
│   └── workers/                  # BullMQ worker processes
└── .env.example                  # Environment variables template
```

## Workflows

1. **Workflow A (Content Generation)**: Outline → Research → Multi-pass Writing → Editor Review
2. **Workflow B (Media Generation)**: Content Analysis → Freepik API → YouTube Upload → Assembly
3. **Workflow C (Lead Magnet)**: Topic → Markdown Generation (optimized for Gamma.ai)
4. **Workflow D (30-Day Refresh)**: Stale content detection → Research → Splice updates

## License

MIT
