import { defineParams } from '@sci/kernel';

export const doubleDisplacementParams = defineParams({
  sodiumSulfateAmount: {
    kind: 'number',
    label: 'Sodium sulfate (Na₂SO₄)',
    unit: 'mol',
    min: 0.2,
    max: 2,
    step: 0.1,
    default: 1,
  },
  bariumChlorideAmount: {
    kind: 'number',
    label: 'Barium chloride (BaCl₂)',
    unit: 'mol',
    min: 0.2,
    max: 2,
    step: 0.1,
    default: 0.6,
  },
});
