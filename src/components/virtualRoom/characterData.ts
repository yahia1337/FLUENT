import {
  AccentCode,
  CharacterBagId,
  CharacterBottomStyleId,
  CharacterEarShapeId,
  CharacterEyeColorId,
  CharacterEyeShapeId,
  CharacterEyebrowStyleId,
  CharacterFaceShapeId,
  CharacterFacialDetailId,
  CharacterFacialHairId,
  CharacterGarmentColorId,
  CharacterGender,
  CharacterGlassesId,
  CharacterHairColorId,
  CharacterHairStyleId,
  CharacterHatId,
  CharacterJewelryId,
  CharacterLipShapeId,
  CharacterLipTintId,
  CharacterNoseShapeId,
  CharacterShoeStyleId,
  CharacterSkinToneId,
  CharacterTopStyleId,
  CharacterVoiceProfileId,
  CharacterWatchId,
  FluentraverseCharacterConfig,
} from '../../types';

export interface SwatchOption<T extends string> {
  id: T;
  label: string;
  hex: string;
  secondaryHex?: string;
}

export interface LabeledOption<T extends string> {
  id: T;
  label: string;
  category?: string;
  subtitle?: string;
}

export interface CharacterVoiceProfile {
  id: CharacterVoiceProfileId;
  name: string;
  gender: CharacterGender;
  accent: AccentCode;
  accentLabel: 'American English' | 'British English';
  tone: string;
  personality: string;
  geminiVoiceName: string;
  ttsStyleDirective: string;
  browserPitch: number;
  browserRate: number;
  preferredBrowserVoices: string[];
  sampleLine: string;
}

export const SKIN_TONES: SwatchOption<CharacterSkinToneId>[] = [
  { id: 'porcelain', label: 'Porcelain', hex: '#FCE2D2', secondaryHex: '#ECC2AC' },
  { id: 'ivory', label: 'Ivory', hex: '#F3CFAF', secondaryHex: '#DFAF89' },
  { id: 'peach', label: 'Warm Peach', hex: '#E6B38B', secondaryHex: '#CE9268' },
  { id: 'olive', label: 'Olive', hex: '#D19B6F', secondaryHex: '#B67B50' },
  { id: 'caramel', label: 'Caramel', hex: '#B97C4F', secondaryHex: '#9A5F36' },
  { id: 'chestnut', label: 'Chestnut', hex: '#945B37', secondaryHex: '#764224' },
  { id: 'espresso', label: 'Espresso', hex: '#683D24', secondaryHex: '#4E2A16' },
  { id: 'obsidian', label: 'Deep Umber', hex: '#492919', secondaryHex: '#331A0F' },
];

export const FACE_SHAPES: LabeledOption<CharacterFaceShapeId>[] = [
  { id: 'oval', label: 'Oval', subtitle: 'Balanced contour' },
  { id: 'square', label: 'Square', subtitle: 'Defined jawline' },
  { id: 'round', label: 'Soft Round', subtitle: 'Full cheeks' },
  { id: 'heart', label: 'Heart', subtitle: 'Tapered chin' },
  { id: 'diamond', label: 'Diamond', subtitle: 'High cheekbones' },
  { id: 'chiseled', label: 'Chiseled', subtitle: 'Sculpted angle' },
];

export const EYE_SHAPES: LabeledOption<CharacterEyeShapeId>[] = [
  { id: 'almond', label: 'Almond' },
  { id: 'round', label: 'Classic Round' },
  { id: 'hooded', label: 'Focused Hooded' },
  { id: 'upturned', label: 'Upturned' },
  { id: 'wide', label: 'Bright Wide' },
];

export const EYE_COLORS: SwatchOption<CharacterEyeColorId>[] = [
  { id: 'dark_brown', label: 'Dark Brown', hex: '#3B2314' },
  { id: 'amber', label: 'Amber', hex: '#A45A1B' },
  { id: 'hazel', label: 'Hazel', hex: '#6E6633' },
  { id: 'emerald', label: 'Emerald', hex: '#1F7A53' },
  { id: 'ocean_blue', label: 'Ocean Blue', hex: '#2563EB' },
  { id: 'steel_gray', label: 'Steel Gray', hex: '#64748B' },
  { id: 'violet', label: 'Lab Violet', hex: '#7C3AED' },
  { id: 'ice_blue', label: 'Ice Blue', hex: '#38BDF8' },
];

export const EYEBROW_STYLES: LabeledOption<CharacterEyebrowStyleId>[] = [
  { id: 'natural', label: 'Natural' },
  { id: 'arched', label: 'Arched' },
  { id: 'straight', label: 'Straight' },
  { id: 'thick', label: 'Bold Thick' },
  { id: 'sharp', label: 'Sharp Taper' },
];

export const NOSE_SHAPES: LabeledOption<CharacterNoseShapeId>[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'button', label: 'Button' },
  { id: 'aquiline', label: 'Aquiline' },
  { id: 'broad', label: 'Broad' },
  { id: 'refined', label: 'Refined' },
];

export const LIP_SHAPES: LabeledOption<CharacterLipShapeId>[] = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'full', label: 'Full' },
  { id: 'thin', label: 'Defined Thin' },
  { id: 'cupid', label: 'Cupid Bow' },
  { id: 'wide', label: 'Expressive Wide' },
];

export const LIP_TINTS: SwatchOption<CharacterLipTintId>[] = [
  { id: 'natural', label: 'Natural', hex: '#C97B72' },
  { id: 'rose', label: 'Soft Rose', hex: '#D4627E' },
  { id: 'berry', label: 'Deep Berry', hex: '#9D2B54' },
  { id: 'coral', label: 'Warm Coral', hex: '#DC6B5A' },
  { id: 'mocha', label: 'Mocha Nude', hex: '#9A6354' },
];

export const EAR_SHAPES: LabeledOption<CharacterEarShapeId>[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'small', label: 'Compact' },
  { id: 'pointed', label: 'Sci-Fi Tapered' },
  { id: 'gauged', label: 'Stud / Gauged' },
];

export const FACIAL_DETAILS: LabeledOption<CharacterFacialDetailId>[] = [
  { id: 'none', label: 'Clean Skin' },
  { id: 'freckles', label: 'Natural Freckles' },
  { id: 'beauty_mark', label: 'Beauty Mark' },
  { id: 'freckles_blush', label: 'Freckles + Warm Glow' },
  { id: 'scar', label: 'Brow Scar' },
  { id: 'cyber_mark', label: 'Lab Cheek Accent' },
];

export const HAIR_STYLES: Array<
  LabeledOption<CharacterHairStyleId> & {
    length: 'Short' | 'Medium' | 'Long';
    texture: string;
    recommendedFor?: CharacterGender;
  }
> = [
  { id: 'buzz_cut', label: 'Buzz Cut', length: 'Short', texture: 'Ultra-Short' },
  { id: 'high_fade', label: 'High Skin Fade', length: 'Short', texture: 'Fade', recommendedFor: 'male' },
  { id: 'taper_crop', label: 'Textured Crop', length: 'Short', texture: 'Straight / Fade', recommendedFor: 'male' },
  { id: 'spiky_textured', label: 'Spiky Layered', length: 'Short', texture: 'Textured' },
  { id: 'pixie_cut', label: 'Modern Pixie', length: 'Short', texture: 'Layered', recommendedFor: 'female' },
  { id: 'side_part', label: 'Classic Side Part', length: 'Medium', texture: 'Straight' },
  { id: 'textured_pompadour', label: 'Pompadour Wave', length: 'Medium', texture: 'Wavy', recommendedFor: 'male' },
  { id: 'curtain_bangs', label: 'Curtain Layers', length: 'Medium', texture: 'Wavy' },
  { id: 'wavy_bob', label: 'Wavy Bob', length: 'Medium', texture: 'Wavy', recommendedFor: 'female' },
  { id: 'messy_curls', label: 'Messy Curls', length: 'Medium', texture: 'Curly' },
  { id: 'curly_afro', label: 'Full Curly Crown', length: 'Medium', texture: 'Curly' },
  { id: 'long_straight', label: 'Long Sleek', length: 'Long', texture: 'Straight', recommendedFor: 'female' },
  { id: 'long_wavy', label: 'Long Flowing Waves', length: 'Long', texture: 'Wavy', recommendedFor: 'female' },
  { id: 'high_ponytail', label: 'High Ponytail', length: 'Long', texture: 'Ponytail', recommendedFor: 'female' },
  { id: 'twin_braids', label: 'Twin Braids', length: 'Long', texture: 'Braids', recommendedFor: 'female' },
  { id: 'dreadlocks_tied', label: 'Tied Locs', length: 'Long', texture: 'Braids / Locs' },
];

export const HAIR_COLORS: SwatchOption<CharacterHairColorId>[] = [
  { id: 'jet_black', label: 'Jet Black', hex: '#18181B' },
  { id: 'espresso_brown', label: 'Dark Brown', hex: '#3B2518' },
  { id: 'chestnut', label: 'Chestnut', hex: '#6B3E26' },
  { id: 'honey_blonde', label: 'Honey Blonde', hex: '#C89B54' },
  { id: 'platinum', label: 'Platinum Ice', hex: '#E5E7EB' },
  { id: 'auburn_copper', label: 'Auburn Copper', hex: '#A34828' },
  { id: 'burgundy', label: 'Burgundy', hex: '#6F1D3A' },
  { id: 'neon_pink', label: 'Hot Pink', hex: '#EC4899' },
  { id: 'electric_lilac', label: 'Soft Lilac', hex: '#A855F7' },
  { id: 'cyber_teal', label: 'Cyber Teal', hex: '#14B8A6' },
];

export const FACIAL_HAIR_OPTIONS: LabeledOption<CharacterFacialHairId>[] = [
  { id: 'none', label: 'Clean Shaven' },
  { id: 'stubble', label: 'Light Stubble' },
  { id: 'goatee', label: 'Modern Goatee' },
  { id: 'trimmed_beard', label: 'Trimmed Beard' },
  { id: 'full_beard', label: 'Full Beard' },
  { id: 'mustache', label: 'Classic Mustache' },
];

export const TOP_STYLES: LabeledOption<CharacterTopStyleId>[] = [
  { id: 'tshirt_crew', label: 'Crew T-Shirt', category: 'T-Shirts' },
  { id: 'tshirt_graphic', label: 'Fluentra Lab Tee', category: 'T-Shirts' },
  { id: 'hoodie_pullover', label: 'Pullover Hoodie', category: 'Hoodies' },
  { id: 'hoodie_zip', label: 'Zip Hoodie', category: 'Hoodies' },
  { id: 'shirt_oxford', label: 'Button Oxford Shirt', category: 'Shirts' },
  { id: 'shirt_polo', label: 'Collar Polo Shirt', category: 'Shirts' },
  { id: 'jacket_bomber', label: 'Bomber Jacket', category: 'Jackets' },
  { id: 'jacket_blazer', label: 'Tailored Blazer', category: 'Jackets' },
  { id: 'jacket_leather', label: 'Moto Jacket', category: 'Jackets' },
];

export const BOTTOM_STYLES: LabeledOption<CharacterBottomStyleId>[] = [
  { id: 'jeans_slim', label: 'Slim Jeans', category: 'Jeans' },
  { id: 'jeans_relaxed', label: 'Relaxed Denim', category: 'Jeans' },
  { id: 'trousers_tailored', label: 'Tailored Trousers', category: 'Trousers' },
  { id: 'trousers_cargo', label: 'Cargo Pants', category: 'Trousers' },
  { id: 'shorts_chino', label: 'Chino Shorts', category: 'Shorts' },
  { id: 'shorts_athletic', label: 'Athletic Shorts', category: 'Shorts' },
  { id: 'skirt_pleated', label: 'Pleated Skirt', category: 'Skirts' },
  { id: 'skirt_pencil', label: 'Fitted Skirt', category: 'Skirts' },
];

export const SHOE_STYLES: LabeledOption<CharacterShoeStyleId>[] = [
  { id: 'sneakers_runner', label: 'Aero Sneakers', category: 'Sneakers' },
  { id: 'sneakers_hightop', label: 'High-Top Sneakers', category: 'Sneakers' },
  { id: 'formal_oxford', label: 'Oxford Shoes', category: 'Formal' },
  { id: 'formal_loafer', label: 'Loafers', category: 'Formal' },
  { id: 'boots_chelsea', label: 'Chelsea Boots', category: 'Boots' },
  { id: 'boots_combat', label: 'Lab Utility Boots', category: 'Boots' },
];

export const GARMENT_COLORS: SwatchOption<CharacterGarmentColorId>[] = [
  { id: 'obsidian', label: 'Obsidian', hex: '#18181B' },
  { id: 'slate_navy', label: 'Midnight Navy', hex: '#1E293B' },
  { id: 'cloud_white', label: 'Crisp White', hex: '#F1F5F9' },
  { id: 'royal_blue', label: 'Fluentra Blue', hex: '#2563EB' },
  { id: 'hot_pink', label: 'Hot Pink', hex: '#DB2777' },
  { id: 'soft_lilac', label: 'Soft Lilac', hex: '#9333EA' },
  { id: 'emerald_teal', label: 'Teal', hex: '#0D9488' },
  { id: 'crimson', label: 'Crimson', hex: '#BE123C' },
  { id: 'warm_sand', label: 'Warm Sand', hex: '#C2A88B' },
  { id: 'olive_drab', label: 'Olive', hex: '#4D5E46' },
];

export const GLASSES_OPTIONS: LabeledOption<CharacterGlassesId>[] = [
  { id: 'none', label: 'No Glasses' },
  { id: 'round_wire', label: 'Round Wireframe' },
  { id: 'wayfarer', label: 'Classic Frames' },
  { id: 'aviator', label: 'Aviator Shades' },
  { id: 'visor_holo', label: 'Holographic Visor' },
  { id: 'cat_eye', label: 'Cat-Eye Frames' },
];

export const WATCH_OPTIONS: LabeledOption<CharacterWatchId>[] = [
  { id: 'none', label: 'No Watch' },
  { id: 'classic_leather', label: 'Classic Leather' },
  { id: 'smart_chrono', label: 'Smart Chrono' },
  { id: 'gold_link', label: 'Metallic Link' },
  { id: 'neon_band', label: 'Pink Lab Band' },
];

export const HAT_OPTIONS: LabeledOption<CharacterHatId>[] = [
  { id: 'none', label: 'No Hat' },
  { id: 'baseball_cap', label: 'Street Cap' },
  { id: 'beanie', label: 'Knit Beanie' },
  { id: 'fedora', label: 'Classic Fedora' },
  { id: 'beret', label: 'Studio Beret' },
  { id: 'headset_lab', label: 'AI Comms Headset' },
];

export const JEWELRY_OPTIONS: LabeledOption<CharacterJewelryId>[] = [
  { id: 'none', label: 'No Jewelry' },
  { id: 'silver_chain', label: 'Silver Chain' },
  { id: 'gold_pendant', label: 'Gold Pendant' },
  { id: 'pearl_studs', label: 'Pearl Studs' },
  { id: 'hoop_earrings', label: 'Hoop Earrings' },
  { id: 'layered_rings', label: 'Necklace + Studs' },
];

export const BAG_OPTIONS: LabeledOption<CharacterBagId>[] = [
  { id: 'none', label: 'No Bag' },
  { id: 'backpack', label: 'Campus Backpack' },
  { id: 'crossbody', label: 'Crossbody Satchel' },
  { id: 'tote', label: 'Canvas Tote' },
  { id: 'tech_sling', label: 'Cyber Sling Pack' },
];

export const CHARACTER_VOICE_PROFILES: CharacterVoiceProfile[] = [
  {
    id: 'us_male_warm',
    name: 'Liam',
    gender: 'male',
    accent: 'en-US',
    accentLabel: 'American English',
    tone: 'Warm & Friendly',
    personality: 'Approachable explorer who speaks naturally with steady conversational flow.',
    geminiVoiceName: 'Puck',
    ttsStyleDirective:
      'Warm, approachable young adult American male voice speaking clearly with upbeat natural conversational cadence.',
    browserPitch: 0.94,
    browserRate: 0.98,
    preferredBrowserVoices: ['Guy', 'Andrew', 'Aaron', 'Alex', 'Google US English', 'Microsoft Mark', 'Daniel'],
    sampleLine: "Hey! I'm ready to explore Fluentraverse and practice real English together.",
  },
  {
    id: 'us_male_crisp',
    name: 'Marcus',
    gender: 'male',
    accent: 'en-US',
    accentLabel: 'American English',
    tone: 'Crisp & Confident',
    personality: 'Focused researcher with articulated diction for interviews and debates.',
    geminiVoiceName: 'Fenrir',
    ttsStyleDirective:
      'Confident, articulate American male voice with deep resonant warmth and crisp pronunciation.',
    browserPitch: 0.84,
    browserRate: 1.0,
    preferredBrowserVoices: ['Davis', 'Guy', 'Matthew', 'Alex', 'Microsoft David', 'Google US English'],
    sampleLine: "Let's sharpen our vocabulary and tackle today's toughest conversation challenge.",
  },
  {
    id: 'us_female_bright',
    name: 'Maya',
    gender: 'female',
    accent: 'en-US',
    accentLabel: 'American English',
    tone: 'Bright & Expressive',
    personality: 'Energetic communicator with lively, natural American rhythm.',
    geminiVoiceName: 'Kore',
    ttsStyleDirective:
      'Bright, expressive young adult American female voice speaking with lively warmth and clear diction.',
    browserPitch: 1.1,
    browserRate: 1.0,
    preferredBrowserVoices: ['Aria', 'Jenny', 'Ava', 'Samantha', 'Google US English', 'Microsoft Zira'],
    sampleLine: "Hi there! Welcome to my lab—let's turn every word into a real conversation.",
  },
  {
    id: 'us_female_calm',
    name: 'Elena',
    gender: 'female',
    accent: 'en-US',
    accentLabel: 'American English',
    tone: 'Calm & Studio',
    personality: 'Thoughtful storyteller with composed pacing and smooth clarity.',
    geminiVoiceName: 'Aoede',
    ttsStyleDirective:
      'Calm, thoughtful American female voice speaking smoothly at a relaxed, soothing studio pace.',
    browserPitch: 1.02,
    browserRate: 0.94,
    preferredBrowserVoices: ['Samantha', 'Allison', 'Ava', 'Jenny', 'Microsoft Zira', 'Google US English'],
    sampleLine: 'Take a breath, listen closely, and speak with confidence inside Fluentraverse.',
  },
  {
    id: 'uk_male_scholar',
    name: 'Arthur',
    gender: 'male',
    accent: 'en-GB',
    accentLabel: 'British English',
    tone: 'Refined Scholar',
    personality: 'Composed British speaker suited for academic, business, and literary mastery.',
    geminiVoiceName: 'Charon',
    ttsStyleDirective:
      'Composed, refined British male voice with rich clarity, gentle poise, and natural London cadence.',
    browserPitch: 0.88,
    browserRate: 0.95,
    preferredBrowserVoices: ['Daniel', 'Ryan', 'George', 'Google UK English Male', 'Microsoft George'],
    sampleLine: 'Good day! Shall we explore advanced idioms and fluent expression inside the lab?',
  },
  {
    id: 'uk_male_upbeat',
    name: 'Oliver',
    gender: 'male',
    accent: 'en-GB',
    accentLabel: 'British English',
    tone: 'Modern & Upbeat',
    personality: 'Quick-witted conversationalist with crisp contemporary British phrasing.',
    geminiVoiceName: 'Orus',
    ttsStyleDirective:
      'Modern, upbeat young British male voice speaking smoothly with friendly everyday energy.',
    browserPitch: 0.96,
    browserRate: 1.02,
    preferredBrowserVoices: ['Oliver', 'Ryan', 'Daniel', 'Google UK English Male', 'Microsoft Ryan'],
    sampleLine: "Brilliant! Let's jump straight into the virtual lab and get speaking.",
  },
  {
    id: 'uk_female_poised',
    name: 'Clara',
    gender: 'female',
    accent: 'en-GB',
    accentLabel: 'British English',
    tone: 'Poised & Clear',
    personality: 'Articulate presenter with crystal-clear British vowel precision.',
    geminiVoiceName: 'Leda',
    ttsStyleDirective:
      'Poised, crystal-clear British female voice speaking warmly with graceful cadence and crisp articulation.',
    browserPitch: 1.06,
    browserRate: 0.96,
    preferredBrowserVoices: ['Sonia', 'Serena', 'Kate', 'Google UK English Female', 'Microsoft Hazel'],
    sampleLine: 'Welcome! Every detail in this laboratory is ready for your English journey.',
  },
  {
    id: 'uk_female_lively',
    name: 'Sophie',
    gender: 'female',
    accent: 'en-GB',
    accentLabel: 'British English',
    tone: 'Lively & Friendly',
    personality: 'Cheerful explorer who brings warmth and momentum to every dialogue.',
    geminiVoiceName: 'Zephyr',
    ttsStyleDirective:
      'Lively, warm British female voice speaking with cheerful natural cadence and expressive emphasis.',
    browserPitch: 1.14,
    browserRate: 1.02,
    preferredBrowserVoices: ['Libby', 'Martha', 'Google UK English Female', 'Sonia', 'Serena'],
    sampleLine: "Lovely to meet you! Let's practice speaking naturally and have fun today.",
  },
];

export function getVoiceProfileById(id: CharacterVoiceProfileId): CharacterVoiceProfile {
  return (
    CHARACTER_VOICE_PROFILES.find((v) => v.id === id) || CHARACTER_VOICE_PROFILES[0]
  );
}

export function createDefaultCharacterConfig(
  gender: CharacterGender = 'male',
  accent: AccentCode = 'en-US'
): FluentraverseCharacterConfig {
  if (gender === 'female') {
    return {
      gender: 'female',
      skinTone: 'peach',
      faceShape: 'oval',
      eyeShape: 'almond',
      eyeColor: 'hazel',
      eyebrowStyle: 'arched',
      noseShape: 'refined',
      lipShape: 'cupid',
      lipTint: 'rose',
      earShape: 'standard',
      facialDetail: 'none',
      hairStyle: 'long_wavy',
      hairColor: 'espresso_brown',
      facialHair: 'none',
      topStyle: 'jacket_bomber',
      topColor: 'hot_pink',
      bottomStyle: 'jeans_slim',
      bottomColor: 'slate_navy',
      shoeStyle: 'sneakers_runner',
      shoeColor: 'cloud_white',
      glasses: 'none',
      watch: 'smart_chrono',
      hat: 'none',
      jewelry: 'pearl_studs',
      bag: 'none',
      voiceProfileId: accent === 'en-GB' ? 'uk_female_poised' : 'us_female_bright',
    };
  }

  return {
    gender: 'male',
    skinTone: 'olive',
    faceShape: 'chiseled',
    eyeShape: 'almond',
    eyeColor: 'dark_brown',
    eyebrowStyle: 'natural',
    noseShape: 'classic',
    lipShape: 'balanced',
    lipTint: 'natural',
    earShape: 'standard',
    facialDetail: 'none',
    hairStyle: 'high_fade',
    hairColor: 'jet_black',
    facialHair: 'stubble',
    topStyle: 'hoodie_zip',
    topColor: 'slate_navy',
    bottomStyle: 'jeans_slim',
    bottomColor: 'obsidian',
    shoeStyle: 'sneakers_hightop',
    shoeColor: 'cloud_white',
    glasses: 'none',
    watch: 'smart_chrono',
    hat: 'none',
    jewelry: 'none',
    bag: 'none',
    voiceProfileId: accent === 'en-GB' ? 'uk_male_scholar' : 'us_male_warm',
  };
}

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function createRandomizedCharacterConfig(
  genderOverride?: CharacterGender
): FluentraverseCharacterConfig {
  const gender: CharacterGender = genderOverride || (Math.random() > 0.5 ? 'female' : 'male');
  const matchingHair = HAIR_STYLES.filter(
    (h) => !h.recommendedFor || h.recommendedFor === gender
  );
  const matchingVoices = CHARACTER_VOICE_PROFILES.filter((v) => v.gender === gender);

  return {
    gender,
    skinTone: pickRandom(SKIN_TONES).id,
    faceShape: pickRandom(FACE_SHAPES).id,
    eyeShape: pickRandom(EYE_SHAPES).id,
    eyeColor: pickRandom(EYE_COLORS).id,
    eyebrowStyle: pickRandom(EYEBROW_STYLES).id,
    noseShape: pickRandom(NOSE_SHAPES).id,
    lipShape: pickRandom(LIP_SHAPES).id,
    lipTint: gender === 'female' ? pickRandom(LIP_TINTS).id : 'natural',
    earShape: pickRandom(EAR_SHAPES).id,
    facialDetail: pickRandom(FACIAL_DETAILS).id,
    hairStyle: pickRandom(matchingHair).id,
    hairColor: pickRandom(HAIR_COLORS).id,
    facialHair: gender === 'male' ? pickRandom(FACIAL_HAIR_OPTIONS).id : 'none',
    topStyle: pickRandom(TOP_STYLES).id,
    topColor: pickRandom(GARMENT_COLORS).id,
    bottomStyle: pickRandom(
      gender === 'male'
        ? BOTTOM_STYLES.filter((b) => !b.id.startsWith('skirt_'))
        : BOTTOM_STYLES
    ).id,
    bottomColor: pickRandom(GARMENT_COLORS).id,
    shoeStyle: pickRandom(SHOE_STYLES).id,
    shoeColor: pickRandom(GARMENT_COLORS).id,
    glasses: Math.random() > 0.45 ? pickRandom(GLASSES_OPTIONS).id : 'none',
    watch: Math.random() > 0.35 ? pickRandom(WATCH_OPTIONS).id : 'none',
    hat: Math.random() > 0.55 ? pickRandom(HAT_OPTIONS).id : 'none',
    jewelry: Math.random() > 0.45 ? pickRandom(JEWELRY_OPTIONS).id : 'none',
    bag: Math.random() > 0.5 ? pickRandom(BAG_OPTIONS).id : 'none',
    voiceProfileId: pickRandom(matchingVoices).id,
  };
}

export function computeCharacterCreationProgress(
  visitedTabs: ReadonlySet<string>,
  config: FluentraverseCharacterConfig
): { completedSteps: number; totalSteps: number; percent: number; summaryLabel: string } {
  const checks = [
    Boolean(config.gender),
    visitedTabs.has('face') || config.skinTone !== 'olive' || config.faceShape !== 'oval',
    visitedTabs.has('hair') || config.hairStyle !== 'high_fade',
    visitedTabs.has('clothing') || config.topStyle !== 'hoodie_zip',
    visitedTabs.has('accessories') ||
      config.glasses !== 'none' ||
      config.hat !== 'none' ||
      config.bag !== 'none' ||
      config.watch !== 'none' ||
      config.jewelry !== 'none',
    visitedTabs.has('voice') || Boolean(config.voiceProfileId),
  ];
  const completedSteps = checks.filter(Boolean).length;
  const totalSteps = checks.length;
  const percent = Math.round((completedSteps / totalSteps) * 100);
  return {
    completedSteps,
    totalSteps,
    percent,
    summaryLabel: `${completedSteps} of ${totalSteps} categories configured`,
  };
}
