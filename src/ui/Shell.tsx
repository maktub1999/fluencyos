import type { ReactNode } from 'react'

export type Tab = 'today' | 'train' | 'words' | 'theory' | 'progress' | 'settings'

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'today', label: 'Hoje', icon: <path d="M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" /> },
  { id: 'train', label: 'Treinar', icon: <path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2" /> },
  { id: 'words', label: 'Palavras', icon: <path d="M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4ZM18 7h1a2 2 0 0 1 2 2v11M9 9h5M9 13h3" /> },
  { id: 'theory', label: 'Teoria', icon: <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15ZM4 20.5A2.5 2.5 0 0 0 6.5 23H20M9 8h7M9 12h5" /> },
  { id: 'progress', label: 'Progresso', icon: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /> },
  { id: 'settings', label: 'Ajustes', icon: <path d="M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4" /> },
]

export function Shell({ tab, onTab, children }: { tab: Tab; onTab: (t: Tab) => void; children: ReactNode }) {
  return (
    <div className="shell">
      <nav className="nav" aria-label="Navegação principal">
        <div className="brand">
          <img src="./icon.svg" alt="" width={22} height={22} />
          <span>FluencyOS</span>
        </div>
        {TABS.map((t) => (
          <button key={t.id} className={`nav-item ${t.id === 'settings' ? 'nav-wide-only' : ''}`} aria-current={tab === t.id ? 'page' : undefined} onClick={() => onTab(t.id)}>
            <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              {t.icon}
            </svg>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
      {/* Phones have room for 5 tabs: Ajustes moves to a gear at the top. */}
      <button className="icon-btn gear" aria-label="Ajustes" aria-current={tab === 'settings' ? 'page' : undefined} onClick={() => onTab('settings')}>
        <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4" /></svg>
      </button>
      <main className="main">{children}</main>
    </div>
  )
}
