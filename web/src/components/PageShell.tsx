import type { ReactNode } from 'react'

export function PageShell({ children }: { children: ReactNode }) {
  return <main id="atlas-main" tabIndex={-1} className="atlas-wrap atlas-main">{children}</main>
}
