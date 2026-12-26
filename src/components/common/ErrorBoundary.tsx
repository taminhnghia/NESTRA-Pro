import React from "react";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

/**
 * Global React Error Boundary (SMP 11 — Phase 18).
 * Prevents any unhandled runtime error from rendering a blank white screen.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Unexpected rendering error",
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Log strictly to console in demo; zero external telemetry transmitted
    console.error("[NESTRA ErrorBoundary]", error, info?.componentStack);
  }

  handleRecover = () => {
    this.setState({ hasError: false, message: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F5F7FA] dark:bg-[#0B1622] px-4 py-12">
          <div className="max-w-md w-full rounded-2xl border border-[#E2E8F0] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center space-y-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#102A43] dark:text-white">
                Đã xảy ra lỗi hiển thị tạm thời
              </h1>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                Dữ liệu của bạn trong trình duyệt vẫn được giữ nguyên. Hãy thử tải lại khu vực này hoặc quay về trang chủ.
              </p>
            </div>
            {this.state.message && (
              <p className="text-[11px] font-mono bg-[#F8FAFC] dark:bg-slate-800 text-[#475569] dark:text-slate-300 px-3 py-2 rounded-lg break-words">
                {this.state.message}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={this.handleRecover}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#00A982] text-white text-xs font-semibold hover:bg-[#007F64]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Thử lại
              </button>
              <a
                href="/"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 text-[#102A43] dark:text-slate-200 text-xs font-semibold hover:bg-[#F8FAFC] dark:hover:bg-slate-800"
              >
                <Home className="w-3.5 h-3.5" />
                Trang chủ
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
