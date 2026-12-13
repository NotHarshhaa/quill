"use client";

import { Component, ErrorInfo, ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Keeps a mistake in one part from leaving an empty page. */
export class ErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode; resetKey?: unknown },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  componentDidUpdate(previous: { resetKey?: unknown }) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      this.props.fallback ?? (
        <div className="grid h-dvh place-items-center p-6 text-center">
          <div>
            <h1 className="text-2xl font-medium">Something went wrong</h1>
            <p className="mt-2 mb-6 text-muted-foreground">Your notes are still saved on this device.</p>
            <Button onClick={() => window.location.reload()}>Reload Quill</Button>
          </div>
        </div>
      )
    );
  }
}
