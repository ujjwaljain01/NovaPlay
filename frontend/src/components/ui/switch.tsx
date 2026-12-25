"use client"

import * as React from "react"
import { Switch as SwitchPrimitive } from "@base-ui/react/switch"

import { cn } from "@/lib/utils"

type SquashPhase = "a" | "b" | null

interface SwitchProps extends SwitchPrimitive.Root.Props {
  thumbClassName?: string
}

function Switch({
  className,
  thumbClassName,
  onCheckedChange,
  onAnimationEnd,
  ...props
}: SwitchProps) {
  const [squashPhase, setSquashPhase] = React.useState<SquashPhase>(null)

  const handleCheckedChange: NonNullable<
    SwitchPrimitive.Root.Props["onCheckedChange"]
  > = (checked, eventDetails) => {
    setSquashPhase((prev) => (prev === "a" ? "b" : "a"))
    onCheckedChange?.(checked, eventDetails)
  }

  const handleAnimationEnd: NonNullable<
    SwitchPrimitive.Root.Props["onAnimationEnd"]
  > = (event) => {
    if (
      event.target === event.currentTarget &&
      (event.animationName === "switch-track-squash-a" ||
        event.animationName === "switch-track-squash-b")
    ) {
      setSquashPhase(null)
    }
    onAnimationEnd?.(event)
  }

  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      data-squash={squashPhase ?? undefined}
      className={
        typeof className === "function"
          ? (state) => cn(SWITCH_TRACK_CLASS, className(state))
          : cn(SWITCH_TRACK_CLASS, className)
      }
      onCheckedChange={handleCheckedChange}
      onAnimationEnd={handleAnimationEnd}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(SWITCH_THUMB_CLASS, thumbClassName)}
      />
    </SwitchPrimitive.Root>
  )
}

const SWITCH_TRACK_CLASS =
  "peer group/switch relative inline-flex h-6 w-11 shrink-0 cursor-pointer select-none items-center rounded-full border border-input bg-muted p-0.5 outline-none origin-center transition-[background-color,border-color,box-shadow,opacity,scale] duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-foreground/30 data-[checked]:border-foreground data-[checked]:bg-foreground data-[checked]:hover:bg-foreground/90 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50"

const SWITCH_THUMB_CLASS =
  "pointer-events-none block size-[18px] rounded-full bg-muted-foreground origin-left translate-x-0 shadow-[0_1px_2px_rgb(0_0_0/0.16)] transition-[translate,background-color,scale] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[checked]:origin-right data-[checked]:translate-x-5 data-[checked]:bg-background"

export { Switch, type SwitchProps }
