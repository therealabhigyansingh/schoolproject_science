import { describe, expect, it } from 'vitest';
import { isBalanced } from '../balancer/balanceEquation.js';
import { SUBSTANCES } from '../substance/Substance.js';
import { REACTIONS } from './ReactionRegistry.js';

/**
 * Build-time validation (PLAN.md §9): "every reaction balances... an
 * unbalanced equation cannot ship." This test IS that gate — CI fails the
 * build if a reaction is added to the registry with the wrong coefficients
 * or a typo'd substance id, without anyone needing to review the physics by
 * eye.
 */
describe('ReactionRegistry build-time validation', () => {
  for (const reaction of Object.values(REACTIONS)) {
    describe(reaction.id, () => {
      it('every reactant and product substance exists in the Substance registry', () => {
        for (const species of [...reaction.reactants, ...reaction.products]) {
          expect(SUBSTANCES[species.substanceId], `missing substance "${species.substanceId}" referenced by reaction "${reaction.id}"`).toBeDefined();
        }
      });

      it('the declared coefficients balance every element', () => {
        const reactantFormulas = reaction.reactants.map((s) => SUBSTANCES[s.substanceId]?.formula ?? '');
        const productFormulas = reaction.products.map((s) => SUBSTANCES[s.substanceId]?.formula ?? '');
        const reactantCoeffs = reaction.reactants.map((s) => s.coefficient);
        const productCoeffs = reaction.products.map((s) => s.coefficient);

        expect(isBalanced(reactantFormulas, reactantCoeffs, productFormulas, productCoeffs)).toBe(true);
      });

      it('declares which NCERT figure/activity it models', () => {
        expect(reaction.ncertRef.length).toBeGreaterThan(0);
      });

      it('every effect referencing a substance points at one that actually appears in the reaction', () => {
        const involved = new Set([...reaction.reactants, ...reaction.products].map((s) => s.substanceId));
        for (const effect of reaction.effects ?? []) {
          if ('substanceId' in effect) {
            expect(involved.has(effect.substanceId), `effect on "${reaction.id}" references "${effect.substanceId}", which is not a reactant or product`).toBe(true);
          }
        }
      });
    });
  }
});
