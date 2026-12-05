import { Inter } from 'next/font/google'
import { Providers } from '@/app/providers'
import '@/app/app.css'

/**
 * Everything the signed-in app and the auth screens need, and the marketing
 * site doesn't: the Inter font, react-query/toast/theme providers and the
 * app-only CSS (dark-mode safety net, tour theme). Used by the dashboard, login,
 * signup, forgot-password, reset-password and verify layouts.
 *
 * Previously all of this sat in the root layout, so the landing page preloaded
 * Inter it never used and shipped the providers' JS (landing polish pass P2/P6).
 *
 * The font is applied to <body> (not a wrapper div) so Radix portals — dialogs,
 * toasts, dropdowns rendered into document.body — keep Inter as before.
 */
const inter = Inter({ subsets: ['latin'], display: 'swap' })

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style
        // Static, build-time font name from next/font — not user input.
        dangerouslySetInnerHTML={{ __html: `body{font-family:${inter.style.fontFamily}}` }}
      />
      <Providers>{children}</Providers>
    </>
  )
}
