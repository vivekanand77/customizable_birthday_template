// Edit this file to personalize every name, date, photo, song, and message.
window.CONFIG = {
  // Core recipient & event details
  name: 'Sweety',
  sender: 'Someone who loves you',
  birthday: '2027-11-08T00:00:00+05:30',
  passcode: '0811',
  hint: 'Your birthday, in DDMM format.',
  preview: false, // Set true to skip passcode gate; false requires the 4-digit passcode.
  countdownLock: false, // Keep false so the site stays accessible throughout the year; set true to lock behind a countdown until the birthday date.

  // Supabase public sharing settings (run supabase/schema.sql, then paste your Project URL & anon public key)
  supabase: {
    url: 'https://djkaxmdlpsuwxhgiqubb.supabase.co',
    anonKey: 'sb_publishable_TwaWkmy0w9KWAO8dgPygVQ_Iu0saIFQ',
    bucket: 'birthday-media',
    table: 'birthday_sites'
  },

  // Media file paths (drop your own files into assets/ and update the filenames below)
  music: 'assets/music/birthday.mp3',
  heroPhoto: 'assets/hero-character.jpg', // Uses knitted character with interactive eyes; swap for any photo path if desired.
  letterPhoto: 'assets/photos/photo-12.jpg',
  photos: [
    'assets/photos/photo-01.jpg',
    'assets/photos/photo-02.jpg',
    'assets/photos/photo-03.jpg',
    'assets/photos/photo-04.jpg',
    'assets/photos/photo-05.jpg',
    'assets/photos/photo-06.jpg',
    'assets/photos/photo-07.jpg',
    'assets/photos/photo-08.jpg',
    'assets/photos/photo-09.jpg',
    'assets/photos/photo-10.jpg',
    'assets/photos/photo-11.jpg',
    'assets/photos/photo-12.jpg'
  ],

  // Hero section copy
  heroKicker: 'TO SOMEONE SPECIAL, ON THEIR SPECIAL DAY',
  heroTagRight: 'always you',
  heroLeftLines: ['i keep you in', 'my heart'],
  heroLeftWords: ['Us', 'Always', 'Ours', 'Forever'],
  heroRightLines: ['no one else can', 'hold you like this*'],
  heroRightNote: 'Every quiet moment with you stays.',
  intro: 'Some people make the ordinary feel extraordinary. You are one of them.',

  // Letter & 7 memories
  memories: [
    ['The beginning', 'A simple hello became something I look forward to every day.'],
    ['Late-night talks', 'The conversations that stretch long after the world has gone quiet.'],
    ['Little details', 'The small things about you that somehow mean the most.'],
    ['Quiet strength', 'Even difficult days feel lighter when you are around.'],
    ['Our laughter', 'The jokes that make no sense to anyone else but us.'],
    ['Unfinished nights', 'The moments I wish could last just a little longer.'],
    ['Today, for you', 'Today is a reminder of how lucky the world is to have you.']
  ],

  // Ribbon, Chapters & Marquee Quotes
  ribbonSubtitle: "May this year bring you closer to everything you're chasing.",
  chapters: [
    'Where we began',
    'Little adventures',
    'A quiet afternoon',
    'Ocean whispers',
    'In full bloom',
    'Pure happiness',
    'Golden hour',
    'Unguarded smiles',
    'Somewhere together',
    'Quiet perfection'
  ],
  quotes: [
    'The best memories are made in the spaces between plans.',
    'Somehow, the ordinary became something worth remembering.',
    'I would choose another afternoon with you.',
    'Home can be a person, not a place.',
    'May we never run out of things to laugh about.',
    'There is beauty in being known.'
  ],

  // Universe, Wishes & Finale
  universeTitle: 'In a world full of people,',
  universeSubtitle: 'mine eyes would only ever search for you.',
  wishes: [
    ['A QUIET WISH', 'May you find a quiet kind of happiness that stays.'],
    ['FOR EVERY TOMORROW', 'May this year bring you memories worth keeping forever.'],
    ['WHAT YOU DESERVE', 'May you see yourself with the kindness you give to others.']
  ],
  closing: 'With all my love, always.',
  footerLead: 'You are my favorite',
  footerHighlight: 'adventure.'
};
