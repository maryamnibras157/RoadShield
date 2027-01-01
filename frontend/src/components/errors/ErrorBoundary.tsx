import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "../ui/Button";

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
    message: "",
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || "An unexpected interface error occurred.",
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("RoadShield UI error:", error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: "" });
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-surface-canvas p-6">
          <div className="w-full max-w-lg border border-surface-line bg-surface p-8">
            <div className="mb-4 flex h-10 w-10 items-center justify-center border border-severity-high-border bg-severity-high-bg text-severity-high">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="text-lg font-semibold text-navy-900">
              Something went wrong in the interface
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-navy-600">
              {this.state.message}
            </p>
            <div className="mt-6 flex items-center gap-3">
              <Button variant="primary" onClick={this.handleReset}>
                <RotateCcw className="h-4 w-4" />
                Try again
              </Button>
              <Button variant="secondary" onClick={() => window.location.reload()}>
                Reload page
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
