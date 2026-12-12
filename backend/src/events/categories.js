export const categoryGroups = [
  {
    name: 'LIVE ENTERTAINMENT & NIGHTLIFE',
    categories: [
      {
        value: 'CONCERT_MUSIC_FESTIVAL', label: 'Concerts & Music Festivals',
        fields: [
          { name: 'artists', type: 'string[]', required: true },
          { name: 'genre', type: 'string' },
          { name: 'isMultiDay', type: 'boolean' },
          { name: 'ageLimit', type: 'number' },
        ],
      },
      {
        value: 'COMEDY_STAGE_SHOW', label: 'Comedy & Stage Shows',
        fields: [
          { name: 'performers', type: 'string[]', required: true },
          { name: 'language', type: 'string', required: true },
          { name: 'showType', type: 'enum', options: ['standup', 'theatre', 'play', 'folk', 'magic', 'mentalist'] },
          { name: 'durationMinutes', type: 'number' },
        ],
      },
      {
        value: 'NIGHTLIFE_CELEBRATION', label: 'Nightlife & Celebration',
        fields: [
          { name: 'djOrHost', type: 'string' },
          { name: 'dressCode', type: 'string' },
          { name: 'ageLimit', type: 'enum', options: [18, 21], required: true },
          { name: 'isNewYearsEve', type: 'boolean' },
        ],
      },
    ],
  },
  {
    name: 'FESTIVALS, CULTURE & SPORTS',
    categories: [
      {
        value: 'CULTURAL_FESTIVAL', label: 'Cultural Festivals',
        fields: [
          { name: 'festivalType', type: 'enum', options: ['arts', 'food', 'lifestyle', 'seasonal'] },
          { name: 'isMultiDay', type: 'boolean' },
        ],
      },
      {
        value: 'SPORTS', label: 'Sports',
        fields: [
          { name: 'sport', type: 'string', required: true },
          { name: 'teams', type: 'string[]', required: true, minItems: 2 },
          { name: 'tournament', type: 'string' },
          { name: 'seatSection', type: 'enum', options: ['stand', 'gallery'] },
        ],
      },
      {
        value: 'EXPERIENCE_ATTRACTION', label: 'Experiences & Attractions',
        fields: [
          { name: 'experienceType', type: 'string' },
          { name: 'durationMinutes', type: 'number', required: true },
          { name: 'meetingPoint', type: 'string', required: true },
          { name: 'minAge', type: 'number' },
        ],
      },
    ],
  },
  {
    name: 'WORKSHOPS, BUSINESS & ONLINE',
    categories: [
      {
        value: 'WORKSHOP_CLASS', label: 'Workshops & Classes',
        fields: [
          { name: 'instructor', type: 'string', required: true },
          { name: 'skillLevel', type: 'enum', options: ['beginner', 'intermediate', 'advanced'] },
          { name: 'durationMinutes', type: 'number' },
          { name: 'materialsIncluded', type: 'boolean' },
        ],
      },
      {
        value: 'CONFERENCE_SUMMIT', label: 'Conferences & Summits',
        fields: [
          { name: 'speakers', type: 'string[]' },
          { name: 'organization', type: 'string' },
          { name: 'agendaUrl', type: 'url' },
        ],
      },
      {
        value: 'ONLINE_HYBRID', label: 'Online & Hybrid',
        fields: [
          { name: 'mode', type: 'enum', options: ['online', 'hybrid'], required: true },
          { name: 'platform', type: 'string', required: true },
          { name: 'meetingLink', type: 'url', required: true, private: true },
          { name: 'timezone', type: 'string' },
        ],
      },
    ],
  },
];

export const categories = categoryGroups.flatMap((group) => group.categories);
export const categoryValues = categories.map(({ value }) => value);
