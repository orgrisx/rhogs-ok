import * as THREE from 'three';

export const CASTLE_BASE_Y = 2.0;
export const FLOOR_STORY_HEIGHT = 6.7; // 6.7m per story (~6.35m clear ceiling)
export const FLOOR_1_Y = CASTLE_BASE_Y + 0.32; // 2.32m
export const FLOOR_2_Y = CASTLE_BASE_Y + 7.0; // 9.00m
export const FLOOR_3_Y = CASTLE_BASE_Y + 13.7; // 15.70m
export const FLOOR_4_Y = CASTLE_BASE_Y + 20.4; // 22.40m
export const FLOOR_5_Y = CASTLE_BASE_Y + 27.1; // 29.10m

export type CastleFloorNumber = 1 | 2 | 3 | 4 | 5;
export type CastleFloorLabel = '1F' | '2F' | '3F' | '4F' | '5F';

export const FLOOR_ELEVATIONS: Record<CastleFloorNumber, number> = {
  1: FLOOR_1_Y,
  2: FLOOR_2_Y,
  3: FLOOR_3_Y,
  4: FLOOR_4_Y,
  5: FLOOR_5_Y,
};

/**
 * Dedicated 5-story vertical shaft inside the North Great Hall Gallery (South-facing entry at z = -16.0).
 * Keeps corridors (-11.5..11.5, z: -16.0..-13.2) and East/West stairwells completely unobstructed.
 */
export const LIFT_SHAFT = {
  minX: 6.2,
  maxX: 9.8,
  minZ: -19.2,
  maxZ: -16.0,
  centerX: 8.0,
  centerZ: -17.6,
  entryZ: -16.0,
  cabinHalfW: 1.48,
  cabinHalfD: 1.32,
};

export function isInsideLiftCabinFootprint(x: number, z: number): boolean {
  return (
    x >= LIFT_SHAFT.minX + 0.15 &&
    x <= LIFT_SHAFT.maxX - 0.15 &&
    z >= LIFT_SHAFT.minZ + 0.15 &&
    z <= LIFT_SHAFT.maxZ - 0.05
  );
}

/**
 * Secret Underground Passage shaft opening inside 1F Hogwarts Washroom & Toilets.
 */
export const WASHROOM_HOLE = {
  minX: -32.0,
  maxX: -30.4,
  minZ: -29.8,
  maxZ: -28.2,
  centerX: -31.2,
  centerZ: -29.0,
};

export interface FloorSlab {
  id: string;
  floor: CastleFloorNumber;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  thickness: number;
  isOutdoorBalcony?: boolean;
  glassCeiling?: boolean;
  openSky?: boolean;
}

export interface StairRamp {
  id: string;
  minX: number;
  maxX: number;
  startZ: number; // bottom of stairs
  endZ: number; // top of stairs (endZ < startZ -> climbing North)
  startY: number;
  endY: number;
  stepCount: number;
}

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY: number;
  maxY: number;
}

export interface RoomDefinition {
  id: string;
  floor: CastleFloorNumber;
  floorLabel: CastleFloorLabel;
  name: string;
  subtitle: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
  signPos: [number, number, number];
  signRotY: number;
}

export interface WallSegmentSpec {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  baseY: number;
  height: number;
  thickness: number;
  openings?: Array<{
    center: number;
    width: number;
    height: number;
    arch?: boolean;
  }>;
  balustradeOnly?: boolean;
  noCollider?: boolean;
}

/**
 * 24 Distinct Walkable Hogwarts Rooms & Galleries across all 5 Floors
 */
export const CASTLE_ROOMS: RoomDefinition[] = [
  // ================= FLOOR 1 (GROUND FLOOR, y = 2.32) =================
  {
    id: 'greathall',
    floor: 1,
    floorLabel: '1F',
    name: 'Great Hall',
    subtitle: 'House tables, enchanted ceiling, floating candles & High Table',
    minX: -11.5,
    maxX: 11.5,
    minZ: -13.0,
    maxZ: 9.0,
    floorY: FLOOR_1_Y,
    signPos: [0, FLOOR_1_Y + 4.9, 9.55],
    signRotY: 0,
  },
  {
    id: 'viaduct_entrance',
    floor: 1,
    floorLabel: '1F',
    name: 'Viaduct Entrance Hall',
    subtitle: 'Marble cloister columns, heraldic banners & West Courtyard entry',
    minX: -33.5,
    maxX: -17.5,
    minZ: -10.0,
    maxZ: 9.0,
    floorY: FLOOR_1_Y,
    signPos: [-25.5, FLOOR_1_Y + 4.6, 9.55],
    signRotY: 0,
  },
  {
    id: 'washroom',
    floor: 1,
    floorLabel: '1F',
    name: 'Hogwarts Washroom & Toilets',
    subtitle: 'Leaded Gothic windows, porcelain basins, chrome faucets & oak stalls',
    minX: -33.5,
    maxX: -17.5,
    minZ: -31.0,
    maxZ: -14.0,
    floorY: FLOOR_1_Y,
    signPos: [-25.5, FLOOR_1_Y + 4.6, -14.55],
    signRotY: 0,
  },
  {
    id: 'hospital',
    floor: 1,
    floorLabel: '1F',
    name: 'Hospital Wing',
    subtitle: 'Linen infirmary beds, apothecary cabinets & tall arched windows',
    minX: 17.5,
    maxX: 33.5,
    minZ: -10.0,
    maxZ: 9.0,
    floorY: FLOOR_1_Y,
    signPos: [25.5, FLOOR_1_Y + 4.6, -9.45],
    signRotY: Math.PI,
  },
  {
    id: 'courtyard_access',
    floor: 1,
    floorLabel: '1F',
    name: 'Courtyard Cloister Access',
    subtitle: 'East arcade portal to the Viaduct Courtyard & grounds',
    minX: 33.5,
    maxX: 51.0,
    minZ: -10.0,
    maxZ: 9.0,
    floorY: FLOOR_1_Y,
    signPos: [42.2, FLOOR_1_Y + 4.6, 9.55],
    signRotY: 0,
  },
  {
    id: 'north_cloister',
    floor: 1,
    floorLabel: '1F',
    name: 'Founders North Cloister',
    subtitle: 'Vaulted limestone gallery behind the Great Hall dais',
    minX: -11.5,
    maxX: 11.5,
    minZ: -36.5,
    maxZ: -19.2,
    floorY: FLOOR_1_Y,
    signPos: [0, FLOOR_1_Y + 4.6, -19.75],
    signRotY: 0,
  },

  // ================= FLOOR 2 (SECOND FLOOR, y = 9.00) =================
  {
    id: 'potions',
    floor: 2,
    floorLabel: '2F',
    name: 'Potions Classroom',
    subtitle: 'Master Brewing Cauldron, apothecary shelves & Prof. Snape',
    minX: -33.5,
    maxX: -17.5,
    minZ: -10.0,
    maxZ: 9.0,
    floorY: FLOOR_2_Y,
    signPos: [-25.5, FLOOR_2_Y + 4.6, -9.45],
    signRotY: Math.PI,
  },
  {
    id: 'charms',
    floor: 2,
    floorLabel: '2F',
    name: 'Charms Classroom',
    subtitle: 'Floating quills, hovering spellbooks & luminous practice orbs',
    minX: -33.5,
    maxX: -17.5,
    minZ: -31.0,
    maxZ: -14.0,
    floorY: FLOOR_2_Y,
    signPos: [-25.5, FLOOR_2_Y + 4.6, -14.55],
    signRotY: 0,
  },
  {
    id: 'transfiguration',
    floor: 2,
    floorLabel: '2F',
    name: 'Transfiguration Classroom',
    subtitle: 'Brass cages, silver chalices, geometry board & enchanted desks',
    minX: -11.5,
    maxX: 11.5,
    minZ: -36.5,
    maxZ: -19.2,
    floorY: FLOOR_2_Y,
    signPos: [0, FLOOR_2_Y + 4.6, -19.75],
    signRotY: 0,
  },
  {
    id: 'dada',
    floor: 2,
    floorLabel: '2F',
    name: 'Defence Against the Dark Arts',
    subtitle: 'Dragon skeleton ribs, dark artifacts & Prof. Lupin',
    minX: 17.5,
    maxX: 33.5,
    minZ: -10.0,
    maxZ: 9.0,
    floorY: FLOOR_2_Y,
    signPos: [25.5, FLOOR_2_Y + 4.6, -9.45],
    signRotY: Math.PI,
  },
  {
    id: 'arcane_study',
    floor: 2,
    floorLabel: '2F',
    name: 'Arcane Study & Grimoire Annex',
    subtitle: 'Ancient spell lecterns, star-charts & quiet scholar desks',
    minX: 17.5,
    maxX: 33.5,
    minZ: -31.0,
    maxZ: -14.0,
    floorY: FLOOR_2_Y,
    signPos: [25.5, FLOOR_2_Y + 4.6, -14.55],
    signRotY: 0,
  },

  // ================= FLOOR 3 (THIRD FLOOR, y = 15.70) =================
  {
    id: 'history',
    floor: 3,
    floorLabel: '3F',
    name: 'History of Magic Classroom',
    subtitle: 'Suits of knight armor, parchment scrolls & oak podium',
    minX: -33.5,
    maxX: -17.5,
    minZ: -10.0,
    maxZ: 9.0,
    floorY: FLOOR_3_Y,
    signPos: [-25.5, FLOOR_3_Y + 4.6, -9.45],
    signRotY: Math.PI,
  },
  {
    id: 'gryffindor',
    floor: 3,
    floorLabel: '3F',
    name: 'Gryffindor Common Room',
    subtitle: 'Crackling hearth fireplace, crimson armchairs & house portraits',
    minX: -33.5,
    maxX: -17.5,
    minZ: -31.0,
    maxZ: -14.0,
    floorY: FLOOR_3_Y,
    signPos: [-25.5, FLOOR_3_Y + 4.6, -14.55],
    signRotY: 0,
  },
  {
    id: 'slytherin',
    floor: 3,
    floorLabel: '3F',
    name: 'Slytherin Common Room',
    subtitle: 'Emerald arched lancets, stone lounge & silver-green hearth',
    minX: -51.0,
    maxX: -33.5,
    minZ: -10.0,
    maxZ: 9.0,
    floorY: FLOOR_3_Y,
    signPos: [-42.2, FLOOR_3_Y + 4.6, -9.45],
    signRotY: Math.PI,
  },
  {
    id: 'hufflepuff',
    floor: 3,
    floorLabel: '3F',
    name: 'Hufflepuff Common Room',
    subtitle: 'Warm honey tones, circular barrel doorway & botanical hearth',
    minX: -51.0,
    maxX: -33.5,
    minZ: -31.0,
    maxZ: -14.0,
    floorY: FLOOR_3_Y,
    signPos: [-42.2, FLOOR_3_Y + 4.6, -14.55],
    signRotY: 0,
  },
  {
    id: 'ravenclaw',
    floor: 3,
    floorLabel: '3F',
    name: 'Ravenclaw Common Room',
    subtitle: 'Midnight-blue columns, sculpted bronze Eagle & lounge',
    minX: -11.5,
    maxX: 11.5,
    minZ: -36.5,
    maxZ: -19.2,
    floorY: FLOOR_3_Y,
    signPos: [0, FLOOR_3_Y + 4.6, -19.75],
    signRotY: 0,
  },
  {
    id: 'library',
    floor: 3,
    floorLabel: '3F',
    name: 'Hogwarts Library',
    subtitle: 'Towering oak bookcases, floating grimoires & scholar lamps',
    minX: 17.5,
    maxX: 33.5,
    minZ: -10.0,
    maxZ: 9.0,
    floorY: FLOOR_3_Y,
    signPos: [25.5, FLOOR_3_Y + 4.6, -9.45],
    signRotY: Math.PI,
  },
  {
    id: 'restricted',
    floor: 3,
    floorLabel: '3F',
    name: 'Restricted Section',
    subtitle: 'Chained iron bookcases & eerie indigo-violet tome glow',
    minX: 17.5,
    maxX: 33.5,
    minZ: -31.0,
    maxZ: -14.0,
    floorY: FLOOR_3_Y,
    signPos: [25.5, FLOOR_3_Y + 4.6, -14.55],
    signRotY: 0,
  },

  // ================= FLOOR 4 (FOURTH FLOOR, y = 22.40) =================
  {
    id: 'champions_gallery',
    floor: 4,
    floorLabel: '4F',
    name: 'Champions Tapestry Gallery',
    subtitle: 'Heraldic knights, high castle banners & Courtyard balcony',
    minX: -33.5,
    maxX: -17.5,
    minZ: -10.0,
    maxZ: 9.0,
    floorY: FLOOR_4_Y,
    signPos: [-25.5, FLOOR_4_Y + 4.6, -9.45],
    signRotY: Math.PI,
  },
  {
    id: 'ror',
    floor: 4,
    floorLabel: '4F',
    name: 'Room of Requirement',
    subtitle: 'Enchanting Table, Mirror of Erised & hidden relic chest',
    minX: -11.5,
    maxX: 11.5,
    minZ: -36.5,
    maxZ: -19.2,
    floorY: FLOOR_4_Y,
    signPos: [0, FLOOR_4_Y + 4.6, -19.75],
    signRotY: 0,
  },
  {
    id: 'trophyhall',
    floor: 4,
    floorLabel: '4F',
    name: 'Trophy & Duelling Hall',
    subtitle: 'Golden House cups, duelling circle & interactive target',
    minX: 17.5,
    maxX: 33.5,
    minZ: -10.0,
    maxZ: 9.0,
    floorY: FLOOR_4_Y,
    signPos: [25.5, FLOOR_4_Y + 4.6, -9.45],
    signRotY: Math.PI,
  },
  {
    id: 'conservatory_bridge',
    floor: 4,
    floorLabel: '4F',
    name: 'Herbology Conservatory Bridge',
    subtitle: 'Arched glass walkway leading into the rooftop Greenhouse',
    minX: 17.5,
    maxX: 33.5,
    minZ: -31.0,
    maxZ: -14.0,
    floorY: FLOOR_4_Y,
    signPos: [25.5, FLOOR_4_Y + 4.6, -14.55],
    signRotY: 0,
  },
  {
    id: 'greenhouse',
    floor: 4,
    floorLabel: '4F',
    name: 'Herbology Greenhouse',
    subtitle: 'Curved glass conservatory, pickable Mandrakes & Prof. Sprout',
    minX: 33.5,
    maxX: 52.0,
    minZ: -31.0,
    maxZ: -14.0,
    floorY: FLOOR_4_Y,
    signPos: [34.1, FLOOR_4_Y + 4.6, -22.5],
    signRotY: -Math.PI / 2,
  },

  // ================= FLOOR 5 (TOP TOWER LEVEL, y = 29.10) =================
  {
    id: 'divination',
    floor: 5,
    floorLabel: '5F',
    name: 'Divination Tower Room',
    subtitle: 'Crystal balls, tea-leaf tables, incense & patterned rugs',
    minX: -33.5,
    maxX: -17.5,
    minZ: -31.0,
    maxZ: -14.0,
    floorY: FLOOR_5_Y,
    signPos: [-25.5, FLOOR_5_Y + 4.6, -14.55],
    signRotY: 0,
  },
  {
    id: 'headmaster',
    floor: 5,
    floorLabel: '5F',
    name: "Headmaster's Office",
    subtitle: 'Swirling Pensieve, Fawkes perch, high oak desk & brass tools',
    minX: -11.5,
    maxX: 11.5,
    minZ: -36.5,
    maxZ: -19.2,
    floorY: FLOOR_5_Y,
    signPos: [0, FLOOR_5_Y + 4.6, -19.75],
    signRotY: 0,
  },
  {
    id: 'east_tower_gallery',
    floor: 5,
    floorLabel: '5F',
    name: 'Grand Tower Gallery',
    subtitle: 'Upper spire walkway linking the Observatory & Owlery Lookout',
    minX: 17.5,
    maxX: 33.5,
    minZ: -10.0,
    maxZ: 9.0,
    floorY: FLOOR_5_Y,
    signPos: [25.5, FLOOR_5_Y + 4.6, -9.45],
    signRotY: Math.PI,
  },
  {
    id: 'astronomy',
    floor: 5,
    floorLabel: '5F',
    name: 'Astronomy Tower Observatory',
    subtitle: 'Brass telescopes, spinning celestial orrery & open starry sky',
    minX: 17.5,
    maxX: 33.5,
    minZ: -31.0,
    maxZ: -14.0,
    floorY: FLOOR_5_Y,
    signPos: [25.5, FLOOR_5_Y + 4.6, -14.55],
    signRotY: 0,
  },
  {
    id: 'owlery',
    floor: 5,
    floorLabel: '5F',
    name: 'Owlery Lookout',
    subtitle: 'Stone owl perches & open Gothic arches overlooking the Highlands',
    minX: 33.5,
    maxX: 51.0,
    minZ: -10.0,
    maxZ: 9.0,
    floorY: FLOOR_5_Y,
    signPos: [34.1, FLOOR_5_Y + 4.6, 0.0],
    signRotY: -Math.PI / 2,
  },
];

function createUpperStorySlabs(floor: 2 | 3 | 4 | 5, topY: number): FloorSlab[] {
  const f = `f${floor}`;
  const slabs: FloorSlab[] = [
    // West Spine outer walkway (-17.5..-14.5) + Stair entry/top landing (-14.6..-11.5)
    { id: `${f}-west-spine`, floor, minX: -17.6, maxX: -14.5, minZ: -31.4, maxZ: 13.0, topY, thickness: 0.38 },
    { id: `${f}-west-stair-land`, floor, minX: -14.6, maxX: -11.5, minZ: -31.4, maxZ: -27.3, topY, thickness: 0.38 },
    { id: `${f}-west-stair-entry`, floor, minX: -14.6, maxX: -11.5, minZ: -15.6, maxZ: -13.2, topY, thickness: 0.38 },

    // East Spine outer walkway (14.5..17.6) + Stair entry/top landing (11.5..14.6)
    { id: `${f}-east-spine`, floor, minX: 14.5, maxX: 17.6, minZ: -31.4, maxZ: 13.0, topY, thickness: 0.38 },
    { id: `${f}-east-stair-land`, floor, minX: 11.5, maxX: 14.6, minZ: -31.4, maxZ: -27.3, topY, thickness: 0.38 },
    { id: `${f}-east-stair-entry`, floor, minX: 11.5, maxX: 14.6, minZ: -15.6, maxZ: -13.2, topY, thickness: 0.38 },

    // North-Center Room (-11.8..11.8, z: -36.8..-19.2)
    { id: `${f}-north-room`, floor, minX: -11.8, maxX: 11.8, minZ: -36.8, maxZ: -19.2, topY, thickness: 0.38 },

    // North Great Hall Gallery split cleanly around Lift Shaft (x: 6.2..9.8, z: -19.2..-16.0)
    { id: `${f}-north-gal-west`, floor, minX: -11.8, maxX: LIFT_SHAFT.minX, minZ: -19.2, maxZ: -13.2, topY, thickness: 0.38 },
    { id: `${f}-north-gal-front`, floor, minX: LIFT_SHAFT.minX, maxX: 11.8, minZ: LIFT_SHAFT.maxZ, maxZ: -13.2, topY, thickness: 0.38 },
    { id: `${f}-north-gal-east`, floor, minX: LIFT_SHAFT.maxX, maxX: 11.8, minZ: -19.2, maxZ: LIFT_SHAFT.maxZ, topY, thickness: 0.38 },
  ];

  if (floor === 2) {
    slabs.push(
      { id: `${f}-west-wing`, floor, minX: -34.0, maxX: -17.5, minZ: -31.4, maxZ: 13.0, topY, thickness: 0.38 },
      { id: `${f}-east-wing`, floor, minX: 17.5, maxX: 33.8, minZ: -31.4, maxZ: 13.0, topY, thickness: 0.38 },
      { id: `${f}-south-balcony`, floor, minX: -34.0, maxX: 34.0, minZ: 9.0, maxZ: 13.0, topY, thickness: 0.38, isOutdoorBalcony: true },
    );
  } else if (floor === 3) {
    slabs.push(
      { id: `${f}-west-wing`, floor, minX: -51.4, maxX: -17.5, minZ: -31.4, maxZ: 13.0, topY, thickness: 0.38 },
      { id: `${f}-east-wing`, floor, minX: 17.5, maxX: 33.8, minZ: -31.4, maxZ: 13.0, topY, thickness: 0.38 },
      { id: `${f}-south-balcony`, floor, minX: -34.0, maxX: 34.0, minZ: 9.0, maxZ: 13.0, topY, thickness: 0.38, isOutdoorBalcony: true },
    );
  } else if (floor === 4) {
    slabs.push(
      { id: `${f}-west-front`, floor, minX: -34.0, maxX: -17.5, minZ: -14.2, maxZ: 13.0, topY, thickness: 0.38 },
      { id: `${f}-west-back-corridor`, floor, minX: -20.5, maxX: -17.5, minZ: -31.4, maxZ: -14.0, topY, thickness: 0.38 },
      { id: `${f}-east-front`, floor, minX: 17.5, maxX: 33.8, minZ: -14.2, maxZ: 13.0, topY, thickness: 0.38 },
      { id: `${f}-east-conservatory`, floor, minX: 17.5, maxX: 52.4, minZ: -31.4, maxZ: -14.0, topY, thickness: 0.38, glassCeiling: true },
      { id: `${f}-south-balcony`, floor, minX: -34.0, maxX: 34.0, minZ: 9.0, maxZ: 13.0, topY, thickness: 0.38, isOutdoorBalcony: true, openSky: true },
    );
  } else {
    // Floor 5 (Top Tower Level): Divination (West Back), Headmaster (North Center), East Tower Gallery + Astronomy (openSky) + Owlery
    slabs.push(
      { id: `${f}-west-divination`, floor, minX: -34.0, maxX: -17.5, minZ: -31.4, maxZ: -13.2, topY, thickness: 0.38 },
      { id: `${f}-east-gallery`, floor, minX: 17.5, maxX: 51.4, minZ: -14.2, maxZ: 9.4, topY, thickness: 0.38 },
      { id: `${f}-east-astronomy`, floor, minX: 17.5, maxX: 33.8, minZ: -31.4, maxZ: -14.0, topY, thickness: 0.38, openSky: true },
    );
  }

  return slabs;
}

/**
 * Walkable Floor Slabs across all 5 Floors
 */
export const CASTLE_FLOOR_SLABS: FloorSlab[] = [
  // ---- FLOOR 1 (y = 2.32) ----
  { id: 'f1-greathall', floor: 1, minX: -11.8, maxX: 11.8, minZ: -13.5, maxZ: 9.4, topY: FLOOR_1_Y, thickness: 0.36, openSky: false },
  { id: 'f1-west-wing-west', floor: 1, minX: -34.0, maxX: WASHROOM_HOLE.minX, minZ: -31.4, maxZ: 12.2, topY: FLOOR_1_Y, thickness: 0.36 },
  { id: 'f1-west-wing-east', floor: 1, minX: WASHROOM_HOLE.maxX, maxX: -11.5, minZ: -31.4, maxZ: 12.2, topY: FLOOR_1_Y, thickness: 0.36 },
  { id: 'f1-west-wing-north', floor: 1, minX: WASHROOM_HOLE.minX, maxX: WASHROOM_HOLE.maxX, minZ: -31.4, maxZ: WASHROOM_HOLE.minZ, topY: FLOOR_1_Y, thickness: 0.36 },
  { id: 'f1-west-wing-south', floor: 1, minX: WASHROOM_HOLE.minX, maxX: WASHROOM_HOLE.maxX, minZ: WASHROOM_HOLE.maxZ, maxZ: 12.2, topY: FLOOR_1_Y, thickness: 0.36 },
  { id: 'f1-east-wing', floor: 1, minX: 11.5, maxX: 51.4, minZ: -14.2, maxZ: 12.2, topY: FLOOR_1_Y, thickness: 0.36 },
  { id: 'f1-east-back', floor: 1, minX: 11.5, maxX: 18.0, minZ: -31.4, maxZ: -14.0, topY: FLOOR_1_Y, thickness: 0.36 },
  { id: 'f1-north-concourse', floor: 1, minX: -17.5, maxX: 17.5, minZ: -36.8, maxZ: -13.2, topY: FLOOR_1_Y, thickness: 0.36 },

  ...createUpperStorySlabs(2, FLOOR_2_Y),
  ...createUpperStorySlabs(3, FLOOR_3_Y),
  ...createUpperStorySlabs(4, FLOOR_4_Y),
  ...createUpperStorySlabs(5, FLOOR_5_Y),
];

/**
 * 8 Walkable Grand Staircase Flights (1F<->2F<->3F<->4F<->5F on West & East Grand Stairwells)
 */
export const CASTLE_STAIRS: StairRamp[] = [
  { id: 'stair-west-1-2', minX: -14.45, maxX: -11.65, startZ: -15.5, endZ: -27.5, startY: FLOOR_1_Y, endY: FLOOR_2_Y, stepCount: 22 },
  { id: 'stair-west-2-3', minX: -14.45, maxX: -11.65, startZ: -15.5, endZ: -27.5, startY: FLOOR_2_Y, endY: FLOOR_3_Y, stepCount: 22 },
  { id: 'stair-west-3-4', minX: -14.45, maxX: -11.65, startZ: -15.5, endZ: -27.5, startY: FLOOR_3_Y, endY: FLOOR_4_Y, stepCount: 22 },
  { id: 'stair-west-4-5', minX: -14.45, maxX: -11.65, startZ: -15.5, endZ: -27.5, startY: FLOOR_4_Y, endY: FLOOR_5_Y, stepCount: 22 },

  { id: 'stair-east-1-2', minX: 11.65, maxX: 14.45, startZ: -15.5, endZ: -27.5, startY: FLOOR_1_Y, endY: FLOOR_2_Y, stepCount: 22 },
  { id: 'stair-east-2-3', minX: 11.65, maxX: 14.45, startZ: -15.5, endZ: -27.5, startY: FLOOR_2_Y, endY: FLOOR_3_Y, stepCount: 22 },
  { id: 'stair-east-3-4', minX: 11.65, maxX: 14.45, startZ: -15.5, endZ: -27.5, startY: FLOOR_3_Y, endY: FLOOR_4_Y, stepCount: 22 },
  { id: 'stair-east-4-5', minX: 11.65, maxX: 14.45, startZ: -15.5, endZ: -27.5, startY: FLOOR_4_Y, endY: FLOOR_5_Y, stepCount: 22 },
];

/**
 * Generates architectural WallSegmentSpecs across all 5 floors + 5-story Lift Shaft enclosure.
 */
export function getCastleWallSegments(): WallSegmentSpec[] {
  const segs: WallSegmentSpec[] = [];
  const H = FLOOR_STORY_HEIGHT - 0.1;

  // ==================== GREAT HALL (Spans height y=2..17.8) ====================
  segs.push(
    {
      x1: -11.5,
      z1: -13.0,
      x2: -11.5,
      z2: 9.0,
      baseY: CASTLE_BASE_Y,
      height: 15.8,
      thickness: 0.75,
      openings: [{ center: -2.0, width: 4.0, height: 5.2, arch: true }],
    },
    {
      x1: 11.5,
      z1: -13.0,
      x2: 11.5,
      z2: 9.0,
      baseY: CASTLE_BASE_Y,
      height: 15.8,
      thickness: 0.75,
      openings: [{ center: -2.0, width: 4.0, height: 5.2, arch: true }],
    },
    {
      x1: -11.5,
      z1: 9.0,
      x2: 11.5,
      z2: 9.0,
      baseY: CASTLE_BASE_Y,
      height: 15.8,
      thickness: 0.85,
      openings: [{ center: 0, width: 6.2, height: 7.4, arch: true }],
    },
    {
      x1: -11.5,
      z1: -13.2,
      x2: 11.5,
      z2: -13.2,
      baseY: CASTLE_BASE_Y,
      height: H,
      thickness: 0.75,
    },
    { x1: -11.5, z1: -13.2, x2: 11.5, z2: -13.2, baseY: FLOOR_2_Y, height: 1.5, thickness: 0.5, balustradeOnly: true },
    { x1: -11.5, z1: -13.2, x2: 11.5, z2: -13.2, baseY: FLOOR_3_Y, height: 1.5, thickness: 0.5, balustradeOnly: true },
    { x1: -11.5, z1: -13.2, x2: 11.5, z2: -13.2, baseY: FLOOR_4_Y, height: 1.5, thickness: 0.5, balustradeOnly: true },
    { x1: -11.5, z1: -13.2, x2: 11.5, z2: -13.2, baseY: FLOOR_5_Y, height: 1.5, thickness: 0.5, balustradeOnly: true },
  );

  // ==================== 5-STORY HOGWARTS ELEVATOR SHAFT (x: 6.2..9.8, z: -19.2..-16.0) ====================
  const totalShaftH = FLOOR_5_Y - CASTLE_BASE_Y + H;
  segs.push(
    // West & East full-height shaft stone piers
    { x1: LIFT_SHAFT.minX, z1: LIFT_SHAFT.minZ, x2: LIFT_SHAFT.minX, z2: LIFT_SHAFT.maxZ, baseY: CASTLE_BASE_Y, height: totalShaftH, thickness: 0.36 },
    { x1: LIFT_SHAFT.maxX, z1: LIFT_SHAFT.minZ, x2: LIFT_SHAFT.maxX, z2: LIFT_SHAFT.maxZ, baseY: CASTLE_BASE_Y, height: totalShaftH, thickness: 0.36 },
  );
  // South Shaft Wall with arched doorway openings at each floor (1F..5F)
  for (const fl of [1, 2, 3, 4, 5] as const) {
    const flY = fl === 1 ? CASTLE_BASE_Y : FLOOR_ELEVATIONS[fl];
    segs.push({
      x1: LIFT_SHAFT.minX,
      z1: LIFT_SHAFT.maxZ,
      x2: LIFT_SHAFT.maxX,
      z2: LIFT_SHAFT.maxZ,
      baseY: flY,
      height: H,
      thickness: 0.36,
      openings: [{ center: LIFT_SHAFT.centerX, width: 2.55, height: 4.1, arch: true }],
    });
  }

  // ==================== STRUCTURAL EXTERIOR TOWERS / BASE MASONRY ====================
  // Solid lower facade masonry underneath 3F West Wing (-51..-33.5, 1F..2F)
  segs.push(
    { x1: -51.0, z1: -31.0, x2: -51.0, z2: 9.0, baseY: CASTLE_BASE_Y, height: 13.7, thickness: 0.85 },
    { x1: -51.0, z1: -31.0, x2: -33.5, z2: -31.0, baseY: CASTLE_BASE_Y, height: 13.7, thickness: 0.85 },
    { x1: -51.0, z1: 9.0, x2: -33.5, z2: 9.0, baseY: CASTLE_BASE_Y, height: 13.7, thickness: 0.85 },
    { x1: -33.5, z1: -31.0, x2: -33.5, z2: 9.0, baseY: CASTLE_BASE_Y, height: 13.7, thickness: 0.75, noCollider: true },
  );
  // Solid masonry tower beneath 4F Herbology Conservatory (33.5..52, -31..-14, 1F..3F)
  segs.push(
    { x1: 52.0, z1: -31.0, x2: 52.0, z2: -14.0, baseY: CASTLE_BASE_Y, height: 20.4, thickness: 0.85 },
    { x1: 33.5, z1: -31.0, x2: 52.0, z2: -31.0, baseY: CASTLE_BASE_Y, height: 20.4, thickness: 0.85 },
    { x1: 33.5, z1: -14.0, x2: 52.0, z2: -14.0, baseY: CASTLE_BASE_Y, height: 20.4, thickness: 0.85 },
    { x1: 33.5, z1: -31.0, x2: 33.5, z2: -14.0, baseY: CASTLE_BASE_Y, height: 20.4, thickness: 0.75, noCollider: true },
  );
  // Solid masonry tower beneath 5F Owlery Lookout (33.5..51, -10..9, 2F..4F)
  segs.push(
    { x1: 51.0, z1: -10.0, x2: 51.0, z2: 9.0, baseY: FLOOR_2_Y, height: 20.1, thickness: 0.85 },
    { x1: 33.5, z1: -10.0, x2: 51.0, z2: -10.0, baseY: FLOOR_2_Y, height: 20.1, thickness: 0.85 },
    { x1: 33.5, z1: 9.0, x2: 51.0, z2: 9.0, baseY: FLOOR_2_Y, height: 20.1, thickness: 0.85 },
    { x1: 33.5, z1: -10.0, x2: 33.5, z2: 9.0, baseY: FLOOR_2_Y, height: 20.1, thickness: 0.75, noCollider: true },
  );

  // ==================== FLOOR 1 WALLS ====================
  segs.push(
    // West Wing 1F (Viaduct Hall -33.5..-17.5 front, Washroom -33.5..-17.5 back)
    { x1: -33.5, z1: -31.0, x2: -33.5, z2: 9.0, baseY: CASTLE_BASE_Y, height: H, thickness: 0.75 },
    { x1: -33.5, z1: -31.0, x2: -11.5, z2: -31.0, baseY: CASTLE_BASE_Y, height: H, thickness: 0.75 },
    {
      x1: -33.5,
      z1: 9.0,
      x2: -17.5,
      z2: 9.0,
      baseY: CASTLE_BASE_Y,
      height: H,
      thickness: 0.75,
      openings: [{ center: -25.5, width: 4.4, height: 5.2, arch: true }],
    },
    {
      x1: -17.5,
      z1: -31.0,
      x2: -17.5,
      z2: 9.0,
      baseY: CASTLE_BASE_Y,
      height: H,
      thickness: 0.65,
      openings: [
        { center: -22.5, width: 3.8, height: 5.0, arch: true },
        { center: -12.0, width: 4.0, height: 5.2, arch: true },
        { center: 0.0, width: 4.0, height: 5.2, arch: true },
      ],
    },
    {
      x1: -33.5,
      z1: -10.0,
      x2: -17.5,
      z2: -10.0,
      baseY: CASTLE_BASE_Y,
      height: H,
      thickness: 0.65,
      openings: [{ center: -25.5, width: 4.0, height: 5.0, arch: true }],
    },
    {
      x1: -33.5,
      z1: -14.0,
      x2: -17.5,
      z2: -14.0,
      baseY: CASTLE_BASE_Y,
      height: H,
      thickness: 0.65,
      openings: [{ center: -25.5, width: 4.4, height: 5.0, arch: true }],
    },

    // East Wing 1F (Hospital 17.5..33.5, Courtyard Access 33.5..51)
    { x1: 51.0, z1: -10.0, x2: 51.0, z2: 9.0, baseY: CASTLE_BASE_Y, height: H, thickness: 0.75 },
    { x1: 11.5, z1: -31.0, x2: 33.5, z2: -31.0, baseY: CASTLE_BASE_Y, height: H, thickness: 0.75 },
    { x1: 33.5, z1: -10.0, x2: 51.0, z2: -10.0, baseY: CASTLE_BASE_Y, height: H, thickness: 0.75 },
    {
      x1: 17.5,
      z1: 9.0,
      x2: 51.0,
      z2: 9.0,
      baseY: CASTLE_BASE_Y,
      height: H,
      thickness: 0.75,
      openings: [
        { center: 25.5, width: 4.0, height: 5.0, arch: true },
        { center: 42.2, width: 4.6, height: 5.4, arch: true },
      ],
    },
    {
      x1: 17.5,
      z1: -31.0,
      x2: 17.5,
      z2: 9.0,
      baseY: CASTLE_BASE_Y,
      height: H,
      thickness: 0.65,
      openings: [
        { center: -12.0, width: 4.0, height: 5.2, arch: true },
        { center: 0.0, width: 4.0, height: 5.2, arch: true },
      ],
    },
    {
      x1: 17.5,
      z1: -10.0,
      x2: 33.5,
      z2: -10.0,
      baseY: CASTLE_BASE_Y,
      height: H,
      thickness: 0.65,
      openings: [{ center: 25.5, width: 4.0, height: 5.0, arch: true }],
    },
    {
      x1: 33.5,
      z1: -10.0,
      x2: 33.5,
      z2: 9.0,
      baseY: CASTLE_BASE_Y,
      height: H,
      thickness: 0.65,
      openings: [{ center: 0.0, width: 4.0, height: 5.0, arch: true }],
    },

    // Wing South Portals from Courtyard into 1F Spine Corridors
    {
      x1: -17.5,
      z1: 11.8,
      x2: -11.5,
      z2: 11.8,
      baseY: CASTLE_BASE_Y,
      height: H,
      thickness: 0.75,
      openings: [{ center: -14.5, width: 4.2, height: 5.4, arch: true }],
    },
    {
      x1: 11.5,
      z1: 11.8,
      x2: 17.5,
      z2: 11.8,
      baseY: CASTLE_BASE_Y,
      height: H,
      thickness: 0.75,
      openings: [{ center: 14.5, width: 4.2, height: 5.4, arch: true }],
    },

    // 1F Stairwell side guards
    { x1: -14.55, z1: -27.2, x2: -14.55, z2: -16.2, baseY: CASTLE_BASE_Y, height: 1.45, thickness: 0.35, balustradeOnly: true },
    { x1: 14.55, z1: -27.2, x2: 14.55, z2: -16.2, baseY: CASTLE_BASE_Y, height: 1.45, thickness: 0.35, balustradeOnly: true },
  );

  // ==================== NORTH-CENTER ROOMS ON ALL 5 FLOORS (z: -36.5..-19.2) ====================
  for (const fl of [1, 2, 3, 4, 5] as const) {
    const baseY = fl === 1 ? CASTLE_BASE_Y : FLOOR_ELEVATIONS[fl];
    segs.push(
      {
        x1: -11.5,
        z1: -19.2,
        x2: 11.5,
        z2: -19.2,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [{ center: 0, width: 4.4, height: 5.2, arch: true }],
      },
      { x1: -11.5, z1: -36.5, x2: 11.5, z2: -36.5, baseY, height: H, thickness: 0.75 },
      { x1: -11.5, z1: -36.5, x2: -11.5, z2: -19.2, baseY, height: H, thickness: 0.7 },
      { x1: 11.5, z1: -36.5, x2: 11.5, z2: -19.2, baseY, height: H, thickness: 0.7 },
    );
  }

  // ==================== FLOOR 2, 3, 4, 5 SHARED SPINE & BALCONY RAILINGS ====================
  for (const fl of [2, 3, 4, 5] as const) {
    const baseY = FLOOR_ELEVATIONS[fl];

    // Stairwell balustrades protecting open shafts on 2F..5F
    segs.push(
      { x1: -14.55, z1: -27.2, x2: -14.55, z2: -16.0, baseY, height: 1.5, thickness: 0.35, balustradeOnly: true },
      { x1: 14.55, z1: -27.2, x2: 14.55, z2: -16.0, baseY, height: 1.5, thickness: 0.35, balustradeOnly: true },
    );

    // South Courtyard Overlook Balconies on Floors 2, 3, 4
    if (fl <= 4) {
      segs.push(
        { x1: -34.0, z1: 12.8, x2: 34.0, z2: 12.8, baseY, height: 1.55, thickness: 0.48, balustradeOnly: true },
        { x1: -34.0, z1: 9.0, x2: -34.0, z2: 12.8, baseY, height: 1.55, thickness: 0.48, balustradeOnly: true },
        { x1: 34.0, z1: 9.0, x2: 34.0, z2: 12.8, baseY, height: 1.55, thickness: 0.48, balustradeOnly: true },
      );
    }
  }

  // ==================== FLOOR 2 WALLS (Potions, Charms, DADA, Arcane Study) ====================
  {
    const baseY = FLOOR_2_Y;
    segs.push(
      // West 2F (Potions & Charms)
      { x1: -33.5, z1: -31.0, x2: -33.5, z2: 9.0, baseY, height: H, thickness: 0.75 },
      { x1: -33.5, z1: -31.0, x2: -11.5, z2: -31.0, baseY, height: H, thickness: 0.75 },
      { x1: -33.5, z1: 9.0, x2: -17.5, z2: 9.0, baseY, height: H, thickness: 0.65, openings: [{ center: -25.5, width: 4.2, height: 5.0, arch: true }] },
      {
        x1: -17.5,
        z1: -31.0,
        x2: -17.5,
        z2: 9.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [
          { center: -22.5, width: 3.8, height: 5.0, arch: true },
          { center: -12.0, width: 4.0, height: 5.2, arch: true },
          { center: 0.0, width: 4.0, height: 5.0, arch: true },
        ],
      },
      { x1: -33.5, z1: -10.0, x2: -17.5, z2: -10.0, baseY, height: H, thickness: 0.65, openings: [{ center: -25.5, width: 4.0, height: 5.0, arch: true }] },
      { x1: -33.5, z1: -14.0, x2: -17.5, z2: -14.0, baseY, height: H, thickness: 0.65, openings: [{ center: -25.5, width: 4.0, height: 5.0, arch: true }] },

      // East 2F (DADA & Arcane Study)
      { x1: 33.5, z1: -31.0, x2: 33.5, z2: 9.0, baseY, height: H, thickness: 0.75 },
      { x1: 11.5, z1: -31.0, x2: 33.5, z2: -31.0, baseY, height: H, thickness: 0.75 },
      { x1: 17.5, z1: 9.0, x2: 33.5, z2: 9.0, baseY, height: H, thickness: 0.65, openings: [{ center: 25.5, width: 4.2, height: 5.0, arch: true }] },
      {
        x1: 17.5,
        z1: -31.0,
        x2: 17.5,
        z2: 9.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [
          { center: -22.5, width: 3.8, height: 5.0, arch: true },
          { center: -12.0, width: 4.0, height: 5.2, arch: true },
          { center: 0.0, width: 4.0, height: 5.0, arch: true },
        ],
      },
      { x1: 17.5, z1: -10.0, x2: 33.5, z2: -10.0, baseY, height: H, thickness: 0.65, openings: [{ center: 25.5, width: 4.0, height: 5.0, arch: true }] },
      { x1: 17.5, z1: -14.0, x2: 33.5, z2: -14.0, baseY, height: H, thickness: 0.65, openings: [{ center: 25.5, width: 4.0, height: 5.0, arch: true }] },
    );
  }

  // ==================== FLOOR 3 WALLS (History, Gryffindor, Slytherin, Hufflepuff, Library, Restricted) ====================
  {
    const baseY = FLOOR_3_Y;
    segs.push(
      // West 3F full Wing (-51..-17.5)
      { x1: -51.0, z1: -31.0, x2: -51.0, z2: 9.0, baseY, height: H, thickness: 0.75 },
      { x1: -51.0, z1: -31.0, x2: -11.5, z2: -31.0, baseY, height: H, thickness: 0.75 },
      { x1: -51.0, z1: 9.0, x2: -17.5, z2: 9.0, baseY, height: H, thickness: 0.65, openings: [{ center: -25.5, width: 4.2, height: 5.0, arch: true }] },
      {
        x1: -17.5,
        z1: -31.0,
        x2: -17.5,
        z2: 9.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [
          { center: -22.5, width: 3.8, height: 5.0, arch: true },
          { center: -12.0, width: 4.0, height: 5.2, arch: true },
          { center: 0.0, width: 4.0, height: 5.0, arch: true },
        ],
      },
      {
        x1: -51.0,
        z1: -10.0,
        x2: -17.5,
        z2: -10.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [
          { center: -25.5, width: 4.0, height: 5.0, arch: true },
          { center: -42.2, width: 4.0, height: 5.0, arch: true },
        ],
      },
      {
        x1: -51.0,
        z1: -14.0,
        x2: -17.5,
        z2: -14.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [
          { center: -25.5, width: 4.0, height: 5.0, arch: true },
          { center: -42.2, width: 4.0, height: 5.0, arch: true },
        ],
      },
      {
        x1: -33.5,
        z1: -10.0,
        x2: -33.5,
        z2: 9.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [{ center: 0.0, width: 3.8, height: 5.0, arch: true }],
      },
      {
        x1: -33.5,
        z1: -31.0,
        x2: -33.5,
        z2: -14.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [{ center: -22.5, width: 3.8, height: 5.0, arch: true }],
      },

      // East 3F (Library & Restricted Section)
      { x1: 33.5, z1: -31.0, x2: 33.5, z2: 9.0, baseY, height: H, thickness: 0.75 },
      { x1: 11.5, z1: -31.0, x2: 33.5, z2: -31.0, baseY, height: H, thickness: 0.75 },
      { x1: 17.5, z1: 9.0, x2: 33.5, z2: 9.0, baseY, height: H, thickness: 0.65, openings: [{ center: 25.5, width: 4.2, height: 5.0, arch: true }] },
      {
        x1: 17.5,
        z1: -31.0,
        x2: 17.5,
        z2: 9.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [
          { center: -22.5, width: 3.8, height: 5.0, arch: true },
          { center: -12.0, width: 4.0, height: 5.2, arch: true },
          { center: 0.0, width: 4.0, height: 5.0, arch: true },
        ],
      },
      { x1: 17.5, z1: -10.0, x2: 33.5, z2: -10.0, baseY, height: H, thickness: 0.65, openings: [{ center: 25.5, width: 4.0, height: 5.0, arch: true }] },
      { x1: 17.5, z1: -14.0, x2: 33.5, z2: -14.0, baseY, height: H, thickness: 0.65, openings: [{ center: 25.5, width: 4.0, height: 5.0, arch: true }] },
    );
  }

  // ==================== FLOOR 4 WALLS (Champions Gallery, Trophy Hall, Conservatory Bridge, Greenhouse) ====================
  {
    const baseY = FLOOR_4_Y;
    segs.push(
      // West 4F (Champions Gallery -33.5..-17.5, z: -10..9 + Spine guardrail north of -14)
      { x1: -33.5, z1: -10.0, x2: -33.5, z2: 9.0, baseY, height: H, thickness: 0.75 },
      { x1: -33.5, z1: -10.0, x2: -17.5, z2: -10.0, baseY, height: H, thickness: 0.65, openings: [{ center: -25.5, width: 4.0, height: 5.0, arch: true }] },
      { x1: -33.5, z1: 9.0, x2: -17.5, z2: 9.0, baseY, height: H, thickness: 0.65, openings: [{ center: -25.5, width: 4.2, height: 5.0, arch: true }] },
      {
        x1: -17.5,
        z1: -31.0,
        x2: -17.5,
        z2: 9.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [
          { center: -12.0, width: 4.0, height: 5.2, arch: true },
          { center: 0.0, width: 4.0, height: 5.0, arch: true },
        ],
      },
      { x1: -17.5, z1: -31.0, x2: -11.5, z2: -31.0, baseY, height: H, thickness: 0.75 },

      // East 4F (Trophy Hall 17.5..33.5 front, Conservatory Bridge 17.5..33.5 back, Herbology Greenhouse 33.5..52 back)
      { x1: 33.5, z1: -10.0, x2: 33.5, z2: 9.0, baseY, height: H, thickness: 0.75 },
      { x1: 17.5, z1: 9.0, x2: 33.5, z2: 9.0, baseY, height: H, thickness: 0.65, openings: [{ center: 25.5, width: 4.2, height: 5.0, arch: true }] },
      {
        x1: 17.5,
        z1: -31.0,
        x2: 17.5,
        z2: 9.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [
          { center: -22.5, width: 4.2, height: 5.2, arch: true },
          { center: -12.0, width: 4.0, height: 5.2, arch: true },
          { center: 0.0, width: 4.0, height: 5.0, arch: true },
        ],
      },
      { x1: 17.5, z1: -10.0, x2: 33.5, z2: -10.0, baseY, height: H, thickness: 0.65, openings: [{ center: 25.5, width: 4.0, height: 5.0, arch: true }] },
      { x1: 17.5, z1: -14.0, x2: 33.5, z2: -14.0, baseY, height: H, thickness: 0.65, openings: [{ center: 25.5, width: 4.0, height: 5.0, arch: true }] },
      { x1: 11.5, z1: -31.0, x2: 52.0, z2: -31.0, baseY, height: H, thickness: 0.75 },
      { x1: 33.5, z1: -14.0, x2: 52.0, z2: -14.0, baseY, height: H, thickness: 0.65 },
      { x1: 52.0, z1: -31.0, x2: 52.0, z2: -14.0, baseY, height: H, thickness: 0.45 },
      {
        x1: 33.5,
        z1: -31.0,
        x2: 33.5,
        z2: -14.0,
        baseY,
        height: H,
        thickness: 0.55,
        openings: [{ center: -22.5, width: 4.4, height: 5.2, arch: true }],
      },
    );
  }

  // ==================== FLOOR 5 WALLS (Divination, Headmaster, Astronomy, East Tower Gallery, Owlery) ====================
  {
    const baseY = FLOOR_5_Y;
    segs.push(
      // West 5F (Divination Tower Room -33.5..-17.5, z: -31..-14 + Spine North enclosure)
      { x1: -33.5, z1: -31.0, x2: -33.5, z2: -14.0, baseY, height: H, thickness: 0.75 },
      { x1: -33.5, z1: -31.0, x2: -11.5, z2: -31.0, baseY, height: H, thickness: 0.75 },
      { x1: -33.5, z1: -14.0, x2: -17.5, z2: -14.0, baseY, height: H, thickness: 0.65, openings: [{ center: -25.5, width: 4.0, height: 5.0, arch: true }] },
      {
        x1: -17.5,
        z1: -31.0,
        x2: -17.5,
        z2: -10.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [
          { center: -22.5, width: 4.0, height: 5.2, arch: true },
          { center: -12.0, width: 4.0, height: 5.2, arch: true },
        ],
      },
      // Close South end of 5F West Spine at z = -10.0 with balustrade/wall
      { x1: -17.5, z1: -10.0, x2: -11.5, z2: -10.0, baseY, height: 1.5, thickness: 0.45, balustradeOnly: true },

      // East 5F (East Tower Gallery 17.5..33.5, Owlery 33.5..51, Astronomy 17.5..33.5 open-sky!)
      {
        x1: 51.0,
        z1: -10.0,
        x2: 51.0,
        z2: 9.0,
        baseY,
        height: H,
        thickness: 0.75,
        openings: [{ center: -0.5, width: 5.6, height: 5.2, arch: true }],
      },
      { x1: 33.5, z1: -10.0, x2: 51.0, z2: -10.0, baseY, height: H, thickness: 0.65 },
      {
        x1: 17.5,
        z1: 9.0,
        x2: 51.0,
        z2: 9.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [{ center: 42.2, width: 5.0, height: 5.2, arch: true }],
      },
      { x1: 33.5, z1: -31.0, x2: 33.5, z2: -14.0, baseY, height: H, thickness: 0.75 },
      {
        x1: 11.5,
        z1: -31.0,
        x2: 33.5,
        z2: -31.0,
        baseY,
        height: H,
        thickness: 0.75,
        openings: [{ center: 25.5, width: 5.2, height: 5.2, arch: true }],
      },
      {
        x1: 17.5,
        z1: -31.0,
        x2: 17.5,
        z2: 9.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [
          { center: -22.5, width: 4.0, height: 5.0, arch: true },
          { center: -12.0, width: 4.0, height: 5.2, arch: true },
          { center: 0.0, width: 4.0, height: 5.0, arch: true },
        ],
      },
      { x1: 17.5, z1: -10.0, x2: 33.5, z2: -10.0, baseY, height: H, thickness: 0.65, openings: [{ center: 25.5, width: 4.0, height: 5.0, arch: true }] },
      { x1: 17.5, z1: -14.0, x2: 33.5, z2: -14.0, baseY, height: H, thickness: 0.65, openings: [{ center: 25.5, width: 4.0, height: 5.0, arch: true }] },
      {
        x1: 33.5,
        z1: -10.0,
        x2: 33.5,
        z2: 9.0,
        baseY,
        height: H,
        thickness: 0.65,
        openings: [{ center: 0.0, width: 4.2, height: 5.2, arch: true }],
      },
    );
  }

  return segs;
}

/**
 * Splits WallSegmentSpecs into exact Axis-Aligned BoxColliders so doorways stay clear and walls never clip.
 */
export function buildCastleBoxColliders(segments: WallSegmentSpec[]): BoxCollider[] {
  const boxes: BoxCollider[] = [];

  for (const s of segments) {
    if (s.noCollider) continue;
    const minY = s.baseY;
    const maxY = s.baseY + s.height;
    const halfT = s.thickness * 0.5;
    const isHorizontal = Math.abs(s.z2 - s.z1) < 0.05;

    if (isHorizontal) {
      const z = s.z1;
      const startX = Math.min(s.x1, s.x2);
      const endX = Math.max(s.x1, s.x2);
      const ops = [...(s.openings ?? [])].sort((a, b) => a.center - b.center);
      let cursor = startX;

      for (const op of ops) {
        const opMin = op.center - op.width * 0.5;
        const opMax = op.center + op.width * 0.5;
        if (opMin - cursor > 0.15) {
          boxes.push({ minX: cursor, maxX: opMin, minZ: z - halfT, maxZ: z + halfT, minY, maxY });
        }
        if (minY + op.height < maxY - 0.1) {
          boxes.push({
            minX: opMin,
            maxX: opMax,
            minZ: z - halfT,
            maxZ: z + halfT,
            minY: minY + op.height,
            maxY,
          });
        }
        cursor = Math.max(cursor, opMax);
      }
      if (endX - cursor > 0.15) {
        boxes.push({ minX: cursor, maxX: endX, minZ: z - halfT, maxZ: z + halfT, minY, maxY });
      }
    } else {
      const x = s.x1;
      const startZ = Math.min(s.z1, s.z2);
      const endZ = Math.max(s.z1, s.z2);
      const ops = [...(s.openings ?? [])].sort((a, b) => a.center - b.center);
      let cursor = startZ;

      for (const op of ops) {
        const opMin = op.center - op.width * 0.5;
        const opMax = op.center + op.width * 0.5;
        if (opMin - cursor > 0.15) {
          boxes.push({ minX: x - halfT, maxX: x + halfT, minZ: cursor, maxZ: opMin, minY, maxY });
        }
        if (minY + op.height < maxY - 0.1) {
          boxes.push({
            minX: x - halfT,
            maxX: x + halfT,
            minZ: opMin,
            maxZ: opMax,
            minY: minY + op.height,
            maxY,
          });
        }
        cursor = Math.max(cursor, opMax);
      }
      if (endZ - cursor > 0.15) {
        boxes.push({ minX: x - halfT, maxX: x + halfT, minZ: cursor, maxZ: endZ, minY, maxY });
      }
    }
  }

  return boxes;
}

/**
 * Resolves highest walkable floor slab or staircase surface below or within step-up range of currentFootY.
 * Supports smooth override when standing inside the 3D Hogwarts Lift cabin!
 */
export function resolveCastleSurfaceY(
  x: number,
  z: number,
  currentFootY: number,
  terrainY: number,
  liftCabinFloorY?: number | null,
): number {
  let bestY = terrainY;
  const maxStepUp = currentFootY + 1.45;

  if (
    liftCabinFloorY !== undefined &&
    liftCabinFloorY !== null &&
    isInsideLiftCabinFootprint(x, z) &&
    currentFootY >= liftCabinFloorY - 1.5 &&
    currentFootY <= liftCabinFloorY + 2.6
  ) {
    return liftCabinFloorY;
  }

  for (const slab of CASTLE_FLOOR_SLABS) {
    if (x >= slab.minX && x <= slab.maxX && z >= slab.minZ && z <= slab.maxZ) {
      if (slab.topY <= maxStepUp && slab.topY > bestY) {
        bestY = slab.topY;
      }
    }
  }

  for (const st of CASTLE_STAIRS) {
    const zMin = Math.min(st.startZ, st.endZ);
    const zMax = Math.max(st.startZ, st.endZ);
    if (x >= st.minX && x <= st.maxX && z >= zMin && z <= zMax) {
      const t = THREE.MathUtils.clamp((z - st.startZ) / (st.endZ - st.startZ), 0, 1);
      const rampY = st.startY + (st.endY - st.startY) * t;
      if (rampY <= maxStepUp && rampY > bestY) {
        bestY = rampY;
      }
    }
  }

  return bestY;
}

/**
 * Returns ceiling Y for camera ray-marching containment inside hallways, stairwells, lift cabin & rooms.
 */
export function resolveCastleCeilingY(x: number, z: number, playerY: number): number | null {
  if (Math.abs(x) < 11.5 && z >= -13.0 && z <= 9.0) {
    return FLOOR_1_Y + 14.5;
  }

  // Lift cabin interior ceiling clamp
  if (isInsideLiftCabinFootprint(x, z)) {
    return playerY + 3.4;
  }

  // Stairwell vertical shaft (clear up to 5F roof)
  if (Math.abs(x) >= 11.5 && Math.abs(x) <= 14.6 && z >= -27.5 && z <= -15.5) {
    return FLOOR_5_Y + FLOOR_STORY_HEIGHT + 0.4;
  }

  if (playerY >= FLOOR_5_Y - 1.2) {
    if (x >= 17.5 && x <= 33.5 && z >= -31.0 && z <= -14.0) return null; // 5F Astronomy open sky
    if (Math.abs(x) <= 51.5 && z >= -36.8 && z <= 9.2) {
      return FLOOR_5_Y + FLOOR_STORY_HEIGHT - 0.6;
    }
    return null;
  }
  if (playerY >= FLOOR_4_Y - 1.2) {
    if (x >= 33.5 && x <= 52.0 && z >= -31.0 && z <= -14.0) return FLOOR_4_Y + 7.4; // Glass greenhouse dome
    if (z >= 9.0 && z <= 13.0) return null;
    if (Math.abs(x) <= 52.0 && z >= -36.8 && z <= 9.0) {
      return FLOOR_4_Y + FLOOR_STORY_HEIGHT - 0.6;
    }
    return null;
  }
  if (playerY >= FLOOR_3_Y - 1.2) {
    if (z >= 9.0 && z <= 13.0) return null;
    if (Math.abs(x) <= 51.5 && z >= -36.8 && z <= 9.0) {
      return FLOOR_3_Y + FLOOR_STORY_HEIGHT - 0.6;
    }
    return null;
  }
  if (playerY >= FLOOR_2_Y - 1.2) {
    if (z >= 9.0 && z <= 13.0) return null;
    if (Math.abs(x) <= 34.5 && z >= -36.8 && z <= 9.0) {
      return FLOOR_2_Y + FLOOR_STORY_HEIGHT - 0.6;
    }
    return null;
  }
  if (Math.abs(x) <= 51.5 && z >= -36.8 && z <= 12.0) {
    return FLOOR_1_Y + FLOOR_STORY_HEIGHT - 0.6;
  }
  return null;
}

export function getFloorFromY(y: number): CastleFloorNumber {
  if (y >= FLOOR_5_Y - 2.2) return 5;
  if (y >= FLOOR_4_Y - 2.2) return 4;
  if (y >= FLOOR_3_Y - 2.2) return 3;
  if (y >= FLOOR_2_Y - 2.2) return 2;
  return 1;
}

/**
 * Resolves exact floor-aware location name inside 5-story Hogwarts Castle (or null if outdoors).
 */
export function getCastleLocationName(x: number, z: number, y: number): string | null {
  if (Math.abs(x) > 52.5 || z > 13.2 || z < -37.0) return null;

  const floor = getFloorFromY(y);
  const flLabel: CastleFloorLabel = `${floor}F`;

  // Inside Lift Cabin
  if (isInsideLiftCabinFootprint(x, z)) {
    return `${flLabel} · Hogwarts Grand Lift`;
  }

  // Great Hall
  if (Math.abs(x) <= 11.5 && z >= -13.0 && z <= 9.0) {
    return '1F · Great Hall (Enchanted Ceiling)';
  }

  for (const room of CASTLE_ROOMS) {
    if (room.floor !== floor) continue;
    if (x >= room.minX && x <= room.maxX && z >= room.minZ && z <= room.maxZ) {
      return `${room.floorLabel} · ${room.name}`;
    }
  }

  // Grand Staircases (1F..5F)
  if (z >= -28.0 && z <= -15.0 && Math.abs(x) >= 11.5 && Math.abs(x) <= 14.6) {
    const stairLabel =
      y >= FLOOR_4_Y + 2.5
        ? '4F → 5F'
        : y >= FLOOR_3_Y + 2.5
          ? '3F → 4F'
          : y >= FLOOR_2_Y + 2.5
            ? '2F → 3F'
            : '1F → 2F';
    return x < 0 ? `West Grand Staircase (${stairLabel})` : `East Grand Staircase (${stairLabel})`;
  }

  // South Courtyard Overlook Balconies (2F..4F)
  if (floor >= 2 && floor <= 4 && z >= 9.0 && z <= 13.0 && Math.abs(x) <= 34.5) {
    return `${flLabel} · Courtyard Overlook Balcony`;
  }

  // North Great Hall Gallery
  if (z >= -19.2 && z <= -13.2 && Math.abs(x) <= 17.5) {
    return `${flLabel} · North Great Hall Gallery`;
  }
  if (x >= -17.5 && x <= -11.5 && z >= -31.5 && z <= 12.2) return `${flLabel} · West Grand Corridor`;
  if (x >= 11.5 && x <= 17.5 && z >= -31.5 && z <= 12.2) return `${flLabel} · East Grand Corridor`;
  if (z >= -14.2 && z <= -9.8 && Math.abs(x) <= 34.0) {
    return x < 0 ? `${flLabel} · West Wing Corridor` : `${flLabel} · East Wing Corridor`;
  }

  return null;
}

const _camDir = new THREE.Vector3();

export function clampCameraInsideCastle(
  target: THREE.Vector3,
  desired: THREE.Vector3,
  boxColliders: BoxCollider[],
  playerY: number,
  out: THREE.Vector3,
): void {
  out.copy(desired);

  const ceilingY = resolveCastleCeilingY(target.x, target.z, playerY);
  if (ceilingY !== null && out.y > ceilingY - 0.55) {
    out.y = ceilingY - 0.55;
  }

  _camDir.subVectors(out, target);
  const fullDist = _camDir.length();
  if (fullDist < 0.05) return;

  const steps = 8;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const sx = target.x + _camDir.x * t;
    const sy = target.y + _camDir.y * t;
    const sz = target.z + _camDir.z * t;

    for (const b of boxColliders) {
      if (
        sx >= b.minX - 0.35 &&
        sx <= b.maxX + 0.35 &&
        sz >= b.minZ - 0.35 &&
        sz <= b.maxZ + 0.35 &&
        sy >= b.minY &&
        sy <= b.maxY
      ) {
        const safeT = Math.max(0.22, (i - 1) / steps);
        out.copy(target).addScaledVector(_camDir, safeT);
        return;
      }
    }
  }
}
