import type { Metadata } from 'next'
import AppShell from '@/components/app-shell'

// The page itself is a client component, so its metadata lives here.
export const metadata: Metadata = {
  title: 'Sign up',
  alternates: { canonical: '/signup' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>
}
