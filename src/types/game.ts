export type HogwartsHouse = 'Gryffindor' | 'Slytherin' | 'Ravenclaw' | 'Hufflepuff';

export type SpellId =
  | 'lumos'
  | 'incendio'
  | 'leviosa'
  | 'expelliarmus'
  | 'alohomora'
  | 'patronum';

export interface SpellDefinition {
  id: SpellId;
  key: string;
  name: string;
  incantation: string;
  category: 'Utility' | 'Pyromancy' | 'Charm' | 'Duelling' | 'Protective';
  colorHex: string;
  accentHex: string;
  cooldown: number;
  focusCost: number;
  description: string;
}

export const SPELLS: SpellDefinition[] = [
  {
    id: 'lumos',
    key: '1',
    name: 'Lumos Maxima',
    incantation: 'Lumos',
    category: 'Utility',
    colorHex: '#fff3c4',
    accentHex: '#ffd166',
    cooldown: 0.4,
    focusCost: 0,
    description: 'Ignites your wand tip with warm silver light, revealing runes and piercing Forbidden Forest gloom.',
  },
  {
    id: 'incendio',
    key: '2',
    name: 'Incendio',
    incantation: 'Incendio',
    category: 'Pyromancy',
    colorHex: '#ff6b2b',
    accentHex: '#ffb703',
    cooldown: 0.85,
    focusCost: 14,
    description: 'Launches a blazing gout of flame that ignites unlit castle braziers, burns dark vines, and strikes foes.',
  },
  {
    id: 'leviosa',
    key: '3',
    name: 'Wingardium Leviosa',
    incantation: 'Wingardium Leviosa',
    category: 'Charm',
    colorHex: '#5eead4',
    accentHex: '#a7f3d0',
    cooldown: 0.6,
    focusCost: 10,
    description: 'Swish and flick to levitate enchanted courtyard monoliths and heavy crates in midair.',
  },
  {
    id: 'expelliarmus',
    key: '4',
    name: 'Expelliarmus',
    incantation: 'Expelliarmus',
    category: 'Duelling',
    colorHex: '#ef4444',
    accentHex: '#fca5a5',
    cooldown: 0.65,
    focusCost: 12,
    description: 'Fires a high-velocity scarlet disarming bolt that shatters duelling targets and staggers dark wraiths.',
  },
  {
    id: 'alohomora',
    key: '5',
    name: 'Alohomora',
    incantation: 'Alohomora',
    category: 'Utility',
    colorHex: '#f59e0b',
    accentHex: '#fde68a',
    cooldown: 0.9,
    focusCost: 8,
    description: 'Conjures a golden unlocking sigil to unseal locked Hogwarts chests and ancient arcane relics.',
  },
  {
    id: 'patronum',
    key: '6',
    name: 'Expecto Patronum',
    incantation: 'Expecto Patronum',
    category: 'Protective',
    colorHex: '#bae6fd',
    accentHex: '#e0f2fe',
    cooldown: 2.0,
    focusCost: 28,
    description: 'Channels a radiant silvery-blue guardian shockwave that banishes Dementor Wraiths in the Forbidden Forest.',
  },
];

export type GamePhase = 'title' | 'sorting' | 'playing' | 'paused';

export interface NpcProfile {
  id: string;
  name: string;
  title: string;
  house: HogwartsHouse | 'Staff' | 'Spirit';
  locationName: string;
  robeColor: string;
  accentColor: string;
  greeting: string;
  suggestedPrompts: string[];
}

export const NPC_PROFILES: Record<string, NpcProfile> = {
  dumbledore: {
    id: 'dumbledore',
    name: 'Albus Dumbledore',
    title: 'Headmaster of Hogwarts',
    house: 'Gryffindor',
    locationName: 'Great Hall Steps',
    robeColor: '#31234a',
    accentColor: '#d4af37',
    greeting: 'Ah, welcome beneath the evening stars. Tell me, what mysteries of the castle have drawn your curiosity tonight?',
    suggestedPrompts: [
      'What secrets lie within the Forbidden Forest?',
      'How can I earn House Points tonight?',
      'Tell me about the ancient magic around Hogwarts.',
    ],
  },
  mcgonagall: {
    id: 'mcgonagall',
    name: 'Minerva McGonagall',
    title: 'Professor of Transfiguration',
    house: 'Gryffindor',
    locationName: 'Viaduct Courtyard',
    robeColor: '#193b2d',
    accentColor: '#c9a24d',
    greeting: 'Good evening. Keep your wand steady and your posture upright. Have you been practicing your charms?',
    suggestedPrompts: [
      'Test my knowledge of Transfiguration and Charms.',
      'How do I master Wingardium Leviosa?',
      'May I have permission to fly over the Quidditch Pitch?',
    ],
  },
  hagrid: {
    id: 'hagrid',
    name: 'Rubeus Hagrid',
    title: 'Keeper of Keys & Grounds',
    house: 'Gryffindor',
    locationName: "Hagrid's Hut",
    robeColor: '#3b281c',
    accentColor: '#7c5836',
    greeting: "Blimey, good ter see yeh out here! Careful near the treeline—somethin' chilly's been stirrin' in the Forbidden Forest.",
    suggestedPrompts: [
      'What creatures are stirring in the Forbidden Forest?',
      'How do I drive back the shadow wraiths?',
      'Tell me about the Black Lake and the grounds.',
    ],
  },
  hermione: {
    id: 'hermione',
    name: 'Hermione Granger',
    title: 'Prefect & Best Friend',
    house: 'Gryffindor',
    locationName: 'Courtyard Cloister',
    robeColor: '#1e212d',
    accentColor: '#9e2a2b',
    greeting: "There you are! Have you seen the glowing crystals near the forest edge, or practiced your Incendio yet?",
    suggestedPrompts: [
      'Walk with me—what should we explore inside the Great Hall?',
      'Teach me a secret about the Courtyard runes.',
      'How do I master Expecto Patronum?',
    ],
  },
  ron: {
    id: 'ron',
    name: 'Ron Weasley',
    title: 'Gryffindor Friend',
    house: 'Gryffindor',
    locationName: 'Great Hall Entrance',
    robeColor: '#1f222e',
    accentColor: '#b4322a',
    greeting: "Blimey, look at the Great Hall tonight! Did you see someone flying a broom past the Astronomy Spire earlier?",
    suggestedPrompts: [
      'Fancy a race around the Quidditch Pitch?',
      'Have you seen any weird magical creatures near the trees?',
      "What's Dumbledore up to inside the Great Hall?",
    ],
  },
  draco: {
    id: 'draco',
    name: 'Draco Malfoy',
    title: 'Slytherin Seeker',
    house: 'Slytherin',
    locationName: 'Stone Viaduct',
    robeColor: '#16241d',
    accentColor: '#2d7a4f',
    greeting: 'Well, look who wandered out into the courtyard. Think you can actually handle a real duel?',
    suggestedPrompts: [
      'Challenge me to prove my duelling skill.',
      'What do you know about the Quidditch Pitch?',
      'Why are you practicing spells by the tower tonight?',
    ],
  },
  nick: {
    id: 'nick',
    name: 'Nearly Headless Nick',
    title: 'Gryffindor Resident Ghost',
    house: 'Spirit',
    locationName: 'Inside the Great Hall',
    robeColor: '#9ec5e8',
    accentColor: '#e0f2fe',
    greeting: 'Good evening, young wizard! Welcome inside the Great Hall—do mind the draft near the high arches.',
    suggestedPrompts: [
      'Share a forgotten secret of Hogwarts Castle.',
      'Who built the Astronomy Tower orrery?',
      'What is it like haunting the Great Hall?',
    ],
  },
  snape: {
    id: 'snape',
    name: 'Severus Snape',
    title: 'Potions Master',
    house: 'Slytherin',
    locationName: 'Potions Classroom (2F)',
    robeColor: '#121319',
    accentColor: '#1f6e4b',
    greeting: 'Mind the cauldrons. There will be no foolish wand-waving or silly incantations in my classroom. What brings you to the Potions Wing?',
    suggestedPrompts: [
      'What potion is simmering in your classroom tonight?',
      'Teach me the secret behind Felix Felicis.',
      'How do I earn House Points in Potions?',
    ],
  },
  lupin: {
    id: 'lupin',
    name: 'Remus Lupin',
    title: 'Defense Against the Dark Arts',
    house: 'Gryffindor',
    locationName: 'DADA Classroom (2F)',
    robeColor: '#2d2621',
    accentColor: '#9e6b3b',
    greeting: 'Come right in! I was just preparing tonight’s practical demonstration on Shadow Wraiths and the Patronus Charm.',
    suggestedPrompts: [
      'How do I cast a stronger Expecto Patronum?',
      'What dark creatures lurk in the Forbidden Forest?',
      'Teach me a duelling tip for Expelliarmus.',
    ],
  },
  sprout: {
    id: 'sprout',
    name: 'Pomona Sprout',
    title: 'Professor of Herbology',
    house: 'Hufflepuff',
    locationName: 'Herbology Greenhouse (4F)',
    robeColor: '#3f3021',
    accentColor: '#d9a426',
    greeting:
      "Mind your earmuffs near the Mandrakes, dear! Help yourself to any ripe Dittany, Fluxweed, or Venomous Tentacula leaves—they'll regrow in a moment.",
    suggestedPrompts: [
      'Which Greenhouse plants are best for Wiggenweld or Felix Felicis?',
      'How do you care for Venomous Tentacula safely?',
      'Tell me about the Hufflepuff spirit of Herbology.',
    ],
  },
  rosmerta: {
    id: 'rosmerta',
    name: 'Madam Rosmerta',
    title: 'Landlady of The Three Broomsticks',
    house: 'Staff',
    locationName: 'Hogsmeade Village',
    robeColor: '#4c1d2c',
    accentColor: '#d4a359',
    greeting:
      "Come in out of the Highland chill, sweetheart! Fancy a steaming mug of Butterbeer, or did you slip up through the old cellar tunnel from Hogwarts?",
    suggestedPrompts: [
      'Tell me about the secret Honeydukes cellar passage.',
      'What gossip is going around Hogsmeade tonight?',
      'Could I warm up with a mug of Butterbeer?',
    ],
  },
  flume: {
    id: 'flume',
    name: 'Ambrosius Flume',
    title: 'Proprietor of Honeydukes Sweetshop',
    house: 'Staff',
    locationName: 'Hogsmeade Village',
    robeColor: '#1f4d3a',
    accentColor: '#e879a8',
    greeting:
      "Welcome to Honeydukes! Fresh Fizzing Whizzbees, Chocolate Frogs, and Pepper Imps on the shelves—mind the stone cellar steps beside the shop!",
    suggestedPrompts: [
      'Which sweets are most popular with Hogwarts students?',
      'What lies down those mossy cellar steps beside Honeydukes?',
      'Do you ever see students sneaking out of Hogwarts?',
    ],
  },
  myrtle: {
    id: 'myrtle',
    name: 'Moaning Myrtle',
    title: 'Wailing Washroom Ghost',
    house: 'Spirit',
    locationName: 'Hogwarts Washroom (1F)',
    robeColor: '#7dd3fc',
    accentColor: '#e0f2fe',
    greeting:
      "*Wails softly* Oh... everyone forgets poor miserable Myrtle—except when they splash water everywhere or sneak down that damp secret hole in the corner of my toilet!",
    suggestedPrompts: [
      'Why are you crying here in the washroom?',
      'Tell me about the secret underground hole in the corner.',
      'Have you seen anyone sneaking down to Hogsmeade or the Forest?',
    ],
  },
};

export interface ChatTurn {
  role: 'player' | 'npc';
  text: string;
}

export interface QuestObjective {
  id: string;
  title: string;
  detail: string;
  completed: boolean;
  progress: number;
  target: number;
}

export interface LandmarkInfo {
  id: string;
  floor?: string;
  name: string;
  subtitle: string;
  position: [number, number, number];
  lookAt: [number, number, number];
}

export const LANDMARKS: LandmarkInfo[] = [
  {
    id: 'courtyard',
    floor: 'Grounds',
    name: 'Viaduct Courtyard',
    subtitle: 'Gothic colonnades, braziers & main castle portal',
    position: [0, 2.2, 31],
    lookAt: [0, 6, 4],
  },
  // ---- FLOOR 1 (GROUND FLOOR) ----
  {
    id: 'greathall',
    floor: '1F',
    name: 'Great Hall',
    subtitle: 'House tables, enchanted ceiling, floating candles & High Table',
    position: [0, 2.35, 2],
    lookAt: [0, 4, -10],
  },
  {
    id: 'viaduct_entrance',
    floor: '1F',
    name: 'Viaduct Entrance Hall',
    subtitle: 'Marble cloister columns, heraldic banners & West Courtyard entry',
    position: [-25.5, 2.35, 3.5],
    lookAt: [-25.5, 3.4, -6],
  },
  {
    id: 'washroom',
    floor: '1F',
    name: 'Hogwarts Washroom & Toilets',
    subtitle: 'Leaded Gothic windows, porcelain basins, chrome faucets & oak stalls',
    position: [-25.5, 2.35, -16.5],
    lookAt: [-25.5, 3.4, -26],
  },
  {
    id: 'secret_passage',
    floor: 'Underground',
    name: 'Secret Underground Passage',
    subtitle: 'Branching subterranean cave from Hogwarts Washroom to Forbidden Forest & Hogsmeade Village',
    position: [-44.0, -5.15, -14.0],
    lookAt: [-52.0, -4.5, -20.0],
  },
  {
    id: 'chamber',
    floor: 'Subterranean',
    name: 'Chamber of Secrets',
    subtitle: 'Snake-lined subterranean water hall, Salazar Slytherin monument & living Basilisk',
    position: [0, -22.0, -40.0],
    lookAt: [0, -17.5, -108.0],
  },
  {
    id: 'hospital',
    floor: '1F',
    name: 'Hospital Wing',
    subtitle: 'Infirmary linen beds, medicine cabinets & arched windows',
    position: [25.5, 2.35, 3.5],
    lookAt: [25.5, 3.4, -5],
  },
  {
    id: 'courtyard_access',
    floor: '1F',
    name: 'Courtyard Cloister Access',
    subtitle: 'East arcade portal leading out to the Viaduct Courtyard & grounds',
    position: [42.2, 2.35, 3.5],
    lookAt: [42.2, 3.4, -5],
  },
  // ---- FLOOR 2 ----
  {
    id: 'potions',
    floor: '2F',
    name: 'Potions Classroom',
    subtitle: 'Bubbling cauldrons, glowing phials & Prof. Snape',
    position: [-25.5, 9.05, 3.5],
    lookAt: [-25.5, 10.2, -7],
  },
  {
    id: 'charms',
    floor: '2F',
    name: 'Charms Classroom',
    subtitle: 'Levitating quills, hovering books & luminous practice orbs',
    position: [-25.5, 9.05, -17.5],
    lookAt: [-25.5, 10.2, -26],
  },
  {
    id: 'transfiguration',
    floor: '2F',
    name: 'Transfiguration Classroom',
    subtitle: 'Silver chalices, brass cages & geometric chalkboard',
    position: [0, 9.05, -22],
    lookAt: [0, 10.2, -33],
  },
  {
    id: 'dada',
    floor: '2F',
    name: 'Defence Against the Dark Arts',
    subtitle: 'Dragon skeleton ribs, duelling dummies & Prof. Lupin',
    position: [25.5, 9.05, 3.5],
    lookAt: [25.5, 10.2, -7],
  },
  {
    id: 'arcane_study',
    floor: '2F',
    name: 'Arcane Study & Grimoire Annex',
    subtitle: 'Ancient spell lecterns, star-charts & scholar desks',
    position: [25.5, 9.05, -17.5],
    lookAt: [25.5, 10.2, -26],
  },
  // ---- FLOOR 3 ----
  {
    id: 'history',
    floor: '3F',
    name: 'History of Magic Classroom',
    subtitle: 'Suits of knight armor, parchment scrolls & oak podium',
    position: [-25.5, 15.75, 3.5],
    lookAt: [-25.5, 17, -6],
  },
  {
    id: 'gryffindor',
    floor: '3F',
    name: 'Gryffindor Common Room',
    subtitle: 'Crackling fireplace, crimson armchairs & house portraits',
    position: [-25.5, 15.75, -17.5],
    lookAt: [-25.5, 17, -26],
  },
  {
    id: 'slytherin',
    floor: '3F',
    name: 'Slytherin Common Room',
    subtitle: 'Emerald arched lancets, stone lounge & silver-green hearth',
    position: [-42.2, 15.75, 3.5],
    lookAt: [-46, 17, -4],
  },
  {
    id: 'hufflepuff',
    floor: '3F',
    name: 'Hufflepuff Common Room',
    subtitle: 'Honey-amber hearth, barrel doors & potted flora',
    position: [-42.2, 15.75, -19],
    lookAt: [-45, 17, -27],
  },
  {
    id: 'ravenclaw',
    floor: '3F',
    name: 'Ravenclaw Common Room',
    subtitle: 'Starry dome, sapphire columns & sculpted Eagle statue',
    position: [0, 15.75, -22],
    lookAt: [0, 17, -33],
  },
  {
    id: 'library',
    floor: '3F',
    name: 'Hogwarts Library',
    subtitle: 'Towering bookcases, scholar lamps & floating grimoires',
    position: [25.5, 15.75, 3.5],
    lookAt: [25.5, 17, -6],
  },
  {
    id: 'restricted',
    floor: '3F',
    name: 'Restricted Section',
    subtitle: 'Chained dark grimoires & eerie violet tome glow',
    position: [25.5, 15.75, -17.5],
    lookAt: [25.5, 17, -26],
  },
  // ---- FLOOR 4 ----
  {
    id: 'champions_gallery',
    floor: '4F',
    name: 'Champions Tapestry Gallery',
    subtitle: 'Heraldic knights, castle banners & South Courtyard overlook',
    position: [-25.5, 22.45, 3.5],
    lookAt: [-25.5, 23.5, -6],
  },
  {
    id: 'ror',
    floor: '4F',
    name: 'Room of Requirement',
    subtitle: 'Enchanting Table, Mirror of Erised & hidden relic chest',
    position: [0, 22.45, -22],
    lookAt: [0, 23.5, -33],
  },
  {
    id: 'trophyhall',
    floor: '4F',
    name: 'Trophy & Duelling Hall',
    subtitle: 'Golden House cups, shields & interactive duelling target',
    position: [25.5, 22.45, 3.5],
    lookAt: [25.5, 23.5, -5],
  },
  {
    id: 'conservatory_bridge',
    floor: '4F',
    name: 'Herbology Conservatory Bridge',
    subtitle: 'Arched glass walkway into the Herbology Greenhouse',
    position: [25.5, 22.45, -17.5],
    lookAt: [34, 23.5, -22.5],
  },
  {
    id: 'greenhouse',
    floor: '4F',
    name: 'Herbology Greenhouse',
    subtitle: 'Curved glass conservatory, pickable magical plants & Prof. Sprout',
    position: [42.2, 22.45, -17.5],
    lookAt: [43.5, 24, -25],
  },
  // ---- FLOOR 5 (TOP TOWER LEVEL) ----
  {
    id: 'divination',
    floor: '5F',
    name: 'Divination Tower Room',
    subtitle: 'Crystal balls, draped tea tables & swirling incense haze',
    position: [-25.5, 29.15, -17.5],
    lookAt: [-25.5, 30.2, -26],
  },
  {
    id: 'headmaster',
    floor: '5F',
    name: "Headmaster's Office",
    subtitle: 'Spiral steps, Pensieve basin, Fawkes perch & brass tools',
    position: [0, 29.15, -22],
    lookAt: [0, 30.2, -33],
  },
  {
    id: 'astronomy',
    floor: '5F',
    name: 'Astronomy Tower Observatory',
    subtitle: 'Brass telescopes, spinning celestial orrery & open starry sky',
    position: [25.5, 29.15, -18],
    lookAt: [25.5, 32, -27],
  },
  {
    id: 'owlery',
    floor: '5F',
    name: 'Owlery Lookout',
    subtitle: 'Stone owl perches & open Gothic arches overlooking the Highlands',
    position: [42.2, 29.15, 3.5],
    lookAt: [49, 30.5, 0],
  },
  // ---- GROUNDS ----
  {
    id: 'quidditch',
    floor: 'Grounds',
    name: 'Quidditch Pitch',
    subtitle: 'Golden goal hoops & aerial flight stadium',
    position: [64, 2.2, 16],
    lookAt: [86, 8, 12],
  },
  {
    id: 'hagrid',
    floor: 'Grounds',
    name: "Hagrid's Hut",
    subtitle: 'Pumpkin patch at the edge of the grounds',
    position: [-36, 2.2, 34],
    lookAt: [-48, 3, 28],
  },
  {
    id: 'forest',
    floor: 'Grounds',
    name: 'Forbidden Forest',
    subtitle: 'Ancient oaks, moonstone runes & shadow wraiths',
    position: [-66, 2.2, -16],
    lookAt: [-82, 3, -24],
  },
  {
    id: 'lake',
    floor: 'Grounds',
    name: 'The Black Lake',
    subtitle: 'Lantern-lit boathouse & misty Scottish loch',
    position: [-14, 2.2, 74],
    lookAt: [-25, 2, 95],
  },
  {
    id: 'hogsmeade',
    floor: 'Grounds',
    name: 'Hogsmeade Village',
    subtitle: 'Snow-dusted crooked cottages, Honeydukes, Three Broomsticks & cellar tunnel',
    position: [52, 1.3, 72],
    lookAt: [65, 3.5, 82],
  },
];

export type PotionId = 'wiggenweld' | 'felix_felicis' | 'invisibility';

export type IngredientId =
  | 'dittany'
  | 'mandrake_root'
  | 'fluxweed'
  | 'tentacula_leaf'
  | 'lacewing'
  | 'boomslang'
  | 'moonstone'
  | 'phoenix_feather'
  | 'bicorn_horn';

export type CraftGearId = 'shield_cloak' | 'seekers_charm' | 'arcane_signet';

export interface IngredientDefinition {
  id: IngredientId;
  name: string;
  colorHex: string;
  origin: string;
}

export interface PotionRecipe {
  id: PotionId;
  key: string;
  name: string;
  colorHex: string;
  liquidHex: number;
  effectLabel: string;
  description: string;
  ingredients: IngredientId[];
}

export interface CraftGearDefinition {
  id: CraftGearId;
  name: string;
  costPoints: number;
  bonusLabel: string;
  description: string;
}

export const INGREDIENTS: IngredientDefinition[] = [
  { id: 'dittany', name: 'Essence of Dittany', colorHex: '#ef4444', origin: 'Herbology Greenhouse' },
  { id: 'mandrake_root', name: 'Mandrake Root', colorHex: '#84cc16', origin: 'Herbology Greenhouse' },
  { id: 'fluxweed', name: 'Luminous Fluxweed', colorHex: '#38bdf8', origin: 'Herbology Greenhouse' },
  { id: 'tentacula_leaf', name: 'Venomous Tentacula', colorHex: '#e11d48', origin: 'Herbology Greenhouse' },
  { id: 'lacewing', name: 'Lacewing Flies', colorHex: '#a3e635', origin: 'Potions Store' },
  { id: 'boomslang', name: 'Boomslang Skin', colorHex: '#10b981', origin: 'Potions Store' },
  { id: 'moonstone', name: 'Powdered Moonstone', colorHex: '#93c5fd', origin: 'Forbidden Forest' },
  { id: 'phoenix_feather', name: 'Phoenix Tail Feather', colorHex: '#f59e0b', origin: 'Relic Chests' },
  { id: 'bicorn_horn', name: 'Bicorn Horn Shavings', colorHex: '#cbd5e1', origin: 'Ancient Ruins' },
];

export const POTION_RECIPES: PotionRecipe[] = [
  {
    id: 'wiggenweld',
    key: '7',
    name: 'Wiggenweld Potion',
    colorHex: '#ef4444',
    liquidHex: 0xdc2626,
    effectLabel: 'Restore +50 Health',
    description: 'Crimson restorative tonic combining Dittany, Mandrake Root, and Lacewing Flies.',
    ingredients: ['dittany', 'mandrake_root', 'lacewing'],
  },
  {
    id: 'felix_felicis',
    key: '8',
    name: 'Felix Felicis',
    colorHex: '#f59e0b',
    liquidHex: 0xf59e0b,
    effectLabel: '25s Golden Luck (+50% Points & Spell Power)',
    description: 'Molten gold luck draught brewed with Phoenix Feather, Luminous Fluxweed, and Moonstone.',
    ingredients: ['phoenix_feather', 'fluxweed', 'moonstone'],
  },
  {
    id: 'invisibility',
    key: '9',
    name: 'Invisibility Draught',
    colorHex: '#7dd3fc',
    liquidHex: 0x38bdf8,
    effectLabel: '20s Stealth Cloak',
    description: 'Silvery-blue stealth potion distilling Venomous Tentacula, Moonstone, and Boomslang Skin.',
    ingredients: ['tentacula_leaf', 'moonstone', 'boomslang'],
  },
];

export const CRAFT_GEAR: CraftGearDefinition[] = [
  {
    id: 'shield_cloak',
    name: 'Protego-Woven Cloak',
    costPoints: 45,
    bonusLabel: '+40 Max Health',
    description: 'Reinforces student robes with defensive runes stitched in golden thread.',
  },
  {
    id: 'seekers_charm',
    name: "Seeker's Tailwind Charm",
    costPoints: 50,
    bonusLabel: '+22% Sprint & Broom Speed',
    description: 'Enchanted brass charm tuned for rapid broomstick dives and agile courtyard sprints.',
  },
  {
    id: 'arcane_signet',
    name: 'Arcane Focus Signet',
    costPoints: 55,
    bonusLabel: '+65% Focus Regen',
    description: 'Ancient Hogwarts signet ring that draws ambient magic directly into your wand hand.',
  },
];

export interface PlayerHudState {
  playerName: string;
  house: HogwartsHouse;
  housePoints: number;
  health: number;
  maxHealth: number;
  focus: number;
  maxFocus: number;
  selectedSpell: SpellId;
  isFlying: boolean;
  isLumosActive: boolean;
  currentLocation: string;
  nearbyPrompt: string | null;
  nearbyNpcId: string | null;
  nearbyInteractableLabel: string | null;
  nearbyInteractableKind:
    | 'runestone'
    | 'cauldron'
    | 'enchant_table'
    | 'plant'
    | 'faucet'
    | 'stall_door'
    | 'lift_call'
    | 'tunnel_portal'
    | 'parsel_sink'
    | 'chamber_portal'
    | 'basilisk'
    | null;
  inLiftCabin: boolean;
  liftCurrentFloor: 1 | 2 | 3 | 4 | 5;
  liftTargetFloor: 1 | 2 | 3 | 4 | 5;
  liftMoving: boolean;
  liftDoorsOpen: boolean;
  activeQuestIndex: number;
  quests: QuestObjective[];
  discoveredLandmarks: string[];
  recentToast: string | null;
  pointerLocked: boolean;
  potions: Record<PotionId, number>;
  ingredients: Record<IngredientId, number>;
  activeBuffs: {
    felixSeconds: number;
    invisibilitySeconds: number;
  };
  wandLevel: number;
  craftedGear: CraftGearId[];
}
