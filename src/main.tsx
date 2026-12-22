import './presentation/bootstrapPresentation'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { AppErrorBoundary } from './components/ui/AppErrorBoundary'
import { installNativeDragGuard } from './utils/nativeDragGuard'
import { installPhoneLayout } from './mobile/phoneLayout'
import './index.css'
import './mobile/phone.css'
import './ui-system/tokens.css'

installPhoneLayout()
installNativeDragGuard()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary><App /></AppErrorBoundary>
  </React.StrictMode>
)
