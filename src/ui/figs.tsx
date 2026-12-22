import type { FigName } from '../content/index.ts'

/** Schlichte Strichzeichnungen für die Technik-Erklärungen */
export function Fig({ name }: { name: FigName }) {
  if (name === 'posture') return (
    <svg class="fig" viewBox="0 0 420 260" role="img" aria-label="Sitzhaltung: Rücken aufrecht, Unterarme waagerecht, Füße am Boden">
      <path class="soft" d="M286 122h120v24H286zM300 146h14v94h-14zM378 40h20v82h-20z" />
      <path class="soft" d="M92 176h92v14H92zM104 190h9v50h-9zM164 190h9v50h-9z" />
      <path class="ln" d="M20 240h390" />
      <circle class="body" cx="158" cy="46" r="21" />
      <path class="limb" d="M150 76c-10 26-14 60-12 98" />
      <path class="limb" d="M140 174l84 4 6 60 26 0" />
      <path class="limb arm" d="M152 86c2 18 10 32 22 42l116-7" />
      <path class="guide" d="M174 128H316M150 24V190" />
      <text x="196" y="112">Unterarm waagerecht</text>
      <text x="24" y="112">Rücken lang,</text><text x="24" y="130">Schultern locker</text>
      <text x="196" y="256">Füße am Boden</text>
    </svg>
  )
  if (name === 'fingers') {
    const hand = (flip: boolean) => (
      <g transform={flip ? 'translate(190 0) scale(-1 1)' : ''}>
        <path class="hand" d="M40 210c-6-30-22-44-34-62-6-10 6-20 16-11l24 24 2-92c0-14 20-14 21 0l3 66 4-88c1-14 21-14 21 0l2 88 7-76c1-13 20-12 20 2l-2 84 12-50c4-13 21-9 19 4l-12 82c-3 14-8 22-10 29z" />
      </g>
    )
    const num = [[14, 134], [58, 58], [88, 36], [120, 50], [146, 86]]
    return (
      <svg class="fig" viewBox="0 0 440 230" role="img" aria-label="Fingernummern: Daumen 1 bis kleiner Finger 5, in beiden Händen">
        <g transform="translate(10 0)">{hand(true)}{num.map(([x, y], i) => <text class="n" x={190 - x} y={y}>{i + 1}</text>)}<text x="62" y="226">Links</text></g>
        <g transform="translate(236 0)">{hand(false)}{num.map(([x, y], i) => <text class="n" x={x} y={y}>{i + 1}</text>)}<text x="66" y="226">Rechts</text></g>
      </svg>
    )
  }
  if (name === 'thumb') {
    const f = [1, 2, 3, 1, 2, 3, 4, 5]
    return (
      <svg class="fig" viewBox="0 0 420 190" role="img" aria-label="Fingersatz der Tonleiter: 1 2 3, Daumen unter, 1 2 3 4 5">
        {f.map((n, i) => <g><rect class="k" x={10 + i * 50} y="70" width="48" height="100" rx="5" /><circle class={i === 0 || i === 3 ? 'dot th' : 'dot'} cx={34 + i * 50} cy="142" r="15" /><text class="n inv" x={34 + i * 50} y="147">{n}</text></g>)}
        {[0, 1, 3, 4, 5].map((i) => <rect class="bk" x={45 + i * 50} y="70" width="28" height="58" rx="3" />)}
        <path class="arc" d="M142 122C150 40 176 40 183 118" /><path class="arc" d="M176 108l7 12 8-11" />
        <text x="96" y="34">Daumen wandert unter der Hand durch</text>
      </svg>
    )
  }
  return (
    <svg class="fig" viewBox="0 0 420 170" role="img" aria-label="Pedalwechsel: Hand spielt, Fuß geht kurz hoch und gleich wieder runter">
      <text x="6" y="46">Hände</text><text x="6" y="126">Fuß</text>
      {[0, 1, 2].map((i) => <g><rect class="body" x={76 + i * 112} y="24" width="98" height="32" rx="6" /><text class="inv" x={92 + i * 112} y="46">Akkord {i + 1}</text></g>)}
      <path class="limb" d="M76 100h8l12 30h88l6-30h8l12 30h78l6-30h8l12 30h84" />
      <path class="guide" d="M188 14v136M300 14v136" />
      <text x="196" y="94">hoch</text><text x="214" y="152">runter</text>
    </svg>
  )
}
