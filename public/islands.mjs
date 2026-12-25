// Positions put all three islands in one sea; y is the height of the island's main ground above it.
export const islands = [
  {
    id: 0, name: 'Health & Wellbeing', model: 'spiral',
    description: 'Mental health, stress, wellbeing, social connection',
    x: -16.5/9, y: .62/9, z: 4/9, color: '#f58f86'
  },
  {
    id: 1, name: 'Sustainability', model: 'verdant',
    description: 'Environment, sustainable behaviors, communities',
    x: 4.2/9, y: 4.6/9, z: -16/9, color: '#4fc4a4'
  },
  {
    id: 2, name: 'Games & Play', model: 'pinwheel',
    description: 'Playful interaction, gamification, collaborative experiences',
    x: 17/9, y: .75/9, z: 6.5/9, color: '#4f58ee'
  }
];

export const islandRim = [[-.55,-.37],[.10,-.64],[.62,-.26],[.65,.32],[.12,.62],[-.57,.39]];
export const islandLandmarks = [[-.24,.13,.30],[.04,-.12,.54],[.28,.16,.23]];
export const islandScale = 1.125;
export const islandSpacing = 9 * islandScale;
