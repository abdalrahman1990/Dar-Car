import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught UI error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#E9F0F7] flex items-center justify-center px-6" dir="rtl">
          <div className="max-w-md w-full clay-card rounded-[28px] p-7 text-center">
            <h1 className="text-xl font-bold text-[#0F2130]">حدث خطأ غير متوقع</h1>
            <p className="mt-2 text-sm text-[#4B6175]">
              أعد تحميل الصفحة لاستعادة مرآبك وحجوزاتك في <bdi dir="ltr">Dar &amp; Car</bdi>.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center justify-center min-h-[46px] px-6 rounded-2xl clay-btn-primary text-sm font-semibold cursor-pointer"
            >
              إعادة تحميل التطبيق
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
