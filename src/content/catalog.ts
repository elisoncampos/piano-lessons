import type { Locale } from "@/i18n/locales"
import { FOUNDATIONS_EN, LESSONS_EN, PARTS_EN, PIECES_EN } from "./en/copy"
import { foundations, readings, type Foundation } from "./foundations"
import {
  LESSONS as LESSONS_PT,
  PARTS as PARTS_PT,
  type Lesson,
  type Part,
  type PartId,
} from "./lessons"
import type { Piece } from "@/lib/music/melody"

export function partsFor(locale: Locale): Part[] {
  if (locale !== "en") return PARTS_PT
  return PARTS_PT.map((part) => {
    const copy = PARTS_EN[part.id]
    return { ...part, title: copy.title, goal: copy.goal ?? part.goal }
  })
}

export function partTitle(id: PartId, locale: Locale) {
  return partsFor(locale).find((p) => p.id === id)?.title ?? id
}

export function lessonsFor(locale: Locale): Lesson[] {
  if (locale !== "en") return LESSONS_PT
  return LESSONS_PT.map((lesson) => {
    const copy = LESSONS_EN[lesson.id]
    if (!copy) return lesson
    return {
      ...lesson,
      title: copy.title,
      steps: lesson.steps.map((step, i) => {
        const s = copy.steps[i]
        if (!s) return step
        return {
          ...step,
          title: s.title,
          text: s.text ?? step.text,
          link: step.link
            ? { ...step.link, label: s.linkLabel ?? step.link.label }
            : step.link,
        }
      }),
    }
  })
}

export function lessonById(id: string, locale: Locale): Lesson | undefined {
  return lessonsFor(locale).find((l) => l.id === id)
}

export function foundationsFor(locale: Locale): Foundation[] {
  const units = [...foundations, ...readings]
  if (locale !== "en") return units
  return units.map((unit) => {
    const copy = FOUNDATIONS_EN[unit.id]
    if (!copy) return unit
    return {
      ...unit,
      title: copy.title,
      aim: copy.aim,
      question: copy.question,
      answers: copy.answers,
      explanation: copy.explanation,
      steps: unit.steps.map((step, i) => {
        const s = copy.steps[i]
        return s ? { ...step, title: s.title, text: s.text, hint: s.hint } : step
      }),
      music: localizePiece(unit.music, locale),
    }
  })
}

export function foundationUnit(id: string, locale: Locale) {
  return foundationsFor(locale).find((unit) => unit.id === id)
}

export function localizePiece<T extends Piece>(piece: T, locale: Locale): T {
  if (locale !== "en") return piece
  const copy = PIECES_EN[piece.id]
  if (!copy) return piece
  return {
    ...piece,
    title: copy.title,
    credit: copy.credit ?? piece.credit,
    about: copy.about ?? piece.about,
  }
}
