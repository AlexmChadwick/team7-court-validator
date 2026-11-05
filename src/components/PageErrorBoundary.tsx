import { Component, type ReactNode } from "react";
import { retryLazyPages } from "./LazyPage";

interface Props {
  /** Changing this (the current path) clears the error so the next page can try again. */
  resetKey: string;
  children: ReactNode;
}

/**
 * Keeps the header, Quick exit, and navigation on screen when a page fails to render, for example
 * when a page's code cannot be fetched because the connection dropped.
 */
export class PageErrorBoundary extends Component<Props, { failed: boolean; key: string }> {
  state = { failed: false, key: this.props.resetKey };

  componentDidMount() {
    window.addEventListener("online", this.retry);
  }

  componentWillUnmount() {
    window.removeEventListener("online", this.retry);
  }

  retry = () => {
    if (!this.state.failed) return;
    retryLazyPages();
    this.setState({ failed: false });
  };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  static getDerivedStateFromProps(props: Props, state: { failed: boolean; key: string }) {
    return props.resetKey === state.key ? null : { failed: false, key: props.resetKey };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="grid gap-2">
        <h1 className="text-3xl font-semibold text-navy">This page did not load</h1>
        <p>Check your connection. This page will try again when you reconnect or navigate back to it.</p>
      </div>
    );
  }
}
