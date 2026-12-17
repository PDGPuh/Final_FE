"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { motion, useReducedMotion } from "framer-motion"
import { usePreferencesStore } from "@/stores/use-preferences-store"

/**
 * Lightweight route-transition wrapper giving smooth opacity + gentle vertical glide
 * when switching between top-level portal tabs, fully disabled under reduced motion.
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const osReducedMotion = useReducedMotion()
  const appReducedMotion = usePreferencesStore((state) => state.reducedMotion)
  const shouldReduceMotion = Boolean(osReducedMotion || appReducedMotion)

  if (shouldReduceMotion) {
    return <>{children}</>
  }

  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0.88, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="flex min-h-0 flex-1 flex-col"
    >
      {children}
    </motion.div>
  )
}
