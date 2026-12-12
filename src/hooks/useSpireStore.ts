import { useCallback, useEffect, useState } from 'react';
import { ADVERSARY_TEMPLATES, INITIAL_AGENTS } from '../data/spireData';
import {
  DEFAULT_GENERATE_MODEL,
  DEFAULT_REVIEW_MODEL,
  DEFAULT_SPIRE_SYSTEM_INSTRUCTION,
} from '../services/geminiService';
import {
  Adversary,
  Agent,
  AppliedFallout,
  GeminiSettings,
  ImprovItem,
  PrepNoteFile,
  ResistanceKey,
  RollLogEntry,
  SpireStoreState,
} from '../types/spire';
import {
  deletePrepNote,
  getAllPrepNotes,
  savePrepNote,
} from '../utils/notesDb';
import { APP_VERSION } from '../version';

const STORAGE_KEY = 'spire_gm_cockpit_v1';

export function createDefaultSettings(): GeminiSettings {
  return {
    apiKey: '',
    model: DEFAULT_GENERATE_MODEL,
    reviewModel: DEFAULT_REVIEW_MODEL,
    temperature: 1.25,
    topP: 0.95,
    maxOutputTokens: 8192,
    thinkingLevel: 'auto',
    safetyBlockNone: true,
    lessLethalFallout: false,
    systemInstruction: DEFAULT_SPIRE_SYSTEM_INSTRUCTION,
  };
}

function migrateModelId(modelId: string | undefined): string {
  if (!modelId) return DEFAULT_GENERATE_MODEL;
  const trimmed = modelId.trim();
  // Auto-migrate deprecated 2.5 / 2.0 models
  if (
    trimmed.includes('2.5') ||
    trimmed.includes('2.0') ||
    trimmed.includes('1.5')
  ) {
    return DEFAULT_GENERATE_MODEL;
  }
  return trimmed || DEFAULT_GENERATE_MODEL;
}

function mergeSettings(raw?: Partial<GeminiSettings>): GeminiSettings {
  const defaults = createDefaultSettings();
  return {
    apiKey: raw?.apiKey ?? defaults.apiKey,
    model: migrateModelId(raw?.model),
    reviewModel: raw?.reviewModel?.trim() || defaults.reviewModel,
    temperature:
      typeof raw?.temperature === 'number'
        ? Math.max(0, Math.min(2, raw.temperature))
        : defaults.temperature,
    topP:
      typeof raw?.topP === 'number'
        ? Math.max(0.1, Math.min(1, raw.topP))
        : defaults.topP,
    maxOutputTokens:
      typeof raw?.maxOutputTokens === 'number' && raw.maxOutputTokens >= 256
        ? raw.maxOutputTokens
        : defaults.maxOutputTokens,
    thinkingLevel: raw?.thinkingLevel || defaults.thinkingLevel,
    safetyBlockNone:
      typeof raw?.safetyBlockNone === 'boolean'
        ? raw.safetyBlockNone
        : defaults.safetyBlockNone,
    lessLethalFallout:
      typeof raw?.lessLethalFallout === 'boolean'
        ? raw.lessLethalFallout
        : defaults.lessLethalFallout,
    systemInstruction:
      raw?.systemInstruction?.trim() || defaults.systemInstruction,
  };
}

function buildInitialAdversary(): Adversary {
  const tpl =
    ADVERSARY_TEMPLATES.find((t) => t.id === 'tpl-city-guard') ||
    ADVERSARY_TEMPLATES[0];
  return {
    id: 'adv-init-guard',
    templateId: tpl.id,
    characterName: tpl.sampleNames[0],
    nameZh: tpl.nameZh,
    nameEn: tpl.nameEn,
    domain: tpl.domain,
    tier: tpl.tier,
    maxResistance: tpl.resistance,
    currentResistance: tpl.resistance,
    armour: tpl.armour,
    currentArmour: tpl.armour,
    difficulty: tpl.difficulty,
    difficultyNote: tpl.difficultyNote,
    stressDie: tpl.stressDie,
    weaponsText: tpl.weaponsText,
    descriptor: tpl.descriptors[0],
    tags: [...tpl.tags],
    specialMove: tpl.specialMove,
  };
}

function normalizeAdversary(raw: Partial<Adversary>): Adversary {
  const maxRes = Math.max(1, raw.maxResistance ?? 5);
  const armour = Math.max(0, raw.armour ?? 0);
  return {
    id: raw.id || `adv-${Date.now()}`,
    templateId: raw.templateId,
    characterName: raw.characterName,
    nameZh: raw.nameZh || '未知敌人',
    nameEn: raw.nameEn || 'Adversary',
    domain: raw.domain,
    tier: raw.tier || 'Standard',
    maxResistance: maxRes,
    currentResistance: Math.max(0, Math.min(maxRes, raw.currentResistance ?? maxRes)),
    armour,
    currentArmour: Math.max(0, Math.min(armour, raw.currentArmour ?? armour)),
    difficulty: raw.difficulty ?? 0,
    difficultyNote: raw.difficultyNote,
    stressDie: raw.stressDie || 'D6',
    weaponsText: raw.weaponsText,
    descriptor: raw.descriptor,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    specialMove: raw.specialMove || '',
    notes: raw.notes,
  };
}

function createInitialState(): SpireStoreState {
  return {
    appVersion: APP_VERSION,
    agents: INITIAL_AGENTS,
    adversaries: [buildInitialAdversary()],
    improvItems: [],
    rollLogs: [],
    settings: createDefaultSettings(),
    customPromptHistory: [],
  };
}

function loadState(): SpireStoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<SpireStoreState>;
    const fallback = createInitialState();
    return {
      appVersion: APP_VERSION,
      agents: Array.isArray(parsed.agents) ? parsed.agents : fallback.agents,
      adversaries: Array.isArray(parsed.adversaries)
        ? parsed.adversaries.map(normalizeAdversary)
        : fallback.adversaries,
      improvItems: Array.isArray(parsed.improvItems) ? parsed.improvItems : [],
      rollLogs: Array.isArray(parsed.rollLogs)
        ? parsed.rollLogs.slice(0, 30)
        : [],
      settings: mergeSettings(parsed.settings),
      customPromptHistory: Array.isArray(parsed.customPromptHistory)
        ? parsed.customPromptHistory.slice(0, 12)
        : [],
    };
  } catch {
    return createInitialState();
  }
}

export function useSpireStore() {
  const [state, setState] = useState<SpireStoreState>(loadState);
  const [prepNotes, setPrepNotes] = useState<PrepNoteFile[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    getAllPrepNotes()
      .then((list) => setPrepNotes(list))
      .catch(() => setPrepNotes([]));
  }, []);

  const addLog = useCallback(
    (entry: Omit<RollLogEntry, 'id' | 'timestamp'>) => {
      const full: RollLogEntry = {
        ...entry,
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toLocaleTimeString('zh-CN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      };
      setState((prev) => ({
        ...prev,
        rollLogs: [full, ...prev.rollLogs].slice(0, 30),
      }));
      return full;
    },
    []
  );

  const upsertAgent = useCallback((agent: Agent) => {
    setState((prev) => {
      const exists = prev.agents.some((a) => a.id === agent.id);
      return {
        ...prev,
        agents: exists
          ? prev.agents.map((a) => (a.id === agent.id ? agent : a))
          : [...prev.agents, agent],
      };
    });
  }, []);

  const deleteAgent = useCallback((agentId: string) => {
    setState((prev) => ({
      ...prev,
      agents: prev.agents.filter((a) => a.id !== agentId),
    }));
  }, []);

  const updateTrackStress = useCallback(
    (agentId: string, key: ResistanceKey, nextStress: number) => {
      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((a) => {
          if (a.id !== agentId) return a;
          const clamped = Math.max(0, Math.min(16, nextStress));
          const increased = clamped > a.tracks[key].stress;
          return {
            ...a,
            lastTriggeredResistance: increased ? key : a.lastTriggeredResistance,
            tracks: {
              ...a.tracks,
              [key]: {
                ...a.tracks[key],
                stress: clamped,
              },
            },
          };
        }),
      }));
    },
    []
  );

  const updateTrackFreeSlots = useCallback(
    (agentId: string, key: ResistanceKey, nextFree: number) => {
      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((a) => {
          if (a.id !== agentId) return a;
          const clamped = Math.max(0, Math.min(6, nextFree));
          return {
            ...a,
            tracks: {
              ...a.tracks,
              [key]: {
                ...a.tracks[key],
                freeSlots: clamped,
              },
            },
          };
        }),
      }));
    },
    []
  );

  const applyFalloutAndClear = useCallback(
    (
      agentId: string,
      fallout: AppliedFallout,
      clearPlan: Record<ResistanceKey, number>
    ) => {
      setState((prev) => ({
        ...prev,
        agents: prev.agents.map((a) => {
          if (a.id !== agentId) return a;
          const nextTracks = { ...a.tracks };
          (Object.keys(clearPlan) as ResistanceKey[]).forEach((k) => {
            const delta = clearPlan[k] || 0;
            if (delta > 0) {
              nextTracks[k] = {
                ...nextTracks[k],
                stress: Math.max(0, nextTracks[k].stress - delta),
              };
            }
          });
          return {
            ...a,
            tracks: nextTracks,
            fallouts: [fallout, ...a.fallouts],
          };
        }),
      }));
    },
    []
  );

  const toggleFalloutCleared = useCallback((agentId: string, falloutId: string) => {
    setState((prev) => ({
      ...prev,
      agents: prev.agents.map((a) => {
        if (a.id !== agentId) return a;
        return {
          ...a,
          fallouts: a.fallouts.map((f) =>
            f.id === falloutId ? { ...f, cleared: !f.cleared } : f
          ),
        };
      }),
    }));
  }, []);

  const removeFallout = useCallback((agentId: string, falloutId: string) => {
    setState((prev) => ({
      ...prev,
      agents: prev.agents.map((a) => {
        if (a.id !== agentId) return a;
        return {
          ...a,
          fallouts: a.fallouts.filter((f) => f.id !== falloutId),
        };
      }),
    }));
  }, []);

  const addPromptHistory = useCallback((phrase: string) => {
    const clean = phrase.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      customPromptHistory: [
        clean,
        ...prev.customPromptHistory.filter((p) => p !== clean),
      ].slice(0, 8),
    }));
  }, []);

  // Adversaries
  const addAdversary = useCallback((adv: Omit<Adversary, 'id'>) => {
    const item: Adversary = {
      ...adv,
      id: `adv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setState((prev) => ({
      ...prev,
      adversaries: [item, ...prev.adversaries],
    }));
  }, []);

  const updateAdversary = useCallback(
    (id: string, patch: Partial<Adversary>) => {
      setState((prev) => ({
        ...prev,
        adversaries: prev.adversaries.map((adv) =>
          adv.id === id ? { ...adv, ...patch } : adv
        ),
      }));
    },
    []
  );

  const updateAdversaryResistance = useCallback((id: string, nextVal: number) => {
    setState((prev) => ({
      ...prev,
      adversaries: prev.adversaries.map((adv) =>
        adv.id === id
          ? {
              ...adv,
              currentResistance: Math.max(0, Math.min(adv.maxResistance, nextVal)),
            }
          : adv
      ),
    }));
  }, []);

  const removeAdversary = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      adversaries: prev.adversaries.filter((adv) => adv.id !== id),
    }));
  }, []);

  const clearAllAdversaries = useCallback(() => {
    setState((prev) => ({
      ...prev,
      adversaries: [],
    }));
  }, []);

  // Improv
  const prependImprov = useCallback((item: ImprovItem) => {
    setState((prev) => ({
      ...prev,
      improvItems: [item, ...prev.improvItems].slice(0, 20),
    }));
  }, []);

  const updateImprov = useCallback((updated: ImprovItem) => {
    setState((prev) => ({
      ...prev,
      improvItems: prev.improvItems.map((it) =>
        it.id === updated.id ? updated : it
      ),
    }));
  }, []);

  const removeImprov = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      improvItems: prev.improvItems.filter((it) => it.id !== id),
    }));
  }, []);

  const clearAllImprovs = useCallback(() => {
    setState((prev) => ({
      ...prev,
      improvItems: [],
    }));
  }, []);

  // Prep Notes (IndexedDB)
  const upsertPrepNote = useCallback(async (note: PrepNoteFile) => {
    await savePrepNote(note);
    setPrepNotes((prev) => {
      const exists = prev.some((n) => n.id === note.id);
      const next = exists
        ? prev.map((n) => (n.id === note.id ? note : n))
        : [note, ...prev];
      return [...next].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
  }, []);

  const removePrepNote = useCallback(async (id: string) => {
    await deletePrepNote(id);
    setPrepNotes((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const updateSettings = useCallback((settings: GeminiSettings) => {
    setState((prev) => ({
      ...prev,
      settings: mergeSettings(settings),
    }));
  }, []);

  const exportBackupJson = useCallback(() => {
    const textPrepNotes = prepNotes.filter((n) => n.kind === 'text');
    const safePayload: SpireStoreState = {
      ...state,
      appVersion: APP_VERSION,
      settings: {
        ...state.settings,
        apiKey: '',
      },
      textPrepNotes,
    };
    return JSON.stringify(safePayload, null, 2);
  }, [state, prepNotes]);

  const importBackupJson = useCallback(async (jsonText: string) => {
    const parsed = JSON.parse(jsonText) as Partial<SpireStoreState>;
    if (!Array.isArray(parsed.agents)) {
      throw new Error('存档格式无效：缺少 agents 字段');
    }
    setState((prev) => ({
      appVersion: APP_VERSION,
      agents: parsed.agents!,
      adversaries: Array.isArray(parsed.adversaries)
        ? parsed.adversaries
        : prev.adversaries,
      improvItems: Array.isArray(parsed.improvItems)
        ? parsed.improvItems
        : prev.improvItems,
      rollLogs: Array.isArray(parsed.rollLogs) ? parsed.rollLogs : [],
      settings: mergeSettings({
        ...parsed.settings,
        apiKey: prev.settings.apiKey, // preserve current local API key
      }),
      customPromptHistory: Array.isArray(parsed.customPromptHistory)
        ? parsed.customPromptHistory
        : prev.customPromptHistory,
    }));

    if (Array.isArray(parsed.textPrepNotes) && parsed.textPrepNotes.length > 0) {
      const validNotes = parsed.textPrepNotes.filter(
        (n): n is PrepNoteFile =>
          Boolean(n && n.id && n.name && n.kind === 'text' && typeof n.content === 'string')
      );
      for (const note of validNotes) {
        await savePrepNote(note);
      }
      const latest = await getAllPrepNotes();
      setPrepNotes(latest);
      return validNotes.length;
    }
    return 0;
  }, []);

  const resetDemoData = useCallback(() => {
    setState((prev) => ({
      ...createInitialState(),
      settings: prev.settings,
    }));
  }, []);

  return {
    state,
    prepNotes,
    addLog,
    upsertAgent,
    deleteAgent,
    updateTrackStress,
    updateTrackFreeSlots,
    applyFalloutAndClear,
    toggleFalloutCleared,
    removeFallout,
    addPromptHistory,
    addAdversary,
    updateAdversary,
    updateAdversaryResistance,
    removeAdversary,
    clearAllAdversaries,
    prependImprov,
    updateImprov,
    removeImprov,
    clearAllImprovs,
    upsertPrepNote,
    removePrepNote,
    updateSettings,
    exportBackupJson,
    importBackupJson,
    resetDemoData,
  };
}
