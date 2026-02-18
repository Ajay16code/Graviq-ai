
export interface UserProfile {
  id: string;
  username: string;
  created_at: string;
}

export interface Customer {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
}

export interface Meeting {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
}

export interface BANTAnalysis {
  budget: string;
  authority: string;
  need: string;
  timeline: string;
}

export enum DealMomentum {
  NEW = 'New Deal',
  INCREASING = 'Increasing',
  STABLE = 'Stable',
  COOLING = 'Cooling',
  UNKNOWN = 'Unknown',
}

// NEW: Enum for Vibe Categories
export enum VibeCategory {
  POSITIVE = 'Positive',
  NEGATIVE = 'Negative',
  NEUTRAL = 'Neutral',
  MIXED = 'Mixed',
  UNKNOWN = 'Unknown',
}

// NEW: Enum for Customer Categories on Dashboard
export enum CustomerCategory {
  ENTHUSIASTIC = 'Enthusiastic',
  POTENTIAL = 'Potential',
  NEEDS_ATTENTION = 'Needs Attention',
  GENERAL = 'General', // For customers with little data or no strong signal
}

export interface Call {
  id: string;
  user_id: string;
  created_at: string;
  file_url: string;
  file_name: string;
  transcription: string;
  bant_budget: string;
  bant_authority: string;
  bant_need: string;
  bant_timeline: string;
  vibe_summary: string;
  deal_momentum: DealMomentum;
  // NEW: Store vibe_category directly in call
  vibe_category: VibeCategory;
  customer_id: string | null;
  customer_name: string | null;
  meeting_id: string | null;
  meeting_name: string | null;
  raw_gemini_response?: any; // Store raw response for debugging/flexibility
}

export interface GeminiCallAnalysisResult {
  transcription: string;
  bant: BANTAnalysis;
  vibeSummary: string;
  dealMomentum: DealMomentum;
  vibeCategory: VibeCategory; // NEW: Include vibeCategory in result
  rawResponse: any;
}