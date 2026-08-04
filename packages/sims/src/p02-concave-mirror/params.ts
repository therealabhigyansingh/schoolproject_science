import { defineParams } from '@sci/kernel';

export const concaveMirrorParams = defineParams({
  mirrorType: {
    kind: 'select',
    label: 'Mirror type',
    options: [
      { value: 'concave', label: 'Concave' },
      { value: 'convex', label: 'Convex' },
    ] as const,
    default: 'concave' as const,
  },
  focalLength: {
    kind: 'number',
    label: 'Focal length',
    unit: 'cm',
    min: 5,
    max: 30,
    step: 1,
    default: 15,
  },
  objectDistance: {
    kind: 'number',
    label: 'Object distance',
    unit: 'cm',
    min: 5,
    max: 90,
    step: 1,
    default: 45,
    sign: 'cartesian',
  },
  objectHeight: {
    kind: 'number',
    label: 'Object height',
    unit: 'cm',
    min: 2,
    max: 10,
    step: 0.5,
    default: 5,
  },
  showConstructionRays: {
    kind: 'boolean',
    label: 'Show all 3 principal rays',
    default: true,
  },
});
