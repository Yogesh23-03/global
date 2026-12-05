import './globals.css'
import { ThemeProvider } from 'next-themes'
import { Toaster } from 'sonner'

export const metadata = { title: 'Blood & Platelet Exchange Network', description: 'Intelligence layer above licensed blood banks' }

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans:wght@400;600;700&family=Sora:wght@600;700;800&display=swap" rel="stylesheet" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      </head>
      <body>
        <ThemeProvider attribute="class" defaultTheme="dark">{children}</ThemeProvider>
        <Toaster richColors position="bottom-right" />
      </body>
    </html>
  )
}
