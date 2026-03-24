import React from 'react';
import clsx from 'clsx';

interface InputProps {
  label?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'password';
  disabled?: boolean;
  error?: string;
  helper?: string;
  className?: string;
}

export default function Input({
  label,
  placeholder,
  value,
  onChange,
  type = 'text',
  disabled = false,
  error,
  helper,
  className,
}: InputProps) {
  return (
    <div className={clsx('flex flex-col gap-1.5', className)}>
      {label && (
        <label className="text-sm font-medium text-slate-300">
          {label}
        </label>
      )}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className={clsx(
          'w-full bg-slate-700/60 border rounded-lg px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500',
          'transition-all duration-150 outline-none',
          'focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500/70',
          error
            ? 'border-red-500/70 focus:ring-red-500/40'
            : 'border-slate-600 hover:border-slate-500',
          disabled && 'opacity-50 cursor-not-allowed',
        )}
      />
      {error && <p className="text-xs text-red-400">{error}</p>}
      {helper && !error && <p className="text-xs text-slate-500">{helper}</p>}
    </div>
  );
}
