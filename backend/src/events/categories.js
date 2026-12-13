export const categoryGroups = [
  {
    name: 'LIVE ENTERTAINMENT',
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
    ],
  },
  {
    name: 'FESTIVALS, CULTURE & SPORTS',
    categories: [
      {
        value: 'CULTURAL_FESTIVAL', label: 'Cultural Festivals',
        fields: [
          { name: 'seatingType', type: 'enum', options: ['RESERVED_SEATING', 'GENERAL_ADMISSION', 'STANDING_OPEN_AREA'], required: true },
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
          { name: 'seatingType', type: 'enum', options: ['RESERVED_SEATING', 'GENERAL_ADMISSION', 'STANDING_OPEN_AREA'], required: true },
          { name: 'experienceType', type: 'string' },
          { name: 'durationMinutes', type: 'number', required: true },
          { name: 'meetingPoint', type: 'string', required: true },
          { name: 'minAge', type: 'number' },
        ],
      },
    ],
  },
  {
    name: 'MOVIES & ONLINE EVENTS',
    categories: [
      {
        value: 'MOVIES', label: 'Movies',
        fields: [
          { name: 'language', type: 'string', required: true },
          { name: 'format', type: 'enum', options: ['2D', '3D', 'IMAX', '4DX'], required: true },
          { name: 'certification', type: 'enum', options: ['U', 'UA', 'A', 'S'] },
          { name: 'durationMinutes', type: 'number' },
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
