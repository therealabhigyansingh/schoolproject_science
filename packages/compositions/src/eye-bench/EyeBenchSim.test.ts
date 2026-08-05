import { describe, expect, it } from 'vitest';
import type { EyeBenchConfig, EyeCondition } from './config.js';
import { EYE_STAGE, EyeBenchSim } from './EyeBenchSim.js';

const DT = 1 / 60;

function make(condition: EyeCondition, extra: Partial<EyeBenchConfig> = {}): EyeBenchSim {
  return new EyeBenchSim({
    id: `test-${condition}`,
    title: condition,
    condition,
    objectDistance: { min: 15, max: 600, default: 300 },
    ...extra,
  } as EyeBenchConfig);
}

const focused = (sim: EyeBenchSim): boolean => sim.probes.getLatest<boolean>('focused') as boolean;

describe('EyeBenchSim — a normal eye', () => {
  it('focuses a distant object on the retina without help', () => {
    const sim = make('normal');
    sim.params.set('objectDistance', 600);
    sim.step(DT);
    expect(focused(sim)).toBe(true);
  });

  it('accommodates to keep a nearer object sharp', () => {
    const sim = make('normal');
    for (const distance of [600, 200, 60, 30]) {
      sim.params.set('objectDistance', distance);
      sim.step(DT);
      expect(focused(sim)).toBe(true);
    }
  });

  it('needs more power the closer the object is', () => {
    const sim = make('normal');
    sim.params.set('objectDistance', 500);
    sim.step(DT);
    const far = sim.probes.getLatest<number>('requiredPower') as number;

    sim.params.set('objectDistance', 30);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('requiredPower')).toBeGreaterThan(far);
  });

  it('runs out of accommodation closer than the near point', () => {
    const sim = make('normal');
    sim.params.set('objectDistance', 15);
    sim.step(DT);
    // Inside the near point the eye cannot add enough power, so the image
    // falls behind the retina and blurs.
    expect(focused(sim)).toBe(false);
    expect(sim.describeState()).toContain('blurred');
  });
});

describe('EyeBenchSim — myopia (P-16)', () => {
  const config: Partial<EyeBenchConfig> = { correctionPower: { min: -5, max: 0, default: 0, step: 0.25 } };

  it('cannot focus a distant object uncorrected', () => {
    const sim = make('myopia', config);
    sim.params.set('objectDistance', 600);
    sim.step(DT);
    expect(focused(sim)).toBe(false);
  });

  it('forms the image IN FRONT of the retina, which is what defines it', () => {
    const sim = make('myopia', config);
    sim.params.set('objectDistance', 600);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('focusError')).toBeLessThan(0);
    expect(sim.describeState()).toContain('in front of');
  });

  it('is corrected by a concave lens — negative power', () => {
    const sim = make('myopia', config);
    sim.params.set('objectDistance', 600);
    let corrected = false;
    for (let power = 0; power >= -5; power -= 0.25) {
      sim.params.set('correctionPower', power);
      sim.step(DT);
      if (focused(sim)) {
        corrected = true;
        expect(power).toBeLessThan(0);
        break;
      }
    }
    expect(corrected).toBe(true);
  });

  it('still sees objects inside its far point without help', () => {
    // This eye's retina sits at 2.75 cm against a 40 D relaxed lens, which
    // puts its far point at about 27 cm. Anything nearer than that is sharp
    // with no correction; anything beyond it is not — which is exactly what
    // short-sightedness means.
    const sim = make('myopia', config);
    sim.params.set('correctionPower', 0);

    sim.params.set('objectDistance', 25);
    sim.step(DT);
    expect(focused(sim)).toBe(true);

    sim.params.set('objectDistance', 60);
    sim.step(DT);
    expect(focused(sim)).toBe(false);
  });
});

describe('EyeBenchSim — hypermetropia (P-17)', () => {
  const config: Partial<EyeBenchConfig> = { correctionPower: { min: 0, max: 5, default: 0, step: 0.25 } };

  it('forms the image BEHIND the retina for a near object', () => {
    const sim = make('hypermetropia', config);
    sim.params.set('objectDistance', 20);
    sim.step(DT);
    expect(focused(sim)).toBe(false);
    expect(sim.probes.getLatest<number>('focusError')).toBeGreaterThan(0);
    expect(sim.describeState()).toContain('behind');
  });

  it('is corrected by a convex lens — positive power', () => {
    const sim = make('hypermetropia', config);
    sim.params.set('objectDistance', 20);
    let corrected = false;
    for (let power = 0; power <= 5; power += 0.25) {
      sim.params.set('correctionPower', power);
      sim.step(DT);
      if (focused(sim)) {
        corrected = true;
        expect(power).toBeGreaterThan(0);
        break;
      }
    }
    expect(corrected).toBe(true);
  });

  it('needs the opposite sign of correction from myopia', () => {
    const myopic = make('myopia', { correctionPower: { min: -5, max: 5, default: 0, step: 0.25 } });
    const longSighted = make('hypermetropia', { correctionPower: { min: -5, max: 5, default: 0, step: 0.25 } });
    myopic.params.set('objectDistance', 600);
    longSighted.params.set('objectDistance', 20);
    myopic.step(DT);
    longSighted.step(DT);
    expect(myopic.probes.getLatest<number>('focusError')).toBeLessThan(0);
    expect(longSighted.probes.getLatest<number>('focusError')).toBeGreaterThan(0);
  });
});

describe('EyeBenchSim — presbyopia (P-18)', () => {
  it('sees distant objects perfectly well', () => {
    const sim = make('presbyopia', { correctionPower: { min: 0, max: 4, default: 0, step: 0.25 } });
    sim.params.set('objectDistance', 600);
    sim.step(DT);
    expect(focused(sim)).toBe(true);
  });

  it('fails on near objects despite a normal-length eyeball', () => {
    const sim = make('presbyopia', { correctionPower: { min: 0, max: 4, default: 0, step: 0.25 } });
    sim.params.set('objectDistance', 25);
    sim.step(DT);
    expect(focused(sim)).toBe(false);
  });

  it('fails nearer than a normal eye would, because its accommodation range is smaller', () => {
    const normal = make('normal');
    const aged = make('presbyopia');
    normal.params.set('objectDistance', 40);
    aged.params.set('objectDistance', 40);
    normal.step(DT);
    aged.step(DT);
    expect(focused(normal)).toBe(true);
    expect(focused(aged)).toBe(false);
  });
});

describe('EyeBenchSim — scene', () => {
  it.each(['normal', 'myopia', 'hypermetropia', 'presbyopia'] as EyeCondition[])('%s renders anatomy and rays', (condition) => {
    const sim = make(condition);
    sim.step(DT);
    const scene = sim.getScene(0);
    const anatomy = scene.find((n) => n.id === 'eye-anatomy') as { children: readonly unknown[] };
    const rays = scene.find((n) => n.id === 'eye-rays') as { children: readonly unknown[] };
    expect(anatomy.children.length).toBeGreaterThan(5);
    expect(rays.children.length).toBeGreaterThan(2);
  });

  it('labels the parts the syllabus names', () => {
    const sim = make('normal');
    sim.step(DT);
    const anatomy = sim.getScene(0).find((n) => n.id === 'eye-anatomy') as { children: readonly { text?: string }[] };
    const labels = anatomy.children.map((c) => c.text ?? '').join(' ');
    for (const part of ['cornea', 'lens', 'iris', 'retina', 'optic nerve']) {
      expect(labels).toContain(part);
    }
  });

  it('draws a spectacle lens only when one is prescribed and non-zero', () => {
    const sim = make('myopia', { correctionPower: { min: -5, max: 0, default: 0, step: 0.25 } });
    sim.step(DT);
    const empty = sim.getScene(0).find((n) => n.id === 'eye-spectacles') as { children: readonly unknown[] };
    expect(empty.children).toHaveLength(0);

    sim.params.set('correctionPower', -2);
    sim.step(DT);
    const drawn = sim.getScene(0).find((n) => n.id === 'eye-spectacles') as { children: readonly unknown[] };
    expect(drawn.children.length).toBeGreaterThan(0);
  });

  it('produces no NaN geometry across the whole control range', () => {
    const sim = make('myopia', { correctionPower: { min: -5, max: 5, default: 0, step: 0.25 } });
    for (const distance of [15, 60, 300, 600]) {
      for (const power of [-5, -2, 0, 2, 5]) {
        sim.params.set('objectDistance', distance);
        sim.params.set('correctionPower', power);
        sim.step(DT);
        expect(JSON.stringify(sim.getScene(0))).not.toContain('NaN');
      }
    }
  });

  it('keeps the eye itself on the stage', () => {
    const sim = make('normal');
    sim.step(DT);
    const anatomy = sim.getScene(0).find((n) => n.id === 'eye-anatomy') as {
      children: readonly { cx?: number; cy?: number }[];
    };
    for (const node of anatomy.children) {
      if (node.cx === undefined) continue;
      expect(node.cx).toBeGreaterThanOrEqual(0);
      expect(node.cx).toBeLessThanOrEqual(EYE_STAGE.viewBoxWidth);
    }
  });

  it('emits globally unique scene ids', () => {
    const sim = make('myopia', { correctionPower: { min: -5, max: 0, default: -2, step: 0.25 } });
    sim.step(DT);
    const ids: string[] = [];
    const walk = (nodes: readonly { id: string; children?: readonly unknown[] }[]) => {
      for (const node of nodes) {
        ids.push(node.id);
        if ('children' in node && Array.isArray(node.children)) walk(node.children as readonly { id: string }[]);
      }
    };
    walk(sim.getScene(0) as readonly { id: string }[]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
