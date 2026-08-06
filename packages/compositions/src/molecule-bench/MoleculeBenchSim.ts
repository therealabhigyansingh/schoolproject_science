import { type Molecule, type MoleculeAtom, type MoleculeSkeleton, buildMolecule } from '@sci/engine-chemistry';
import { type ParamSchema, type SceneNode, SimulationEngine, group } from '@sci/kernel';
import type { MoleculeBenchConfig, MoleculeRepresentation } from './config.js';

export const MOLECULE_STAGE = { viewBoxWidth: 480, viewBoxHeight: 330 };

/** Margin inside the stage, so a symbol at the edge is not clipped. */
const PADDING = 42;

/** Radius of the disc behind an element symbol. */
const ATOM_RADIUS = 15;
const HYDROGEN_RADIUS = 11;

/** How far a shared-pair dot sits from the line between two atoms. */
const PAIR_SPREAD = 5;

/** Element colours. Carbon dark, hydrogen pale, heteroatoms by convention. */
/** Element names, for the hover tooltip. */
const ELEMENT_NAME: Record<string, string> = {
  C: 'Carbon',
  H: 'Hydrogen',
  O: 'Oxygen',
  N: 'Nitrogen',
  Cl: 'Chlorine',
  Br: 'Bromine',
  S: 'Sulphur',
};

const ELEMENT_FILL: Record<string, string> = {
  C: '#4b5563',
  H: '#cbd5e1',
  O: '#d64545',
  N: '#2f6fd6',
  Cl: '#5faa4b',
  Br: '#a4603c',
  S: '#d9a441',
};

export interface MoleculeBenchState {
  readonly formula: string;
  readonly atomCount: number;
  readonly bondCount: number;
  readonly maxBondOrder: number;
  readonly satisfied: boolean;
}

function buildSchema(config: MoleculeBenchConfig): ParamSchema {
  const schema: Record<string, ParamSchema[string]> = {};

  if (config.molecules && config.molecules.length > 0) {
    schema.molecule = {
      kind: 'select',
      label: 'Molecule',
      options: config.molecules.map((m) => ({ value: m.value, label: m.label })),
      default: config.molecules[0]?.value ?? '',
    };
  }
  if (config.chainLength) {
    schema.chainLength = {
      kind: 'number',
      label: 'Carbon atoms in the chain',
      min: config.chainLength.min,
      max: config.chainLength.max,
      step: config.chainLength.step ?? 1,
      default: config.chainLength.default,
    };
  }
  if (config.allowBondOrder) {
    schema.bondOrder = {
      kind: 'select',
      label: 'Bond between the first two carbons',
      options: [
        { value: '1', label: 'Single — saturated' },
        { value: '2', label: 'Double — unsaturated' },
        { value: '3', label: 'Triple — unsaturated' },
      ],
      default: '1',
    };
  }
  if (config.allowRing) {
    schema.ring = { kind: 'boolean', label: 'Join the ends into a ring', default: false };
  }
  if (config.groups && config.groups.length > 0) {
    schema.group = {
      kind: 'select',
      label: 'Functional group',
      options: [{ value: 'none', label: 'None — a plain hydrocarbon' }, ...config.groups],
      default: 'none',
    };
  }
  if (config.allowRepresentationChoice) {
    schema.representation = {
      kind: 'select',
      label: 'Draw it as',
      options: [
        { value: 'structural', label: 'Structural formula (bonds as lines)' },
        { value: 'electron-dot', label: 'Electron-dot structure' },
      ],
      default: config.representation ?? 'structural',
    };
  }
  return schema;
}

/**
 * Molecule bench template: a structure built from valency and drawn to fit.
 *
 * Nothing here is animated — a structural formula has nothing to animate — but
 * it still runs in the loop so the controls stay live and the readouts update
 * as the skeleton changes.
 */
export class MoleculeBenchSim extends SimulationEngine<ParamSchema, MoleculeBenchState> {
  readonly config: MoleculeBenchConfig;

  constructor(config: MoleculeBenchConfig, seed: number | string = config.id) {
    super({ schema: buildSchema(config), seed });
    this.config = config;

    this.probes.register({
      id: 'formula',
      label: 'Molecular formula',
      format: (v: string) => v,
      read: (state) => state.formula,
    });
    this.probes.register({
      id: 'saturation',
      label: 'Saturated?',
      format: (v: number) => (v === 1 ? 'yes — only single bonds' : v === 2 ? 'no — has a double bond' : 'no — has a triple bond'),
      read: (state) => state.maxBondOrder,
    });
    this.probes.register({
      id: 'atomCount',
      label: 'Atoms',
      format: (v: number) => v.toFixed(0),
      read: (state) => state.atomCount,
    });
    this.probes.register({
      id: 'bondCount',
      label: 'Bonds',
      format: (v: number) => v.toFixed(0),
      read: (state) => state.bondCount,
    });
  }

  /** The chosen entry from a fixed list, if this entry offers one. */
  private get choice() {
    if (!this.config.molecules || this.config.molecules.length === 0) return null;
    const value = this.params.getAll().molecule;
    return this.config.molecules.find((m) => m.value === value) ?? this.config.molecules[0] ?? null;
  }

  get representation(): MoleculeRepresentation {
    const chosen = this.params.getAll().representation;
    if (chosen === 'structural' || chosen === 'electron-dot') return chosen;
    return this.config.representation ?? 'structural';
  }

  /** The note under the diagram: whatever the selected molecule has to say for itself. */
  get note(): string | null {
    return this.choice?.note ?? null;
  }

  get moleculeName(): string | null {
    return this.choice?.label ?? null;
  }

  /**
   * The skeleton the controls currently describe. A fixed choice wins outright;
   * otherwise it is assembled from whichever sliders the entry exposed.
   */
  private skeleton(): MoleculeSkeleton {
    const chosen = this.choice;
    if (chosen) return chosen.skeleton;

    const params = this.params.getAll();
    const chain = typeof params.chainLength === 'number' ? params.chainLength : 1;
    const order = Number(params.bondOrder ?? 1);
    const groupName = typeof params.group === 'string' ? params.group : 'none';

    return {
      chain,
      element: this.config.element,
      chainBonds: this.config.allowBondOrder && order > 1 ? [order as 2 | 3] : undefined,
      ring: params.ring === true,
      branches: groupName !== 'none' ? [{ at: chain, group: groupName }] : undefined,
    };
  }

  molecule(): Molecule {
    return buildMolecule(this.skeleton());
  }

  protected onStep(): void {
    // A structure is a pure function of the controls; nothing evolves in time.
  }

  protected getState(): MoleculeBenchState {
    const molecule = this.molecule();
    return {
      formula: molecule.formula,
      atomCount: molecule.atoms.length,
      bondCount: molecule.bonds.length,
      maxBondOrder: molecule.maxBondOrder,
      satisfied: molecule.satisfied,
    };
  }

  override describeState(): string {
    const molecule = this.molecule();
    const saturation = molecule.maxBondOrder === 1 ? 'saturated' : 'unsaturated';
    const carbons = molecule.atoms.filter((a) => a.element === 'C').length;
    if (carbons === 0) return `${this.config.title}: ${molecule.formula}, ${molecule.atoms.length} atoms.`;
    return `${this.config.title}: ${molecule.formula} — ${carbons} carbon ${carbons === 1 ? 'atom' : 'atoms'}, ${saturation}.`;
  }

  /**
   * Fits the built structure to the stage.
   *
   * The layout works in bond lengths around an arbitrary origin, and the same
   * template has to hold methane and hexane, so the transform is derived from
   * the structure's own bounding box every frame. Scaling is capped so a small
   * molecule is not blown up until its symbols collide.
   */
  private transform(molecule: Molecule): { scale: number; offsetX: number; offsetY: number } {
    const xs = molecule.atoms.map((a) => a.x);
    const ys = molecule.atoms.map((a) => a.y);
    const width = Math.max(1, Math.max(...xs) - Math.min(...xs));
    const height = Math.max(1, Math.max(...ys) - Math.min(...ys));

    const scale = Math.min(
      1.25,
      (MOLECULE_STAGE.viewBoxWidth - PADDING * 2) / width,
      (MOLECULE_STAGE.viewBoxHeight - PADDING * 2) / height,
    );
    const centreX = (Math.min(...xs) + Math.max(...xs)) / 2;
    const centreY = (Math.min(...ys) + Math.max(...ys)) / 2;
    return {
      scale,
      offsetX: MOLECULE_STAGE.viewBoxWidth / 2 - centreX * scale,
      offsetY: MOLECULE_STAGE.viewBoxHeight / 2 - centreY * scale,
    };
  }

  /** Bonds as one, two or three parallel lines. */
  private bondLines(molecule: Molecule, place: (a: MoleculeAtom) => { x: number; y: number }): SceneNode[] {
    const nodes: SceneNode[] = [];
    for (const [index, bond] of molecule.bonds.entries()) {
      const from = molecule.atoms.find((a) => a.id === bond.from);
      const to = molecule.atoms.find((a) => a.id === bond.to);
      if (!from || !to) continue;
      const a = place(from);
      const b = place(to);
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      // Perpendicular offsets, so a double bond is two lines rather than one
      // thick one.
      const nx = (-(b.y - a.y) / length) * 4.5;
      const ny = ((b.x - a.x) / length) * 4.5;
      const offsets = bond.order === 1 ? [0] : bond.order === 2 ? [-1, 1] : [-1, 0, 1];
      const name = bond.order === 1 ? 'Single bond' : bond.order === 2 ? 'Double bond' : 'Triple bond';
      const label = `${name} between ${ELEMENT_NAME[from.element] ?? from.element} and ${ELEMENT_NAME[to.element] ?? to.element} — ${bond.order} shared ${bond.order === 1 ? 'pair' : 'pairs'} of electrons.`;
      for (const [k, offset] of offsets.entries()) {
        nodes.push({
          type: 'line',
          id: `bond-${index}-${k}`,
          label,
          x1: a.x + nx * offset,
          y1: a.y + ny * offset,
          x2: b.x + nx * offset,
          y2: b.y + ny * offset,
          stroke: 'var(--text-secondary)',
          strokeWidth: 2.2,
        });
      }
    }
    return nodes;
  }

  /**
   * Bonds as the electrons themselves: one pair of dots per bond order, sitting
   * between the two atoms.
   *
   * This is the representation that makes a covalent bond mean something —
   * a double bond is visibly four shared electrons, not a thicker stick.
   */
  private sharedPairs(molecule: Molecule, place: (a: MoleculeAtom) => { x: number; y: number }): SceneNode[] {
    const nodes: SceneNode[] = [];
    for (const [index, bond] of molecule.bonds.entries()) {
      const from = molecule.atoms.find((a) => a.id === bond.from);
      const to = molecule.atoms.find((a) => a.id === bond.to);
      if (!from || !to) continue;
      const a = place(from);
      const b = place(to);
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const ux = (b.x - a.x) / length;
      const uy = (b.y - a.y) / length;
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;

      for (let pair = 0; pair < bond.order; pair++) {
        // Successive shared pairs stack across the bond; the two electrons of
        // one pair sit along it.
        const across = (pair - (bond.order - 1) / 2) * PAIR_SPREAD * 2;
        for (const along of [-PAIR_SPREAD, PAIR_SPREAD]) {
          nodes.push({
            type: 'circle',
            id: `shared-${index}-${pair}-${along > 0 ? 'b' : 'a'}`,
            cx: midX + ux * along - uy * across,
            cy: midY + uy * along + ux * across,
            r: 2.6,
            fill: 'var(--text-primary)',
          });
        }
      }
    }
    return nodes;
  }

  /** Lone pairs: the outer electrons an atom did not put into a bond. */
  private lonePairs(molecule: Molecule, place: (a: MoleculeAtom) => { x: number; y: number }): SceneNode[] {
    const nodes: SceneNode[] = [];
    for (const atom of molecule.atoms) {
      if (atom.lonePairs <= 0) continue;
      const centre = place(atom);
      // Away from every bonded neighbour, so the dots do not land on a bond.
      const neighbours = molecule.bonds
        .filter((b) => b.from === atom.id || b.to === atom.id)
        .map((b) => molecule.atoms.find((a) => a.id === (b.from === atom.id ? b.to : b.from)))
        .filter((a): a is MoleculeAtom => a !== undefined)
        .map((a) => place(a));

      for (let pair = 0; pair < atom.lonePairs; pair++) {
        let best = 0;
        let bestClearance = -Infinity;
        for (let step = 0; step < 24; step++) {
          const angle = (step / 24) * Math.PI * 2;
          let clearance = Infinity;
          for (const n of neighbours) {
            const towards = Math.atan2(n.y - centre.y, n.x - centre.x);
            clearance = Math.min(clearance, Math.abs(Math.atan2(Math.sin(angle - towards), Math.cos(angle - towards))));
          }
          // Spread successive pairs out too, so two lone pairs are not one blob.
          for (let earlier = 0; earlier < pair; earlier++) {
            const used = (earlier / Math.max(1, atom.lonePairs)) * Math.PI * 2;
            clearance = Math.min(clearance, Math.abs(Math.atan2(Math.sin(angle - used), Math.cos(angle - used))) * 0.6);
          }
          if (clearance > bestClearance) {
            bestClearance = clearance;
            best = angle;
          }
        }
        const radius = ATOM_RADIUS + 8;
        const across = Math.PI / 12;
        for (const side of [-1, 1]) {
          nodes.push({
            type: 'circle',
            id: `lone-${atom.id}-${pair}-${side > 0 ? 'b' : 'a'}`,
            cx: centre.x + Math.cos(best + side * across) * radius,
            cy: centre.y + Math.sin(best + side * across) * radius,
            r: 2.6,
            fill: 'var(--text-primary)',
          });
        }
      }
    }
    return nodes;
  }

  getScene(_alpha: number): readonly SceneNode[] {
    const molecule = this.molecule();
    const { scale, offsetX, offsetY } = this.transform(molecule);
    const place = (atom: MoleculeAtom) => ({ x: atom.x * scale + offsetX, y: atom.y * scale + offsetY });
    const dots = this.representation === 'electron-dot';

    const atoms: SceneNode[] = molecule.atoms.flatMap((atom) => {
      const { x, y } = place(atom);
      const r = atom.element === 'H' ? HYDROGEN_RADIUS : ATOM_RADIUS;
      const bonded = molecule.bonds.filter((b) => b.from === atom.id || b.to === atom.id).reduce((n, b) => n + b.order, 0);
      const label =
        `${ELEMENT_NAME[atom.element] ?? atom.element} (${atom.element}) — forms ${bonded} bond${bonded === 1 ? '' : 's'}, which is its valency.` +
        (atom.lonePairs > 0 ? ` ${atom.lonePairs} lone pair${atom.lonePairs === 1 ? '' : 's'} left over.` : '');
      return [
        {
          type: 'circle',
          id: `atom-${atom.id}`,
          cx: x,
          cy: y,
          r,
          fill: dots ? 'var(--surface-raised)' : (ELEMENT_FILL[atom.element] ?? 'var(--sci-conductor)'),
          stroke: dots ? (ELEMENT_FILL[atom.element] ?? 'var(--sci-conductor)') : 'none',
          strokeWidth: dots ? 2 : 0,
          label,
        },
        {
          type: 'text',
          id: `symbol-${atom.id}`,
          x,
          y: y + 4.5,
          text: atom.element,
          fontSize: atom.element === 'H' ? 11 : 13,
          fontWeight: 700,
          // On a filled disc the symbol has to be light; on the outlined disc
          // of a dot structure it has to be dark.
          fill: dots ? 'var(--text-primary)' : '#ffffff',
          textAnchor: 'middle',
        },
      ];
    });

    this.anchors.publishAll({ centre: { position: { x: MOLECULE_STAGE.viewBoxWidth / 2, y: MOLECULE_STAGE.viewBoxHeight / 2 } } });

    return [
      group('molecule-bonds', dots ? [] : this.bondLines(molecule, place)),
      group('molecule-atoms', atoms),
      group('molecule-electrons', dots ? [...this.sharedPairs(molecule, place), ...this.lonePairs(molecule, place)] : []),
    ];
  }
}
