import React, { useEffect, useMemo, useState } from 'react';
import {
  Dices,
  FileText,
  Flame,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import {
  FALLOUT_CHALLENGE_CHIPS,
  FALLOUT_SCENE_CHIPS,
  LOCAL_FALLOUT_TABLE,
} from '../data/spireData';
import {
  generateCustomFallouts,
  reviewAndImproveFallouts,
} from '../services/geminiService';
import {
  Agent,
  AppliedFallout,
  FalloutCandidate,
  FalloutSeverity,
  GeminiSettings,
  PrepNoteFile,
  ResistanceKey,
} from '../types/spire';
import {
  RESISTANCE_META,
  RESISTANCE_ORDER,
  SEVERITY_META,
  computeDefaultStressClear,
  getAgentFalloutThreshold,
  getAgentTotalCountableStress,
  getSuggestedSeverity,
  getTrackCountableStress,
  rollDie,
} from '../utils/spireRules';

interface FalloutModalProps {
  agent: Agent;
  rolledDieResult?: number | null;
  settings: GeminiSettings;
  prepNotes: PrepNoteFile[];
  promptHistory: string[];
  onOpenSettings: () => void;
  onUpdateTemperature: (temp: number) => void;
  onSavePromptHistory: (phrase: string) => void;
  onApply: (
    agentId: string,
    fallout: AppliedFallout,
    clearPlan: Record<ResistanceKey, number>
  ) => void;
  onClose: () => void;
}

export const FalloutModal: React.FC<FalloutModalProps> = ({
  agent,
  rolledDieResult,
  settings,
  prepNotes,
  promptHistory,
  onOpenSettings,
  onUpdateTemperature,
  onSavePromptHistory,
  onApply,
  onClose,
}) => {
  const totalCountable = getAgentTotalCountableStress(agent);
  const falloutThreshold = getAgentFalloutThreshold(
    agent,
    Boolean(settings.lessLethalFallout)
  );
  const [inModalRoll, setInModalRoll] = useState<number | null>(
    rolledDieResult ?? null
  );

  const [resistance, setResistance] = useState<ResistanceKey | 'bond'>(
    agent.lastTriggeredResistance || 'blood'
  );
  const [severity, setSeverity] = useState<FalloutSeverity>(
    getSuggestedSeverity(falloutThreshold)
  );
  const [selectedChips, setSelectedChips] = useState<string[]>([]);
  const [customPhrase, setCustomPhrase] = useState('');
  const [mode, setMode] = useState<'ai' | 'local'>(
    settings.apiKey ? 'ai' : 'local'
  );

  const [temp, setTemp] = useState<number>(settings.temperature ?? 1.25);

  // AI candidates + Stage 2 Review & Improve
  const [aiCandidates, setAiCandidates] = useState<FalloutCandidate[]>([]);
  const [draftBackup, setDraftBackup] = useState<FalloutCandidate[] | null>(
    null
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewInstruction, setReviewInstruction] = useState('');
  const [reviewModelChoice, setReviewModelChoice] = useState<string>(
    settings.reviewModel || 'gemini-4-hydrogen'
  );
  const [aiError, setAiError] = useState<string | null>(null);

  const enabledNotesCount = useMemo(
    () => prepNotes.filter((n) => n.enabled).length,
    [prepNotes]
  );

  // Local candidates (42 official entries, including dual-resistance & Bond Fallout)
  const localPool = useMemo(() => {
    return LOCAL_FALLOUT_TABLE.filter(
      (f) =>
        f.severity === severity &&
        (f.resistance === resistance || f.secondaryResistance === resistance)
    );
  }, [resistance, severity]);

  const activeList = mode === 'ai' ? aiCandidates : localPool;

  const [selectedId, setSelectedId] = useState<string>(localPool[0]?.id ?? '');
  const [editDraft, setEditDraft] = useState<FalloutCandidate | null>(
    localPool[0] ?? null
  );

  // Clear Plan (3/5/7; Bond Fallout doesn't clear PC resistance stress by default)
  const quota =
    resistance === 'bond' ? 0 : SEVERITY_META[severity].clearAmount;
  const [clearPlan, setClearPlan] = useState<Record<ResistanceKey, number>>(() =>
    computeDefaultStressClear(
      agent,
      resistance === 'bond' ? 'shadow' : resistance,
      quota
    )
  );

  useEffect(() => {
    setClearPlan(
      computeDefaultStressClear(
        agent,
        resistance === 'bond' ? 'shadow' : resistance,
        quota
      )
    );
  }, [agent, resistance, quota]);

  useEffect(() => {
    if (mode === 'local' && localPool.length > 0) {
      setSelectedId(localPool[0].id);
      setEditDraft({ ...localPool[0] });
    }
  }, [mode, localPool]);

  const combinedSituationPhrase = useMemo(() => {
    const parts = [...selectedChips];
    if (customPhrase.trim()) parts.push(customPhrase.trim());
    return parts.join('；');
  }, [selectedChips, customPhrase]);

  const toggleChip = (label: string) => {
    setSelectedChips((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]
    );
  };

  const handleInModalRoll = () => {
    const d10 = rollDie(10);
    setInModalRoll(d10);
  };

  const handleGenerateAi = async () => {
    if (!settings.apiKey.trim()) {
      setAiError('未配置 Gemini API Key，请先配置或切换至「本地标准恶果表」。');
      return;
    }
    setMode('ai');
    setAiLoading(true);
    setAiError(null);
    setDraftBackup(null);
    if (customPhrase.trim()) {
      onSavePromptHistory(customPhrase.trim());
    }
    try {
      const effectiveRes: ResistanceKey =
        resistance === 'bond' ? 'shadow' : resistance;
      const results = await generateCustomFallouts({
        settings,
        prepNotes,
        agent,
        resistance: effectiveRes,
        severity,
        situationPhrase:
          resistance === 'bond'
            ? `【NPC 羁绊（Bond）恶果】${combinedSituationPhrase}`
            : combinedSituationPhrase,
        temperatureOverride: temp,
      });
      setAiCandidates(results);
      if (results[0]) {
        setSelectedId(results[0].id);
        setEditDraft({ ...results[0] });
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : '生成失败');
    } finally {
      setAiLoading(false);
    }
  };

  const handleReviewAndImprove = async (targetModel: string) => {
    if (!settings.apiKey.trim()) {
      setAiError('未配置 Gemini API Key，无法调用审校模型。');
      return;
    }
    if (aiCandidates.length === 0) return;

    setReviewModelChoice(targetModel);
    setReviewLoading(true);
    setAiError(null);
    if (!draftBackup) {
      setDraftBackup(aiCandidates);
    }
    try {
      const effectiveRes: ResistanceKey =
        resistance === 'bond' ? 'shadow' : resistance;
      const improved = await reviewAndImproveFallouts({
        settings,
        reviewModel: targetModel,
        prepNotes,
        agent,
        resistance: effectiveRes,
        severity,
        situationPhrase: combinedSituationPhrase,
        drafts: aiCandidates,
        reviewInstruction,
        temperatureOverride: temp,
      });
      setAiCandidates(improved);
      if (improved[0]) {
        setSelectedId(improved[0].id);
        setEditDraft({ ...improved[0] });
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Review & Improve 失败');
    } finally {
      setReviewLoading(false);
    }
  };

  const handleRestoreDrafts = () => {
    if (!draftBackup) return;
    setAiCandidates(draftBackup);
    if (draftBackup[0]) {
      setSelectedId(draftBackup[0].id);
      setEditDraft({ ...draftBackup[0] });
    }
    setDraftBackup(null);
  };

  const handlePickRandomLocal = () => {
    setMode('local');
    if (localPool.length === 0) return;
    const picked = localPool[Math.floor(Math.random() * localPool.length)];
    setSelectedId(picked.id);
    setEditDraft({ ...picked });
  };

  const handleSelectCandidate = (c: FalloutCandidate) => {
    setSelectedId(c.id);
    setEditDraft({ ...c });
  };

  const totalCleared = RESISTANCE_ORDER.reduce(
    (sum, k) => sum + (clearPlan[k] || 0),
    0
  );

  const handleConfirmApply = () => {
    if (!editDraft) return;
    const applied: AppliedFallout = {
      id: `fl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      resistance,
      severity,
      titleZh: editDraft.titleZh.trim() || '未命名恶果',
      titleEn: editDraft.titleEn.trim() || 'Fallout',
      narrative: editDraft.narrative.trim(),
      mechanicalEffect: editDraft.mechanicalEffect.trim(),
      resolution: editDraft.resolution.trim(),
      createdAt: new Date().toISOString(),
      cleared: false,
      source: mode === 'ai' ? 'ai' : 'local',
    };
    onApply(agent.id, applied, clearPlan);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Header with strict < check */}
        <div className="modal-header">
          <div className="modal-title">
            <h3>
              FALLOUT裁决 ·{' '}
              {inModalRoll !== null
                ? inModalRoll < falloutThreshold
                  ? `d10 掷出 ${inModalRoll} < 计压 ${falloutThreshold}（命中）`
                  : `d10 掷出 ${inModalRoll} ≥ 计压 ${falloutThreshold}（安全）`
                : '恶果触发与派发'}
            </h3>
            <span>
              特工：{agent.name} · {agent.classLabel} ｜ 总计压：{totalCountable}
              {settings.lessLethalFallout
                ? ` ｜ 低致命阈值：${falloutThreshold}`
                : ''}
              {enabledNotesCount > 0
                ? ` ｜ 已挂载 ${enabledNotesCount} 份备团笔记`
                : ''}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn btn-xs btn-brass"
              onClick={handleInModalRoll}
              title="在弹窗内直接投掷 1d10 检定是否严格小于计压"
            >
              <Dices size={13} />
              <span>
                {inModalRoll !== null ? `重掷 d10 (${inModalRoll})` : '现场掷 d10'}
              </span>
            </button>
            <button className="btn btn-ghost btn-xs" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {/* Resistance & Severity Anchors (includes Bond Fallout) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '12px',
            }}
          >
            <div className="field-group">
              <label className="field-label">触发抗性 / 羁绊 (Resistance / Bond)</label>
              <div className="chips-wrap">
                {RESISTANCE_ORDER.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={`chip-btn ${resistance === k ? 'selected' : ''}`}
                    onClick={() => setResistance(k)}
                  >
                    {RESISTANCE_META[k].en} {RESISTANCE_META[k].zh} (
                    {getTrackCountableStress(agent.tracks[k])})
                  </button>
                ))}
                <button
                  type="button"
                  className={`chip-btn ${resistance === 'bond' ? 'selected' : ''}`}
                  onClick={() => setResistance('bond')}
                  title="原书 p.23 独立羁绊恶果表"
                >
                  Bond 羁绊 (p.23)
                </button>
              </div>
            </div>

            <div className="field-group">
              <label className="field-label">严重等级与清压额度 (Severity)</label>
              <div className="chips-wrap">
                {(['minor', 'moderate', 'severe'] as FalloutSeverity[]).map(
                  (sev) => {
                    const m = SEVERITY_META[sev];
                    return (
                      <button
                        key={sev}
                        type="button"
                        className={`chip-btn ${severity === sev ? 'selected' : ''}`}
                        onClick={() => setSeverity(sev)}
                      >
                        {m.en} {m.zh} ({m.rangeText} · 清{m.clearAmount})
                      </button>
                    );
                  }
                )}
              </div>
            </div>
          </div>

          {/* One-line Phrase + Chips */}
          <div
            style={{
              border: '1px solid var(--border-subtle)',
              background: 'rgba(11, 11, 14, 0.55)',
              padding: '10px',
              display: 'flex',
              flexDirection: 'column',
              gap: '9px',
            }}
          >
            <div className="field-group">
              <label className="field-label">
                <span>一句话场景与挑战短语（可直接点下方标签拼装，或手输）</span>
                {combinedSituationPhrase && (
                  <button
                    type="button"
                    className="btn btn-xs btn-ghost"
                    onClick={() => {
                      setSelectedChips([]);
                      setCustomPhrase('');
                    }}
                  >
                    清空短语
                  </button>
                )}
              </label>
              <input
                className="spire-input"
                placeholder="例如：象牙街假面宴会；潜行伪装暴露，日光诅咒暴晒..."
                value={customPhrase}
                onChange={(e) => setCustomPhrase(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleGenerateAi();
                  }
                }}
              />
              {selectedChips.length > 0 && (
                <div style={{ fontSize: 11, color: 'var(--brass)' }}>
                  已选标签拼入：{selectedChips.join('；')}
                </div>
              )}
            </div>

            <div className="chips-group">
              <span className="chips-row-label">尖塔街区 · Districts</span>
              <div className="chips-wrap">
                {FALLOUT_SCENE_CHIPS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`chip-btn ${
                      selectedChips.includes(c.label) ? 'selected' : ''
                    }`}
                    onClick={() => toggleChip(c.label)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="chips-group">
              <span className="chips-row-label">挑战 / 起因 · What Happened</span>
              <div className="chips-wrap">
                {FALLOUT_CHALLENGE_CHIPS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`chip-btn ${
                      selectedChips.includes(c.label) ? 'selected' : ''
                    }`}
                    onClick={() => toggleChip(c.label)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {promptHistory.length > 0 && (
              <div className="chips-group">
                <span className="chips-row-label">最近手输短语</span>
                <div className="chips-wrap">
                  {promptHistory.slice(0, 4).map((h) => (
                    <button
                      key={h}
                      type="button"
                      className="chip-btn"
                      onClick={() => setCustomPhrase(h)}
                    >
                      {h}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Mode, Temperature Slider & Generate Actions */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
                paddingTop: 4,
              }}
            >
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-crimson"
                  onClick={handleGenerateAi}
                  disabled={aiLoading || reviewLoading}
                >
                  <Sparkles size={14} />
                  <span>
                    {aiLoading
                      ? `正在调用 ${settings.model}...`
                      : aiCandidates.length > 0
                      ? `重新生成 (${settings.model})`
                      : `✨ 速生 3 选 1 (${settings.model})`}
                  </span>
                </button>

                <button
                  type="button"
                  className={`btn ${mode === 'local' ? 'btn-brass' : ''}`}
                  onClick={handlePickRandomLocal}
                >
                  <Dices size={14} />
                  <span>🎲 官方 42 条双语表 ({localPool.length})</span>
                </button>

                <div
                  className="temp-inline-control"
                  title="调高温度可获得更有创造力与尖塔野性的表达（默认 1.25）"
                >
                  <span>Temp {temp.toFixed(2)}</span>
                  <input
                    type="range"
                    min={0}
                    max={2}
                    step={0.05}
                    value={temp}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setTemp(v);
                      onUpdateTemperature(v);
                    }}
                    style={{ width: 84, accentColor: 'var(--crimson)' }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {enabledNotesCount > 0 && (
                  <span
                    style={{
                      fontSize: 11,
                      color: '#f3d7a0',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <FileText size={12} />
                    已带入 {enabledNotesCount} 份备团笔记
                  </span>
                )}
                {!settings.apiKey && (
                  <button
                    type="button"
                    className="btn btn-xs"
                    onClick={onOpenSettings}
                  >
                    <KeyRound size={12} />
                    <span>填入 Gemini Key</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {aiError && (
            <div className="notice-error">
              {aiError}{' '}
              {!settings.apiKey && (
                <button
                  type="button"
                  className="btn btn-xs"
                  style={{ marginLeft: 8 }}
                  onClick={onOpenSettings}
                >
                  打开配置
                </button>
              )}
            </div>
          )}

          {/* Stage 2: Review & Improve Panel */}
          {mode === 'ai' && aiCandidates.length > 0 && (
            <div className="review-improve-panel">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    color: '#f3d7a0',
                  }}
                >
                  <Wand2 size={14} />
                  <span>二阶段审校润色（Review & Improve）</span>
                </div>

                {draftBackup && (
                  <button
                    type="button"
                    className="btn btn-xs btn-ghost"
                    onClick={handleRestoreDrafts}
                  >
                    <RotateCcw size={11} />
                    <span>还原至初稿对比</span>
                  </button>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  flexWrap: 'wrap',
                  alignItems: 'center',
                }}
              >
                <input
                  className="spire-input"
                  style={{ flex: 1, minWidth: 200, padding: '6px 9px' }}
                  placeholder="可选修改方向（如：关联备团笔记 NPC、加强日光诅咒威胁、收紧机械惩罚…）"
                  value={reviewInstruction}
                  onChange={(e) => setReviewInstruction(e.target.value)}
                />

                <button
                  type="button"
                  className="btn btn-brass"
                  disabled={reviewLoading || aiLoading}
                  onClick={() => handleReviewAndImprove('gemini-4-hydrogen')}
                >
                  <Sparkles size={13} />
                  <span>
                    {reviewLoading && reviewModelChoice === 'gemini-4-hydrogen'
                      ? 'Gemini 4 Hydrogen 润色中...'
                      : 'Gemini 4 Hydrogen 润色'}
                  </span>
                </button>

                <button
                  type="button"
                  className="btn"
                  disabled={reviewLoading || aiLoading}
                  onClick={() => handleReviewAndImprove('gemini-3.8-flash')}
                >
                  <Sparkles size={13} />
                  <span>
                    {reviewLoading && reviewModelChoice === 'gemini-3.8-flash'
                      ? 'Gemini 3.8 润色中...'
                      : 'Gemini 3.8 Flash 润色'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Candidates Grid */}
          {mode === 'ai' && aiCandidates.length === 0 && !aiLoading && !aiError && (
            <div
              style={{
                padding: '16px',
                border: '1px dashed var(--border-strong)',
                textAlign: 'center',
                fontSize: 12,
                color: 'var(--text-muted)',
              }}
            >
              点击上方 <strong>「✨ 速生 3 选 1 ({settings.model})」</strong>，将结合角色出身与备团笔记生成 3 种风味恶果；生成后可随时调用 <strong>Gemini 4 Hydrogen / 3.8</strong> 深度润色，或点击 <strong>「🎲 官方 42 条双语表」</strong> 离线选用。
            </div>
          )}

          {activeList.length > 0 && (
            <div className="candidates-grid">
              {activeList.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`candidate-card ${
                    selectedId === c.id ? 'selected' : ''
                  }`}
                  onClick={() => handleSelectCandidate(c)}
                >
                  <div className="candidate-style">
                    {c.styleLabel || '恶果选项'}
                  </div>
                  <div className="candidate-title">
                    {c.titleZh} · {c.titleEn}
                  </div>
                  <div className="candidate-desc">{c.narrative}</div>
                  <div className="candidate-mech">{c.mechanicalEffect}</div>
                  {c.reviewNote && (
                    <div className="review-note-badge">✨ {c.reviewNote}</div>
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Editable Preview */}
          {editDraft && (
            <div
              style={{
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-slate)',
                padding: '10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span
                  style={{
                    fontSize: 11,
                    fontFamily: 'var(--font-mono)',
                    color: 'var(--brass)',
                  }}
                >
                  已选恶果微调（可直接修改后再盖章应用）
                </span>
                {mode === 'local' && (
                  <button
                    type="button"
                    className="btn btn-xs btn-ghost"
                    onClick={handlePickRandomLocal}
                  >
                    <RefreshCw size={11} />
                    <span>换一条官方抽卡</span>
                  </button>
                )}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 8,
                }}
              >
                <input
                  className="spire-input"
                  value={editDraft.titleZh}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, titleZh: e.target.value })
                  }
                  placeholder="中文恶果名"
                />
                <input
                  className="spire-input"
                  value={editDraft.titleEn}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, titleEn: e.target.value })
                  }
                  placeholder="English Title"
                />
              </div>
              <textarea
                className="spire-textarea"
                rows={2}
                value={editDraft.narrative}
                onChange={(e) =>
                  setEditDraft({ ...editDraft, narrative: e.target.value })
                }
                placeholder="叙事画面描写..."
              />
              <input
                className="spire-input"
                value={editDraft.mechanicalEffect}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    mechanicalEffect: e.target.value,
                  })
                }
                placeholder="规则惩罚效果..."
              />
              <input
                className="spire-input"
                value={editDraft.resolution}
                onChange={(e) =>
                  setEditDraft({ ...editDraft, resolution: e.target.value })
                }
                placeholder="解除方式 / 恶化条件..."
              />
            </div>
          )}

          {/* 3/5/7 Stress Clearing Distribution */}
          <div className="clear-plan-box">
            <div className="field-label">
              <span>
                {resistance === 'bond'
                  ? '羁绊恶果不扣除 PC 自身抗性压力（可手动微调）'
                  : `恶果清压分配（${SEVERITY_META[severity].en} 应扣 ${quota} 点，当前已分配 ${totalCleared} 点）`}
              </span>
              {resistance !== 'bond' && totalCleared < quota && (
                <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                  剩余未扣点数低于当前计压总量或已全部清零
                </span>
              )}
            </div>

            <div className="clear-plan-grid">
              {RESISTANCE_ORDER.map((k) => {
                const track = agent.tracks[k];
                const ded = clearPlan[k] || 0;
                const afterStress = Math.max(0, track.stress - ded);
                return (
                  <div key={k} className="clear-cell">
                    <span style={{ color: 'var(--brass)' }}>
                      {RESISTANCE_META[k].en} {RESISTANCE_META[k].zh}
                    </span>
                    <div className="clear-cell-nums">
                      总{track.stress} → <strong>{afterStress}</strong>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() =>
                          setClearPlan((prev) => ({
                            ...prev,
                            [k]: Math.max(0, (prev[k] || 0) - 1),
                          }))
                        }
                      >
                        -
                      </button>
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          color: ded > 0 ? '#ff8e9b' : 'var(--text-muted)',
                        }}
                      >
                        -{ded}
                      </span>
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() =>
                          setClearPlan((prev) => ({
                            ...prev,
                            [k]: Math.min(track.stress, (prev[k] || 0) + 1),
                          }))
                        }
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="modal-footer">
          <button type="button" className="btn" onClick={onClose}>
            取消 / 跳过
          </button>
          <button
            type="button"
            className="btn btn-crimson"
            disabled={!editDraft}
            onClick={handleConfirmApply}
          >
            <Flame size={14} />
            <span>盖章应用恶果并清压 (-{totalCleared})</span>
          </button>
        </div>
      </div>
    </div>
  );
};
