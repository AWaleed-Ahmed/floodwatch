import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { i18nReady } from './i18n'
import './index.css'
import './Landing/landing.css'
import App from './App.tsx'

/* Someone who chose Urdu waits for the Urdu strings (one small chunk) instead of seeing English flash first. */
await i18nReady

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter useTransitions={false}>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

