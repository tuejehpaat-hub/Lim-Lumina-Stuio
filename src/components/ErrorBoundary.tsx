/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Terjadi kesalahan pada aplikasi.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen w-full bg-[#F8F5F0] text-[#1F1B18] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-3xl bg-white border border-[#E6DED3] shadow-xl p-6 space-y-4 text-center">
            <h1 className="font-serif text-xl font-bold">Terjadi Gangguan Koneksi</h1>
            <p className="text-xs text-[#6E6259] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="h-10 px-5 rounded-full bg-[#1F1B18] text-white text-xs font-semibold hover:bg-black transition cursor-pointer"
            >
              Muat Ulang Aplikasi
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
