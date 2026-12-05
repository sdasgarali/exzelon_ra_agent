'use client'

import { Fragment, useState } from 'react'
import { Check, X, Minus, ChevronDown } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import ScrollReveal from './ScrollReveal'

interface ComparisonRow {
  feature: string
  neuraforz: string | boolean
  instantly: string | boolean
  smartlead: string | boolean
  lemlist: string | boolean
}

interface ComparisonCategory {
  name: string
  neuraforzScore: number
  instantlyScore: number
  smartleadScore: number
  lemlistScore: number
  rows: ComparisonRow[]
}

const categories: ComparisonCategory[] = [
  {
    name: 'Lead Sourcing',
    neuraforzScore: 9, instantlyScore: 8, smartleadScore: 5, lemlistScore: 7,
    rows: [
      { feature: 'Job board APIs', neuraforz: '10 sources', instantly: 'Built-in DB', smartlead: false, lemlist: 'LinkedIn only' },
      { feature: 'Contact discovery providers', neuraforz: '7 providers', instantly: '1 built-in', smartlead: '1 built-in', lemlist: '1 built-in' },
      { feature: 'AI lead scoring', neuraforz: true, instantly: true, smartlead: false, lemlist: false },
      { feature: 'ICP Wizard', neuraforz: true, instantly: false, smartlead: false, lemlist: false },
      { feature: 'Automated scheduling', neuraforz: '3x/day', instantly: 'Manual', smartlead: false, lemlist: 'Manual' },
    ],
  },
  {
    name: 'Email Warmup',
    neuraforzScore: 10, instantlyScore: 9, smartleadScore: 9, lemlistScore: 7,
    rows: [
      { feature: 'Peer-to-peer warmup', neuraforz: true, instantly: true, smartlead: true, lemlist: 'Add-on' },
      { feature: 'DNS health checks', neuraforz: 'SPF/DKIM/DMARC', instantly: 'Basic', smartlead: 'Basic', lemlist: false },
      { feature: 'Blacklist monitoring', neuraforz: true, instantly: true, smartlead: true, lemlist: false },
      { feature: 'Auto-reply generation', neuraforz: 'AI-powered', instantly: 'Templates', smartlead: 'Templates', lemlist: false },
    ],
  },
  {
    name: 'Campaign Engine',
    neuraforzScore: 9, instantlyScore: 9, smartleadScore: 8, lemlistScore: 9,
    rows: [
      { feature: 'Multi-step sequences', neuraforz: true, instantly: true, smartlead: true, lemlist: true },
      { feature: 'A/B testing', neuraforz: 'Auto-optimize', instantly: true, smartlead: true, lemlist: true },
      { feature: 'Spintax support', neuraforz: 'Nested', instantly: true, smartlead: true, lemlist: true },
      { feature: 'Condition branching', neuraforz: true, instantly: true, smartlead: false, lemlist: true },
      { feature: 'Timezone-aware delivery', neuraforz: true, instantly: true, smartlead: true, lemlist: true },
    ],
  },
  {
    name: 'AI Content',
    neuraforzScore: 10, instantlyScore: 8, smartleadScore: 7, lemlistScore: 8,
    rows: [
      { feature: 'AI engines available', neuraforz: '4 (Groq/OpenAI/Claude/Gemini)', instantly: '1 (proprietary)', smartlead: '1', lemlist: '1' },
      { feature: 'AI sequence generation', neuraforz: true, instantly: true, smartlead: false, lemlist: true },
      { feature: 'AI sentiment analysis', neuraforz: true, instantly: false, smartlead: false, lemlist: false },
      { feature: 'Spam score checking', neuraforz: true, instantly: false, smartlead: false, lemlist: false },
    ],
  },
  {
    name: 'Unified Inbox',
    neuraforzScore: 9, instantlyScore: 8, smartleadScore: 8, lemlistScore: 7,
    rows: [
      { feature: 'Thread grouping', neuraforz: true, instantly: true, smartlead: true, lemlist: true },
      { feature: 'AI categorization', neuraforz: '6 labels', instantly: 'Basic', smartlead: false, lemlist: false },
      { feature: 'Smart reply suggestions', neuraforz: 'AI-powered', instantly: false, smartlead: false, lemlist: false },
      { feature: 'CRM auto-forward', neuraforz: true, instantly: false, smartlead: false, lemlist: false },
    ],
  },
  {
    name: 'CRM & Deals',
    neuraforzScore: 9, instantlyScore: 7, smartleadScore: 5, lemlistScore: 6,
    rows: [
      { feature: 'Deal pipeline (Kanban)', neuraforz: true, instantly: 'Basic', smartlead: false, lemlist: false },
      { feature: 'HubSpot sync', neuraforz: 'Bidirectional', instantly: 'One-way', smartlead: 'One-way', lemlist: 'One-way' },
      { feature: 'Salesforce sync', neuraforz: 'Bidirectional', instantly: 'One-way', smartlead: false, lemlist: false },
      { feature: 'Deal tasks & activities', neuraforz: true, instantly: false, smartlead: false, lemlist: false },
    ],
  },
  {
    name: 'Analytics',
    neuraforzScore: 10, instantlyScore: 8, smartleadScore: 7, lemlistScore: 8,
    rows: [
      { feature: 'Campaign comparison', neuraforz: true, instantly: true, smartlead: false, lemlist: true },
      { feature: 'Team leaderboard', neuraforz: true, instantly: false, smartlead: false, lemlist: false },
      { feature: 'Revenue metrics', neuraforz: true, instantly: false, smartlead: false, lemlist: false },
      { feature: 'Cost tracking & ROI', neuraforz: true, instantly: false, smartlead: false, lemlist: false },
    ],
  },
  {
    name: 'Pricing & Value',
    neuraforzScore: 10, instantlyScore: 7, smartleadScore: 7, lemlistScore: 6,
    rows: [
      { feature: 'Starting price', neuraforz: '$49/mo', instantly: '$30/mo', smartlead: '$39/mo', lemlist: '$69/mo' },
      { feature: 'Per-seat fees', neuraforz: 'None', instantly: 'None', smartlead: 'None', lemlist: '$69+/seat' },
      { feature: 'Self-hosted option', neuraforz: true, instantly: false, smartlead: false, lemlist: false },
      { feature: 'White-label', neuraforz: 'Enterprise', instantly: false, smartlead: false, lemlist: false },
    ],
  },
]

function CellValue({ value }: { value: string | boolean }) {
  if (value === true) return <Check className="w-4 h-4 text-green-400 mx-auto" />
  if (value === false) return <X className="w-4 h-4 text-slate-600 mx-auto" />
  return <span className="text-xs md:text-sm text-slate-300">{value}</span>
}

function ScoreBadge({ score }: { score: number }) {
  const color = score >= 9 ? 'text-green-400' : score >= 7 ? 'text-yellow-400' : 'text-slate-500'
  return <span className={`font-bold text-sm ${color}`}>{score}/10</span>
}

export default function ComparisonTable({ compact = false }: { compact?: boolean }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const displayed = compact ? categories.slice(0, 4) : categories

  const totalScores = categories.reduce(
    (acc, c) => ({
      neuraforz: acc.neuraforz + c.neuraforzScore,
      instantly: acc.instantly + c.instantlyScore,
      smartlead: acc.smartlead + c.smartleadScore,
      lemlist: acc.lemlist + c.lemlistScore,
    }),
    { neuraforz: 0, instantly: 0, smartlead: 0, lemlist: 0 }
  )

  const toggle = (name: string) => {
    const next = new Set(expanded)
    next.has(name) ? next.delete(name) : next.add(name)
    setExpanded(next)
  }

  return (
    <div>
      {/* Score summary */}
      <ScrollReveal>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto mb-12">
          {[
            { name: 'NeuraLeads', score: totalScores.neuraforz, max: categories.length * 10, highlight: true },
            { name: 'Flat-Fee Tool', score: totalScores.instantly, max: categories.length * 10 },
            { name: 'Warmup Tool', score: totalScores.smartlead, max: categories.length * 10 },
            { name: 'Per-Seat Tool', score: totalScores.lemlist, max: categories.length * 10 },
          ].map((item) => (
            <div key={item.name} className={`text-center p-4 rounded-xl ${item.highlight ? 'marketing-card-glow border-primary-500/30' : 'marketing-card-glow'}`}>
              <div className={`text-2xl md:text-3xl font-bold ${item.highlight ? 'text-primary-400' : 'text-white'}`}>
                {item.score}/{item.max}
              </div>
              <div className="text-xs text-slate-500 mt-1">{item.name}</div>
            </div>
          ))}
        </div>
      </ScrollReveal>

      {/* Table */}
      <ScrollReveal>
        <div className="marketing-card-glow rounded-2xl overflow-hidden max-w-6xl mx-auto">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/5">
                  <th className="text-left px-4 md:px-6 py-4 text-slate-400 text-xs md:text-sm font-medium">Category</th>
                  <th className="px-4 md:px-6 py-4 text-xs md:text-sm font-semibold text-primary-400 text-center">NeuraLeads</th>
                  <th className="px-4 md:px-6 py-4 text-xs md:text-sm font-medium text-slate-400 text-center">Flat-Fee Tool</th>
                  <th className="px-4 md:px-6 py-4 text-xs md:text-sm font-medium text-slate-400 text-center hidden md:table-cell">Warmup Tool</th>
                  <th className="px-4 md:px-6 py-4 text-xs md:text-sm font-medium text-slate-400 text-center hidden md:table-cell">Per-Seat Tool</th>
                </tr>
              </thead>
              <tbody>
                {displayed.map((cat) => (
                  <Fragment key={cat.name}>
                    <tr
                      onClick={() => toggle(cat.name)}
                      className="border-b border-white/5 cursor-pointer hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="px-4 md:px-6 py-3 text-sm text-white font-medium flex items-center gap-2">
                        <motion.div animate={{ rotate: expanded.has(cat.name) ? 180 : 0 }} transition={{ duration: 0.2 }}>
                          <ChevronDown className="w-4 h-4 text-slate-500" />
                        </motion.div>
                        {cat.name}
                      </td>
                      <td className="px-4 md:px-6 py-3 text-center"><ScoreBadge score={cat.neuraforzScore} /></td>
                      <td className="px-4 md:px-6 py-3 text-center"><ScoreBadge score={cat.instantlyScore} /></td>
                      <td className="px-4 md:px-6 py-3 text-center hidden md:table-cell"><ScoreBadge score={cat.smartleadScore} /></td>
                      <td className="px-4 md:px-6 py-3 text-center hidden md:table-cell"><ScoreBadge score={cat.lemlistScore} /></td>
                    </tr>
                    <AnimatePresence>
                      {expanded.has(cat.name) && cat.rows.map((row) => (
                        <motion.tr
                          key={`${cat.name}-${row.feature}`}
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="bg-white/[0.01] border-b border-white/[0.03]"
                        >
                          <td className="px-4 md:px-6 py-2.5 text-xs text-slate-500 pl-12">{row.feature}</td>
                          <td className="px-4 md:px-6 py-2.5 text-center"><CellValue value={row.neuraforz} /></td>
                          <td className="px-4 md:px-6 py-2.5 text-center"><CellValue value={row.instantly} /></td>
                          <td className="px-4 md:px-6 py-2.5 text-center hidden md:table-cell"><CellValue value={row.smartlead} /></td>
                          <td className="px-4 md:px-6 py-2.5 text-center hidden md:table-cell"><CellValue value={row.lemlist} /></td>
                        </motion.tr>
                      ))}
                    </AnimatePresence>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </ScrollReveal>
    </div>
  )
}
