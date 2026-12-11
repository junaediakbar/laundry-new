"use client"

import { useRef, useTransition } from "react"
import { Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type NavigateButtonProps = {
  href: string
  label: string
  loadingLabel?: string
  prefetchOnIntent?: boolean
  variant?: "default" | "secondary" | "outline" | "destructive"
  size?: "default" | "sm" | "lg"
  className?: string
}

export function NavigateButton({
  href,
  label,
  loadingLabel = "Memuat...",
  prefetchOnIntent = true,
  variant = "outline",
  size = "sm",
  className,
}: NavigateButtonProps) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const prefetchedRef = useRef(false)

  const prefetchOnce = () => {
    if (!prefetchOnIntent) return
    if (prefetchedRef.current) return
    prefetchedRef.current = true
    router.prefetch(href)
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={cn("relative", className)}
      aria-busy={pending}
      disabled={pending}
      onMouseEnter={prefetchOnce}
      onFocus={prefetchOnce}
      onTouchStart={prefetchOnce}
      onClick={() => {
        startTransition(() => {
          router.push(href)
        })
      }}
    >
      {/* Label keeps its space while loading so the button width (and table column) don't shift. */}
      <span className={pending ? "invisible" : undefined}>{label}</span>
      {pending ? (
        <>
          <Loader2 className="absolute h-4 w-4 animate-spin" aria-hidden />
          <span className="sr-only">{loadingLabel}</span>
        </>
      ) : null}
    </Button>
  )
}
