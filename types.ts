export enum UserMode {
  OWNER = 'OWNER',
  GUEST = 'GUEST'
}

export enum AppView {
  AUTH = 'AUTH',
  ONBOARDING = 'ONBOARDING',
  DASHBOARD = 'DASHBOARD'
}

export enum PetMood {
  HAPPY = 'HAPPY',
  SLEEPY = 'SLEEPY',
  HUNGRY = 'HUNGRY',
  EXCITED = 'EXCITED', // When real pet is detected
  NEUTRAL = 'NEUTRAL'
}

export type AgeUnit = 'years' | 'months' | 'days';

export interface PetProfile {
  name: string;
  age: number;
  ageUnit: AgeUnit;
  type: string;
  birthDate: string; // ISO Date string
  image: string | null;
  level: number;
  experience: number;
  maxExperience: number;
  voiceRecordId?: string | null;
  voiceData?: string | null; // Base64 encoded audio string of the owner
  voiceReferenceText?: string | null; // The text read during recording
  elevenLabsVoiceId?: string | null; // The ID of the cloned voice from ElevenLabs
}

export interface HealthStats {
  hunger: number; // 0-100 (100 is full)
  energy: number; // 0-100 (100 is energetic)
  happiness: number; // 0-100 (100 is happy)
  cleanliness: number; // 0-100 (100 is clean)
}

export interface ActivityLog {
  id: string;
  timestamp: number;
  action: string;
  details: string;
  type: 'care' | 'system' | 'interaction';
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'pet';
  text: string;
}