// Hand-authored story ingredients, ported from legacy/grammar/vargrammar1.js.
// Each array feeds one grammar rule AND doubles as a media search tag.
export const STORY_ELEMENTS = {
  Mentor: ['wizard', 'teacher', 'guru', 'friend', 'shadow', 'spirit', 'ghost', 'coach', 'magician', 'witch', 'genius', 'King', 'Princess'],
  Allies: ['person', 'magician', 'flower', 'model', 'robot', 'martian'],
  Enemies: ['Monster', 'Evil', 'Angel', 'Alligator', 'Ant', 'Bear', 'Bee', 'Bird', 'Camel', 'Cat', 'Chicken', 'Chimpanzee',
    'Cow', 'Crocodile', 'Deer', 'Dog', 'Dolphin', 'Duck', 'Eagle', 'Elephant', 'Fish', 'Fly', 'Fox',
    'Frog', 'Giraffe', 'Goat', 'Goldfish', 'Hippopotamus', 'Horse', 'Kangaroo', 'Kitten',
    'Lion', 'Lobster', 'Monkey', 'Octopus', 'Owl', 'Panda', 'Pig', 'Puppy', 'Rabbit', 'Rat', 'Scorpion',
    'Seal', 'Shark', 'Sheep', 'Snail', 'Snake', 'Spider', 'Squirrel', 'Tiger', 'Turtle', 'Wolf', 'Zebra', 'Giant'],
  PlaceA: ['farm', 'house', 'apartment', 'forrest', 'castle', 'beach', 'city', 'building', 'street', 'factory', 'camping', 'church'],
  PlaceB: ['bar', 'saloon', 'street', 'parking', 'forrest', 'jungle', 'desert', 'basement', 'hotel', 'factory'],
  PlaceC: ['fort', 'castle', 'blockhouse', 'tower', 'bunker', 'headquarters', 'cave'],
  Relatives: ['pets', 'friends', 'relatives', 'parents', 'classmates', 'family', 'toys', 'partners', 'students'],
  A1ction: ['destroy', 'kidnap', 'hurt', 'hate', 'cheat'],
  A2ction: ['love', 'hug', 'kiss'],
  Gift1: ['treasure', 'gun', 'book', 'potion', 'stone', 'sword', 'saber', 'advice', 'pill', 'flower'],
  Gift2: ['treasure', 'bomb', 'toy', 'weapon', 'map', 'book', 'sword', 'pill', 'song'],
  Animal: ['alligator', 'ant', 'bear', 'bee', 'bird', 'camel', 'cat', 'cheetah', 'chicken', 'chimpanzee',
    'cow', 'crocodile', 'deer', 'dog', 'dolphin', 'duck', 'eagle', 'elephant', 'fish', 'fly', 'fox',
    'frog', 'giraffe', 'goat', 'goldfish', 'hamster', 'hippopotamus', 'horse', 'kangaroo', 'kitten',
    'lion', 'lobster', 'monkey', 'octopus', 'owl', 'panda', 'pig', 'puppy', 'rabbit', 'rat', 'scorpion',
    'seal', 'shark', 'sheep', 'snail', 'snake', 'spider', 'squirrel', 'tiger', 'turtle', 'wolf', 'zebra'],
  Med: ['letter', 'message', 'fax', 'sms', 'phone call', 'call', 'email'],
  Prob: ['religion', 'family', 'job', 'beliefs', 'parents', 'boss'],
  Transport: ['bus', 'plane', 'bike', 'camel', 'car', 'boat', 'truck'],
};

export function pick(array) {
  return array[Math.floor(Math.random() * array.length)];
}
