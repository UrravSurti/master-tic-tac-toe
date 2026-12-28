// AI Engine Profiles for Master Tic-Tac-Toe
// Clean, professional AI engine tiers with verifiable algorithmic depth

const BOTS = [
  {
    id: 'core-alpha',
    name: 'Core-Alpha',
    title: 'LVL 1',
    rating: 450,
    avatar: '🟢',
    bio: 'Entry-level heuristic evaluation model. Focuses on immediate cell captures with relaxed positional weighting.',
    depth: 1,
    randomness: 0.40,
    status: 'Operational'
  },
  {
    id: 'sentinel',
    name: 'Sentinel-9',
    title: 'LVL 2',
    rating: 950,
    avatar: '🔷',
    bio: 'Tactical pattern-matching engine. Detects direct line threats and prioritizes sub-board defense.',
    depth: 2,
    randomness: 0.15,
    status: 'Operational'
  },
  {
    id: 'vanguard',
    name: 'Vanguard-X',
    title: 'LVL 3',
    rating: 1550,
    avatar: '🔶',
    bio: 'Macro-grid strategic engine. Plans active sub-board routing to avoid conceding free moves.',
    depth: 3,
    randomness: 0.0,
    status: 'Operational'
  },
  {
    id: 'apex-zero',
    name: 'Apex-Zero',
    title: 'ELITE',
    rating: 2250,
    avatar: '⚡',
    bio: 'Deep alpha-beta minimax engine with branch pruning. Computes multi-ply forcing lines and micro-to-macro conversions.',
    depth: 4,
    randomness: 0.0,
    status: 'Operational'
  }
];

module.exports = { BOTS };
