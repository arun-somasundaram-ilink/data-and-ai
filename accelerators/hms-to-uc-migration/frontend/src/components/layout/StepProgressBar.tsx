import React from 'react';
import { Check } from 'lucide-react';
import clsx from 'clsx';

interface StepProgressBarProps {
  currentStep: number;
}

const STEPS = [
  { number: 1, label: 'HMS Connect' },
  { number: 2, label: 'Discover Assets' },
  { number: 3, label: 'Select Assets' },
  { number: 4, label: 'UC Target' },
  { number: 5, label: 'Map & Review' },
  { number: 6, label: 'Execute' },
  { number: 7, label: 'Summary' },
];

export default function StepProgressBar({ currentStep }: StepProgressBarProps) {
  return (
    <div className="w-full px-4 py-5">
      <div className="flex items-center justify-between relative">
        {/* Connecting lines layer */}
        <div className="absolute top-4 left-0 right-0 flex items-center pointer-events-none">
          {STEPS.map((step, idx) => {
            if (idx === STEPS.length - 1) return null;
            const isCompleted = currentStep > step.number;
            return (
              <div key={step.number} className="flex-1 flex items-center">
                <div className="w-4 shrink-0" /> {/* circle width offset */}
                <div
                  className={clsx(
                    'h-0.5 flex-1 transition-all duration-500',
                    isCompleted ? 'bg-gradient-to-r from-emerald-500 to-emerald-400' : 'bg-slate-700',
                  )}
                />
              </div>
            );
          })}
        </div>

        {/* Steps */}
        {STEPS.map((step) => {
          const isCompleted = currentStep > step.number;
          const isActive = currentStep === step.number;
          const isPending = currentStep < step.number;

          return (
            <div key={step.number} className="flex flex-col items-center gap-2 z-10 flex-1 first:items-start last:items-end">
              <div
                className={clsx(
                  'w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-300 shrink-0',
                  isCompleted && 'bg-emerald-500 text-white shadow-lg shadow-emerald-900/40',
                  isActive &&
                    'bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-lg shadow-orange-900/50 ring-2 ring-orange-400/30 ring-offset-2 ring-offset-slate-900',
                  isPending && 'bg-slate-700 text-slate-400 border border-slate-600',
                )}
              >
                {isCompleted ? <Check size={14} strokeWidth={2.5} /> : step.number}
              </div>
              <span
                className={clsx(
                  'text-xs font-medium whitespace-nowrap hidden sm:block',
                  isCompleted && 'text-emerald-400',
                  isActive && 'text-orange-400',
                  isPending && 'text-slate-500',
                )}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
