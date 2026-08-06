import { type LabColor, labToHex, mixLabWeighted } from '@sci/core-math';
import { SUBSTANCES } from '../substance/Substance.js';
import type { Reaction } from '../reactions/types.js';

export interface VesselAppearance {
  readonly fillColorHex: string;
  /** Perceptual mix of every insoluble substance present — what the suspended
   *  cloud actually looks like. White when nothing has precipitated. */
  readonly precipitateColorHex: string;
  /**
   * Colour of the solid *bulk* in the vessel: every insoluble substance
   * present, whether it was added or produced.
   *
   * Distinct from `precipitateColorHex`, which counts only what the reaction
   * made, because that one answers "what colour is the cloud in this liquid"
   * and this one answers "what colour is the powder in this dish". Heating
   * green ferrous sulphate crystals to red-brown iron oxide is a change in the
   * bulk, with no liquid and nothing suspended in anything.
   */
  readonly solidColorHex: string;
  /** 0 (clear) to 1 (opaque) — driven by suspended precipitate load. */
  readonly turbidity: number;
  readonly totalMol: number;
}

/**
 * The answer to "which reagent runs out first?", including the two answers
 * that are not the name of a reagent. See `Vessel.limitingReagentOf`.
 */
export type LimitingReagentReport =
  | { readonly kind: 'limiting'; readonly substanceId: string }
  /** Every reactant is present in exactly the ratio the equation needs: all of them are consumed together. */
  | { readonly kind: 'stoichiometric' }
  /** Nothing to work with — at least one reactant is absent, so the extent is zero. */
  | { readonly kind: 'nothingToReact' };

/**
 * How close two reagent-to-coefficient ratios have to be before the mixture
 * counts as exactly stoichiometric. Relative, so it holds at any scale.
 */
const STOICHIOMETRIC_TOLERANCE = 1e-6;

/** Room temperature in °C — where a vessel sits until something heats it. */
export const ROOM_TEMPERATURE_C = 25;

/**
 * A reaction container: tracks molar amounts of each substance present and
 * derives its own visual appearance from them (PLAN.md §5.2) — no
 * simulation computes vessel colour/turbidity by hand, they read it off
 * here. Reacting is explicit (`react()`) and limited by whichever reactant
 * runs out first, exactly like a real limiting-reagent calculation.
 */
export class Vessel {
  private readonly amounts = new Map<string, number>();
  /** Of each substance present, how much this vessel's own reactions produced. */
  private readonly produced = new Map<string, number>();
  private cumulativeExtentMol = 0;
  temperatureC: number;

  constructor(temperatureC = ROOM_TEMPERATURE_C) {
    this.temperatureC = temperatureC;
  }

  /** Total extent reacted in this vessel across every `react()` call so far. */
  get reactedExtentMol(): number {
    return this.cumulativeExtentMol;
  }

  /**
   * The largest extent `reaction` could advance right now, i.e. how much the
   * limiting reagent allows. Read-only — useful for knowing where a reaction
   * is heading before starting to advance it in slices.
   */
  maxExtentOf(reaction: Reaction): number {
    let extent = Number.POSITIVE_INFINITY;
    for (const reactant of reaction.reactants) {
      extent = Math.min(extent, this.amountOf(reactant.substanceId) / reactant.coefficient);
    }
    return Number.isFinite(extent) ? Math.max(0, extent) : 0;
  }

  /**
   * Whichever reactant runs out first — or the fact that none of them does.
   *
   * The tie is the case worth being careful about. Mixing reagents in exactly
   * the ratio the balanced equation calls for is the *normal* thing to do in a
   * school activity, and it is what most of this project's entries default
   * their sliders to. When that happens both reactants are used up together and
   * neither one limits the other, so naming one of them would be picking
   * arbitrarily between two identical numbers — and it would teach a student to
   * go looking for a limiting reagent in a mixture that does not have one.
   * `stoichiometric` says what is actually true instead.
   *
   * Compared with a relative tolerance, because slider arithmetic ("2 × 0.1")
   * does not land on exact halves and thirds in binary floating point, and a
   * mixture that is stoichiometric to one part in a million is stoichiometric.
   */
  limitingReagentOf(reaction: Reaction): LimitingReagentReport {
    if (reaction.reactants.length === 0) return { kind: 'nothingToReact' };

    const ratios = reaction.reactants.map((reactant) => ({
      id: reactant.substanceId,
      ratio: this.amountOf(reactant.substanceId) / reactant.coefficient,
    }));
    const scarcest = ratios.reduce((a, b) => (b.ratio < a.ratio ? b : a));
    if (scarcest.ratio <= 0) return { kind: 'nothingToReact' };

    // A single reactant — a decomposition — genuinely is what limits the
    // extent, so it is reported rather than called a balanced mixture.
    const slack = STOICHIOMETRIC_TOLERANCE * Math.max(1, scarcest.ratio);
    const inExcess = ratios.filter((r) => r.ratio - scarcest.ratio > slack);
    if (reaction.reactants.length > 1 && inExcess.length === 0) return { kind: 'stoichiometric' };

    return { kind: 'limiting', substanceId: scarcest.id };
  }

  add(substanceId: string, amountMol: number): void {
    if (amountMol <= 0) return;
    this.amounts.set(substanceId, (this.amounts.get(substanceId) ?? 0) + amountMol);
  }

  amountOf(substanceId: string): number {
    return this.amounts.get(substanceId) ?? 0;
  }

  /**
   * Advances `reaction` by the largest extent the limiting reagent allows
   * (or `maxExtentMol` if smaller). Consumes reactants and produces
   * products in their declared stoichiometric ratio; applies any
   * `tempDelta` effect scaled to the extent actually reacted.
   */
  react(reaction: Reaction, maxExtentMol = Number.POSITIVE_INFINITY): { extentMol: number } {
    const extent = Math.min(Math.max(0, maxExtentMol), this.maxExtentOf(reaction));
    if (extent === 0) return { extentMol: 0 };

    for (const reactant of reaction.reactants) {
      const remaining = this.amountOf(reactant.substanceId) - extent * reactant.coefficient;
      this.amounts.set(reactant.substanceId, Math.max(0, remaining));
    }
    for (const product of reaction.products) {
      const amount = extent * product.coefficient;
      this.add(product.substanceId, amount);
      this.produced.set(product.substanceId, (this.produced.get(product.substanceId) ?? 0) + amount);
    }

    const tempEffect = reaction.effects?.find((e) => e.type === 'tempDelta');
    if (tempEffect && tempEffect.type === 'tempDelta') {
      // Scale by extent relative to a "full" 1 mol reaction for a modest,
      // bounded visual temperature swing. Taken as the *difference* between
      // the clamped cumulative extent before and after this call, so that
      // advancing a reaction in slices (which is how the animated bench runs
      // it, a fraction per frame) lands on exactly the same temperature as
      // advancing it in one shot. A clamp applied per-call would not.
      const before = Math.min(1, this.cumulativeExtentMol);
      const after = Math.min(1, this.cumulativeExtentMol + extent);
      this.temperatureC += tempEffect.celsius * (after - before);
    }
    this.cumulativeExtentMol += extent;

    return { extentMol: extent };
  }

  /**
   * Moves the contents towards a temperature something else is holding them
   * at — a burner under the tube, or the room once it is out.
   *
   * Exponential rather than linear, because that is how a warm thing in a cool
   * room behaves: fast at first, then slower as the gap closes. Written in
   * terms of `dt` so that stepping in halves lands where stepping in wholes
   * does, which the animated bench relies on.
   */
  approachTemperature(targetC: number, dt: number, timeConstantS = 2): void {
    if (dt <= 0) return;
    this.temperatureC += (targetC - this.temperatureC) * (1 - Math.exp(-dt / Math.max(1e-6, timeConstantS)));
  }

  /**
   * The suspended precipitate load: insoluble (`soluble: false`) substances
   * this vessel's own reactions *produced*.
   *
   * Deliberately not "all insoluble substances present" — a solid you added
   * yourself is a lump sitting in the vessel (iron filings, a zinc strip), not
   * a fine cloud dispersed through the liquid. Counting those would fog the
   * whole liquid column grey from the first frame and hide the colour change
   * that is usually the point of the demonstration.
   */
  precipitateMol(): number {
    let total = 0;
    for (const [id, amount] of this.amounts) {
      const substance = SUBSTANCES[id];
      if (!substance || substance.soluble !== false) continue;
      total += Math.min(amount, this.produced.get(id) ?? 0);
    }
    return total;
  }

  appearance(): VesselAppearance {
    const dissolved: { lab: LabColor; weight: number }[] = [];
    const suspended: { lab: LabColor; weight: number }[] = [];
    const solid: { lab: LabColor; weight: number }[] = [];
    let totalMol = 0;
    for (const [id, amount] of this.amounts) {
      const substance = SUBSTANCES[id];
      if (!substance || amount <= 0) continue;
      totalMol += amount;
      if (substance.soluble !== false) {
        dissolved.push({ lab: substance.labColor, weight: amount });
        continue;
      }
      solid.push({ lab: substance.labColor, weight: amount });
      // Only the reaction-produced share is suspended — see precipitateMol().
      const suspendedAmount = Math.min(amount, this.produced.get(id) ?? 0);
      if (suspendedAmount > 0) suspended.push({ lab: substance.labColor, weight: suspendedAmount });
    }

    const fillColorHex = dissolved.length > 0 ? labToHex(mixLabWeighted(dissolved)) : '#eaf4ff';
    const precipitateColorHex = suspended.length > 0 ? labToHex(mixLabWeighted(suspended)) : '#ffffff';
    const solidColorHex = solid.length > 0 ? labToHex(mixLabWeighted(solid)) : '#d8d8d4';
    const precipitate = this.precipitateMol();
    const turbidity = totalMol > 0 ? Math.min(1, precipitate / (totalMol * 0.5)) : 0;

    return { fillColorHex, precipitateColorHex, solidColorHex, turbidity, totalMol };
  }

  contents(): ReadonlyMap<string, number> {
    return this.amounts;
  }
}
