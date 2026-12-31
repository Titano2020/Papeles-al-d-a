import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { AppLogo } from './AppLogo';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = 'Ocurrió un problema inesperado al cargar esta sección.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        message = parsed.error.toLowerCase().includes('permission')
          ? 'No tienes permisos para acceder a estos datos con la sesión actual.'
          : parsed.error;
      }
    } catch {
      if (error?.message) {
        message = error.message;
      }
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error): void {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen min-h-dvh bg-[#F4F5F7] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#E2E6EC] p-6 text-center space-y-4 shadow-sm">
            <AppLogo size={52} className="mx-auto" />
            <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-bold text-[#0F172A]">No pudimos abrir esta pantalla</h1>
              <p className="text-sm text-[#526072] break-words">{this.state.message}</p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#0A2E5C] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#0D3B73] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Recargar aplicación</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
