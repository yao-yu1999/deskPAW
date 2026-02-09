import { HealthStats, PetProfile } from './types';

export const INITIAL_HEALTH: HealthStats = {
  hunger: 80,
  energy: 90,
  happiness: 75,
  cleanliness: 100
};

export const INITIAL_PET_PROFILE: PetProfile = {
  name: 'Gemini',
  type: 'Cat',
  age: 1,
  ageUnit: 'years',
  birthDate: new Date().toISOString(),
  image: null,
  level: 1,
  experience: 0,
  maxExperience: 100,
  voiceData: null,
  voiceReferenceText: null
};

export const MOCK_PET_IMAGE = "https://picsum.photos/400/400"; // Fallback