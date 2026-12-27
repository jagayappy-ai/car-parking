import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import './styles.css';
import { ErrorBoundary } from './ErrorBoundary';

if (import.meta.env.DEV && location.pathname === '/drift') void import('./dev/hook');

// Telefon sahifasi three.js'ni yuklab olmasligi uchun ikkala sahifa alohida bo'linadi.
const Catalog = lazy(() => import('./hub/Hub').then((m) => ({ default: m.Catalog })));
const GamePage = lazy(() => import('./hub/Hub').then((m) => ({ default: m.GamePage })));
const DriftHost = lazy(() => import('./hub/DriftHost'));
const Phone = lazy(() => import('./hub/Phone'));
const PultPage = lazy(() => import('./pult/PultPage'));

// Yangi versiya chiqqach eski sahifa o'chirilgan bo'lakni so'rasa, bir marta o'zi yangilanadi.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  if (sessionStorage.getItem('yangilandi')) return;
  sessionStorage.setItem('yangilandi', '1');
  location.reload();
});
setTimeout(() => sessionStorage.removeItem('yangilandi'), 15000);

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <BrowserRouter>
      <Suspense fallback={<div className="boot">Yuklanmoqda…</div>}>
        <Routes>
          <Route path="/pult" element={<PultPage />} />
          <Route path="/telefon" element={<Phone />} />
          <Route path="/drift" element={<DriftHost />} />
          <Route path="/oyin/:id" element={<GamePage />} />
          <Route path="*" element={<Catalog />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </ErrorBoundary>,
);
