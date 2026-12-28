import { HandIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  chordFingering,
  chordHands,
  fingerSentence,
  formatNote,
  mod12,
  neutralSpelling,
  type Notation,
  type Hand,
} from "@/lib/music"

interface HandGuideProps {
  /** the voicing, as MIDI notes */
  notes: number[]
  /** pc → contextual note name */
  spelling?: Record<number, string>
  notation: Notation
  className?: string
  hand?: Hand
}

/** "Mão direita: C com o polegar (1), E com o médio (3) e G com o mindinho (5)." */
export function HandGuide({ notes, spelling, notation, className, hand }: HandGuideProps) {
  const name = (m: number) => spelling?.[mod12(m)] ?? formatNote(neutralSpelling(m), notation)
  const plan = chordHands(notes)
  const lines: { hand: string; text: string; muted?: boolean }[] = []

  if (plan.left && plan.right) {
    lines.push({ hand: "Mão esquerda", text: fingerSentence(plan.left.notes.map(name), plan.left.fingers) })
    lines.push({ hand: "Mão direita", text: fingerSentence(plan.right.notes.map(name), plan.right.fingers) })
  } else if (plan.right) {
    if (hand !== "left") lines.push({ hand: "Mão direita", text: fingerSentence(plan.right.notes.map(name), plan.right.fingers) })
    const lh = chordFingering(notes, "left")
    if (lh && hand !== "right") lines.push({ hand: "Mão esquerda", text: fingerSentence(notes.map(name), lh), muted: !hand })
  }
  if (!lines.length) return null

  return (
    <div className={cn("flex gap-3 text-lg", className)}>
      <HandIcon className="mt-1 size-5 shrink-0 text-amber-500" aria-hidden />
      <div className="flex flex-col gap-1">
        {lines.map((l) => (
          <p key={l.hand} className={cn(l.muted && "text-muted-foreground")}>
            <span className="font-medium">{l.hand}:</span> {l.text}.
          </p>
        ))}
      </div>
    </div>
  )
}
