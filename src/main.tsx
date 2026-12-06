import React from 'react'
import ReactDOM from 'react-dom/client'
import './styles.css'
import App from './App'
import { useStore } from './store'

// доступ из консоли разработчика: __hub.getState()
;(window as any).__hub = useStore
;(window as any).__go = (r: string, p?: Record<string, string>) => useStore.getState().go(r, p)

// Веб-версия (сайт / «На экран Домой»): офлайн-режим и защита данных от автоочистки браузера
if (!('__TAURI_INTERNALS__' in window) && location.protocol === 'https:' && 'serviceWorker' in navigator && !location.hostname.endsWith('claude.ai') && !location.hostname.includes('claudeusercontent')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
    navigator.storage?.persist?.().catch(() => {})
  })
}

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>)
