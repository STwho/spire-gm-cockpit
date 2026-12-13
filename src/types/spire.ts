export type ResistanceKey = 'blood' | 'mind' | 'silver' | 'shadow' | 'reputation';

export type FalloutSeverity = 'minor' | 'moderate' | 'severe';

export type RiskTier = 'safe' | 'minor' | 'moderate' | 'severe';

export type StressDieSize = 3 | 6 | 8;

export type ThinkingLevelOption = 'auto' | 'minimal' | 'low' | 'medium' | 'high';

export type MainTab = 'tracker' | 'workbench';
export type WorkbenchSubTab = 'adversaries' | 'improv' | 'prepnotes';

export type DomainKey =
  | 'Academia'
  | 'Commerce'
  | 'Crime'
  | 'High Society'
  | 'Low Society'
  | 'Occult'
  | 'Order'
  | 'Religion'
  | 'Technology';

export type AdversaryTemplateDomain = DomainKey | 'Iconic';

export interface ResistanceTrack {
  freeSlots: number; // 0-6 (Blood freeSlots also serves as Armour, cleared at end of situation)
  stress: number;    // 0-16 total marked notches (fills freeSlots first, then countable stress)
}

export interface AppliedFallout {
  id: string;
  resistance: ResistanceKey | 'bond';
  severity: FalloutSeverity;
  titleZh: string;
  titleEn: string;
  narrative: string;
  mechanicalEffect: string;
  resolution: string;
  createdAt: string;
  cleared: boolean;
  source: 'ai' | 'local' | 'manual';
}

export interface Agent {
  id: string;
  name: string;
  classId: string;
  classLabel: string;
  durance?: string;
  refresh: string;
  summary: string;
  tracks: Record<ResistanceKey, ResistanceTrack>;
  fallouts: AppliedFallout[];
  lastTriggeredResistance?: ResistanceKey;
}

export interface ClassPreset {
  id: string;
  nameEn: string;
  nameZh: string;
  defaultFreeSlots: Partial<Record<ResistanceKey, number>>;
  skills: string[];
  domains: string[];
  coreAbilitiesSummary: string;
  defaultRefresh: string;
  tagline: string;
}

export interface DurancePreset {
  id: string;
  nameEn: string;
  nameZh: string;
  category: 'durance' | 'unindentured';
  bonusResistance?: ResistanceKey;
  bonusSlots: number; // +2 per rulebook
  grantText: string;  // e.g. "+2 Mind, Religion"
  summary: string;
}

export interface FalloutCandidate {
  id: string;
  style?: 'mechanical' | 'narrative' | 'weird' | 'local';
  styleLabel?: string;
  titleZh: string;
  titleEn: string;
  narrative: string;
  mechanicalEffect: string;
  resolution: string;
  reviewNote?: string;
}

export interface LocalFalloutEntry extends FalloutCandidate {
  resistance: ResistanceKey | 'bond';
  secondaryResistance?: ResistanceKey;
  severity: FalloutSeverity;
}

export interface AdversaryTemplate {
  id: string;
  domain: AdversaryTemplateDomain;
  nameZh: string;
  nameEn: string;
  tier: string;
  resistance: number;
  armour: number;
  difficulty: number;
  difficultyNote?: string;
  stressDie: string;
  weaponsText: string;
  tags: string[];
  specialMove: string;
  sampleNames: string[];
  descriptors: string[];
}

export interface Adversary {
  id: string;
  templateId?: string;
  characterName?: string;
  nameZh: string;
  nameEn: string;
  domain?: AdversaryTemplateDomain;
  tier: string;
  maxResistance: number;
  currentResistance: number;
  armour: number;
  currentArmour: number;
  difficulty: number; // 0 = Standard, 1 = Hard, 2 = Very Hard
  difficultyNote?: string;
  stressDie: string;
  weaponsText?: string;
  descriptor?: string;
  tags: string[];
  specialMove: string;
  notes?: string;
}

export type CheatSheetCategory =
  | 'tag'
  | 'skill'
  | 'domain'
  | 'rule'
  | 'glossary'
  | 'ability';

export interface CheatSheetItem {
  id: string;
  category: CheatSheetCategory;
  nameEn: string;
  nameZh: string;
  summary: string;
  detail: string;
  keywords: string[];
  classId?: string;
  className?: string;
  tier?: 'Core' | 'Low' | 'Medium' | 'High';
  magicType?: 'Divine' | 'Occult';
}

export type ImprovKind =
  | 'aelfir'
  | 'drow'
  | 'gutterkin'
  | 'tavern'
  | 'vermissian'
  | 'antagonists';

export interface ImprovItem {
  id: string;
  kind: ImprovKind;
  generatedName?: string;
  titleZh: string;
  titleEn: string;
  seeds: { label: string; value: string }[];
  blurb: string;
  aiExpansion?: {
    titleZh: string;
    titleEn: string;
    description: string;
    secretHook: string;
    reviewNote?: string;
    suggestedAdversary?: {
      nameZh: string;
      nameEn: string;
      maxResistance: number;
      armour?: number;
      difficulty: number;
      stressDie: string;
      tags: string[];
      specialMove: string;
    };
  };
  starred?: boolean;
}

export interface RollLogEntry {
  id: string;
  timestamp: string;
  agentId: string;
  agentName: string;
  type: 'stress' | 'fallout' | 'clear';
  summary: string;
  highlight?: 'danger' | 'warn' | 'safe' | 'gold';
}

export interface LastDiceEvent {
  id: string;
  agentId: string;
  agentName: string;
  kind: 'stress' | 'fallout';
  dieSides: number;
  rolled: number;
  threshold?: number;      // countable stress threshold for fallout roll (triggered if rolled < threshold)
  triggered?: boolean;     // true if rolled < threshold
  resistanceLabel?: string;
  timestamp: string;
}

export interface PrepNoteFile {
  id: string;
  name: string;
  mimeType: string;
  kind: 'text' | 'pdf';
  content: string; // UTF-8 text for 'text', pure base64 for 'pdf'
  sizeBytes: number;
  estimatedTokens: number;
  enabled: boolean;
  updatedAt: string;
}

export interface GeminiSettings {
  apiKey: string;
  model: string;            // Default 'gemini-3.5-flash-lite'
  reviewModel: string;      // Default 'gemini-4-hydrogen'
  temperature: number;      // Default 1.25 (0.0 ~ 2.0)
  topP: number;             // Default 0.95
  maxOutputTokens: number;  // Default 8192
  thinkingLevel: ThinkingLevelOption; // Default 'auto'
  safetyBlockNone: boolean; // Default true (BLOCK_NONE for all 4 standard categories)
  lessLethalFallout: boolean; // Default false (Rulebook p.13 variant: check single resistance only)
  systemInstruction: string;
}

export interface SpireStoreState {
  appVersion?: string;
  agents: Agent[];
  adversaries: Adversary[];
  improvItems: ImprovItem[];
  rollLogs: RollLogEntry[];
  settings: GeminiSettings;
  customPromptHistory: string[];
  textPrepNotes?: PrepNoteFile[];
}
