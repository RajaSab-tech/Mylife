import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { X, Check, Loader2, AlertCircle, ArrowLeft } from 'lucide-react';
import type { SaveStatus } from '@/types';

export function cn(...inputs: Array<string | undefined | null | false>) {
  return twMerge(clsx(inputs));
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className,
  children,
  type = 'button',
  ...props
}) => {
  const variants = {
    primary: 'bg-primary hover:bg-primary-hover text-white shadow-sm',
    secondary: 'bg-surface border border-line hover:bg-surface-hover text-ink',
    soft: 'bg-primary-soft text-primary-text hover:opacity-90',
    ghost: 'bg-transparent hover:bg-surface-muted text-ink-secondary hover:text-ink',
    danger: 'bg-danger-soft text-danger-text hover:opacity-90',
  };
  const sizes = {
    sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
    md: 'h-10 px-4 text-sm rounded-xl gap-2',
    lg: 'h-11 px-5 text-sm rounded-xl gap-2',
    icon: 'h-9 w-9 rounded-xl justify-center',
  };
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-all duration-150 disabled:opacity-50 disabled:pointer-events-none select-none shrink-0',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
};

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, children, ...props }) => (
  <div
    className={cn(
      'bg-surface border border-line rounded-card shadow-card transition-colors',
      className,
    )}
    {...props}
  >
    {children}
  </div>
);

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }> = ({
  label,
  error,
  className,
  id,
  ...props
}) => {
  const inputId = id ?? (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-ink-secondary mb-1.5">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={cn(
          'w-full h-10 px-3.5 rounded-xl bg-bg-subtle border border-line text-sm text-ink placeholder:text-ink-tertiary transition-colors focus:bg-surface focus:border-primary outline-none',
          error && 'border-danger',
          className,
        )}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-danger-text">{error}</p>}
    </div>
  );
};

export const Textarea: React.FC<
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; error?: string }
> = ({ label, error, className, id, ...props }) => {
  const inputId = id ?? (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-ink-secondary mb-1.5">
          {label}
        </label>
      )}
      <textarea
        id={inputId}
        className={cn(
          'w-full px-3.5 py-2.5 rounded-xl bg-bg-subtle border border-line text-sm text-ink placeholder:text-ink-tertiary transition-colors focus:bg-surface focus:border-primary outline-none resize-y',
          error && 'border-danger',
          className,
        )}
        {...props}
      />
      {error && <p className="mt-1 text-xs text-danger-text">{error}</p>}
    </div>
  );
};

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }> = ({
  label,
  className,
  children,
  id,
  ...props
}) => {
  const inputId = id ?? (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-ink-secondary mb-1.5">
          {label}
        </label>
      )}
      <select
        id={inputId}
        className={cn(
          'w-full h-10 px-3 rounded-xl bg-bg-subtle border border-line text-sm text-ink focus:bg-surface focus:border-primary outline-none transition-colors',
          className,
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  );
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
  className?: string;
}> = ({ children, tone = 'default', className }) => {
  const tones = {
    default: 'bg-surface-muted text-ink-secondary',
    primary: 'bg-primary-soft text-primary-text',
    secondary: 'bg-secondary-soft text-secondary',
    success: 'bg-success-soft text-success-text',
    warning: 'bg-warning-soft text-warning-text',
    danger: 'bg-danger-soft text-danger-text',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
};

export const ProgressBar: React.FC<{
  value: number;
  max?: number;
  colorClass?: string;
  className?: string;
}> = ({ value, max = 100, colorClass = 'bg-primary', className }) => {
  const pct = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0));
  return (
    <div className={cn('w-full h-2 rounded-full bg-surface-muted overflow-hidden', className)}>
      <div
        className={cn('h-full rounded-full transition-all duration-300', colorClass)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, onClose, title, subtitle, children, maxWidthClass = 'max-w-lg' }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-ink/30 backdrop-blur-[2px] animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={cn(
          'w-full bg-surface border border-line rounded-t-2xl sm:rounded-2xl shadow-float max-h-[92vh] flex flex-col animate-slide-up',
          maxWidthClass,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-line">
          <div>
            <h2 className="text-base font-semibold text-ink">{title}</h2>
            {subtitle && <p className="text-xs text-ink-secondary mt-0.5">{subtitle}</p>}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close modal">
            <X className="w-4 h-4" />
          </Button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, confirmLabel = 'Delete', onConfirm, onCancel }) => (
  <Modal open={open} onClose={onCancel} title={title} maxWidthClass="max-w-sm">
    <p className="text-sm text-ink-secondary leading-relaxed">{message}</p>
    <div className="flex items-center justify-end gap-2 mt-5">
      <Button variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
      <Button
        variant="danger"
        onClick={() => {
          onConfirm();
          onCancel();
        }}
      >
        {confirmLabel}
      </Button>
    </div>
  </Modal>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-4 rounded-card border border-dashed border-line-strong bg-surface/60">
    <div className="w-12 h-12 rounded-2xl bg-primary-soft text-primary-text flex items-center justify-center mb-3">
      {icon}
    </div>
    <h3 className="text-sm font-semibold text-ink">{title}</h3>
    <p className="text-xs text-ink-secondary mt-1 max-w-xs leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const BackButton: React.FC<{
  fallbackPath?: string;
  label?: string;
  className?: string;
  onClick?: () => void;
}> = ({ fallbackPath = '/', label = 'Back', className, onClick }) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onClick) {
      onClick();
      return;
    }
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) {
      navigate(-1);
    } else {
      navigate(fallbackPath);
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex items-center justify-center h-9 w-9 rounded-xl border border-line bg-surface hover:bg-surface-muted text-ink-secondary hover:text-ink transition-colors shrink-0',
        className,
      )}
    >
      <ArrowLeft className="w-4 h-4" />
    </button>
  );
};

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  showBack?: boolean;
  backFallback?: string;
  onBack?: () => void;
}> = ({ title, subtitle, actions, showBack, backFallback, onBack }) => {
  const location = useLocation();
  const isRootDashboard = location.pathname === '/' || location.pathname === '/admin';
  const shouldShowBack = showBack !== undefined ? showBack : !isRootDashboard;
  const fallback = backFallback ?? (location.pathname.startsWith('/admin') ? '/admin' : '/');

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        {shouldShowBack && <BackButton fallbackPath={fallback} onClick={onBack} />}
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink truncate">{title}</h1>
          {subtitle && <p className="text-xs sm:text-sm text-ink-secondary mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex items-center flex-wrap gap-2 shrink-0">{actions}</div>}
    </div>
  );
};

export const SaveStatusBadge: React.FC<{ status: SaveStatus }> = ({ status }) => {
  if (status === 'idle') return null;
  if (status === 'saving') {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-ink-secondary">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
      </span>
    );
  }
  if (status === 'saved') {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-success-text">
        <Check className="w-3.5 h-3.5" /> Saved
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs text-danger-text">
      <AlertCircle className="w-3.5 h-3.5" /> Save failed
    </span>
  );
};

export const SkeletonCard: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('rounded-card border border-line bg-surface p-5 animate-pulse', className)}>
    <div className="h-3 w-24 rounded bg-surface-muted mb-3" />
    <div className="h-7 w-16 rounded bg-surface-muted mb-2" />
    <div className="h-2.5 w-32 rounded bg-surface-muted" />
  </div>
);

export const Toggle: React.FC<{
  checked: boolean;
  onChange: (val: boolean) => void;
  label?: string;
  description?: string;
}> = ({ checked, onChange, label, description }) => (
  <div className="flex items-center justify-between gap-4">
    {(label || description) && (
      <div className="min-w-0">
        {label && <p className="text-sm font-medium text-ink">{label}</p>}
        {description && <p className="text-xs text-ink-secondary mt-0.5">{description}</p>}
      </div>
    )}
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200',
        checked ? 'bg-primary' : 'bg-line-strong',
      )}
    >
      <span
        className={cn(
          'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform duration-200',
          checked ? 'translate-x-5' : 'translate-x-0',
        )}
      />
    </button>
  </div>
);

/** Safely highlights matching search keywords as React nodes (NO dangerouslySetInnerHTML). */
export function HighlightText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q || !text) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark key={idx} className="search-highlight">
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}
