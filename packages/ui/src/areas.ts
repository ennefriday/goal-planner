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

export const AREA_NAMES: Record<Area, string> = {
  health: 'Health and fitness',
  education: 'Education',
  career: 'Career',
  business: 'Business',
  financial: 'Financial',
  relationships: 'Relationships',
  spiritual: 'Spiritual',
  mental: 'Mental',
  personal: 'Personal',
  others: 'Others',
}

/** What each of the ten colours is called, when it is chosen for its own sake. */
export const COLOUR_NAMES: Record<Area, string> = {
  health: 'Coral',
  education: 'Yellow',
  career: 'Blue',
  business: 'Brown',
  financial: 'Green',
  relationships: 'Pink',
  spiritual: 'Violet',
  mental: 'Sky',
  personal: 'Teal',
  others: 'Grey',
}
