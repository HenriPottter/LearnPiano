import { render } from 'preact'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/figtree'
import './styles.css'
import { App } from './app.tsx'
import { loadVex } from './ui/sheet.ts'

render(<App />, document.getElementById('app')!)
void loadVex()

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}))
  // Speicher dauerhaft anfordern, damit der Lernstand nicht automatisch gelöscht wird
  void navigator.storage?.persist?.().catch(() => false)
}
