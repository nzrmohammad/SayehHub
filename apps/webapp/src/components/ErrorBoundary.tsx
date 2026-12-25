import { Component, type ErrorInfo, type ReactNode } from 'react';
import { EmptyState } from './UiPrimitives';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public override state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Kept silent in UI; network errors are surfaced by page handlers.
  }

  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="app-shell">
          <div className="ambient-backdrop" data-glisse-backdrop />
          <main className="app-content">
            <EmptyState
              title="خطای موقت در نمایش صفحه"
              subtitle="لطفاً صفحه را یک‌بار تازه (Refresh) کن."
            />
          </main>
        </div>
      );
    }
    return this.props.children;
  }
}
