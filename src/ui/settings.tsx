import { useRef, useState } from 'preact/hooks'
import { applyVolume, playNote } from '../audio/engine.ts'
import { applyMicSettings, chooseMic } from '../audio/mic.ts'
import { dayKey, readState, saveFailed, setSettings, setTrumpet, setTuning, SPLIT_AUDIO, store, tuningOf, useHorn, useStore } from '../state/store.ts'
import { BUILD, longDate, VERSIONS } from '../versions.ts'
import { Icon, MicSource, MicSwitch, Modal, Regler, Seg, Stepper, Switch } from './kit.tsx'
import { go } from './nav.ts'

export function SettingsPage() {
  const s = useStore((x) => x.settings)
  const horn = useHorn()
  const reads = useStore((x) => x.trumpet.reads)
  const { a4, gate } = tuningOf(useStore((x) => x))
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [reset, setReset] = useState(false)
  const exportData = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(store.get(), null, 1)], { type: 'application/json' }))
    a.download = `klavier-stand-${dayKey()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    setMsg('Dein Stand wurde als Datei gespeichert.')
  }
  const importData = async (f?: File) => {
    if (!f) return
    try {
      // Alte Dateien werden dabei in Kompetenzen umgerechnet, die Übersicht zeigt das Ergebnis
      store.replace(readState(JSON.parse(await f.text())))
      applyVolume()
      applyMicSettings()
      setMsg('Dein Stand wurde geladen.')
    } catch { setMsg('Diese Datei enthält keinen gültigen Lernstand. Es wurde nichts geändert.') }
    if (file.current) file.current.value = ''
  }
  const loud = horn ? 'Lautstärke der Töne' : 'Klavierlautstärke'
  return (
    <div class="page narrow">
      <header class="page-head"><h1>Einstellungen</h1></header>
      <section class="group"><h2>Mikrofon</h2>
        <MicSwitch hint="Läuft vollständig auf deinem Gerät." />
        <div class="field"><span>Zuhören mit</span><Seg label="Zuhören mit" value={s.micFrom} onChange={chooseMic} options={[['builtin', 'Eingebautem Mikrofon'], ['system', 'Wahl des Geräts']]} /></div>
        <p class="muted small">Mit AirPods wählt das Gerät oft deren Mikrofon, und das unterdrückt {horn ? 'die Trompete' : 'das Klavier'}. Kommt mit dem eingebauten Mikrofon der Ton der App aus dem Lautsprecher statt aus den Kopfhörern, stell hier auf „Wahl des Geräts“.</p>
        <MicSource />
        {(!horn || SPLIT_AUDIO) && <Switch label="Ich übe mit Kopfhörern" hint="Dann darf die App mitspielen, während sie zuhört." on={s.headphones} onChange={(headphones) => setSettings({ headphones })} />}
        <div class="field"><span>Stimmung {horn ? 'der Trompete' : 'des Klaviers'}</span><Stepper label="Stimmung" value={a4} min={415} max={466} step={0.5} onChange={(v) => { setTuning({ a4: v }); applyMicSettings() }} fmt={(v) => `${v.toLocaleString('de-DE')} Hz`} /></div>
        <div class="field"><span>Empfindlichkeit</span><Stepper label="Empfindlichkeit" value={-gate} min={38} max={72} step={2} onChange={(v) => { setTuning({ gate: -v }); applyMicSettings() }} fmt={(v) => (v < 48 ? 'gering' : v < 60 ? 'mittel' : 'hoch')} /></div>
        <button type="button" class="btn" onClick={() => go({ name: 'mic' })}><Icon n="mic" s={20} />Einrichtung wiederholen</button>
      </section>
      <section class="group"><h2>Bewertung und Hilfen</h2>
        <div class="field"><span>Genauigkeit</span><Seg label="Genauigkeit" value={s.strict} onChange={(strict) => setSettings({ strict })} options={[['locker', 'Locker'], ['normal', 'Normal'], ['genau', 'Genau']]} /></div>
        <div class="field"><span>Notennamen im Bild</span><Seg label="Notennamen im Bild" value={s.noteNames} onChange={(noteNames) => setSettings({ noteNames })} options={[['auto', 'Automatisch'], ['on', 'An'], ['off', 'Aus']]} /></div>
        {horn ? <Switch label="Ich lese schon Noten" hint="Dann fallen Erklärungen und Tonnamen dazu weg." on={reads === true} onChange={(v) => setTrumpet({ reads: v })} />
          : <Switch label="Fingersatz anzeigen" on={s.fingers} onChange={(fingers) => setSettings({ fingers })} />}
        <Switch label={horn ? 'Griffe vorsagen' : 'Tasten vorsagen'} hint={horn ? 'Zeigt zu jeder Note die Ventile.' : 'Mit jeder Stufe in Notenlesen wartet die Hilfe etwas länger.'} on={s.keyHints} onChange={(keyHints) => setSettings({ keyHints })} />
      </section>
      <section class="group"><h2>Klang</h2>
        <div class="field"><span>{loud}</span><Regler label={loud} value={s.volume} onInput={(volume) => { setSettings({ volume }); applyVolume() }} onChange={() => playNote(60, 0, 0.8, 0.7, horn ? 'trumpet' : 'piano')} /></div>
        <div class="field"><span>Metronomlautstärke</span><Regler label="Metronomlautstärke" value={s.clickVolume} onInput={(clickVolume) => { setSettings({ clickVolume }); applyVolume() }} /></div>
        <Switch label="Erfolgsklänge" hint="Auch die Töne der Noten, die am Ende einer Lektion in die Kreise fliegen." on={s.effects} onChange={(effects) => setSettings({ effects })} />
      </section>
      <section class="group"><h2>Darstellung</h2>
        <div class="field"><span>Farbschema</span><Seg label="Farbschema" value={s.theme} onChange={(theme) => setSettings({ theme })} options={[['auto', 'Automatisch'], ['light', 'Hell'], ['dark', 'Dunkel']]} /></div>
        <div class="field"><span>Tonnamen</span><Seg label="Tonnamen" value={s.names} onChange={(names) => setSettings({ names })} options={[['de', 'Deutsch (H, B)'], ['int', 'International (B, B♭)']]} /></div>
        <div class="field"><span>Notenbild</span><Seg label="Notenbild" value={s.layout} onChange={(layout) => setSettings({ layout })} options={[['line', 'Laufende Zeile'], ['page', 'Seite']]} /></div>
        <div class="field"><span>Notengröße</span><Stepper label="Notengröße" value={Math.round(s.zoom * 100)} min={70} max={170} step={10} onChange={(v) => setSettings({ zoom: v / 100 })} fmt={(v) => `${v} %`} /></div>
        <div class="field"><span>Tagesziel</span><Stepper label="Tagesziel" value={s.goalMinutes} min={5} max={120} step={5} onChange={(goalMinutes) => setSettings({ goalMinutes })} fmt={(v) => `${v} Min.`} /></div>
      </section>
      <section class="group"><h2>Lernstand</h2>
        <p class="muted">Alles wird nur in diesem Browser gespeichert. Sichere deinen Stand gelegentlich als Datei, besonders vor einem Gerätewechsel. Dateien aus der Zeit des Lehrgangs rechnet die App beim Laden in Kompetenzen um.</p>
        <div class="row wrap"><button type="button" class="btn" onClick={exportData}>Stand sichern</button><button type="button" class="btn" onClick={() => file.current?.click()}>Stand laden</button>
          {!horn && <button type="button" class="btn" onClick={() => go({ name: 'placement' })}>Einstufung wiederholen</button>}<button type="button" class="btn danger" onClick={() => setReset(true)}>Zurücksetzen</button></div>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void importData(e.currentTarget.files?.[0])} />
        {msg && <p role="status">{msg}</p>}
        {saveFailed && <p role="alert"><b>Dieser Browser speichert gerade nichts.</b> Sichere deinen Stand als Datei und gib Speicherplatz frei, sonst geht er beim Schließen verloren.</p>}
      </section>
      <section class="group"><h2>Version</h2>
        <p class="version"><b>{VERSIONS[0].nr}</b><span class="muted">vom {longDate(VERSIONS[0].date)}{BUILD && `, Stand ${BUILD}`}</span></p>
        <details class="versions"><summary>Was sich geändert hat</summary>
          {VERSIONS.map((v) => <section><h3>{v.nr} <span class="muted small">{longDate(v.date)}</span></h3><ul>{v.notes.map((n) => <li>{n}</li>)}</ul></section>)}
        </details>
      </section>
      <section class="credits muted small"><p>Klavierklang: Salamander Grand Piano von Alexander Holm, CC BY 3.0, gekürzt und komprimiert. Trompetenklang: VSCO 2 Community Edition von Versilian Studios, gespielt und aufgenommen von Sam Gossner und Simon Dalzell, CC0, gekürzt und komprimiert. Klassische Notentexte: gemeinfreie Ausgaben des Mutopia Project, teils ohne Verzierungen und Wiederholungen. Notensatz: VexFlow mit der Schrift Bravura. Schrift: Archivo (SIL OFL).</p></section>
      {reset && <Modal title="Lernstand löschen?" onClose={() => setReset(false)}><p>Kompetenzen, Sterne, Punkte und Serie werden auf diesem Gerät gelöscht. Das lässt sich nur mit einer gesicherten Datei rückgängig machen.</p><div class="row end wrap"><button type="button" class="btn" onClick={() => setReset(false)}>Behalten</button><button type="button" class="btn danger" onClick={() => { store.reset(); applyMicSettings(); setReset(false); go({ name: 'home' }, true) }}>Endgültig löschen</button></div></Modal>}
    </div>
  )
}
