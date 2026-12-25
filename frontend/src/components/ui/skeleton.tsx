import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("skeleton-shimmer rounded-[3px] bg-[var(--skeleton)]", className)}
      {...props}
    />
  )
}

export { Skeleton }
