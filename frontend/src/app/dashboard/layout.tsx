import AppShell from '@/components/app-shell'
import DashboardShell from './dashboard-shell'

// Server wrapper: app fonts/providers/CSS (AppShell) around the client dashboard chrome.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell>
      <DashboardShell>{children}</DashboardShell>
    </AppShell>
  )
}
