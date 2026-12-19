import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import './styles.css';

// Telefon sahifasi three.js'ni yuklab olmasligi uchun ikkala sahifa alohida bo'linadi.
const HostPage = lazy(() => import('./host/HostPage'));
const PultPage = lazy(() => import('./pult/PultPage'));

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <Suspense fallback={<div className="boot">Yuklanmoqda…</div>}>
      <Routes>
        <Route path="/pult" element={<PultPage />} />
        <Route path="*" element={<HostPage />} />
      </Routes>
    </Suspense>
  </BrowserRouter>,
);
