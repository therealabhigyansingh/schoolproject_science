import { Panel } from '@sci/ui';
import { Link } from 'react-router-dom';

interface SimSummary {
  readonly id: string;
  readonly title: string;
  readonly summary: string;
  readonly subject: string;
  readonly tier: string;
  readonly ncertRef: string;
}

export function HomePage({ sims }: { sims: readonly SimSummary[] }) {
  return (
    <div style={{ padding: 'var(--space-8)', display: 'flex', flexDirection: 'column', gap: 'var(--space-6)', maxWidth: 960, margin: '0 auto' }}>
      <div>
        <h1 style={{ fontSize: 28, margin: 0, color: 'var(--text-primary)' }}>Interactive Science Platform</h1>
        <p style={{ color: 'var(--text-secondary)', maxWidth: 640 }}>
          CBSE Class 10 Science — Phase 0 foundation. Two pilot simulations, one physics and one chemistry,
          proving the shared kernel and engines before the rest of the roadmap builds on top of them.
        </p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 'var(--space-5)' }}>
        {sims.map((sim) => (
          <Link key={sim.id} to={`/sim/${sim.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
            <Panel title={sim.title}>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>{sim.summary}</p>
              <div style={{ display: 'flex', gap: 'var(--space-2)', fontSize: 12, color: 'var(--text-tertiary)' }}>
                <span>{sim.subject}</span>
                <span>·</span>
                <span>{sim.tier}</span>
                <span>·</span>
                <span>{sim.ncertRef}</span>
              </div>
            </Panel>
          </Link>
        ))}
      </div>
    </div>
  );
}
