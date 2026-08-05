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
    // A 42 D relaxed lens on a 2.5 cm eyeball puts this eye's far point at
    // 50 cm. Anything nearer than that is sharp with no correction; anything
    // beyond it is not — which is exactly what short-sightedness means.
    const sim = make('myopia', config);
    sim.params.set('correctionPower', 0);

    sim.params.set('objectDistance', 25);
    sim.step(DT);
    expect(focused(sim)).toBe(true);

    sim.params.set('objectDistance', 100);
    sim.step(DT);
    expect(focused(sim)).toBe(false);
  });

  it('is corrected by the lens whose focal length is the far point', () => {
    // The textbook prescription: a far point at 50 cm needs f = −50 cm, which
    // is −2 D. An eye whose defect lived in the length of its eyeball rather
    // than the power of its lens would not produce a round number here.
    const sim = make('myopia', config);
    sim.params.set('objectDistance', 600);
    sim.params.set('correctionPower', -2);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('focusError')).toBeCloseTo(0, 6);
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

describe('EyeBenchSim — the eyeball is the same length in every condition', () => {
  it('puts the retina in exactly the same place whatever the defect', () => {
    // The defect being demonstrated is the power of the lens. If the retina
    // moved instead, what a student would watch change is the anatomy rather
    // than where the light goes.
    const retinaPath = (condition: EyeCondition) => {
      const sim = make(condition);
      sim.step(DT);
      const anatomy = sim.getScene(0).find((n) => n.id === 'eye-anatomy') as { children: readonly { id: string; d?: string }[] };
      return anatomy.children.find((c) => c.id === 'eye-retina')?.d;
    };
    const normal = retinaPath('normal');
    expect(normal).toBeDefined();
    for (const condition of ['myopia', 'hypermetropia', 'presbyopia'] as EyeCondition[]) {
      expect(retinaPath(condition)).toBe(normal);
    }
  });

  it('needs the same power of every eye, because the power needed is a fact about the eyeball', () => {
    // What differs between these eyes is the power they *have*, not the power
    // the object demands of them.
    const required = (condition: EyeCondition) => {
      const sim = make(condition);
      sim.params.set('objectDistance', 60);
      sim.step(DT);
      return sim.probes.getLatest<number>('requiredPower') as number;
    };
    for (const condition of ['myopia', 'hypermetropia', 'presbyopia'] as EyeCondition[]) {
      expect(required(condition)).toBeCloseTo(required('normal'), 9);
    }
  });

  it('differs only in the power of the lens itself', () => {
    // Measured with accommodation switched off, since a long-sighted eye can
    // and does accommodate its way to sharp distance vision — which is exactly
    // why the defect only shows up on near objects.
    const relaxed = (condition: EyeCondition) => {
      const sim = make(condition, { allowAccommodation: false });
      sim.params.set('objectDistance', 600);
      sim.step(DT);
      return sim.probes.getLatest<number>('availablePower') as number;
    };
    expect(relaxed('myopia')).toBeGreaterThan(relaxed('normal'));
    expect(relaxed('hypermetropia')).toBeLessThan(relaxed('normal'));
    expect(relaxed('presbyopia')).toBeCloseTo(relaxed('normal'), 9);
  });

  it('lets a long-sighted eye see distant objects by accommodating a little', () => {
    const sim = make('hypermetropia');
    sim.params.set('objectDistance', 600);
    sim.step(DT);
    expect(focused(sim)).toBe(true);
    // It is using more than its relaxed power to do it.
    expect(sim.probes.getLatest<number>('availablePower')).toBeGreaterThan(38);
  });
});

describe('EyeBenchSim — sharpness is decided by the blur circle', () => {
  it('reports no blur at all when the image is on the retina', () => {
    const sim = make('normal');
    sim.params.set('objectDistance', 100);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('blur')).toBeCloseTo(0, 9);
    expect(focused(sim)).toBe(true);
  });

  it('grows the blur as the image lands further from the retina', () => {
    const sim = make('myopia', { correctionPower: { min: -5, max: 0, default: 0, step: 0.25 } });
    sim.params.set('objectDistance', 60);
    sim.step(DT);
    const near = sim.probes.getLatest<number>('blur') as number;

    sim.params.set('objectDistance', 600);
    sim.step(DT);
    expect(sim.probes.getLatest<number>('blur')).toBeGreaterThan(near);
  });

  it('calls an image sharp exactly when its blur is below what the retina can resolve', () => {
    // Two arcminutes across a 25 mm eye is about 0.0145 mm. The verdict has to
    // follow that number rather than a threshold picked to make the tests pass.
    const resolvable = ((2 / 60) * Math.PI * 25) / 180;
    for (const condition of ['normal', 'myopia', 'hypermetropia', 'presbyopia'] as EyeCondition[]) {
      const sim = make(condition, { correctionPower: { min: -5, max: 5, default: 0, step: 0.25 } });
      for (const distance of [15, 25, 40, 80, 200, 600]) {
        for (const power of [-3, -1, 0, 1, 3]) {
          sim.params.set('objectDistance', distance);
          sim.params.set('correctionPower', power);
          sim.step(DT);
          expect(focused(sim)).toBe((sim.probes.getLatest<number>('blur') as number) <= resolvable + 1e-12);
        }
      }
    }
  });

  it('says how blurred, not just that it is blurred', () => {
    const sim = make('hypermetropia');
    sim.params.set('objectDistance', 20);
    sim.step(DT);
    expect(sim.describeState()).toMatch(/mm patch/);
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

  it('runs the beam all the way to the retina, whichever side of it the light crosses', () => {
    // The blurred patch on the retina is the thing being demonstrated, so the
    // rays cannot stop at the crossing point.
    for (const [condition, distance] of [
      ['myopia', 600], // crosses in front of the retina
      ['hypermetropia', 20], // would cross beyond it
    ] as [EyeCondition, number][]) {
      const sim = make(condition);
      sim.params.set('objectDistance', distance);
      sim.step(DT);
      const group = sim.getScene(0).find((n) => n.id === 'eye-rays') as {
        children: readonly { id: string; points?: readonly (readonly [number, number])[]; y1?: number; y2?: number }[];
      };
      for (const id of ['ray-0', 'ray-1']) {
        const points = group.children.find((c) => c.id === id)?.points as readonly (readonly [number, number])[];
        expect((points[points.length - 1] as readonly [number, number])[0]).toBeCloseTo(468, 6);
      }
      const patch = group.children.find((c) => c.id === 'retina-patch');
      expect((patch?.y2 as number) - (patch?.y1 as number)).toBeGreaterThan(4);
    }
  });

  it('collapses the patch to a point when the eye is in focus', () => {
    const sim = make('normal');
    sim.params.set('objectDistance', 100);
    sim.step(DT);
    const group = sim.getScene(0).find((n) => n.id === 'eye-rays') as {
      children: readonly { id: string; y1?: number; y2?: number; stroke?: string }[];
    };
    const patch = group.children.find((c) => c.id === 'retina-patch');
    expect((patch?.y2 as number) - (patch?.y1 as number)).toBeLessThan(3);
    expect(patch?.stroke).toContain('success');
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
