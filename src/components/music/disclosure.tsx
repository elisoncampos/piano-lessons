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
        <ChevronDownIcon
          data-icon="inline-end"
          className={cn("transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]", open && "rotate-180")}
        />
      </Button>
      {open && (
        <div id={id} className="flex animate-in flex-col gap-6 duration-400 ease-[cubic-bezier(0.16,1,0.3,1)] fade-in slide-in-from-top-3">
          {children}
        </div>
      )}
    </div>
  )
}
