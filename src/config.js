// Central configuration — every magic number the old code scattered
// across setup.js / soundquery.js / createscene.js lives here now.
export const CONFIG = {
  // Story
  ACTS: 3, // number of acts in the generated story
  SCENES: 12, // story beats (was storyG.length)

  // Audio
  NUM_AUDIO: 2, // positional sounds per scene
  AUDIO_RADIUS: 8, // distance of sounds from the viewer

  // Visuals
  FADE_SECONDS: 3, // sky/text fade-in duration
  SKY_RADIUS: 500,

  // Speech
  SPEECH_LANG: 'en-GB',

  // Assets
  INTRO_PANORAMA: '/media/equi_start.jpg',
  // Local panoramas used as fallback when remote APIs return nothing
  FALLBACK_PANORAMAS: [
    '/360/AdobeStock_118797757_Preview.jpeg',
    '/360/AdobeStock_123450125_Preview.jpeg',
    '/360/AdobeStock_123701923_Preview.jpeg',
    '/360/AdobeStock_128484575_Preview.jpeg',
    '/360/AdobeStock_128630327_Preview.jpeg',
    '/360/AdobeStock_136275532_Preview.jpeg',
    '/360/AdobeStock_138164983_Preview.jpeg',
    '/360/AdobeStock_140903704_Preview.jpeg',
    '/360/AdobeStock_155297116_Preview.jpeg',
    '/360/AdobeStock_158889284_Preview.jpeg',
    '/360/AdobeStock_45855551_Preview.jpeg',
    '/360/AdobeStock_62257180_Preview.jpeg',
    '/360/AdobeStock_68967657_Preview.jpeg',
  ],
};

export const QUESTIONS = [
  "Speak up! What's your name? How old are you? In which country were you born? " +
    'Tell me something about yourself: your occupation, what you love or hate…',
];
