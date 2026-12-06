import AppShell from '@/components/app-shell'

// App fonts/providers/CSS for this auth screen (moved out of the root layout).
export default function Layout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>
}
