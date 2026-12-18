import { Component, type ErrorInfo, type ReactNode } from "react";
import { MAIL, WA } from "../constants";

type Props = {
  children: ReactNode;
};

type State = {
  hasError: boolean;
};

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error UI fallback rendered via state.
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="noscript" role="alert">
        <h1>Terjadi kendala saat memuat halaman.</h1>
        <p>
          Silakan muat ulang halaman atau hubungi kami langsung untuk konsultasi kebutuhan website bisnismu.
        </p>
        <p style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => window.location.reload()}
          >
            Muat Ulang Halaman
          </button>
          <a className="btn btn-ghost" href={WA} target="_blank" rel="noopener noreferrer">
            Chat via WhatsApp
            <span className="sr-only"> (buka di tab baru)</span>
          </a>
          <a className="btn btn-ghost" href={MAIL}>
            Kirim Email
          </a>
        </p>
      </div>
    );
  }
}
