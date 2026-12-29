import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function BrandMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect width="36" height="36" rx="9" fill="#FDECEF" />
      <path d="M18 6.5C18 6.5 9.5 15.8 9.5 21.6C9.5 26.3 13.3 29.8 18 29.8C22.7 29.8 26.5 26.3 26.5 21.6C26.5 15.8 18 6.5 18 6.5Z" fill="#C8102E" />
      <path d="M15.2 19.6C13.8 21.5 14.3 24.4 16.4 25.6" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    const base = 'ss-transition inline-flex items-center justify-center gap-2 rounded-control font-semibold disabled:opacity-50 disabled:cursor-not-allowed whitespace-normal text-center';
    const sizes = {
      sm: 'min-h-[40px] px-3 py-1.5 text-sm',
      md: 'min-h-[44px] px-4 py-2.5 text-base',
      lg: 'min-h-[48px] px-5 py-3 text-base',
    };
    const variants = {
      primary: 'bg-brand text-white hover:bg-brand-hover',
      secondary: 'border border-border bg-white text-ink hover:bg-surface',
      ghost: 'text-ink-secondary hover:bg-surface hover:text-ink',
      danger: 'bg-risk-redflag text-white hover:bg-red-800',
    };
    return <button ref={ref} className={cn(base, sizes[size], variants[variant], className)} {...props} />;
  }
);
Button.displayName = 'Button';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-card border border-border bg-white shadow-card', className)} {...props} />;
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'ss-transition min-h-[44px] w-full rounded-control border border-border bg-white px-3 py-2 text-base text-ink placeholder:text-gray-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20',
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'ss-transition min-h-[44px] w-full rounded-control border border-border bg-white px-3 py-2 text-base text-ink focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20',
        className
      )}
      {...props}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('rounded-control bg-gray-200/80', className)} aria-hidden="true" />;
}

export function EmptyState({ icon, title, description, action }: { icon: React.ReactNode; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <Card className="p-8 text-center flex flex-col items-center gap-3">
      <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface text-ink-secondary">{icon}</div>
      <h3 className="font-heading text-lg font-bold text-ink">{title}</h3>
      {description && <p className="text-sm text-ink-secondary max-w-md">{description}</p>}
      {action && <div className="pt-2">{action}</div>}
    </Card>
  );
}

export function AlertBox({ variant = 'info', children, className }: { variant?: 'info' | 'warning' | 'danger' | 'success'; children: React.ReactNode; className?: string }) {
  const styles = {
    info: 'border-border bg-surface text-ink',
    warning: 'border-risk-high/35 bg-risk-highBg text-risk-high',
    danger: 'border-risk-redflag/35 bg-risk-redflagBg text-risk-redflag',
    success: 'border-risk-low/35 bg-risk-lowBg text-risk-low',
  };
  return (
    <div role={variant === 'danger' ? 'alert' : 'status'} className={cn('rounded-card border p-4 text-sm', styles[variant], className)}>
      {children}
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-ink-secondary mb-2">
      {items.map((item, idx) => (
        <React.Fragment key={item.label}>
          {idx > 0 && <span aria-hidden="true" className="text-gray-400">/</span>}
          <span className={idx === items.length - 1 ? 'font-medium text-ink' : ''}>{item.label}</span>
        </React.Fragment>
      ))}
    </nav>
  );
}
