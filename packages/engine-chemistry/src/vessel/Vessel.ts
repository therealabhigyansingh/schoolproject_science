import { type LabColor, labToHex, mixLabWeighted } from '@sci/core-math';
import { SUBSTANCES } from '../substance/Substance.js';
import type { Reaction } from '../reactions/types.js';

export interface VesselAppearance {
  readonly fillColorHex: string;
  /** 0 (clear) to 1 (opaque) — driven by suspended precipitate load. */
  readonly turbidity: number;
  readonly totalMol: number;
}

/**
 * A reaction container: tracks molar amounts of each substance present and
 * derives its own visual appearance from them (PLAN.md §5.2) — no
 * simulation computes vessel colour/turbidity by hand, they read it off
 * here. Reacting is explicit (`react()`) and limited by whichever reactant
 * runs out first, exactly like a real limiting-reagent calculation.
 */
export class Vessel {
  private readonly amounts = new Map<string, number>();
  temperatureC: number;

  constructor(temperatureC = 25) {
    this.temperatureC = temperatureC;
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
    let extent = maxExtentMol;
    for (const reactant of reaction.reactants) {
      const available = this.amountOf(reactant.substanceId);
      extent = Math.min(extent, available / reactant.coefficient);
    }
    extent = Math.max(0, extent);
    if (extent === 0) return { extentMol: 0 };

    for (const reactant of reaction.reactants) {
      const remaining = this.amountOf(reactant.substanceId) - extent * reactant.coefficient;
      this.amounts.set(reactant.substanceId, Math.max(0, remaining));
    }
    for (const product of reaction.products) {
      this.add(product.substanceId, extent * product.coefficient);
    }

    const tempEffect = reaction.effects?.find((e) => e.type === 'tempDelta');
    if (tempEffect && tempEffect.type === 'tempDelta') {
      // Scale by extent relative to a "full" 1 mol reaction for a modest, bounded visual temperature swing.
      this.temperatureC += tempEffect.celsius * Math.min(1, extent);
    }

    return { extentMol: extent };
  }

  /** Total molar amount of every insoluble (solid, `soluble: false`) substance present — the precipitate load. */
  precipitateMol(): number {
    let total = 0;
    for (const [id, amount] of this.amounts) {
      const substance = SUBSTANCES[id];
      if (substance && substance.soluble === false) total += amount;
    }
    return total;
  }

  appearance(): VesselAppearance {
    const entries: { lab: LabColor; weight: number }[] = [];
    let totalMol = 0;
    for (const [id, amount] of this.amounts) {
      const substance = SUBSTANCES[id];
      if (!substance || amount <= 0) continue;
      totalMol += amount;
      if (substance.soluble !== false) {
        entries.push({ lab: substance.labColor, weight: amount });
      }
    }

    const fillColorHex = entries.length > 0 ? labToHex(mixLabWeighted(entries)) : '#eaf4ff';
    const precipitate = this.precipitateMol();
    const turbidity = totalMol > 0 ? Math.min(1, precipitate / (totalMol * 0.5)) : 0;

    return { fillColorHex, turbidity, totalMol };
  }

  contents(): ReadonlyMap<string, number> {
    return this.amounts;
  }
}
