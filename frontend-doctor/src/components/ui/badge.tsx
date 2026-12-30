import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold leading-snug whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-border bg-surface text-ink',
        outline: 'border-border bg-white text-ink-secondary',
        primary: 'border-brand/30 bg-brand-tint text-brand',
        low: 'border-risk-low-border bg-risk-low-bg text-risk-low',
        moderate: 'border-risk-moderate-border bg-risk-moderate-bg text-risk-moderate',
        high: 'border-risk-high-border bg-risk-high-bg text-risk-high',
        redFlag: 'border-risk-redflag bg-risk-redflag text-white',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
