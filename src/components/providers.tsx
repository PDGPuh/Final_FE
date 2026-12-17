"use client"

import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MotionConfig } from "framer-motion"
import { Toaster } from "sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import {
  rehydratePreferencesStore,
  usePreferencesStore,
} from "@/stores/use-preferences-store"

function PreferencesClientSync() {
  const reducedMotion = usePreferencesStore((state) => state.reducedMotion)
  const accentTheme = usePreferencesStore((state) => state.personalization.accentTheme)

  React.useEffect(() => {
    rehydratePreferencesStore()
  }, [])

  React.useEffect(() => {
    const root = document.documentElement
    if (reducedMotion) {
      root.dataset.reducedMotion = "true"
    } else {
      delete root.dataset.reducedMotion
    }
  }, [reducedMotion])

  React.useEffect(() => {
    const root = document.documentElement
    if (accentTheme && accentTheme !== "emerald") {
      root.dataset.accentTheme = accentTheme
    } else {
      delete root.dataset.accentTheme
    }
  }, [accentTheme])

  return null
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  )
  const reducedMotion = usePreferencesStore((state) => state.reducedMotion)

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
        <TooltipProvider delayDuration={280} skipDelayDuration={0}>
          <PreferencesClientSync />
          {children}
          <Toaster
            position="bottom-right"
            toastOptions={{
              classNames: {
                toast: "bg-card text-foreground border border-border rounded-xl shadow-sm",
                description: "text-muted-foreground",
              },
            }}
          />
        </TooltipProvider>
      </MotionConfig>
    </QueryClientProvider>
  )
}
