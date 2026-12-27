import { Component, type ReactNode } from "react";

/**
 * Catches a Widget's component throwing while it renders, so the error stays
 * in its own Placement. It shows nothing and tells `onError`, which puts the
 * Frame in its error state.
 */
export class WidgetBoundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed === false ? this.props.children : null;
  }
}
