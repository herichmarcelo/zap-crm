import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { CRMProvider } from './context/CRMContext.tsx'
import { SettingsProvider } from './context/SettingsContext.tsx'
import App from './App.tsx'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CRMProvider>
      <SettingsProvider>
        <App />
      </SettingsProvider>
    </CRMProvider>
  </StrictMode>,
)
