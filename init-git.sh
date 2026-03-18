#!/bin/bash
set -e

echo "Initializing Content Engine repository..."

git init
git add -A
git commit -m "feat: initial Content Engine scaffolding

- Next.js 15 App Router with TypeScript + Tailwind
- Prisma schema with pgvector support
- BullMQ workers for background processing
- LangGraph content generation workflow
- AG Grid data tables for Keywords, Titles, Media, Lead Magnets
- RAG document ingestion script
- Dashboard layout with shadcn/ui sidebar"

git branch -M main
git remote add origin https://github.com/bramburn/content-engine.git
git push -u origin main

echo "Done! Repository pushed to github.com/bramburn/content-engine"
