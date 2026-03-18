import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FileText, Image, Key, Magnet } from 'lucide-react'
import Link from 'next/link'

const sections = [
  {
    title: 'Keywords',
    description: 'Upload CSV keywords, run RAG filtering, and queue for content generation.',
    href: '/dashboard/keywords',
    icon: Key,
  },
  {
    title: 'Titles / Posts',
    description: 'View generated articles, trigger content generation, and preview markdown.',
    href: '/dashboard/titles',
    icon: FileText,
  },
  {
    title: 'Media Prompts',
    description: 'Manage AI-generated media prompts for images and videos.',
    href: '/dashboard/media',
    icon: Image,
  },
  {
    title: 'Lead Magnets',
    description: 'Create and manage lead magnets: checklists, presentations, books, and guides.',
    href: '/dashboard/lead-magnets',
    icon: Magnet,
  },
]

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Dashboard</h2>
        <p className="text-muted-foreground">
          Multi-agent AI content generation system for bulk creating long-form articles.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sections.map((section) => (
          <Link key={section.href} href={section.href}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <section.icon className="h-5 w-5 text-muted-foreground" />
                  <CardTitle className="text-lg">{section.title}</CardTitle>
                </div>
                <CardDescription>{section.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <span className="text-sm text-primary hover:underline">Open &rarr;</span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
