import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import SuperApp from './super/SuperApp'
import '../css/app.css'
import { registerServiceWorker } from './lib/pwa'
import { SP } from './lib/sp'

// The platform admin is a separate app: no PWA, no workspace branding.
if (SP.mode !== 'super') registerServiceWorker()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter basename={SP.base || undefined}>
      {SP.mode === 'super' ? <SuperApp /> : <App />}
    </BrowserRouter>
  </React.StrictMode>,
)
