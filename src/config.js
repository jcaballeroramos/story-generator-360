// Central configuration — every magic number the old code scattered
// across setup.js / soundquery.js / createscene.js lives here now.
export const CONFIG = {
  // Story
  ACTS: 3, // the 12 beats are split into this many acts (headline per act)
  FUTURE_YEAR: 2050,
  USE_HEADLINES: true, // weave a NYT headline into the first beat of each act
  // Each grammar is a different story concept (hero's journey / a day in
  // your capital / your last day on Earth in 2050); one is picked per story
  GRAMMARS: [
    '/grammar/grammar1.json',
    '/grammar/grammar2.json',
    '/grammar/grammar3.json',
    
    
  ],

  // Audio
  NUM_AUDIO: 2, // positional sounds per scene
  AUDIO_VOLUME: 0.4,
  AUDIO_RADIUS: 8, // distance of the sound circle from the viewer (legacy r)
  AUDIO_REF_DISTANCE: 4, // distance at which positional volume starts to drop

  // In-scene UI (VR-visible)
  UI_DISTANCE: 2.2, // how far in front of the viewer text and buttons sit
  FUSE_MS: 900, // gaze dwell time to trigger a button (legacy fuseTimeout)

  // Visuals
  FADE_SECONDS: 3, // sky/text fade-in duration
  SKY_RADIUS: 500,

  // Speech
  SPEECH_LANG: 'en-GB',

  // Network
  FETCH_TIMEOUT_MS: 8000,
  STORY_TIMEOUT_MS: 180000, // Claude writing the story can take a while

  // API keys live in .env.local and are injected by the Vite proxy
  // (vite.config.js) — the client only knows these relative routes.
  FLICKR_EQUIRECT_GROUP: '44671723@N00', // "Equirectangular" Flickr group

  // Assets
  INTRO_PANORAMA: '/media/equi_start.jpg',
  // Local media used as fallback whenever a remote API fails or returns nothing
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
  FALLBACK_SOUNDS: [
    '/media/Drive_in_Reverse_Beep_Alert.mp3',
    '/media/Motor_Running_Loudly.mp3',
    '/media/Sports_Car_Tunnel_Passing.mp3',
    '/media/groove.mp3',
  ],
};

export const QUESTIONS = [
  "Speak up! What's your name? How old are you? In which country were you born? " +
    'Tell me something about yourself: your occupation, what you love or hate…',
];
