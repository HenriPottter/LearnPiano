import type { ComponentChildren, JSX, RefObject } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { acquireMic, applyMicSettings, chooseMic, micInfo, micState, onMicState, retryMic, switchMic, type MicState } from '../audio/mic.ts'
import type { MicInfo } from '../audio/device.ts'
import { applyVolume, onFreshAudio, unlock } from '../audio/engine.ts'
import { readState, store, useHorn, useStore } from '../state/store.ts'

/** Tatsächliche Breite eines Elements, für Zeichnungen in echten Bildpunkten */
export function useWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const on = () => setW(el.clientWidth)
    const ro = new ResizeObserver(on)
    ro.observe(el)
    on()
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

const P = {
  target: 'M12 4v3M12 17v3M4 12h3M17 12h3M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z',
  play: 'M8 5.500v13l10.500-6.500z',
  stop: 'M7 7h10v10H7z',
  back: 'M14.500 5.500 8 12l6.500 6.500',
  next: 'M9.500 5.500 16 12l-6.500 6.500',
  x: 'M6.500 6.500l11 11M17.500 6.500l-11 11',
  check: 'M5 12.500 10 17.500 19.500 7',
  mic: 'M12 4a2.600 2.600 0 0 0-2.600 2.600v5a2.600 2.600 0 0 0 5.200 0v-5A2.600 2.600 0 0 0 12 4zM6.500 11.500a5.500 5.500 0 0 0 11 0M12 17v3',
  micoff: 'M12 4a2.600 2.600 0 0 0-2.600 2.600v5a2.600 2.600 0 0 0 5.200 0v-5A2.600 2.600 0 0 0 12 4zM6.500 11.500a5.500 5.500 0 0 0 11 0M12 17v3M4.500 4.500l15 15',
  metro: 'M9 4.500h6l3 15H6zM12 15l5-8',
  loop: 'M7 7.500h9a3.500 3.500 0 0 1 3.500 3.500v.5M17 16.500H8A3.500 3.500 0 0 1 4.500 13v-.5M13.500 5l3 2.500-3 2.500M10.500 14l-3 2.500 3 2.500',
  eye: 'M3.500 12C6 7.700 8.800 5.800 12 5.800s6 1.900 8.500 6.200c-2.500 4.300-5.300 6.200-8.500 6.200S6 16.300 3.500 12zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
  ear: 'M8 19c1.500 1.500 4.500 1.500 5-1 .4-2 3.500-3.500 3.500-7.500a5 5 0 0 0-10 0M9.500 10.500a2 2 0 1 1 3.500 1.500c-1 .8-1.500 1.200-1.500 2.500',
  clock: 'M12 4.500a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15zM12 8v4.300l3 1.800',
  plus: 'M12 6v12M6 12h12',
  minus: 'M6 12h12',
  drum: 'M5 9c0-1.700 3.100-3 7-3s7 1.300 7 3-3.100 3-7 3-7-1.300-7-3zM5 9v7c0 1.700 3.100 3 7 3s7-1.300 7-3V9',
  skip: 'M6 5.500 14 12l-8 6.500zM18 5.500v13',
  star: 'M12 4.500l2.300 4.800 5.200.7-3.800 3.700.9 5.300L12 16.500 7.400 19l.9-5.300L4.500 10l5.200-.7z',
  redo: 'M18.500 12a6.500 6.500 0 1 1-2-4.700L18.500 9M18.500 5v4h-4',
}
export function Icon({ n, s = 24, fill }: { n: keyof typeof P; s?: number; fill?: boolean }) {
  return (
    <svg class="icon" width={s} height={s} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={P[n]} />
    </svg>
  )
}

/** Musikzeichen kommen aus der Notenschrift Bravura, weil viele Geräte sie sonst nicht darstellen */
const MUS: Record<string, string> = { '𝄞': '\uE050', '𝄢': '\uE062', '♩': '\uE1D5', '𝅗𝅥': '\uE1D3', '𝅝': '\uE1D2', '♫': '\uE1D7', '♪': '\uE1D7', '𝄽': '\uE4E5', '𝄼': '\uE4E4' }
export function Mus({ children }: { children: string }) {
  const c = MUS[children]
  return c ? <span class={`mus${children === '𝄞' || children === '𝄢' ? ' clef' : ''}`} aria-hidden="true">{c}</span> : <>{children}</>
}
const inline = (s: string) =>
  s.split(/(\*\*[^*]+\*\*|\*[^*]+\*|𝄞|𝄢|♩|𝅗𝅥|𝅝|♫|𝄽|𝄼)/).filter(Boolean).map((p) =>
    p.startsWith('**') ? <strong>{p.slice(2, -2)}</strong> : p.startsWith('*') && p.length > 2 ? <em>{p.slice(1, -1)}</em> : MUS[p] ? <Mus>{p}</Mus> : p)
export function Md({ text }: { text: string }) {
  const out: JSX.Element[] = []
  let li: string[] = []
  const flush = () => { if (li.length) { out.push(<ul>{li.map((x) => <li>{inline(x)}</li>)}</ul>); li = [] } }
  for (const line of text.split('\n')) {
    if (line.startsWith('- ')) li.push(line.slice(2))
    else { flush(); if (line.trim()) out.push(<p>{inline(line)}</p>) }
  }
  flush()
  return <div class="md">{out}</div>
}

export function Stars({ n, s = 20 }: { n: number; s?: number }) {
  return <span class="stars" role="img" aria-label={`${n} von 3 Sternen`}>{[1, 2, 3].map((i) => <span class={i <= n ? 'on' : ''}><Icon n="star" s={s} fill={i <= n} /></span>)}</span>
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, ComponentChildren, string?][]; onChange: (v: T) => void; label: string }) {
  return (
    <div class="seg" role="group" aria-label={label}>
      {options.map(([v, l, aria]) => <button type="button" aria-pressed={v === value} aria-label={aria} class={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>)}
    </div>
  )
}
export function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" class="switch" role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <span class="switch-text"><span>{label}</span>{hint && <small>{hint}</small>}</span>
      <span class={`knob${on ? ' on' : ''}`} />
    </button>
  )
}
export function Stepper({ value, min, max, step = 1, onChange, fmt, label }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string; label: string }) {
  const set = (v: number) => onChange(Math.max(min, Math.min(max, Math.round(v / step) * step)))
  return (
    <div class="stepper" role="group" aria-label={label}>
      <button type="button" aria-label={`${label} verringern`} disabled={value <= min} onClick={() => set(value - step)}><Icon n="minus" s={20} /></button>
      <span class="num" aria-live="polite">{fmt ? fmt(value) : value}</span>
      <button type="button" aria-label={`${label} erhöhen`} disabled={value >= max} onClick={() => set(value + step)}><Icon n="plus" s={20} /></button>
    </div>
  )
}

export function Modal({ title, children, onClose }: { title: string; children: ComponentChildren; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    if (!d.open) d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog ref={ref} class="modal" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div class="modal-in">
        <header><h2>{title}</h2><button type="button" class="icon-btn" aria-label="Schließen" onClick={onClose}><Icon n="x" /></button></header>
        {children}
      </div>
    </dialog>
  )
}

export function useMic(enabled = true): MicState {
  const want = useStore((s) => s.settings.useMic) && enabled
  const [st, set] = useState<MicState>(micState())
  useEffect(() => onMicState(set), [])
  useEffect(() => { if (want) return acquireMic() }, [want])
  return want ? st : 'off'
}

export const MIC_TEXT: Record<MicState, string> = { off: 'Mikrofon aus', starting: 'Startet', on: 'Hört zu', denied: 'Kein Zugriff', lost: 'Mikrofon weg', unavailable: 'Kein Mikrofon' }
/** Das Mikrofon, das gerade zuhört oder zuletzt zugehört hat */
export function useMicInfo(): MicInfo | null {
  const [info, set] = useState<MicInfo | null>(micInfo())
  useEffect(() => onMicState(() => set(micInfo())), [])
  return info
}
/** Name des Mikrofons, bei einem Headset mit Warnung und Ausweg */
export function MicSource({ live }: { live?: boolean }) {
  const info = useMicInfo()
  const from = useStore((s) => s.settings.micFrom)
  const horn = useHorn()
  const [st, set] = useState<MicState>(micState())
  useEffect(() => onMicState(set), [])
  if (!info || (live && st !== 'on')) return null
  return (
    <div class="mic-source" role="status">
      <p>{st === 'on' ? 'Es hört zu' : 'Zuletzt hat zugehört'}: <b>{info.name}</b></p>
      {info.kind === 'headset' && <>
        <p>Dieses Mikrofon ist für Sprache gebaut und unterdrückt den Klang {horn ? 'der Trompete' : 'des Klaviers'}. Deshalb fehlen Töne, auch wenn du richtig spielst.</p>
        {from === 'system'
          ? <button type="button" class="btn primary" onClick={() => chooseMic('builtin')}><Icon n="mic" s={20} />Eingebautes Mikrofon nehmen</button>
          : <p>Das eingebaute Mikrofon hat dein Gerät gerade nicht freigegeben. Trenne das Headset, oder stell auf dem iPad im Kontrollzentrum den Audioeingang auf das iPad-Mikrofon.</p>}
      </>}
    </div>
  )
}
/** Schalter für das Mikrofon und, wenn es fehlt, der Weg zurück */
export function MicSwitch({ hint }: { hint: string }) {
  const use = useStore((s) => s.settings.useMic)
  const horn = useHorn()
  const [st, set] = useState<MicState>(micState())
  useEffect(() => onMicState(set), [])
  const [asked, setAsked] = useState(false)
  const ask = () => { void retryMic().then((ok) => setAsked(!ok)) }
  return (
    <>
      <Switch label={`${horn ? 'Trompete' : 'Klavier'} über das Mikrofon erkennen`} hint={hint} on={use} onChange={switchMic} />
      {use && (st === 'denied' || st === 'lost' || st === 'unavailable') && (
        <div class="mic-help" role="status">
          <p>{st === 'denied' ? 'Das Mikrofon ist gerade nicht freigegeben.' : st === 'lost' ? 'Das Gerät hat der App das Mikrofon weggenommen, zum Beispiel für einen Anruf oder eine andere App.' : 'Auf diesem Gerät wurde kein Mikrofon gefunden.'}</p>
          <button type="button" class="btn primary" onClick={ask}><Icon n="mic" s={20} />{st === 'denied' ? 'Zugriff erneut anfragen' : 'Mikrofon wieder einschalten'}</button>
          {asked && <p class="muted small">Kommt keine Nachfrage, schließ die App ganz und öffne sie neu. Hilft das nicht, erlaube das Mikrofon in den Einstellungen deines Geräts für den Browser. Bis dahin kannst du ohne Mikrofon weiterüben.</p>}
        </div>
      )}
    </>
  )
}

/** Hält an, was im Takt läuft, sobald die App einen neuen Klangkanal bekommt */
export function useFreshAudio(stop: () => void) {
  const now = useRef(stop)
  now.current = stop
  useEffect(() => onFreshAudio(() => now.current()), [])
}
/** Bildschirm während des Übens nicht abdunkeln */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let gone = false
    const get = async () => {
      try {
        if (document.visibilityState !== 'visible') return
        lock = await navigator.wakeLock?.request('screen')
        if (gone) void lock?.release()
      } catch { /* nicht unterstützt oder Akku schwach */ }
    }
    void get()
    document.addEventListener('visibilitychange', get)
    return () => { gone = true; document.removeEventListener('visibilitychange', get); void lock?.release().catch(() => {}) }
  }, [])
}

/** Regler: Der Steg teilt die Saite, links davon klingt sie */
export function Regler({ value, min = 0, max = 1, step = 0.05, label, onInput, onChange }: { value: number; min?: number; max?: number; step?: number; label: string; onInput: (v: number) => void; onChange?: () => void }) {
  return <input class="regler" type="range" aria-label={label} min={min} max={max} step={step} value={value} style={{ '--v': (value - min) / (max - min) }} onInput={(e) => onInput(+e.currentTarget.value)} onChange={onChange} />
}

export function Bar({ v, max = 100, label }: { v: number; max?: number; label?: string }) {
  return <div class="bar" role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={max}><i style={{ width: `${Math.max(0, Math.min(1, v / max)) * 100}%` }} /></div>
}

/** Knopf, der einen gesicherten Stand aus einer Datei lädt. `say` erfährt, was dabei herauskam. */
export function LoadState({ big, say }: { big?: boolean; say: (text: string) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const load = async (f?: File) => {
    if (!f) return
    try {
      // Alte Dateien werden dabei in Kompetenzen umgerechnet, die Übersicht zeigt das Ergebnis
      store.replace(readState(JSON.parse(await f.text())))
      applyVolume()
      applyMicSettings()
      say('Dein Stand wurde geladen.')
    } catch { say('Diese Datei enthält keinen gültigen Lernstand. Es wurde nichts geändert.') }
    if (file.current) file.current.value = ''
  }
  return (
    <>
      <button type="button" class={`btn${big ? ' big' : ''}`} onClick={() => file.current?.click()}>Stand laden</button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void load(e.currentTarget.files?.[0])} />
    </>
  )
}

/** Fußzeile einer Aufgabe: Weiter liegt immer unten rechts */
export const Foot = ({ children }: { children?: ComponentChildren }) => <div class="foot">{children}</div>

/** Jede Berührung schaltet den Ton frei: Safari erlaubt ihn erst beim Loslassen, andere Browser schon beim Berühren */
if (typeof document !== 'undefined') for (const t of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(t, () => void unlock(), { capture: true, passive: true })

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
