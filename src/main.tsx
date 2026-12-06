import React from 'react'
import ReactDOM from 'react-dom/client'
import './styles.css'
import App from './App'
import { useStore } from './store'

// доступ из консоли разработчика: __hub.getState()
;(window as any).__hub = useStore
;(window as any).__go = (r: string, p?: Record<string, string>) => useStore.getState().go(r, p)

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
