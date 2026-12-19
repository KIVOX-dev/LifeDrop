import { Component, ReactNode } from 'react';

/** Shows a way out instead of a blank page if something in the app crashes while it is running. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error('App crashed:', error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="grid min-h-screen place-items-center bg-background p-6 text-center">
        <div className="max-w-sm">
          <h1 className="font-display text-2xl">Something went wrong</h1>
          <p className="mt-2 text-sm text-muted-foreground">The page could not load. This usually fixes itself with a reload, for example after the site has been updated.</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-5 inline-flex h-11 items-center rounded-sm bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary-dark">Reload page</button>
        </div>
      </div>
    );
  }
}
