import { ChevronDownIcon } from "lucide-react"
import { useId, useState, type ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** A "show more" section: the label is always visible, the content only when opened. */
export function Disclosure({
  label,
  children,
  defaultOpen = false,
  className,
}: {
  label: string
  children: ReactNode
  defaultOpen?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  return (
    <div className={cn("flex flex-col gap-6", className)}>
      <Button
        variant="ghost"
        size="xl"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="-ml-4 self-start"
      >
        {label}
        <ChevronDownIcon data-icon="inline-end" className={cn("transition-transform", open && "rotate-180")} />
      </Button>
      {open && (
        <div id={id} className="flex flex-col gap-6">
          {children}
        </div>
      )}
    </div>
  )
}
