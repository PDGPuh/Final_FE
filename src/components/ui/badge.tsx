import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-border bg-card text-foreground",
        secondary: "border-transparent bg-muted text-foreground",
        outline: "border-border bg-transparent text-muted-foreground",
        bio: "border-domain-bio/30 bg-card text-domain-bio",
        phy: "border-domain-phy/35 bg-card text-domain-phy-text",
        che: "border-domain-che/35 bg-card text-domain-che-text",
        ai: "border-domain-ai/35 bg-card text-domain-ai",
        gam: "border-domain-gam/35 bg-card text-domain-gam",
        destructive: "border-destructive/35 bg-card text-destructive",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
