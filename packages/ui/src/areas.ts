/** The ten default life areas, in the order they are shown. */
export const AREAS = [
  'health',
  'education',
  'career',
  'business',
  'financial',
  'relationships',
  'spiritual',
  'mental',
  'personal',
  'others',
] as const

export type Area = (typeof AREAS)[number]
