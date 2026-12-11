import { useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { DemoPanel } from './components/DemoPanel';
import { Layout } from './components/Layout';
import { SeedProvider, useSeed } from './context/SeedContext';
import { t } from './i18n/id';
import { About } from './pages/About';
import { Home } from './pages/Home';
import { Manager } from './pages/Manager';
import { Moderation } from './pages/Moderation';
import { MyReports } from './pages/MyReports';
import { Report } from './pages/Report';
import { SegmentDetail } from './pages/SegmentDetail';

function AppRoutes() {
  const { loading, error, reload } = useSeed();
  const [demoOpen, setDemoOpen] = useState(false);

  if (loading) {
    return (
      <Layout onOpenDemo={() => setDemoOpen(true)}>
        <div role="status" aria-live="polite" className="rounded-md border border-[#D4D2CC] bg-white p-6 text-sm text-[#52525B]">
          {t.loading.seed}
        </div>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout onOpenDemo={() => setDemoOpen(true)}>
        <section role="alert" className="mx-auto max-w-lg rounded-md border border-[#FCA5A5] bg-[#FEE2E2] p-6">
          <h1 className="text-lg font-bold text-[#991B1B]">{t.errors.seedTitle}</h1>
          <p className="mt-1 text-sm text-[#18181B]">{t.errors.seedBody}</p>
          <p className="mt-2 font-mono text-xs text-[#52525B]">{error}</p>
          <button
            type="button"
            onClick={reload}
            className="mt-4 min-h-[44px] rounded bg-[#0F5C52] px-4 text-sm font-semibold text-white hover:bg-[#0B473F]"
          >
            {t.errors.reload}
          </button>
        </section>
      </Layout>
    );
  }

  return (
    <>
      <Layout onOpenDemo={() => setDemoOpen(true)}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/segmen/:id" element={<SegmentDetail />} />
          <Route path="/lapor" element={<Report />} />
          <Route path="/laporan-saya" element={<MyReports />} />
          <Route path="/moderasi" element={<Moderation />} />
          <Route path="/pengelola" element={<Manager />} />
          <Route path="/tentang" element={<About />} />
          <Route
            path="*"
            element={
              <section className="mx-auto max-w-lg rounded-md border border-[#D4D2CC] bg-white p-6">
                <h1 className="text-xl font-bold text-[#18181B]">{t.errors.notFound}</h1>
                <Link to="/" className="mt-3 inline-block text-sm font-medium text-[#0F5C52] underline">
                  {t.errors.backToMap}
                </Link>
              </section>
            }
          />
        </Routes>
      </Layout>
      <DemoPanel open={demoOpen} onClose={() => setDemoOpen(false)} />
    </>
  );
}

export function App() {
  return (
    <SeedProvider>
      <AppRoutes />
    </SeedProvider>
  );
}
