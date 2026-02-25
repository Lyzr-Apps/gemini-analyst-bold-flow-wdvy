'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ResizablePanelGroup, ResizablePanel, ResizableHandle } from '@/components/ui/resizable'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  VscCode, VscDatabase, VscGraph, VscFile, VscPlay, VscCopy,
  VscChevronRight, VscSend, VscCheck,
  VscWarning, VscInfo, VscCloudUpload, VscTerminal, VscTable, VscExport
} from 'react-icons/vsc'
import { FiUpload, FiDownload } from 'react-icons/fi'
import { BiData, BiNetworkChart } from 'react-icons/bi'
import { HiOutlineSparkles } from 'react-icons/hi2'
import { TbBrandPython } from 'react-icons/tb'

// ── Constants ──────────────────────────────────────────────────────────────────

const MANAGER_AGENT_ID = '699ec88de3d7ae747747a479'
const LINEAGE_AGENT_ID = '699ec89fafef20336d8bcafe'

// ── Types ──────────────────────────────────────────────────────────────────────

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  code?: string
  language?: string
  suggestions?: any[]
  qualityNote?: string
  nextSteps?: string
  timestamp: Date
}

interface UploadedFileInfo {
  name: string
  size: number
  type: string
}

interface DbConnectionInfo {
  dbType: string
  host: string
  port: string
  database: string
  username: string
  password: string
}

interface LineageData {
  mermaidDiagram: string
  auditEntries: any[]
  summary: string
  dataFlowDescription: string
}

interface SchemaMetadata {
  filename: string
  fileType: string
  fileSize: number
  uploadedAt: string
  note: string
}

// ── Sample Data ────────────────────────────────────────────────────────────────

const SAMPLE_MESSAGES: ChatMessage[] = [
  {
    id: 'sample-1',
    role: 'user',
    content: 'Calculate the average revenue by product category and show month-over-month growth.',
    timestamp: new Date('2025-02-25T10:30:00')
  },
  {
    id: 'sample-2',
    role: 'assistant',
    content: 'Here is a Python script that calculates average revenue by product category with month-over-month growth analysis. The code groups the data by category and month, computes averages, and calculates percentage growth between consecutive months.',
    code: `import pandas as pd

df = pd.read_csv('sales_data.csv')
df['date'] = pd.to_datetime(df['date'])
df['month'] = df['date'].dt.to_period('M')

# Average revenue by category per month
monthly_avg = df.groupby(['category', 'month'])['revenue'].mean().reset_index()
monthly_avg = monthly_avg.sort_values(['category', 'month'])

# Month-over-month growth
monthly_avg['growth'] = monthly_avg.groupby('category')['revenue'].pct_change() * 100
monthly_avg['growth'] = monthly_avg['growth'].round(2)

print(monthly_avg.to_string(index=False))`,
    language: 'python',
    suggestions: [
      { title: 'Add visualization', description: 'Create a bar chart showing revenue trends by category' },
      { title: 'Filter outliers', description: 'Remove anomalous data points before calculating averages' },
      { title: 'Export to Excel', description: 'Save results with formatting to an Excel workbook' }
    ],
    qualityNote: 'Revenue column has 2.1% null values that were excluded from calculations.',
    nextSteps: 'Consider adding a visualization layer or pivoting the results for a dashboard view.',
    timestamp: new Date('2025-02-25T10:30:15')
  },
  {
    id: 'sample-3',
    role: 'user',
    content: 'Now write SQL to find the top 10 customers by total spending.',
    timestamp: new Date('2025-02-25T10:32:00')
  },
  {
    id: 'sample-4',
    role: 'assistant',
    content: 'Here is the SQL query to identify the top 10 customers ranked by their total spending across all orders.',
    code: `SELECT
    c.customer_id,
    c.customer_name,
    c.email,
    SUM(o.total_amount) AS total_spending,
    COUNT(o.order_id) AS order_count,
    AVG(o.total_amount) AS avg_order_value
FROM customers c
JOIN orders o ON c.customer_id = o.customer_id
WHERE o.status = 'completed'
GROUP BY c.customer_id, c.customer_name, c.email
ORDER BY total_spending DESC
LIMIT 10;`,
    language: 'sql',
    suggestions: [
      { title: 'Add date range', description: 'Filter by specific time period for seasonal analysis' },
      { title: 'Customer segments', description: 'Classify customers into spending tiers' }
    ],
    qualityNote: 'Query filters only completed orders. Pending/cancelled orders are excluded.',
    nextSteps: 'Join with product data to see which products top customers prefer.',
    timestamp: new Date('2025-02-25T10:32:20')
  }
]

const SAMPLE_LINEAGE_DATA: LineageData = {
  mermaidDiagram: `graph TD
    A[sales_data.csv] -->|Load| B[pandas DataFrame]
    B -->|Parse Dates| C[Date Column Processed]
    C -->|GroupBy category, month| D[Monthly Aggregation]
    D -->|Calculate Mean| E[Average Revenue]
    E -->|pct_change| F[MoM Growth Rates]
    F -->|Format Output| G[Final Results]

    H[customers table] -->|JOIN| I[Combined Dataset]
    I2[orders table] -->|JOIN| I
    I -->|WHERE completed| J[Filtered Orders]
    J -->|GROUP BY customer| K[Customer Totals]
    K -->|ORDER BY spending| L[Top 10 Ranking]`,
  auditEntries: [
    { timestamp: '2025-02-25T10:30:15Z', action: 'Code Generation', instruction: 'Calculate average revenue by category with MoM growth', codeType: 'Python', status: 'Success' },
    { timestamp: '2025-02-25T10:32:20Z', action: 'Code Generation', instruction: 'Find top 10 customers by total spending', codeType: 'SQL', status: 'Success' },
    { timestamp: '2025-02-25T10:35:00Z', action: 'Data Quality Check', instruction: 'Automated null value analysis', codeType: 'N/A', status: 'Warning' }
  ],
  summary: 'Session involved 2 code generation tasks: one Python transformation for revenue analysis and one SQL query for customer ranking. Data quality checks identified minor null values in the revenue column. All transformations completed successfully.',
  dataFlowDescription: 'Data flows from raw CSV input through pandas processing for aggregation and growth calculation. A parallel SQL path joins customer and order tables to produce a ranked customer list. Both paths produce analytical outputs suitable for dashboard integration.'
}

const SAMPLE_SCHEMA = [
  { column: 'order_id', type: 'INTEGER', sample: '10042', quality: 'good' },
  { column: 'customer_name', type: 'VARCHAR', sample: 'Jane Smith', quality: 'good' },
  { column: 'email', type: 'VARCHAR', sample: 'jane@example.com', quality: 'good' },
  { column: 'category', type: 'VARCHAR', sample: 'Electronics', quality: 'good' },
  { column: 'revenue', type: 'FLOAT', sample: '249.99', quality: 'warning' },
  { column: 'date', type: 'DATE', sample: '2025-01-15', quality: 'good' },
  { column: 'status', type: 'VARCHAR', sample: 'completed', quality: 'good' },
  { column: 'quantity', type: 'INTEGER', sample: '3', quality: 'good' }
]

const SAMPLE_SESSIONS = [
  { name: 'Sales Q4 Analysis', date: '2025-02-24', source: 'sales_q4.csv', status: 'completed' },
  { name: 'Customer Segmentation', date: '2025-02-23', source: 'PostgreSQL', status: 'completed' },
  { name: 'Inventory Report', date: '2025-02-22', source: 'inventory.xlsx', status: 'in-progress' }
]

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// ── ErrorBoundary ──────────────────────────────────────────────────────────────

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ── Code Block Component ───────────────────────────────────────────────────────

function CodeBlock({ code, language, compact }: { code: string; language?: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(code).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const highlightLine = (line: string): React.ReactNode => {
    const lang = language?.toLowerCase() || 'python'
    if (lang === 'sql') {
      const keywords = /\b(SELECT|FROM|WHERE|JOIN|ON|GROUP|BY|ORDER|LIMIT|AS|AND|OR|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|INTO|VALUES|SET|DISTINCT|COUNT|SUM|AVG|MIN|MAX|HAVING|UNION|ALL|IN|NOT|NULL|IS|LIKE|BETWEEN|EXISTS|CASE|WHEN|THEN|ELSE|END|LEFT|RIGHT|INNER|OUTER|DESC|ASC|WITH)\b/gi
      const strings = /('[^']*')/g
      const comments = /(--.*$)/gm
      const numbers = /\b(\d+\.?\d*)\b/g

      let result = line
      const tokens: { start: number; end: number; className: string; text: string }[] = []

      let match
      while ((match = comments.exec(result)) !== null) {
        tokens.push({ start: match.index, end: match.index + match[0].length, className: 'text-muted-foreground italic', text: match[0] })
      }
      while ((match = strings.exec(result)) !== null) {
        tokens.push({ start: match.index, end: match.index + match[0].length, className: 'text-[hsl(52,100%,62%)]', text: match[0] })
      }
      while ((match = keywords.exec(result)) !== null) {
        if (!tokens.some(t => match!.index >= t.start && match!.index < t.end)) {
          tokens.push({ start: match.index, end: match.index + match[0].length, className: 'text-[hsl(338,95%,55%)] font-semibold', text: match[0] })
        }
      }
      while ((match = numbers.exec(result)) !== null) {
        if (!tokens.some(t => match!.index >= t.start && match!.index < t.end)) {
          tokens.push({ start: match.index, end: match.index + match[0].length, className: 'text-[hsl(261,100%,75%)]', text: match[0] })
        }
      }

      if (tokens.length === 0) return line
      tokens.sort((a, b) => a.start - b.start)

      const parts: React.ReactNode[] = []
      let lastEnd = 0
      tokens.forEach((token, i) => {
        if (token.start > lastEnd) parts.push(result.slice(lastEnd, token.start))
        parts.push(<span key={i} className={token.className}>{token.text}</span>)
        lastEnd = token.end
      })
      if (lastEnd < result.length) parts.push(result.slice(lastEnd))
      return <>{parts}</>
    }

    // Python highlighting
    const pyKeywords = /\b(import|from|def|class|return|if|elif|else|for|while|in|not|and|or|try|except|finally|with|as|is|True|False|None|print|lambda|yield|raise|pass|break|continue|global|nonlocal|assert|del)\b/g
    const pyStrings = /('[^']*'|"[^"]*")/g
    const pyComments = /(#.*$)/gm
    const pyNumbers = /\b(\d+\.?\d*)\b/g
    const pyFunctions = /\b(\w+)(?=\()/g

    let result = line
    const tokens: { start: number; end: number; className: string; text: string }[] = []

    let match
    while ((match = pyComments.exec(result)) !== null) {
      tokens.push({ start: match.index, end: match.index + match[0].length, className: 'text-muted-foreground italic', text: match[0] })
    }
    while ((match = pyStrings.exec(result)) !== null) {
      if (!tokens.some(t => match!.index >= t.start && match!.index < t.end)) {
        tokens.push({ start: match.index, end: match.index + match[0].length, className: 'text-[hsl(52,100%,62%)]', text: match[0] })
      }
    }
    while ((match = pyKeywords.exec(result)) !== null) {
      if (!tokens.some(t => match!.index >= t.start && match!.index < t.end)) {
        tokens.push({ start: match.index, end: match.index + match[0].length, className: 'text-[hsl(338,95%,55%)]', text: match[0] })
      }
    }
    while ((match = pyFunctions.exec(result)) !== null) {
      if (!tokens.some(t => match!.index >= t.start && match!.index < t.end)) {
        tokens.push({ start: match.index, end: match.index + match[0].length, className: 'text-[hsl(80,80%,50%)]', text: match[0] })
      }
    }
    while ((match = pyNumbers.exec(result)) !== null) {
      if (!tokens.some(t => match!.index >= t.start && match!.index < t.end)) {
        tokens.push({ start: match.index, end: match.index + match[0].length, className: 'text-[hsl(261,100%,75%)]', text: match[0] })
      }
    }

    if (tokens.length === 0) return line
    tokens.sort((a, b) => a.start - b.start)

    const parts: React.ReactNode[] = []
    let lastEnd = 0
    tokens.forEach((token, i) => {
      if (token.start > lastEnd) parts.push(result.slice(lastEnd, token.start))
      parts.push(<span key={i} className={token.className}>{token.text}</span>)
      lastEnd = token.end
    })
    if (lastEnd < result.length) parts.push(result.slice(lastEnd))
    return <>{parts}</>
  }

  return (
    <div className="relative border border-border bg-background">
      <div className="flex items-center justify-between px-3 py-1.5 bg-secondary border-b border-border">
        <div className="flex items-center gap-2">
          {(language?.toLowerCase() === 'python') ? (
            <TbBrandPython className="w-3.5 h-3.5 text-[hsl(80,80%,50%)]" />
          ) : (
            <VscDatabase className="w-3.5 h-3.5 text-[hsl(190,81%,67%)]" />
          )}
          <span className="text-xs font-mono text-muted-foreground uppercase">{language || 'code'}</span>
        </div>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          {copied ? <VscCheck className="w-3.5 h-3.5 text-[hsl(80,80%,50%)]" /> : <VscCopy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className={`overflow-x-auto font-mono text-xs leading-relaxed ${compact ? 'p-2' : 'p-3'}`}>
        {code.split('\n').map((line, i) => (
          <div key={i} className="flex">
            <span className="select-none text-muted-foreground w-8 text-right pr-3 shrink-0">{i + 1}</span>
            <span>{highlightLine(line)}</span>
          </div>
        ))}
      </pre>
    </div>
  )
}

// ── Typing Indicator ───────────────────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex items-center gap-1 px-3 py-2">
      <div className="w-1.5 h-1.5 bg-[hsl(80,80%,50%)] animate-bounce" style={{ animationDelay: '0ms' }} />
      <div className="w-1.5 h-1.5 bg-[hsl(80,80%,50%)] animate-bounce" style={{ animationDelay: '150ms' }} />
      <div className="w-1.5 h-1.5 bg-[hsl(80,80%,50%)] animate-bounce" style={{ animationDelay: '300ms' }} />
    </div>
  )
}

// ── Sidebar ────────────────────────────────────────────────────────────────────

function Sidebar({
  activeScreen,
  setActiveScreen
}: {
  activeScreen: string
  setActiveScreen: (s: 'dashboard' | 'workspace' | 'lineage') => void
}) {
  const navItems = [
    { id: 'dashboard' as const, icon: VscCloudUpload, label: 'Dashboard' },
    { id: 'workspace' as const, icon: VscTerminal, label: 'Workspace' },
    { id: 'lineage' as const, icon: BiNetworkChart, label: 'Lineage' }
  ]

  return (
    <TooltipProvider delayDuration={200}>
      <div className="w-[60px] h-screen bg-[hsl(70,8%,13%)] border-r border-border flex flex-col items-center py-4 shrink-0">
        <div className="w-9 h-9 bg-[hsl(80,80%,50%)] flex items-center justify-center mb-6">
          <BiData className="w-5 h-5 text-[hsl(70,10%,8%)]" />
        </div>
        <div className="flex flex-col gap-1 flex-1">
          {navItems.map((item) => (
            <Tooltip key={item.id}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => setActiveScreen(item.id)}
                  className={`w-10 h-10 flex items-center justify-center transition-colors ${activeScreen === item.id ? 'bg-[hsl(70,8%,20%)] text-[hsl(80,80%,50%)]' : 'text-muted-foreground hover:text-foreground hover:bg-secondary'}`}
                >
                  <item.icon className="w-5 h-5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="right" className="bg-popover text-popover-foreground border-border">
                {item.label}
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
        <div className="flex flex-col gap-1 items-center">
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="w-10 h-10 flex items-center justify-center">
                <VscInfo className="w-4 h-4 text-muted-foreground" />
              </div>
            </TooltipTrigger>
            <TooltipContent side="right" className="bg-popover text-popover-foreground border-border max-w-[200px]">
              <p className="text-xs font-semibold mb-1">DataForge AI</p>
              <p className="text-xs text-muted-foreground">Powered by 2 agents</p>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </TooltipProvider>
  )
}

// ── Dashboard Screen ───────────────────────────────────────────────────────────

function DashboardScreen({
  uploadedFile,
  isUploading,
  uploadError,
  uploadStatus,
  onFileUpload,
  setShowDbModal,
  setActiveScreen,
  showSampleData
}: {
  uploadedFile: UploadedFileInfo | null
  isUploading: boolean
  uploadError: string
  uploadStatus: string
  onFileUpload: (files: FileList | null) => void
  setShowDbModal: (v: boolean) => void
  setActiveScreen: (s: 'dashboard' | 'workspace' | 'lineage') => void
  showSampleData: boolean
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    onFileUpload(e.dataTransfer.files)
  }

  const quickStarts = [
    { title: 'Aggregate & Summarize', desc: 'Group data and compute statistics', prompt: 'Calculate summary statistics grouped by category' },
    { title: 'Data Cleaning', desc: 'Handle nulls, duplicates, outliers', prompt: 'Clean the dataset by removing duplicates and handling null values' },
    { title: 'Join & Merge', desc: 'Combine multiple data sources', prompt: 'Write a SQL join query to combine customer and order tables' },
    { title: 'Time Series Analysis', desc: 'Trend detection and forecasting', prompt: 'Analyze the time series data for seasonal patterns and trends' }
  ]

  const sessions = showSampleData ? SAMPLE_SESSIONS : []

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">DataForge AI</h1>
          <p className="text-sm text-muted-foreground mt-1">Transform, analyze, and audit your data with AI-powered code generation.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* File Upload */}
          <Card className="border-border bg-card">
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <FiUpload className="w-4 h-4 text-[hsl(80,80%,50%)]" />
                Upload Data File
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div
                onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${dragOver ? 'border-[hsl(80,80%,50%)] bg-[hsl(80,80%,50%)]/5' : 'border-border hover:border-muted-foreground'}`}
              >
                <VscCloudUpload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Drag & drop or <span className="text-[hsl(80,80%,50%)] underline">browse</span>
                </p>
                <p className="text-xs text-muted-foreground mt-1">CSV, Excel, JSON</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.xlsx,.xls,.json"
                  className="hidden"
                  onChange={(e) => onFileUpload(e.target.files)}
                />
              </div>
              {isUploading && (
                <div className="mt-2 flex items-center gap-2 text-xs text-[hsl(80,80%,50%)]">
                  <div className="w-3 h-3 border border-[hsl(80,80%,50%)] border-t-transparent animate-spin" />
                  Uploading...
                </div>
              )}
              {uploadError && (
                <div className="mt-2 flex items-center gap-2 text-xs text-destructive">
                  <VscWarning className="w-3.5 h-3.5 shrink-0" />
                  {uploadError}
                </div>
              )}
              {uploadStatus && !uploadError && (
                <div className="mt-2 flex items-center gap-2 text-xs text-[hsl(80,80%,50%)]">
                  <VscCheck className="w-3.5 h-3.5 shrink-0" />
                  {uploadStatus}
                </div>
              )}
              {uploadedFile && (
                <div className="mt-2 p-2 bg-secondary border border-border flex items-center gap-2">
                  <VscFile className="w-4 h-4 text-[hsl(80,80%,50%)]" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate">{uploadedFile.name}</p>
                    <p className="text-xs text-muted-foreground">{formatFileSize(uploadedFile.size)}</p>
                  </div>
                  <Badge variant="outline" className="text-[10px] shrink-0">{uploadedFile.type}</Badge>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Database Connection */}
          <Card className="border-border bg-card">
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <VscDatabase className="w-4 h-4 text-[hsl(190,81%,67%)]" />
                Connect Database
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <p className="text-xs text-muted-foreground mb-3">Connect to a live database for real-time analysis.</p>
              <Button
                onClick={() => setShowDbModal(true)}
                variant="outline"
                className="w-full border-border text-foreground hover:bg-secondary"
              >
                <VscDatabase className="w-4 h-4 mr-2" />
                Configure Connection
              </Button>
              <div className="mt-3 space-y-1">
                <p className="text-xs text-muted-foreground">Supported databases:</p>
                <div className="flex gap-2">
                  <Badge variant="secondary" className="text-[10px]">PostgreSQL</Badge>
                  <Badge variant="secondary" className="text-[10px]">MySQL</Badge>
                  <Badge variant="secondary" className="text-[10px]">SQLite</Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Start Suggestions */}
        <Card className="border-border bg-card">
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <HiOutlineSparkles className="w-4 h-4 text-[hsl(52,100%,62%)]" />
              Quick Start
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {quickStarts.map((qs, i) => (
                <button
                  key={i}
                  onClick={() => setActiveScreen('workspace')}
                  className="p-3 border border-border bg-secondary text-left hover:bg-muted transition-colors group"
                >
                  <p className="text-xs font-medium group-hover:text-[hsl(80,80%,50%)] transition-colors">{qs.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{qs.desc}</p>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Recent Sessions */}
        {sessions.length > 0 && (
          <Card className="border-border bg-card">
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-medium">Recent Sessions</CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <div className="space-y-2">
                {sessions.map((session, i) => (
                  <div key={i} className="flex items-center justify-between p-2 border border-border bg-secondary">
                    <div className="flex items-center gap-3">
                      <VscFile className="w-4 h-4 text-muted-foreground" />
                      <div>
                        <p className="text-xs font-medium">{session.name}</p>
                        <p className="text-xs text-muted-foreground">{session.source}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">{session.date}</span>
                      <Badge variant={session.status === 'completed' ? 'default' : 'secondary'} className="text-[10px]">
                        {session.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Agent Status */}
        <Card className="border-border bg-card">
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground">Agents</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            <div className="flex gap-4">
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-[hsl(80,80%,50%)]" />
                <span className="text-xs text-muted-foreground">Data Operations Coordinator</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-[hsl(80,80%,50%)]" />
                <span className="text-xs text-muted-foreground">Lineage & Audit Agent</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ── Workspace Screen ───────────────────────────────────────────────────────────

function WorkspaceScreen({
  messages,
  inputMessage,
  setInputMessage,
  isProcessing,
  handleSendMessage,
  currentCode,
  codeLanguage,
  codeExplanation,
  suggestions,
  uploadedFile,
  schemaMetadata,
  showSampleData,
  activeAgentId,
  handleExport
}: {
  messages: ChatMessage[]
  inputMessage: string
  setInputMessage: (v: string) => void
  isProcessing: boolean
  handleSendMessage: () => void
  currentCode: string
  codeLanguage: string
  codeExplanation: string
  suggestions: any[]
  uploadedFile: UploadedFileInfo | null
  schemaMetadata: SchemaMetadata | null
  showSampleData: boolean
  activeAgentId: string | null
  handleExport: (format: 'csv' | 'excel' | 'json') => void
}) {
  const chatEndRef = useRef<HTMLDivElement>(null)
  const displayMessages = showSampleData && messages.length === 0 ? SAMPLE_MESSAGES : messages
  const displayCode = showSampleData && !currentCode ? SAMPLE_MESSAGES[1]?.code || '' : currentCode
  const displayLanguage = showSampleData && !currentCode ? 'python' : codeLanguage
  const displayExplanation = showSampleData && !codeExplanation ? (SAMPLE_MESSAGES[1]?.content || '') : codeExplanation
  const displaySuggestions = showSampleData && suggestions.length === 0 ? (SAMPLE_MESSAGES[1]?.suggestions || []) : suggestions
  const schemaData = showSampleData ? SAMPLE_SCHEMA : []

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [displayMessages.length])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  return (
    <div className="flex-1 h-screen overflow-hidden">
      <ResizablePanelGroup direction="horizontal" className="h-full">
        {/* Chat Panel */}
        <ResizablePanel defaultSize={40} minSize={30} maxSize={60}>
          <div className="h-full flex flex-col border-r border-border">
            <div className="px-4 py-2.5 border-b border-border flex items-center justify-between bg-card">
              <div className="flex items-center gap-2">
                <VscTerminal className="w-4 h-4 text-[hsl(80,80%,50%)]" />
                <span className="text-sm font-medium">Chat</span>
              </div>
              {activeAgentId && (
                <div className="flex items-center gap-1.5">
                  <div className="w-1.5 h-1.5 bg-[hsl(80,80%,50%)] animate-pulse" />
                  <span className="text-[10px] text-muted-foreground">Processing</span>
                </div>
              )}
            </div>

            <ScrollArea className="flex-1 p-3">
              <div className="space-y-3">
                {displayMessages.length === 0 && (
                  <div className="text-center py-12">
                    <HiOutlineSparkles className="w-8 h-8 mx-auto mb-3 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Start by describing your data transformation.</p>
                    <p className="text-xs text-muted-foreground mt-1">e.g. &quot;Calculate average revenue by category&quot;</p>
                  </div>
                )}
                {displayMessages.map((msg) => (
                  <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[90%] ${msg.role === 'user' ? 'bg-secondary border border-border' : 'bg-card border border-border'} p-3`}>
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className={`text-[10px] font-medium ${msg.role === 'user' ? 'text-[hsl(190,81%,67%)]' : 'text-[hsl(80,80%,50%)]'}`}>
                          {msg.role === 'user' ? 'You' : 'DataForge AI'}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {msg.timestamp instanceof Date ? msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                        </span>
                      </div>
                      <div className="text-sm">{renderMarkdown(msg.content)}</div>
                      {msg.code && (
                        <div className="mt-2">
                          <CodeBlock code={msg.code} language={msg.language} compact />
                        </div>
                      )}
                      {Array.isArray(msg.suggestions) && msg.suggestions.length > 0 && (
                        <div className="mt-2 space-y-1">
                          <p className="text-[10px] text-muted-foreground font-medium">Suggestions:</p>
                          {msg.suggestions.map((s: any, si: number) => (
                            <div key={si} className="p-1.5 bg-secondary border border-border text-xs">
                              <span className="font-medium text-[hsl(80,80%,50%)]">{s?.title || 'Suggestion'}</span>
                              {s?.description && <span className="text-muted-foreground"> - {s.description}</span>}
                            </div>
                          ))}
                        </div>
                      )}
                      {msg.qualityNote && (
                        <div className="mt-2 flex items-start gap-1.5 text-xs">
                          <VscWarning className="w-3.5 h-3.5 text-[hsl(35,100%,50%)] shrink-0 mt-0.5" />
                          <span className="text-muted-foreground">{msg.qualityNote}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {isProcessing && (
                  <div className="flex justify-start">
                    <div className="bg-card border border-border p-3">
                      <span className="text-[10px] font-medium text-[hsl(80,80%,50%)]">DataForge AI</span>
                      <TypingIndicator />
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            </ScrollArea>

            <div className="p-3 border-t border-border bg-card">
              <div className="flex gap-2">
                <Input
                  placeholder="Describe your data transformation..."
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={isProcessing}
                  className="flex-1 bg-input border-border text-sm"
                />
                <Button
                  onClick={handleSendMessage}
                  disabled={isProcessing || !inputMessage.trim()}
                  size="icon"
                  className="bg-[hsl(80,80%,50%)] text-[hsl(70,10%,8%)] hover:bg-[hsl(80,80%,45%)] shrink-0"
                >
                  <VscSend className="w-4 h-4" />
                </Button>
              </div>
              {uploadedFile && (
                <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <VscFile className="w-3 h-3" />
                  <span className="truncate">{uploadedFile.name}</span>
                </div>
              )}
            </div>
          </div>
        </ResizablePanel>

        <ResizableHandle withHandle />

        {/* Tabbed Panel */}
        <ResizablePanel defaultSize={60} minSize={40}>
          <div className="h-full flex flex-col">
            <Tabs defaultValue="code" className="flex-1 flex flex-col">
              <div className="border-b border-border bg-card px-4">
                <TabsList className="bg-transparent h-10 gap-0 p-0">
                  <TabsTrigger value="schema" className="data-[state=active]:bg-secondary data-[state=active]:text-foreground text-muted-foreground px-3 h-8 text-xs">
                    <VscTable className="w-3.5 h-3.5 mr-1.5" />Schema
                  </TabsTrigger>
                  <TabsTrigger value="code" className="data-[state=active]:bg-secondary data-[state=active]:text-foreground text-muted-foreground px-3 h-8 text-xs">
                    <VscCode className="w-3.5 h-3.5 mr-1.5" />Code
                  </TabsTrigger>
                  <TabsTrigger value="results" className="data-[state=active]:bg-secondary data-[state=active]:text-foreground text-muted-foreground px-3 h-8 text-xs">
                    <VscPlay className="w-3.5 h-3.5 mr-1.5" />Results
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* Schema Tab */}
              <TabsContent value="schema" className="flex-1 overflow-y-auto p-4 mt-0">
                {uploadedFile && (
                  <Card className="border-border bg-card mb-4">
                    <CardContent className="p-3">
                      <div className="flex items-center gap-3">
                        <VscFile className="w-5 h-5 text-[hsl(80,80%,50%)]" />
                        <div>
                          <p className="text-sm font-medium">{uploadedFile.name}</p>
                          <p className="text-xs text-muted-foreground">{formatFileSize(uploadedFile.size)} | {uploadedFile.type.toUpperCase()}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
                {schemaData.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow className="border-border">
                        <TableHead className="text-xs">Column</TableHead>
                        <TableHead className="text-xs">Type</TableHead>
                        <TableHead className="text-xs">Sample</TableHead>
                        <TableHead className="text-xs">Quality</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {schemaData.map((col, i) => (
                        <TableRow key={i} className="border-border">
                          <TableCell className="text-xs font-mono">{col.column}</TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-[10px] font-mono">{col.type}</Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">{col.sample}</TableCell>
                          <TableCell>
                            {col.quality === 'good' ? (
                              <VscCheck className="w-3.5 h-3.5 text-[hsl(80,80%,50%)]" />
                            ) : (
                              <VscWarning className="w-3.5 h-3.5 text-[hsl(35,100%,50%)]" />
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="text-center py-12">
                    <VscTable className="w-8 h-8 mx-auto mb-3 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">Upload a file to preview schema.</p>
                    <p className="text-xs text-muted-foreground mt-1">Schema will be analyzed on first query.</p>
                  </div>
                )}
              </TabsContent>

              {/* Code Tab */}
              <TabsContent value="code" className="flex-1 overflow-y-auto p-4 mt-0">
                {displayCode ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge className="bg-[hsl(80,80%,50%)] text-[hsl(70,10%,8%)] text-[10px]">
                          {displayLanguage.toUpperCase()}
                        </Badge>
                        <span className="text-xs text-muted-foreground">Generated Code</span>
                      </div>
                      <div className="flex gap-1">
                        <Button variant="outline" size="sm" className="h-7 text-xs border-border" onClick={() => handleExport('json')}>
                          <VscExport className="w-3 h-3 mr-1" />Export
                        </Button>
                      </div>
                    </div>
                    <CodeBlock code={displayCode} language={displayLanguage} />
                    {displayExplanation && (
                      <Card className="border-border bg-card">
                        <CardHeader className="pb-1 pt-3 px-3">
                          <CardTitle className="text-xs font-medium text-muted-foreground">Explanation</CardTitle>
                        </CardHeader>
                        <CardContent className="px-3 pb-3">
                          {renderMarkdown(displayExplanation)}
                        </CardContent>
                      </Card>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <VscCode className="w-8 h-8 mx-auto mb-3 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">No code generated yet.</p>
                    <p className="text-xs text-muted-foreground mt-1">Send a message to generate code.</p>
                  </div>
                )}
              </TabsContent>

              {/* Results Tab */}
              <TabsContent value="results" className="flex-1 overflow-y-auto p-4 mt-0">
                <div className="space-y-4">
                  {displayExplanation ? (
                    <>
                      <Card className="border-border bg-card">
                        <CardHeader className="pb-1 pt-3 px-3">
                          <CardTitle className="text-xs font-medium flex items-center gap-2">
                            <VscPlay className="w-3.5 h-3.5 text-[hsl(80,80%,50%)]" />
                            Execution Result
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="px-3 pb-3">
                          {renderMarkdown(displayExplanation)}
                        </CardContent>
                      </Card>

                      {Array.isArray(displaySuggestions) && displaySuggestions.length > 0 && (
                        <Card className="border-border bg-card">
                          <CardHeader className="pb-1 pt-3 px-3">
                            <CardTitle className="text-xs font-medium flex items-center gap-2">
                              <HiOutlineSparkles className="w-3.5 h-3.5 text-[hsl(52,100%,62%)]" />
                              AI Suggestions
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="px-3 pb-3 space-y-2">
                            {displaySuggestions.map((s: any, i: number) => (
                              <Collapsible key={i}>
                                <CollapsibleTrigger className="w-full flex items-center justify-between p-2 bg-secondary border border-border text-left hover:bg-muted transition-colors">
                                  <span className="text-xs font-medium">{s?.title || `Suggestion ${i + 1}`}</span>
                                  <VscChevronRight className="w-3 h-3 text-muted-foreground" />
                                </CollapsibleTrigger>
                                <CollapsibleContent className="p-2 border border-t-0 border-border bg-background">
                                  <p className="text-xs text-muted-foreground">{s?.description || ''}</p>
                                </CollapsibleContent>
                              </Collapsible>
                            ))}
                          </CardContent>
                        </Card>
                      )}

                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" className="text-xs border-border" onClick={() => handleExport('csv')}>
                          <FiDownload className="w-3 h-3 mr-1" />CSV
                        </Button>
                        <Button variant="outline" size="sm" className="text-xs border-border" onClick={() => handleExport('excel')}>
                          <FiDownload className="w-3 h-3 mr-1" />Excel
                        </Button>
                        <Button variant="outline" size="sm" className="text-xs border-border" onClick={() => handleExport('json')}>
                          <FiDownload className="w-3 h-3 mr-1" />JSON
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="text-center py-12">
                      <VscPlay className="w-8 h-8 mx-auto mb-3 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">No results to display.</p>
                      <p className="text-xs text-muted-foreground mt-1">Generate and execute code first.</p>
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}

// ── Lineage & Audit Screen ─────────────────────────────────────────────────────

function LineageScreen({
  lineageData,
  isGeneratingLineage,
  handleGenerateLineage,
  messages,
  showSampleData,
  activeAgentId,
  lineageError
}: {
  lineageData: LineageData | null
  isGeneratingLineage: boolean
  handleGenerateLineage: () => void
  messages: ChatMessage[]
  showSampleData: boolean
  activeAgentId: string | null
  lineageError: string
}) {
  const displayLineage = showSampleData && !lineageData ? SAMPLE_LINEAGE_DATA : lineageData

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
              <BiNetworkChart className="w-5 h-5 text-[hsl(261,100%,75%)]" />
              Lineage & Audit
            </h2>
            <p className="text-xs text-muted-foreground mt-1">Trace data transformations and audit trail.</p>
          </div>
          <Button
            onClick={handleGenerateLineage}
            disabled={isGeneratingLineage || (messages.length === 0 && !showSampleData)}
            className="bg-[hsl(80,80%,50%)] text-[hsl(70,10%,8%)] hover:bg-[hsl(80,80%,45%)]"
          >
            {isGeneratingLineage ? (
              <>
                <div className="w-3.5 h-3.5 border border-[hsl(70,10%,8%)] border-t-transparent animate-spin mr-2" />
                Generating...
              </>
            ) : (
              <>
                <VscGraph className="w-4 h-4 mr-2" />
                Generate Report
              </>
            )}
          </Button>
        </div>

        {activeAgentId === LINEAGE_AGENT_ID && (
          <div className="flex items-center gap-2 text-xs text-[hsl(80,80%,50%)]">
            <div className="w-2 h-2 bg-[hsl(80,80%,50%)] animate-pulse" />
            Lineage & Audit Agent processing...
          </div>
        )}

        {lineageError && (
          <div className="p-3 border border-destructive bg-destructive/10 text-sm text-destructive flex items-center gap-2">
            <VscWarning className="w-4 h-4 shrink-0" />
            {lineageError}
          </div>
        )}

        {displayLineage ? (
          <div className="space-y-4">
            {/* Summary */}
            <Card className="border-border bg-card">
              <CardHeader className="pb-1 pt-3 px-4">
                <CardTitle className="text-sm font-medium">Summary</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-3">
                {renderMarkdown(displayLineage.summary)}
              </CardContent>
            </Card>

            {/* Mermaid Diagram */}
            {displayLineage.mermaidDiagram && (
              <Card className="border-border bg-card">
                <CardHeader className="pb-1 pt-3 px-4">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <VscGraph className="w-4 h-4 text-[hsl(261,100%,75%)]" />
                    Data Flow Diagram
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  <CodeBlock code={displayLineage.mermaidDiagram} language="mermaid" />
                </CardContent>
              </Card>
            )}

            {/* Data Flow Description */}
            {displayLineage.dataFlowDescription && (
              <Card className="border-border bg-card">
                <CardHeader className="pb-1 pt-3 px-4">
                  <CardTitle className="text-sm font-medium">Data Flow Description</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-3">
                  {renderMarkdown(displayLineage.dataFlowDescription)}
                </CardContent>
              </Card>
            )}

            {/* Audit Log Table */}
            {Array.isArray(displayLineage.auditEntries) && displayLineage.auditEntries.length > 0 && (
              <Card className="border-border bg-card">
                <CardHeader className="pb-1 pt-3 px-4">
                  <CardTitle className="text-sm font-medium">Audit Log</CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-border">
                        <TableHead className="text-xs">Timestamp</TableHead>
                        <TableHead className="text-xs">Action</TableHead>
                        <TableHead className="text-xs">Instruction</TableHead>
                        <TableHead className="text-xs">Type</TableHead>
                        <TableHead className="text-xs">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {displayLineage.auditEntries.map((entry: any, i: number) => (
                        <TableRow key={i} className="border-border">
                          <TableCell className="text-xs font-mono text-muted-foreground">
                            {entry?.timestamp ? new Date(entry.timestamp).toLocaleString() : 'N/A'}
                          </TableCell>
                          <TableCell className="text-xs">{entry?.action ?? 'N/A'}</TableCell>
                          <TableCell className="text-xs max-w-[200px] truncate">{entry?.instruction ?? 'N/A'}</TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-[10px]">{entry?.codeType ?? 'N/A'}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge
                              className={`text-[10px] ${entry?.status === 'Success' ? 'bg-[hsl(80,80%,50%)]/20 text-[hsl(80,80%,50%)]' : entry?.status === 'Warning' ? 'bg-[hsl(35,100%,50%)]/20 text-[hsl(35,100%,50%)]' : 'bg-destructive/20 text-destructive'}`}
                            >
                              {entry?.status ?? 'Unknown'}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          <div className="text-center py-16">
            <BiNetworkChart className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No lineage data yet.</p>
            <p className="text-xs text-muted-foreground mt-1">
              {messages.length === 0 && !showSampleData
                ? 'Start a chat session in the Workspace first, then generate a report.'
                : 'Click "Generate Report" to trace your data transformations.'}
            </p>
          </div>
        )}

        {/* Agent Status */}
        <Card className="border-border bg-card">
          <CardContent className="p-3">
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 ${activeAgentId === LINEAGE_AGENT_ID ? 'bg-[hsl(80,80%,50%)] animate-pulse' : 'bg-[hsl(80,80%,50%)]'}`} />
              <span className="text-xs text-muted-foreground">Lineage & Audit Agent</span>
              <span className="text-[10px] text-muted-foreground font-mono ml-auto">{LINEAGE_AGENT_ID}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ── Database Connection Modal ──────────────────────────────────────────────────

function DbConnectionModal({
  open,
  onClose,
  onConnect
}: {
  open: boolean
  onClose: () => void
  onConnect: (info: DbConnectionInfo) => void
}) {
  const [dbForm, setDbForm] = useState<DbConnectionInfo>({
    dbType: 'postgresql',
    host: '',
    port: '5432',
    database: '',
    username: '',
    password: ''
  })
  const [status, setStatus] = useState('')

  const handleConnect = () => {
    if (!dbForm.host || !dbForm.database) {
      setStatus('Host and Database are required.')
      return
    }
    setStatus('Connected successfully (simulated)')
    onConnect(dbForm)
    setTimeout(() => {
      onClose()
      setStatus('')
    }, 1500)
  }

  const portDefaults: Record<string, string> = { postgresql: '5432', mysql: '3306', sqlite: '' }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-card border-border text-foreground max-w-md">
        <DialogHeader>
          <DialogTitle className="text-sm font-medium flex items-center gap-2">
            <VscDatabase className="w-4 h-4 text-[hsl(190,81%,67%)]" />
            Database Connection
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Configure your database connection for real-time analysis.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 mt-2">
          <div>
            <Label className="text-xs">Database Type</Label>
            <Select
              value={dbForm.dbType}
              onValueChange={(v) => setDbForm(prev => ({ ...prev, dbType: v, port: portDefaults[v] || '' }))}
            >
              <SelectTrigger className="bg-input border-border text-sm mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-popover border-border">
                <SelectItem value="postgresql">PostgreSQL</SelectItem>
                <SelectItem value="mysql">MySQL</SelectItem>
                <SelectItem value="sqlite">SQLite</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {dbForm.dbType !== 'sqlite' && (
            <>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <Label className="text-xs">Host</Label>
                  <Input
                    value={dbForm.host}
                    onChange={(e) => setDbForm(prev => ({ ...prev, host: e.target.value }))}
                    placeholder="localhost"
                    className="bg-input border-border text-sm mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Port</Label>
                  <Input
                    value={dbForm.port}
                    onChange={(e) => setDbForm(prev => ({ ...prev, port: e.target.value }))}
                    placeholder="5432"
                    className="bg-input border-border text-sm mt-1"
                  />
                </div>
              </div>
              <div>
                <Label className="text-xs">Database Name</Label>
                <Input
                  value={dbForm.database}
                  onChange={(e) => setDbForm(prev => ({ ...prev, database: e.target.value }))}
                  placeholder="my_database"
                  className="bg-input border-border text-sm mt-1"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Username</Label>
                  <Input
                    value={dbForm.username}
                    onChange={(e) => setDbForm(prev => ({ ...prev, username: e.target.value }))}
                    placeholder="user"
                    className="bg-input border-border text-sm mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Password</Label>
                  <Input
                    type="password"
                    value={dbForm.password}
                    onChange={(e) => setDbForm(prev => ({ ...prev, password: e.target.value }))}
                    placeholder="password"
                    className="bg-input border-border text-sm mt-1"
                  />
                </div>
              </div>
            </>
          )}
          {dbForm.dbType === 'sqlite' && (
            <div>
              <Label className="text-xs">Database File Path</Label>
              <Input
                value={dbForm.database}
                onChange={(e) => setDbForm(prev => ({ ...prev, database: e.target.value }))}
                placeholder="/path/to/database.db"
                className="bg-input border-border text-sm mt-1"
              />
            </div>
          )}
          {status && (
            <div className={`text-xs flex items-center gap-1.5 ${status.includes('success') ? 'text-[hsl(80,80%,50%)]' : 'text-destructive'}`}>
              {status.includes('success') ? <VscCheck className="w-3.5 h-3.5" /> : <VscWarning className="w-3.5 h-3.5" />}
              {status}
            </div>
          )}
          <div className="flex gap-2 pt-1">
            <Button variant="outline" onClick={onClose} className="flex-1 border-border text-sm">
              Cancel
            </Button>
            <Button onClick={handleConnect} className="flex-1 bg-[hsl(80,80%,50%)] text-[hsl(70,10%,8%)] hover:bg-[hsl(80,80%,45%)] text-sm">
              Connect
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Main Page ──────────────────────────────────────────────────────────────────

export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'workspace' | 'lineage'>('dashboard')

  // Sample data toggle
  const [showSampleData, setShowSampleData] = useState(false)

  // File / Data
  const [uploadedFile, setUploadedFile] = useState<UploadedFileInfo | null>(null)
  const [schemaMetadata, setSchemaMetadata] = useState<SchemaMetadata | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [uploadStatus, setUploadStatus] = useState('')
  const [fileDataPreview, setFileDataPreview] = useState<string>('')

  // Chat
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [isProcessing, setIsProcessing] = useState(false)

  // Session IDs (stable across renders)
  const [userId] = useState(() => 'user-' + Math.random().toString(36).substr(2, 9))
  const [sessionId] = useState(() => 'session-' + Math.random().toString(36).substr(2, 12))

  // Code
  const [currentCode, setCurrentCode] = useState('')
  const [codeLanguage, setCodeLanguage] = useState('python')
  const [codeExplanation, setCodeExplanation] = useState('')
  const [suggestions, setSuggestions] = useState<any[]>([])

  // Lineage
  const [lineageData, setLineageData] = useState<LineageData | null>(null)
  const [isGeneratingLineage, setIsGeneratingLineage] = useState(false)
  const [lineageError, setLineageError] = useState('')

  // DB Connection Modal
  const [showDbModal, setShowDbModal] = useState(false)
  const [, setDbConnection] = useState<DbConnectionInfo | null>(null)

  // Active agent tracking
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // ── File Upload Handler ────────────────────────────────────────────────────

  const handleFileUpload = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return
    const file = files[0]

    const allowedTypes = ['.csv', '.xlsx', '.xls', '.json']
    const ext = '.' + (file.name.split('.').pop()?.toLowerCase() || '')
    if (!allowedTypes.includes(ext)) {
      setUploadError('Invalid file type. Please upload CSV, Excel, or JSON files.')
      return
    }

    setUploadError('')
    setUploadStatus('')
    setIsUploading(true)

    try {
      // Read file content client-side for data files (CSV/JSON)
      // Lyzr asset upload only supports PDF/DOCX/PPTX/images
      const text = await file.text()

      if (ext === '.csv') {
        // Parse CSV: extract headers + first 20 rows as preview
        const lines = text.split('\n').filter(l => l.trim())
        const headers = lines[0] || ''
        const previewRows = lines.slice(0, 21).join('\n') // header + 20 rows
        const totalRows = lines.length - 1 // minus header
        const columnNames = headers.split(',').map(c => c.trim().replace(/^"|"$/g, ''))

        setFileDataPreview(previewRows)
        setUploadedFile({ name: file.name, size: file.size, type: ext })
        setSchemaMetadata({
          filename: file.name,
          fileType: ext,
          fileSize: file.size,
          uploadedAt: new Date().toISOString(),
          note: `CSV with ${totalRows} rows and ${columnNames.length} columns: ${columnNames.join(', ')}`
        })
        setUploadStatus(`${file.name} loaded (${totalRows} rows, ${columnNames.length} columns).`)
      } else if (ext === '.json') {
        // For JSON files, store a preview
        const preview = text.length > 5000 ? text.slice(0, 5000) + '\n... (truncated)' : text
        setFileDataPreview(preview)
        setUploadedFile({ name: file.name, size: file.size, type: ext })
        setSchemaMetadata({
          filename: file.name,
          fileType: ext,
          fileSize: file.size,
          uploadedAt: new Date().toISOString(),
          note: `JSON file loaded (${formatFileSize(file.size)})`
        })
        setUploadStatus(`${file.name} loaded successfully.`)
      } else {
        // For Excel files, try uploading to Lyzr (may not work)
        // but still set up the file info
        setUploadedFile({ name: file.name, size: file.size, type: ext })
        setSchemaMetadata({
          filename: file.name,
          fileType: ext,
          fileSize: file.size,
          uploadedAt: new Date().toISOString(),
          note: `Excel file selected. Content will be referenced by name in queries.`
        })
        setUploadStatus(`${file.name} loaded.`)
      }

      setActiveScreen('workspace')
    } catch {
      setUploadError('An error occurred while reading the file.')
    }

    setIsUploading(false)
  }, [])

  // ── Chat Handler ────────────────────────────────────────────────────────────

  const handleSendMessage = useCallback(async () => {
    if (!inputMessage.trim() || isProcessing) return

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: inputMessage,
      timestamp: new Date()
    }
    setMessages(prev => [...prev, userMsg])
    setInputMessage('')
    setIsProcessing(true)
    setActiveAgentId(MANAGER_AGENT_ID)

    let prompt = inputMessage
    if (schemaMetadata) {
      const contextParts = [`File: ${schemaMetadata.filename}`, `Info: ${schemaMetadata.note}`]
      if (fileDataPreview) {
        contextParts.push(`Data Preview (first rows):\n${fileDataPreview}`)
      }
      prompt = `Data Context:\n${contextParts.join('\n')}\n\nUser Instruction: ${inputMessage}`
    }

    try {
      const result = await callAIAgent(prompt, MANAGER_AGENT_ID, {
        user_id: userId,
        session_id: sessionId
      })

      if (result.success) {
        const data = result?.response?.result
        const code = data?.code || ''
        const language = data?.language || 'python'
        const explanation = data?.code_explanation || ''
        const qualityNote = data?.data_quality_note || ''
        const nextSteps = data?.next_steps || ''

        let parsedSuggestions: any[] = []
        try {
          const raw = JSON.parse(data?.suggestions || '[]')
          parsedSuggestions = Array.isArray(raw) ? raw : []
        } catch {
          parsedSuggestions = []
        }

        if (code) {
          setCurrentCode(code)
          setCodeLanguage(language)
          setCodeExplanation(explanation)
        }
        setSuggestions(parsedSuggestions)

        const aiMsg: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: explanation || 'Code generated successfully.',
          code: code || undefined,
          language: language,
          suggestions: parsedSuggestions,
          qualityNote: qualityNote,
          nextSteps: nextSteps,
          timestamp: new Date()
        }
        setMessages(prev => [...prev, aiMsg])
      } else {
        const errorMsg: ChatMessage = {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `Error: ${result?.error || 'Failed to process request'}`,
          timestamp: new Date()
        }
        setMessages(prev => [...prev, errorMsg])
      }
    } catch {
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'An unexpected error occurred. Please try again.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMsg])
    }

    setIsProcessing(false)
    setActiveAgentId(null)
  }, [inputMessage, isProcessing, schemaMetadata, userId, sessionId, fileDataPreview])

  // ── Lineage Handler ─────────────────────────────────────────────────────────

  const handleGenerateLineage = useCallback(async () => {
    setIsGeneratingLineage(true)
    setActiveAgentId(LINEAGE_AGENT_ID)
    setLineageError('')

    const sourceMessages = messages.length > 0 ? messages : (showSampleData ? SAMPLE_MESSAGES : [])

    const history = sourceMessages.map(m => ({
      role: m.role,
      content: m.content,
      code: m.code || null,
      timestamp: m.timestamp instanceof Date ? m.timestamp.toISOString() : String(m.timestamp)
    }))

    const prompt = `Analyze this transformation session history and generate lineage DAG and audit report:\n\n${JSON.stringify(history)}`

    try {
      const result = await callAIAgent(prompt, LINEAGE_AGENT_ID, {
        user_id: userId,
        session_id: sessionId
      })

      if (result.success) {
        const data = result?.response?.result
        let auditEntries: any[] = []
        try {
          const parsed = JSON.parse(data?.audit_entries || '[]')
          auditEntries = Array.isArray(parsed) ? parsed : []
        } catch {
          auditEntries = []
        }

        setLineageData({
          mermaidDiagram: data?.mermaid_diagram || '',
          auditEntries,
          summary: data?.summary || '',
          dataFlowDescription: data?.data_flow_description || ''
        })
      } else {
        setLineageError(result?.error || 'Failed to generate lineage report.')
      }
    } catch {
      setLineageError('An unexpected error occurred while generating the report.')
    }

    setIsGeneratingLineage(false)
    setActiveAgentId(null)
  }, [messages, showSampleData, userId, sessionId])

  // ── Export Handler ──────────────────────────────────────────────────────────

  const handleExport = useCallback((format: 'csv' | 'excel' | 'json') => {
    const code = currentCode || (showSampleData ? (SAMPLE_MESSAGES[1]?.code || '') : '')
    const lang = codeLanguage || 'python'
    const explanation = codeExplanation || (showSampleData ? (SAMPLE_MESSAGES[1]?.content || '') : '')

    if (!code) return

    const content = format === 'json'
      ? JSON.stringify({ code, language: lang, explanation }, null, 2)
      : `# Generated ${lang.toUpperCase()} Code\n# ${explanation}\n\n${code}`
    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `dataforge_export.${format === 'excel' ? 'txt' : format}`
    a.click()
    URL.revokeObjectURL(url)
  }, [currentCode, codeLanguage, codeExplanation, showSampleData])

  // ── DB Connection Handler ───────────────────────────────────────────────────

  const handleDbConnect = useCallback((info: DbConnectionInfo) => {
    setDbConnection(info)
    setSchemaMetadata({
      filename: `${info.dbType}://${info.host || 'local'}/${info.database}`,
      fileType: info.dbType,
      fileSize: 0,
      uploadedAt: new Date().toISOString(),
      note: `Connected to ${info.dbType} database: ${info.database}`
    })
  }, [])

  return (
    <ErrorBoundary>
      <div className="min-h-screen h-screen bg-background text-foreground flex overflow-hidden font-sans">
        <Sidebar activeScreen={activeScreen} setActiveScreen={setActiveScreen} />

        <div className="flex-1 flex flex-col h-screen overflow-hidden">
          {/* Top Bar */}
          <div className="h-10 border-b border-border bg-card flex items-center justify-between px-4 shrink-0">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium">
                {activeScreen === 'dashboard' && 'Dashboard'}
                {activeScreen === 'workspace' && 'Analysis Workspace'}
                {activeScreen === 'lineage' && 'Lineage & Audit'}
              </span>
              {activeAgentId && (
                <Badge variant="outline" className="text-[10px] border-[hsl(80,80%,50%)]/30 text-[hsl(80,80%,50%)]">
                  Agent Active
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
              <Switch
                id="sample-toggle"
                checked={showSampleData}
                onCheckedChange={setShowSampleData}
                className="data-[state=checked]:bg-[hsl(80,80%,50%)]"
              />
            </div>
          </div>

          {/* Screen Content */}
          {activeScreen === 'dashboard' && (
            <DashboardScreen
              uploadedFile={uploadedFile}
              isUploading={isUploading}
              uploadError={uploadError}
              uploadStatus={uploadStatus}
              onFileUpload={handleFileUpload}
              setShowDbModal={setShowDbModal}
              setActiveScreen={setActiveScreen}
              showSampleData={showSampleData}
            />
          )}

          {activeScreen === 'workspace' && (
            <WorkspaceScreen
              messages={messages}
              inputMessage={inputMessage}
              setInputMessage={setInputMessage}
              isProcessing={isProcessing}
              handleSendMessage={handleSendMessage}
              currentCode={currentCode}
              codeLanguage={codeLanguage}
              codeExplanation={codeExplanation}
              suggestions={suggestions}
              uploadedFile={uploadedFile}
              schemaMetadata={schemaMetadata}
              showSampleData={showSampleData}
              activeAgentId={activeAgentId}
              handleExport={handleExport}
            />
          )}

          {activeScreen === 'lineage' && (
            <LineageScreen
              lineageData={lineageData}
              isGeneratingLineage={isGeneratingLineage}
              handleGenerateLineage={handleGenerateLineage}
              messages={messages}
              showSampleData={showSampleData}
              activeAgentId={activeAgentId}
              lineageError={lineageError}
            />
          )}
        </div>

        {/* DB Connection Modal */}
        <DbConnectionModal
          open={showDbModal}
          onClose={() => setShowDbModal(false)}
          onConnect={handleDbConnect}
        />
      </div>
    </ErrorBoundary>
  )
}
