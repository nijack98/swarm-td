import React from 'react';
import { resetSaveData, SAVE_STORAGE_KEY } from '../engine/progression';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack: string;
}

/**
 * Root React Error Boundary fallback so runtime errors always display the
 * actual error message and a "Reset Save Data" recovery control instead of a blank page.
 */
export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      errorStack: '',
    };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message || error.name
        : typeof error === 'string'
          ? error
          : 'An unexpected runtime error occurred.';
    const stack = error instanceof Error && error.stack ? error.stack : '';
    return {
      hasError: true,
      errorMessage: message,
      errorStack: stack,
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('[Swarmfront ErrorBoundary]', error, info.componentStack);
  }

  private handleResetSaveData = (): void => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(SAVE_STORAGE_KEY);
      }
      resetSaveData();
    } catch {
      // Ignore storage failures in restricted contexts
    }
    try {
      window.location.reload();
    } catch {
      this.setState({ hasError: false, errorMessage: '', errorStack: '' });
    }
  };

  private handleReload = (): void => {
    try {
      window.location.reload();
    } catch {
      this.setState({ hasError: false, errorMessage: '', errorStack: '' });
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        data-testid="error-boundary-fallback"
        role="alert"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--sf-bg)] text-[var(--sf-text)] overflow-y-auto"
      >
        <div className="w-full max-w-lg rounded-xl border border-[var(--sf-danger-border)] bg-[var(--sf-surface)] p-5 sm:p-6 shadow-2xl">
          <div className="text-xs font-mono-num font-bold uppercase tracking-wider text-[var(--sf-danger-text)] mb-1">
            Runtime Error Detected
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--sf-text)] mb-2">
            Swarmfront Encountered a Crash
          </h1>
          <p className="text-xs text-[var(--sf-text-secondary)] mb-4 leading-relaxed">
            A rendering or save-data error interrupted the application. You can reload the app or reset local save data to recover cleanly.
          </p>

          <div
            data-testid="error-boundary-message"
            className="rounded-lg border border-[var(--sf-danger-border)] bg-[var(--sf-surface-2)] p-3 mb-4 font-mono-num text-xs text-[var(--sf-danger-text)] break-words whitespace-pre-wrap max-h-44 overflow-y-auto"
          >
            {this.state.errorMessage}
            {this.state.errorStack ? `\n\n${this.state.errorStack}` : ''}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="error-boundary-reset-save-btn"
              onClick={this.handleResetSaveData}
              className="flex-1 min-w-[160px] py-2.5 px-4 rounded-lg bg-[var(--sf-accent)] hover:bg-[var(--sf-accent-hover)] text-[var(--sf-accent-fg)] font-display text-base font-extrabold uppercase tracking-wider min-h-[44px]"
            >
              Reset Save Data
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="py-2.5 px-4 rounded-lg bg-[var(--sf-surface-2)] hover:bg-[var(--sf-surface-hover)] border border-[var(--sf-border-strong)] text-[var(--sf-text)] text-xs font-bold uppercase tracking-wider min-h-[44px]"
            >
              Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
