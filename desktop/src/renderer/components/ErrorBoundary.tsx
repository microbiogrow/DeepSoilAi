import React from 'react';

interface Props {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  resetKey?: string | number;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export default class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && this.props.resetKey !== prevProps.resetKey) {
      this.setState({ hasError: false, error: undefined });
    }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? (
        <div className="p-4 rounded-lg border bg-red-50 border-red-200">
          <div className="flex items-start gap-3">
            <span className="text-red-500">⚠️</span>
            <div>
              <h3 className="font-medium text-red-800">Preview Error</h3>
              <p className="text-sm text-red-700">Something went wrong rendering the camera preview. Try reconnecting the camera or reloading the preview.</p>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
