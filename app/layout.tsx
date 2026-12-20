import './globals.css'
import './atiers.css'
import './redesign.css'
import type { Metadata } from 'next'
export const metadata: Metadata = { title: 'YouTiers — Minecraft PvP Tier List', description: 'YouTiers — рейтинги, тиртесты и сообщество Minecraft PvP.', other: { 'darkreader-lock': '' } }
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="ru" suppressHydrationWarning><body>{children}</body></html> }
