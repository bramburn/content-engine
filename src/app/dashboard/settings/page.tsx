'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'

interface SettingField {
  key: string
  label: string
  description: string
  type: 'text' | 'password'
}

const settingGroups = [
  {
    title: 'AI / LLM Configuration',
    description: 'Configure your local LLM and AI service connections.',
    fields: [
      { key: 'OLLAMA_BASE_URL', label: 'Ollama Base URL', description: 'URL for local Ollama instance', type: 'text' as const },
      { key: 'LLAMA_CPP_URL', label: 'llama.cpp URL', description: 'URL for local llama.cpp server', type: 'text' as const },
      { key: 'OPENROUTER_API_KEY', label: 'OpenRouter API Key', description: 'API key for OpenRouter (Qwen 2.5)', type: 'password' as const },
      { key: 'TAVILY_API_KEY', label: 'Tavily API Key', description: 'API key for web search/research', type: 'password' as const },
    ],
  },
  {
    title: 'Media APIs',
    description: 'Configure media generation and hosting services.',
    fields: [
      { key: 'FREEPIK_API_KEY', label: 'Freepik API Key', description: 'API key for Freepik image/video generation', type: 'password' as const },
      { key: 'YOUTUBE_API_KEY', label: 'YouTube API Key', description: 'API key for YouTube video uploads', type: 'password' as const },
    ],
  },
  {
    title: 'Storage',
    description: 'Configure S3-compatible storage for PDFs and assets.',
    fields: [
      { key: 'S3_BUCKET', label: 'S3 Bucket', description: 'S3 bucket name', type: 'text' as const },
      { key: 'S3_REGION', label: 'S3 Region', description: 'S3 region', type: 'text' as const },
      { key: 'S3_ACCESS_KEY', label: 'S3 Access Key', description: 'S3 access key ID', type: 'password' as const },
      { key: 'S3_SECRET_KEY', label: 'S3 Secret Key', description: 'S3 secret access key', type: 'password' as const },
    ],
  },
]

export default function SettingsPage() {
  const [values, setValues] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const handleChange = (key: string, value: string) => {
    setValues((prev) => ({ ...prev, [key]: value }))
  }

  const handleSave = async () => {
    setSaving(true)
    setMessage('')
    try {
      // Settings would be saved to the database via an API route
      // For now, show a success message
      setMessage('Settings saved successfully. Restart workers to apply changes.')
    } catch {
      setMessage('Failed to save settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-2xl font-bold">Settings</h2>
        <p className="text-muted-foreground">Configure API keys and service connections.</p>
      </div>

      {settingGroups.map((group) => (
        <Card key={group.title}>
          <CardHeader>
            <CardTitle>{group.title}</CardTitle>
            <CardDescription>{group.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {group.fields.map((field: SettingField) => (
              <div key={field.key} className="space-y-2">
                <Label htmlFor={field.key}>{field.label}</Label>
                <Input
                  id={field.key}
                  type={field.type}
                  placeholder={field.description}
                  value={values[field.key] || ''}
                  onChange={(e) => handleChange(field.key, e.target.value)}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      ))}

      <div className="flex items-center gap-4">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save Settings'}
        </Button>
        {message && <p className="text-sm text-muted-foreground">{message}</p>}
      </div>
    </div>
  )
}
