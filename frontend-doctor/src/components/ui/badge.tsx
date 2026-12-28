import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-sm font-medium whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-slate-200 bg-slate-100 text-slate-800',
        outline: 'border-slate-300 bg-white text-slate-700',
        primary: 'border-blue-200 bg-primary-soft text-primary',
        low: 'border-risk-low-border bg-risk-low-bg text-risk-low',
        moderate: 'border-risk-moderate-border bg-risk-moderate-bg text-risk-moderate',
        high: 'border-risk-high-border bg-risk-high-bg text-risk-high',
        redFlag: 'border-red-900 bg-risk-redflag text-white',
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
