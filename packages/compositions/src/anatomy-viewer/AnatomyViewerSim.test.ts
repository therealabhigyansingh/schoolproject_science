import type { SceneNode } from '@sci/kernel';
import { describe, expect, it } from 'vitest';
import { AnatomyViewerSim, LABEL_FONT_SIZE, STAGE_WIDTH } from './AnatomyViewerSim.js';
import type { AnatomyViewerConfig } from './config.js';
import { ANATOMY_PLATES, plateById } from './plates.js';

/** The heart plate, whose viewBox starts at (52, 177) rather than the origin — the case a naive mapping gets wrong. */
const config: AnatomyViewerConfig = {
  id: 'test-heart',
  title: 'Test heart',
  plate: 'heart',
  parts: [
    { id: 'left-ventricle', name: 'Left ventricle', at: [470, 650], note: 'Pumps blood into the aorta.', labelAt: [497, 625] },
    { id: 'right-atrium', name: 'Right atrium', at: [290, 500], note: 'Receives blood from the body.', labelAt: [258, 507] },
    { id: 'aorta', name: 'Aorta', at: [372, 305], note: 'Carries blood away from the heart.' },
  ],
  walkOrder: ['right-atrium', 'left-ventricle', 'aorta'],
};

function flatten(nodes: readonly SceneNode[]): SceneNode[] {
  return nodes.flatMap((node) => (node.type === 'group' ? [node, ...flatten(node.children)] : [node]));
}

function sceneOf(sim: AnatomyViewerSim): SceneNode[] {
  return flatten(sim.getScene(0));
}

function nodeById(sim: AnatomyViewerSim, id: string): SceneNode | undefined {
  return sceneOf(sim).find((node) => node.id === id);
}

describe('AnatomyViewerSim — placing the drawing', () => {
  it('maps the plate onto a stage of fixed width, whatever units the drawing was made in', () => {
    const sim = new AnatomyViewerSim(config);
    const plate = nodeById(sim, 'anatomy-plate');
    expect(plate?.type).toBe('image');
    if (plate?.type !== 'image') return;
    expect(plate.width).toBeCloseTo(STAGE_WIDTH, 6);
    // The heart plate is 642x656, so the stage is very slightly taller than wide.
    expect(sim.stageHeight).toBeCloseTo((656 / 642) * STAGE_WIDTH, 6);
    expect(plate.href).toBe(ANATOMY_PLATES.heart.url);
  });

  it('offsets a plate whose viewBox does not start at the origin, so part coordinates still land on the drawing', () => {
    // The heart's viewBox min is (52, 177): a part written at (52, 177) is the
    // drawing's top-left corner, and must map to the stage's, not to (52, 177).
    const sim = new AnatomyViewerSim({ ...config, parts: [{ id: 'corner', name: 'Corner', at: [52, 177], note: 'x' }] });
    const marker = nodeById(sim, 'anatomy-marker-corner');
    expect(marker?.type).toBe('circle');
    if (marker?.type !== 'circle') return;
    expect(marker.cx).toBeCloseTo(0, 6);
    expect(marker.cy).toBeCloseTo(0, 6);

    const plate = nodeById(sim, 'anatomy-plate');
    if (plate?.type !== 'image') throw new Error('no plate');
    expect(plate.x).toBeCloseTo(0, 6);
    expect(plate.y).toBeCloseTo(0, 6);
  });

  it('a crop scales the chosen rectangle up to fill the stage and pushes the rest of the drawing off it', () => {
    // Half the width of the plate, so the whole drawing is drawn twice as wide
    // as the stage and everything outside the crop falls beyond its edges.
    const sim = new AnatomyViewerSim({ ...config, view: [52, 177, 321, 328] });
    const plate = nodeById(sim, 'anatomy-plate');
    if (plate?.type !== 'image') throw new Error('no plate');
    expect(plate.width).toBeCloseTo(STAGE_WIDTH * 2, 6);
    expect(plate.x).toBeCloseTo(0, 6);
    expect(sim.stageHeight).toBeCloseTo((328 / 321) * STAGE_WIDTH, 6);
  });
});

describe('AnatomyViewerSim — showing the parts', () => {
  it('starts on the first part of the walk order, not the first part in the list', () => {
    const sim = new AnatomyViewerSim(config);
    expect(sim.focusedPart?.id).toBe('right-atrium');
  });

  it('reaches parts the walk order forgot, so no part is unreachable from the controls', () => {
    const sim = new AnatomyViewerSim({ ...config, walkOrder: ['aorta'] });
    expect(sim.orderedParts.map((part) => part.id)).toEqual(['aorta', 'left-ventricle', 'right-atrium']);
  });

  it('labels only the part in focus when walking through one at a time', () => {
    const sim = new AnatomyViewerSim(config);
    sim.params.set('labels', 'one');
    sim.params.set('part', 2);
    const texts = sceneOf(sim).filter((node) => node.type === 'text');
    expect(texts.map((node) => (node.type === 'text' ? node.text : ''))).toEqual(['Left ventricle']);
  });

  it('labels every part at once when asked to', () => {
    const sim = new AnatomyViewerSim(config);
    sim.params.set('labels', 'all');
    const texts = sceneOf(sim)
      .filter((node) => node.type === 'text')
      .map((node) => (node.type === 'text' ? node.text : ''));
    expect(texts).toHaveLength(3);
    expect(texts).toContain('Aorta');
  });

  it('hides the names but keeps a marker on every part, which is what makes it askable', () => {
    const sim = new AnatomyViewerSim(config);
    sim.params.set('labels', 'none');
    const scene = sceneOf(sim);
    expect(scene.filter((node) => node.type === 'text')).toHaveLength(0);
    expect(scene.filter((node) => node.id.startsWith('anatomy-marker-'))).toHaveLength(3);
  });

  it('keeps every part hoverable by name and note, including while the labels are hidden', () => {
    const sim = new AnatomyViewerSim(config);
    sim.params.set('labels', 'none');
    const marker = nodeById(sim, 'anatomy-marker-aorta');
    expect(marker?.label).toBe('Aorta — Carries blood away from the heart.');
  });

  it('clamps the part control to the parts that exist', () => {
    const sim = new AnatomyViewerSim(config);
    sim.params.set('part', 99);
    expect(sim.focusedPart?.id).toBe('aorta');
    sim.params.set('part', -5);
    expect(sim.focusedPart?.id).toBe('right-atrium');
  });
});

describe('AnatomyViewerSim — the spotlight', () => {
  it('dims the drawing around the part in focus, and only in one-at-a-time mode', () => {
    const sim = new AnatomyViewerSim(config);
    sim.params.set('labels', 'one');
    expect(nodeById(sim, 'anatomy-spotlight')).toBeDefined();
    sim.params.set('labels', 'all');
    expect(nodeById(sim, 'anatomy-spotlight')).toBeUndefined();
    sim.params.set('labels', 'none');
    expect(nodeById(sim, 'anatomy-spotlight')).toBeUndefined();
  });

  it('cuts the lit circle out of the scrim by winding it the opposite way, so the part shows through', () => {
    const sim = new AnatomyViewerSim(config);
    sim.params.set('labels', 'one');
    const scrim = nodeById(sim, 'anatomy-spotlight');
    if (scrim?.type !== 'path') throw new Error('no scrim');
    // The rectangle is drawn one way and the arcs the other (sweep flag 0);
    // if both wound the same way the "hole" would fill in and the spotlight
    // would dim the very part it is meant to be lighting.
    expect(scrim.d).toMatch(/^M 0 0 H 1000 V [\d.]+ H 0 Z/);
    expect(scrim.d).toMatch(/A [\d.]+ [\d.]+ 0 1 0 /);
  });

  it('moves the lit circle with the focused part', () => {
    const sim = new AnatomyViewerSim(config);
    sim.params.set('labels', 'one');
    sim.params.set('part', 1);
    const first = nodeById(sim, 'anatomy-spotlight');
    sim.params.set('part', 2);
    const second = nodeById(sim, 'anatomy-spotlight');
    expect(first?.type === 'path' && second?.type === 'path' && first.d).not.toBe(second?.type === 'path' ? second.d : '');
  });
});

describe('AnatomyViewerSim — label placement', () => {
  it('lands a label where the config asked for it, cancelling the layout’s rest offset', () => {
    // The whole reason `labelAt` exists is that these drawings already have a
    // leader line ending where the artist put the name. If the label settles
    // somewhere else, it sits off the end of a line pointing at nothing.
    const sim = new AnatomyViewerSim(config);
    sim.params.set('labels', 'one');
    sim.params.set('part', 2); // left-ventricle, labelAt [497, 625]

    const scale = STAGE_WIDTH / plateById('heart').viewBox[2];
    const expected = { x: (497 - 52) * scale, y: (625 - 177) * scale };

    const text = sceneOf(sim).find((node) => node.type === 'text');
    if (text?.type !== 'text') throw new Error('no label');
    expect(text.x).toBeCloseTo(expected.x, 0);
    // The text baseline sits a fraction of the font size below the box centre
    // (`buildLabels` uses 0.34), so the *centre* is what lands on the target.
    expect(text.y).toBeCloseTo(expected.y + LABEL_FONT_SIZE * 0.34, 0);
  });

  it('pulls a label back onto the stage when the drawing put its name against the edge', () => {
    // The nephron and heart plates both label parts hard against their own
    // right edge; a pill drawn around that text would hang off the diagram.
    const sim = new AnatomyViewerSim({
      ...config,
      parts: [{ id: 'edge', name: 'Peritubular capillaries', at: [372, 305], note: 'x', labelAt: [694, 305] }],
      walkOrder: undefined,
    });
    sim.params.set('labels', 'one');
    const text = sceneOf(sim).find((node) => node.type === 'text');
    if (text?.type !== 'text') throw new Error('no label');
    const halfWidth = ('Peritubular capillaries'.length * LABEL_FONT_SIZE * 0.56 + 16) / 2;
    expect(text.x).toBeLessThanOrEqual(STAGE_WIDTH - halfWidth + 1);
    expect(text.x).toBeGreaterThan(STAGE_WIDTH - halfWidth - 30);
  });

  it('puts a label above its part when the config does not say where to put it', () => {
    const sim = new AnatomyViewerSim(config);
    sim.params.set('labels', 'one');
    sim.params.set('part', 3); // aorta, no labelAt
    const scale = STAGE_WIDTH / plateById('heart').viewBox[2];
    const anchorY = (305 - 177) * scale;
    const text = sceneOf(sim).find((node) => node.type === 'text');
    if (text?.type !== 'text') throw new Error('no label');
    expect(text.y).toBeLessThan(anchorY);
  });
});

describe('AnatomyViewerSim — what flows through it', () => {
  /** A straight run left-to-right across the heart plate, so distances are easy to reason about. */
  const flowing: AnatomyViewerConfig = {
    ...config,
    flows: [
      {
        id: 'blue',
        label: 'Deoxygenated blood to the lungs',
        carries: 'deoxygenated-blood',
        through: [
          [52, 400],
          [694, 400],
        ],
      },
    ],
  };

  it('a plate with nothing flowing does not pretend to animate', () => {
    const sim = new AnatomyViewerSim(config);
    expect(sim.animated).toBe(false);
    expect(sceneOf(sim).some((node) => node.type === 'particle-layer')).toBe(false);
  });

  it('emits one particle layer per route rather than one node per drop', () => {
    const sim = new AnatomyViewerSim(flowing);
    expect(sim.animated).toBe(true);
    const layers = sceneOf(sim).filter((node) => node.type === 'particle-layer');
    expect(layers).toHaveLength(1);
    expect(layers[0]?.id).toBe('anatomy-flow-blue');
  });

  it('carries the particles along the route as time passes', () => {
    const sim = new AnatomyViewerSim(flowing);
    const xs = () => {
      const layer = sceneOf(sim).find((node) => node.type === 'particle-layer');
      return layer?.type === 'particle-layer' ? layer.particles.map((p) => p.x) : [];
    };
    const before = xs();
    sim.step(0.5);
    const after = xs();
    expect(after).not.toEqual(before);
    // The route runs left to right, so at least the particles that did not wrap
    // round to the start again have moved that way.
    expect(after.filter((x, i) => x > (before[i] as number)).length).toBeGreaterThan(0);
  });

  it('puts every particle on the route, never off the stage', () => {
    const sim = new AnatomyViewerSim(flowing);
    sim.step(3.7);
    const layer = sceneOf(sim).find((node) => node.type === 'particle-layer');
    if (layer?.type !== 'particle-layer') throw new Error('no flow');
    for (const particle of layer.particles) {
      expect(particle.x).toBeGreaterThanOrEqual(-1);
      expect(particle.x).toBeLessThanOrEqual(STAGE_WIDTH + 1);
      // The whole route sits at one height, so every drop must be on that line.
      expect(particle.y).toBeCloseTo(((400 - 177) * STAGE_WIDTH) / 642, 3);
    }
  });

  it('depends only on elapsed time, so one long step and many short ones agree', () => {
    // The determinism contract (PLAN.md §4.2) — and what makes a screenshot of
    // this reproducible rather than a function of frame timing.
    const coarse = new AnatomyViewerSim(flowing);
    coarse.step(2);

    const fine = new AnatomyViewerSim(flowing);
    for (let i = 0; i < 200; i++) fine.step(0.01);

    const positions = (sim: AnatomyViewerSim) => {
      const layer = sceneOf(sim).find((node) => node.type === 'particle-layer');
      return layer?.type === 'particle-layer' ? layer.particles.map((p) => [Math.round(p.x), Math.round(p.y)]) : [];
    };
    expect(positions(fine)).toEqual(positions(coarse));
  });

  it('can be switched off without stopping the clock, for talking about the parts', () => {
    const sim = new AnatomyViewerSim(flowing);
    sim.params.set('flow', false);
    expect(sceneOf(sim).some((node) => node.type === 'particle-layer')).toBe(false);
  });

  it('names each stream in the caption, since the routes are told apart by colour alone', () => {
    const sim = new AnatomyViewerSim(flowing);
    expect(sim.describeState()).toContain('Deoxygenated blood to the lungs');
  });

  it('keeps the flow above the spotlight scrim, so a circuit stays a circuit while one part is in focus', () => {
    const sim = new AnatomyViewerSim(flowing);
    sim.params.set('labels', 'one');
    const ids = sceneOf(sim).map((node) => node.id);
    expect(ids.indexOf('anatomy-flow-blue')).toBeGreaterThan(ids.indexOf('anatomy-spotlight'));
  });
});

describe('AnatomyViewerSim — what it says out loud', () => {
  it('describes the part in focus, including the note, for the caption and screen readers', () => {
    const sim = new AnatomyViewerSim(config);
    sim.params.set('labels', 'one');
    sim.params.set('part', 1);
    expect(sim.describeState()).toBe('Test heart: part 1 of 3 — Right atrium. Receives blood from the body.');
  });

  it('does not read out the names when they are deliberately hidden', () => {
    const sim = new AnatomyViewerSim(config);
    sim.params.set('labels', 'none');
    expect(sim.describeState()).toBe('Test heart: 3 parts are marked on the diagram, with their names hidden.');
  });
});
