import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { i18nReady } from './i18n'
import './index.css'
import './Landing/landing.css'
import App from './App.tsx'

/*
 * The service worker saves the app after the first visit, so later visits open instantly and
 * offline. It is registered once the page has loaded, so it never competes with the first screen.
 */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const register = () => void navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => undefined)
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}

/* In a build the stylesheet loads without blocking the loading screen; draw the app only once it has arrived. */
const appCss = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"][href*="/assets/"]')
if (appCss && appCss.media !== 'all') {
  await new Promise<void>((resolve) => {
    appCss.addEventListener('load', () => resolve(), { once: true })
    appCss.addEventListener('error', () => resolve(), { once: true })
  })
}

/* Someone who chose Urdu waits for the Urdu strings (one small chunk) instead of seeing English flash first. */
await i18nReady

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter useTransitions={false}>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

