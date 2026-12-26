import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

/** Kutilmagan xato bo'lsa sahifa qorayib qolmasin: sabab va qayta yuklash tugmalari ko'rsatiladi. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const reset = () => {
      try {
        localStorage.removeItem('drift-sozlamalar');
      } catch {
        /* saqlash yopiq bo'lsa ham davom etamiz */
      }
      location.reload();
    };
    return (
      <div className="boot crash">
        <div className="dialog">
          <h2>Nimadir xato ketdi</h2>
          <p className="muted">{error.message}</p>
          <div className="actions">
            <button className="cut" onClick={() => location.reload()}>
              Qayta yuklash
            </button>
            <button className="cut ghost" onClick={reset}>Sozlamalarni tiklash</button>
          </div>
        </div>
      </div>
    );
  }
}
