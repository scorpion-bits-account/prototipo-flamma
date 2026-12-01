import { createBrowserRouter, Link, Outlet, RouterProvider, ScrollRestoration } from 'react-router-dom';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { GamePage } from './pages/GamePage';
import { ResultPage } from './pages/ResultPage';
import { EditorPage } from './pages/EditorPage';
import { ToastProvider } from './components/ui/Toasts';
import { PageShell } from './components/layout/PageShell';

function Root() {
  return (
    <ToastProvider>
      <ScrollRestoration />
      <Outlet />
    </ToastProvider>
  );
}

function NotFound() {
  return (
    <PageShell>
      <div className="mx-auto max-w-lg px-6 py-24 text-center">
        <h1 className="text-3xl font-bold text-white">Página não encontrada</h1>
        <Link to="/" className="btn-primary mt-6">Ir para o início</Link>
      </div>
    </PageShell>
  );
}

const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <NotFound />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/treinamentos', element: <LibraryPage /> },
      { path: '/jogar/:trainingId', element: <GamePage /> },
      { path: '/resultado/:resultId', element: <ResultPage /> },
      { path: '/editor/:trainingId', element: <EditorPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
], {
  future: {
    v7_relativeSplatPath: true,
    v7_fetcherPersist: true,
    v7_normalizeFormMethod: true,
    v7_partialHydration: true,
    v7_skipActionErrorRevalidation: true,
  },
});

export function App() {
  return <RouterProvider router={router} future={{ v7_startTransition: true }} />;
}
