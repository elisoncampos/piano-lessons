import { CameraIcon, PowerIcon, ScanLineIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useHasMidi } from "@/hooks/use-has-midi"
import { FINGER_NAMES } from "@/lib/music/fingering"
import { around, type Course } from "@/lib/teacher/course"
import type { Task } from "@/lib/teacher/plan"
import { matches, postureAt, summarize, type Finger, type Sample } from "@/lib/vision/analysis"
import { useSettings } from "@/store/settings"
import { noteLabel } from "../labels"
import { Preview } from "./camera-setup"
import type { Camera } from "./use-camera"

export function CameraControls({
  camera,
  open,
  disabled,
}: {
  camera: Camera
  open: () => void
  disabled: boolean
}) {
  return (
    <div className="flex items-center gap-1">
      <Button
        size="sm"
        variant="outline"
        aria-label={camera.calibration ? "Ajustar câmera" : "Câmera"}
        onClick={open}
        disabled={disabled}
      >
        <CameraIcon className={camera.calibration ? "text-emerald-500" : ""} />
        <span className="max-sm:hidden">{camera.calibration ? "Ajustar câmera" : "Câmera"}</span>
        <span className="sm:hidden">Câmera</span>
      </Button>
      {camera.stream && (
        <Button
          variant="ghost"
          size="icon"
          aria-label="Desligar câmera"
          title="Desligar câmera"
          onClick={() => camera.stop()}
        >
          <PowerIcon />
        </Button>
      )}
    </div>
  )
}

const describe = ({ finger, hand }: Finger) =>
  FINGER_NAMES[finger] + " (" + finger + ") da " + (hand === "right" ? "direita" : "esquerda")
const postureTip = {
  flat: "Os dedos parecem esticados nos últimos toques. Experimente uma curva leve.",
  sideways: "A mão parece inclinada de lado. Confira se o pulso está acompanhando o movimento.",
}

export function LiveFeedback({
  camera,
  course,
  samples,
  memory,
}: {
  camera: Camera
  course: Course
  samples: Sample[]
  memory: boolean
}) {
  const midi = useHasMidi()
  const notation = useSettings((s) => s.notation)
  if (!camera.calibration)
    return camera.error && !camera.editing ? (
      <p role="status" className="text-center text-sm text-muted-foreground">
        {camera.error}
      </p>
    ) : null
  const [lo, hi] = camera.calibration.range
  const last = samples.at(-1)
  const posture = postureAt(samples)
  const note = last && noteLabel(course, last.midi, notation)
  function tip() {
    if (!midi) return "Conecte o piano MIDI para conferir o dedilhado."
    if (!camera.hands) return "Mostre as pontas dos dedos e os pulsos à câmera."
    if (memory) return "Vou comentar o dedilhado no fim do trecho."
    if (!last) return "Toque no piano MIDI para conferir o dedilhado."
    if (last.midi < lo || last.midi > hi) return "Tecla fora da área calibrada. Ajuste a câmera."
    if (!last.observed) return "Não vi o dedo com clareza em " + note + ". Continue tocando."
    if (!matches(last)) {
      const crossing = course.targets.crossing?.includes(last.index)
      return (
        note +
        " · Parece que você usou o " +
        describe(last.observed) +
        ". Experimente o " +
        describe(last.expected) +
        "." +
        (crossing ? " Observe a passagem do polegar." : "")
      )
    }
    if (posture) return postureTip[posture]
    return note + " · " + describe(last.observed) + ". Igual ao dedilhado sugerido."
  }
  return (
    <div className="flex items-center gap-3 rounded-2xl border bg-card p-3 lg:col-start-2 lg:row-start-1 lg:row-end-5 lg:flex-col lg:items-stretch lg:justify-center lg:self-center lg:p-4">
      <div className="relative w-24 shrink-0 overflow-hidden rounded-xl bg-black max-sm:w-16 lg:w-full">
        <Preview camera={camera} />
      </div>
      <div className="space-y-0.5 lg:min-h-24 lg:space-y-2">
        <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <span className="size-1.5 rounded-full bg-emerald-500" />
          Câmera ligada · {camera.hands === 1 ? "1 mão" : (camera.hands ?? 0) + " mãos"}
        </p>
        <p role="status" className="text-sm leading-snug">
          {tip()}
        </p>
      </div>
    </div>
  )
}

export function FingerReport({
  course,
  samples,
  start,
}: {
  course: Course
  samples: Sample[]
  start: (task: Task) => void
}) {
  const notation = useSettings((s) => s.notation)
  if (!samples.length) return null
  const { seen, matched, differences, pose } = summarize(samples)
  const focus = differences[0]
  const unknown = samples.length - seen
  return (
    <div className="space-y-2 rounded-xl border border-teal-500/30 bg-teal-500/5 p-4 text-sm" aria-live="polite">
      <p className="flex items-center gap-2 font-medium">
        <CameraIcon className="size-4 text-teal-600 dark:text-teal-400" />
        Dedilhado estimado
      </p>
      {seen > 0 && (
        <p>
          {seen === 1
            ? matched
              ? "O toque identificado seguiu o dedilhado sugerido."
              : "O toque identificado usou outro dedilhado."
            : matched + " de " + seen + " toques identificados seguiram o dedilhado sugerido."}
        </p>
      )}
      {unknown > 0 && (
        <p className="text-muted-foreground">
          {unknown === 1 ? "1 toque inconclusivo" : unknown + " toques inconclusivos"}. A câmera não altera sua
          nota.
        </p>
      )}
      {focus?.observed && (
        <p>
          Em {noteLabel(course, focus.midi, notation)}, a câmera indicou o {describe(focus.observed)}. Tente também
          o {describe(focus.expected)}.
        </p>
      )}
      {pose?.observed?.posture && <p>{postureTip[pose.observed.posture]}</p>}
      {(focus || pose) && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const hit = focus ?? pose!
            const note = course.steps[hit.index].notes.find(
              (n) => n.finger === hit.expected.finger && n.hand === hit.expected.hand
            )
            start({
              ...around(course, hit.index),
              offset: note ? hit.midi - note.midi : 0,
              level: 1,
              kind: "fingering-review",
              title: "Revisão de dedilhado",
              focus: course.targets.crossing?.includes(hit.index) ? "crossing" : undefined,
            })
          }}
        >
          <ScanLineIcon />
          Treinar dedilhado
        </Button>
      )}
    </div>
  )
}
