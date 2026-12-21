import { useMemo, useState } from 'react';
import {
  Bug,
  ExternalLink,
  FlaskConical,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { PolicyWorkbenchTab } from './components/PolicyWorkbenchTab';
import { PreflightTab } from './components/PreflightTab';
import { LiveAuditTab } from './components/LiveAuditTab';
import { EvalHarnessTab } from './components/EvalHarnessTab';
import { runEvalHarness } from './engine/evalHarness';

type TabKey = 'policy' | 'preflight' | 'audit' | 'eval';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('policy');
  const evalSummary = useMemo(() => runEvalHarness(), []);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-lockup">
            <div className="brand-mark" aria-hidden="true">
              R
            </div>
            <div>
              <h1 className="brand-title">PolicyGuard for Reacher</h1>
              <p className="brand-sub">
                Clause-decomposed TikTok Shop policy RAG, Target Collab preflight &amp; 473-op OpenAPI explorer
              </p>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Workspace sections">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'policy' ? 'active' : ''}`}
              onClick={() => setActiveTab('policy')}
            >
              <ShieldCheck size={15} />
              Policy &amp; Briefs
              <span className="nav-badge">RAG Fix</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'preflight' ? 'active' : ''}`}
              onClick={() => setActiveTab('preflight')}
            >
              <SlidersHorizontal size={15} />
              Target Collab &amp; Skills
              <span className="nav-badge">10 Guards</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'audit' ? 'active' : ''}`}
              onClick={() => setActiveTab('audit')}
            >
              <Bug size={15} />
              Live Audit &amp; 473-Op API
              <span className="nav-badge danger">6 Bugs</span>
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'eval' ? 'active' : ''}`}
              onClick={() => setActiveTab('eval')}
            >
              <FlaskConical size={15} />
              Eval Harness
              <span className="nav-badge success tabular">
                {evalSummary.guardPassed}/{evalSummary.total}
              </span>
            </button>
          </nav>
        </div>
      </header>

      <main className="main-container">
        <section className="hero-strip" aria-label="Measured audit metrics">
          <div className="stat-card">
            <div className="stat-label">Live RAG Bug Fixed</div>
            <div className="stat-value">Orphan 5-Word Stub</div>
            <div className="stat-note">
              Zero heading-only splits; per-clause retrieval stops top-4 crowd-out
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Target Collab &amp; Skills</div>
            <div className="stat-value">10 Guards + 3 Fixes</div>
            <div className="stat-note">
              Blocks silent filter wipe, 30/day throttle &amp; 3 Python script bugs
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">API Docs Performance</div>
            <div className="stat-value tabular">6.78 MB &rarr; 193 KB</div>
            <div className="stat-note">
              473 live OpenAPI ops searchable in &lt;5 ms (zero main-thread freeze)
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Deterministic Eval Suite</div>
            <div className="stat-value tabular">
              {evalSummary.baselinePassed}/{evalSummary.total} &rarr;{' '}
              {evalSummary.guardPassed}/{evalSummary.total}
            </div>
            <div className="stat-note">
              Live in browser + CI Vitest across all 5 failure families
            </div>
          </div>
        </section>

        {activeTab === 'policy' && <PolicyWorkbenchTab />}
        {activeTab === 'preflight' && <PreflightTab />}
        {activeTab === 'audit' && <LiveAuditTab />}
        {activeTab === 'eval' && <EvalHarnessTab />}
      </main>

      <footer className="footer-bar">
        <div className="footer-inner">
          <div>
            Independent engineering prototype built by{' '}
            <strong>Robin Zhong</strong> after live testing{' '}
            <code>reacherapp.com/tiktok-policy</code>, <code>docs.reacherapp.com</code>, and{' '}
            <code>ReacherApp/reacher-skills-public</code> on Dec 20, 2026.
          </div>
          <div className="row-wrap">
            <a
              href="https://github.com/RobOHt/reacher-policy-guard"
              target="_blank"
              rel="noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              Source on GitHub <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
