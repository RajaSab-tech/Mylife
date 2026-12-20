import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui';

interface State {
  hasError: boolean;
}

/**
 * Error boundary prevents internal stack traces or sensitive data from ever
 * being exposed to end users during unexpected runtime errors.
 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch() {
    // Intentionally omit raw error/stack logging to avoid leaking personal state.
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-bg flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-surface border border-line rounded-2xl p-6 text-center shadow-card">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-danger-soft text-danger-text flex items-center justify-center mb-3">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-lg font-bold text-ink">Something went wrong</h1>
            <p className="text-xs text-ink-secondary mt-1.5 leading-relaxed">
              MyLife OS encountered an unexpected display error. Your locally stored vault data remains intact.
            </p>
            <Button className="mt-5 w-full" onClick={() => window.location.reload()}>
              <RefreshCw className="w-4 h-4" /> Reload Application
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
