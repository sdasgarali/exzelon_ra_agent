import type { Metadata, Viewport } from 'next'
import './globals.css'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Do not cap zoom — capping fails WCAG 2.2 AA 1.4.4 (Resize Text). Allow up to 5x.
  maximumScale: 5,
  userScalable: true,
}

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://neuraleads.ai'),
  // Every claim here is checkable in the product: 10 job-source adapters,
  // 7 contact providers, 7 validators, the 10-check send gate (services/send_gate.py)
  // and the plan catalog (free plan, flat price). No unsourced savings figures.
  title: {
    default: 'NeuraLeads — Outbound for staffing and recruiting firms',
    template: '%s | NeuraLeads',
  },
  description:
    'Find employers while the role is still open, reach the people who make the hiring call, and send only what passes a ten-check send gate. 10 job sources, 7 contact providers, 7 email validators.',
  keywords: ['staffing business development', 'recruiting agency lead generation', 'cold email software', 'email outreach platform', 'B2B lead generation', 'self-hosted outreach', 'neuraleads', 'outreach automation'],
  openGraph: {
    title: 'NeuraLeads — Outbound that knows what not to send',
    description:
      'Full-pipeline outbound for staffing and recruiting firms: 10 job sources, 7 contact providers, 7 email validators and a ten-check send gate. Free plan, no per-seat pricing.',
    type: 'website',
    siteName: 'NeuraLeads',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NeuraLeads — Outbound that knows what not to send',
    description: 'Fresh job postings in, verified decision-makers out, and a ten-check send gate before anything leaves your mailbox.',
  },
  robots: {
    index: true,
    follow: true,
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      {/* No font or providers here on purpose: the marketing site loads only Archivo
          ((marketing)/layout.tsx); the app routes add Inter + providers via AppShell. */}
      <body>{children}</body>
    </html>
  )
}
