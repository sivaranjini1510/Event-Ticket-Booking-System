const venueByCity = {
  Chennai: 'Music Academy',
  Bengaluru: 'Palace Grounds',
  Mumbai: 'Jio World Convention Centre',
  Delhi: 'Jawaharlal Nehru Stadium',
  Hyderabad: 'HITEX Exhibition Centre',
  Pune: 'Shaniwar Wada',
  Goa: 'Baga Beach',
  Jaipur: 'Jaipur Exhibition & Convention Centre',
  Kolkata: 'Science City Auditorium',
};

const eventDefinitions = [
  ['CON-2027-001', 'Chennai Indie Sound Fest', 'CONCERT_MUSIC_FESTIVAL', 'Chennai', 1250, { artists: ['The Local Train', 'When Chai Met Toast'], genre: 'Indie', ageLimit: 16 }],
  ['CON-2027-002', 'Bengaluru Symphony Under the Stars', 'CONCERT_MUSIC_FESTIVAL', 'Bengaluru', 1800, { artists: ['Bengaluru Philharmonic'], genre: 'Classical', ageLimit: 8 }],
  ['CON-2027-003', 'Mumbai Monsoon Rock', 'CONCERT_MUSIC_FESTIVAL', 'Mumbai', 2200, { artists: ['Indus Creed', 'Thermal and a Quarter'], genre: 'Rock', ageLimit: 16 }],
  ['CON-2027-004', 'Hyderabad Rhythm Weekend', 'CONCERT_MUSIC_FESTIVAL', 'Hyderabad', 1600, { artists: ['Ritviz', 'Shalmali Kholgade'], genre: 'Pop', isMultiDay: true, ageLimit: 12 }],
  ['COM-2027-001', 'Laughing Stock: Chennai', 'COMEDY_STAGE_SHOW', 'Chennai', 499, { performers: ['Praveen Kumar', 'Azeem Banatwalla'], language: 'English', showType: 'standup', durationMinutes: 110 }],
  ['COM-2027-002', 'Bengaluru Theatre Nights', 'COMEDY_STAGE_SHOW', 'Bengaluru', 650, { performers: ['Ranga Shankara Company'], language: 'Kannada', showType: 'theatre', durationMinutes: 130 }],
  ['NIT-2026-001', 'New Year on Marine Drive', 'NIGHTLIFE_CELEBRATION', 'Mumbai', 3500, { djOrHost: 'DJ NYK', dressCode: 'Festive smart', ageLimit: 21, isNewYearsEve: true }],
  ['NIT-2027-001', 'Bengaluru Rooftop Sessions', 'NIGHTLIFE_CELEBRATION', 'Bengaluru', 1200, { djOrHost: 'DJ Ishani', dressCode: 'Smart casual', ageLimit: 18 }],
  ['CUL-2027-001', 'Jaipur Literature & Arts Week', 'CULTURAL_FESTIVAL', 'Jaipur', 800, { festivalType: 'arts', isMultiDay: true }],
  ['CUL-2027-002', 'Goa Coastal Food Festival', 'CULTURAL_FESTIVAL', 'Goa', 400, { festivalType: 'food', isMultiDay: true }],
  ['CUL-2027-003', 'Kolkata Spring Celebrations', 'CULTURAL_FESTIVAL', 'Kolkata', 300, { festivalType: 'seasonal', isMultiDay: false }],
  ['SPT-2027-001', 'Chennai Super Kings Fan Day', 'SPORTS', 'Chennai', 900, { sport: 'Cricket', teams: ['Chennai Super Kings', 'Legends XI'], tournament: 'Fan exhibition', seatSection: 'stand' }],
  ['SPT-2027-002', 'Mumbai City FC vs Bengaluru FC', 'SPORTS', 'Mumbai', 650, { sport: 'Football', teams: ['Mumbai City FC', 'Bengaluru FC'], tournament: 'Indian Super League', seatSection: 'gallery' }],
  ['EXP-2027-001', 'Fort St. George Heritage Walk', 'EXPERIENCE_ATTRACTION', 'Chennai', 350, { experienceType: 'Guided heritage tour', durationMinutes: 120, meetingPoint: 'Fort Museum entrance', minAge: 8 }],
  ['EXP-2027-002', 'Mumbai Science Centre After Dark', 'EXPERIENCE_ATTRACTION', 'Mumbai', 500, { experienceType: 'Exhibition', durationMinutes: 150, meetingPoint: 'Nehru Science Centre gate', minAge: 10 }],
  ['WKS-2027-001', 'Pottery for Beginners', 'WORKSHOP_CLASS', 'Pune', 950, { instructor: 'Mira Kulkarni', skillLevel: 'beginner', durationMinutes: 180, materialsIncluded: true }],
  ['WKS-2027-002', 'Hyderabad Food Photography Lab', 'WORKSHOP_CLASS', 'Hyderabad', 1400, { instructor: 'Sana Ahmed', skillLevel: 'intermediate', durationMinutes: 240, materialsIncluded: false }],
  ['CON-2027-005', 'India Product Leaders Summit', 'CONFERENCE_SUMMIT', 'Bengaluru', 5000, { speakers: ['Kiran Rao', 'Meera Nair'], organization: 'Product Guild India' }],
  ['CON-2027-006', 'Mumbai Climate Futures Forum', 'CONFERENCE_SUMMIT', 'Mumbai', 2500, { speakers: ['Anjali Menon', 'Arun Krishnan'], organization: 'Green Cities Network' }],
  ['ONL-2027-001', 'AI for Everyone: Live Webinar', 'ONLINE_HYBRID', 'Online', 299, { mode: 'online', platform: 'Zoom', meetingLink: 'https://example.com/meet/ai-for-everyone', timezone: 'Asia/Kolkata' }],
  ['ONL-2027-002', 'Designing Better Services Online', 'ONLINE_HYBRID', 'Online', 499, { mode: 'online', platform: 'Google Meet', meetingLink: 'https://example.com/meet/service-design', timezone: 'Asia/Kolkata' }],
  ['ONL-2027-003', 'Bengaluru Hybrid Startup Showcase', 'ONLINE_HYBRID', 'Bengaluru', 750, { mode: 'hybrid', platform: 'Zoom', meetingLink: 'https://example.com/meet/startup-showcase', timezone: 'Asia/Kolkata' }],
  ['SPT-2026-001', 'Chennai City Marathon', 'SPORTS', 'Chennai', 250, { sport: 'Running', teams: ['Open category', 'Corporate category'], tournament: 'Annual city run', seatSection: 'stand' }],
];

export function createSeedEvents(now = new Date()) {
  return eventDefinitions.map(([eventCode, name, category, city, ticketPrice, categoryDetails], index) => {
    const specialPastEvent = eventCode === 'SPT-2026-001';
    const startDateTime = specialPastEvent
      ? new Date(now.getTime() - 86_400_000)
      : new Date(now.getTime() + (index === 6 ? 19 : 3 + index * 2) * 86_400_000);
    startDateTime.setUTCHours(18, 0, 0, 0);
    const isMultiDay = categoryDetails.isMultiDay;
    const soldOut = eventCode === 'CON-2027-003';
    return {
      eventCode,
      name,
      description: `${name} brings a memorable live experience to ${city === 'Online' ? 'audiences everywhere' : city}.`,
      imageUrl: '',
      venue: category === 'ONLINE_HYBRID' && categoryDetails.mode === 'online' ? 'Online' : venueByCity[city],
      city,
      category,
      categoryDetails,
      date: startDateTime,
      startDateTime,
      endDateTime: isMultiDay ? new Date(startDateTime.getTime() + 2 * 86_400_000) : null,
      ticketPrice,
      totalSeats: soldOut ? 300 : 500,
      seatsAvailable: soldOut ? 0 : 500,
      maxTicketsPerBooking: ({
        CONCERT_MUSIC_FESTIVAL: 10,
        COMEDY_STAGE_SHOW: 8,
        NIGHTLIFE_CELEBRATION: 6,
        SPORTS: 8,
        WORKSHOP_CLASS: 4,
        ONLINE_HYBRID: 10,
      })[category] ?? 10,
    };
  });
}
