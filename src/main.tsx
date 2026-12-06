import './desktop/tauriBridge';
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// PWA service worker — only in the browser build, never inside Electron
// (Electron ships its own updater and reads from file://, where SWs don't apply).
if (import.meta.env.PROD && !window.electronAPI && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch((err) => console.warn('SW registration failed:', err))
  })
}
