import React from 'react';
import clsx from 'clsx';

type BadgeVariant =
  | 'delta'
  | 'managed'
  | 'external'
  | 'parquet'
  | 'orc'
  | 'csv'
  | 'json'
  | 'avro'
  | 'other'
  | 'success'
  | 'error'
  | 'warning'
  | 'info';

interface BadgeProps {
  variant: BadgeVariant;
  label: string;
  className?: string;
}

const variantClasses: Record<BadgeVariant, string> = {
  delta:    'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25',
  managed:  'bg-purple-500/15 text-purple-400 border border-purple-500/25',
  external: 'bg-blue-500/15 text-blue-400 border border-blue-500/25',
  parquet:  'bg-yellow-500/15 text-yellow-400 border border-yellow-500/25',
  orc:      'bg-yellow-600/15 text-yellow-500 border border-yellow-600/25',
  csv:      'bg-orange-500/15 text-orange-400 border border-orange-500/25',
  json:     'bg-orange-600/15 text-orange-500 border border-orange-600/25',
  avro:     'bg-amber-500/15 text-amber-400 border border-amber-500/25',
  other:    'bg-slate-500/15 text-slate-400 border border-slate-500/25',
  success:  'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25',
  error:    'bg-red-500/15 text-red-400 border border-red-500/25',
  warning:  'bg-yellow-500/15 text-yellow-400 border border-yellow-500/25',
  info:     'bg-blue-500/15 text-blue-400 border border-blue-500/25',
};

export default function Badge({ variant, label, className }: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium',
        variantClasses[variant],
        className,
      )}
    >
      {label}
    </span>
  );
}
