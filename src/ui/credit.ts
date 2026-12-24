import { useRef } from 'preact/hooks'
import type { SkillId } from '../content/skills.ts'
import { creditFree } from '../state/game.ts'
import { dayKey, store } from '../state/store.ts'

const spent = () => store.get().activity[dayKey()] ?? 0
/**
 * Freies Üben: Jede fertige Übung rechnet die Zeit seit der letzten Gutschrift dem Kreis an.
 * `plan` ist die übliche Dauer in Minuten, sie begrenzt den Zuwachs nach unten und oben.
 */
export function useCredit(skill: SkillId | null) {
  const from = useRef(spent())
  return (score: number | null, plan = 2, quiet = false) => {
    const now = spent()
    if (skill) creditFree(skill, Math.max(0, now - from.current), score, plan, quiet)
    from.current = now
  }
}
