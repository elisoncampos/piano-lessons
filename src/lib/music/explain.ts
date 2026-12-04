import type { BuiltChord } from "./chords"
import { FINGER_NAMES, type Hand } from "./fingering"
import { semitonesLabel } from "./intervals"
import { formatNote, type Notation } from "./notes"
import type { BuiltScale } from "./scales"

/** "a, b e c" */
export function joinList(items: string[]) {
  if (items.length <= 1) return items[0] ?? ""
  return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`
}

/** How each chord type sounds, in plain words. */
export const CHORD_FEEL: Record<string, string> = {
  maj: "som alegre e estável",
  min: "som mais triste, introspectivo",
  dim: "som tenso, que pede para resolver",
  aug: "som de suspense, meio de sonho",
  "5": "som cru e forte, nem maior nem menor",
  sus2: "som aberto, como se estivesse no ar",
  sus4: "som suspenso, que quer voltar para o acorde maior",
  "7sus4": "uma dominante mais suave",
  maj7: "som suave e sofisticado, a cara da bossa nova",
  "7": "tensão que pede para voltar à tônica",
  m7: "som suave e relaxado",
  m7b5: "som sombrio e instável",
  dim7: "som muito tenso, de cena de suspense",
  mMaj7: "som misterioso, de filme noir",
  "6": "som doce, meio retrô",
  m6: "som melancólico, com cara de tango e jazz",
  "7#5": "uma dominante com tensão extra",
  "maj7#5": "som brilhante e estranho",
  add9: "som brilhante e moderno",
  madd9: "som melancólico e moderno",
  "6/9": "o acorde de repouso da bossa nova",
  "9": "som de funk e soul",
  maj9: "som rico, de MPB e neo-soul",
  m9: "som macio, de neo-soul",
  "7b9": "uma dominante bem tensa",
  "7#9": "som sujo e bluesy",
  "13": "uma dominante encorpada, de jazz",
  m11: "som aberto e moderno",
  "maj7#11": "o som do modo lídio, flutuante",
}

/** "Comece no C. Suba 4 semitons até o E e mais 3 até o G." */
export function chordRecipe(chord: BuiltChord, notation: Notation) {
  const tones = [...chord.tones].sort((a, b) => a.semitones - b.semitones)
  const steps: string[] = []
  for (let i = 1; i < tones.length; i++) {
    const d = tones[i].semitones - tones[i - 1].semitones
    const name = formatNote(tones[i].spelled, notation)
    steps.push(i === 1 ? `suba ${d} semitons até o ${name}` : `mais ${d} até o ${name}`)
  }
  return `Comece no ${formatNote(chord.root, notation)}, ${joinList(steps)}.`
}

/** "C com o polegar (1), E com o médio (3) e G com o mindinho (5)" */
export function fingerSentence(names: string[], fingers: number[]) {
  return joinList(names.map((n, i) => `${n} com o ${FINGER_NAMES[fingers[i]]} (${fingers[i]})`))
}

/** Human walkthrough of an ascending scale fingering. */
export function scaleFingerSteps(scale: BuiltScale, fingers: number[], hand: Hand, notation: Notation) {
  const names = fingers.map((_, i) => formatNote(scale.notes[i % scale.notes.length].spelled, notation))
  const parts: string[] = [`Comece com o ${FINGER_NAMES[fingers[0]]} (${fingers[0]}) no ${names[0]}.`]
  for (let i = 1; i < fingers.length; i++) {
    if (hand === "right" && fingers[i] === 1) {
      parts.push(
        `Depois do ${names[i - 1]} (dedo ${fingers[i - 1]}), passe o polegar por baixo até o ${names[i]}.`
      )
    } else if (hand === "left" && fingers[i] > fingers[i - 1]) {
      parts.push(
        `Depois do ${names[i - 1]} (dedo ${fingers[i - 1]}), cruze o dedo ${fingers[i]} por cima do polegar até o ${names[i]}.`
      )
    }
  }
  parts.push(`Termine com o ${FINGER_NAMES[fingers[fingers.length - 1]]} (${fingers[fingers.length - 1]}).`)
  return parts
}

export function stepsSentence(scale: BuiltScale) {
  const big = scale.steps.filter((s) => s === 3).length
  const halves = scale.steps
    .map((s, i) => (s === 1 ? i : -1))
    .filter((i) => i >= 0)
    .map((i) => `entre o ${i + 1}º e o ${i + 2}º`)
  const bits: string[] = []
  if (halves.length) bits.push(`os semitons ficam ${joinList(halves)}`)
  if (big) bits.push(`há ${big === 1 ? "um salto" : `${big} saltos`} de ${semitonesLabel(3)}`)
  return bits.length ? `Repare: ${joinList(bits)}.` : ""
}

/** How each scale sounds, in one plain sentence. */
export const SCALE_FEEL: Record<string, string> = {
  major: "A escala mais usada de todas. Soa alegre e resolvida.",
  minor: "A versão triste da escala maior.",
  "harmonic-minor": "Uma escala menor com um toque clássico, meio árabe.",
  "melodic-minor": "Uma escala menor mais suave, muito usada no jazz.",
  dorian: "Menor, mas com um brilho. Soa como funk e soul.",
  phrygian: "Menor e sombria, com cara de flamenco.",
  lydian: "Maior e flutuante, como trilha de sonho.",
  mixolydian: "Maior com um jeito de rock e blues.",
  locrian: "A mais instável de todas. Quase ninguém usa sozinha.",
  "major-pentatonic": "Só 5 notas, alegre e difícil de errar.",
  "minor-pentatonic": "Só 5 notas, a escala do rock e do blues.",
  blues: "A pentatônica com uma nota a mais, a do blues.",
}
