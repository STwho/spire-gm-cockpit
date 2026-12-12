import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { CLASS_PRESETS, DURANCE_PRESETS } from '../data/spireData';
import { Agent, ResistanceKey } from '../types/spire';
import {
  RESISTANCE_META,
  RESISTANCE_ORDER,
  createEmptyTracks,
} from '../utils/spireRules';

interface AgentEditModalProps {
  initialAgent?: Agent | null;
  onClose: () => void;
  onSave: (agent: Agent) => void;
}

export const AgentEditModal: React.FC<AgentEditModalProps> = ({
  initialAgent,
  onClose,
  onSave,
}) => {
  const isEditing = Boolean(initialAgent);
  const [name, setName] = useState(initialAgent?.name ?? '');
  const [classId, setClassId] = useState(initialAgent?.classId ?? 'masked');
  const [customClassLabel, setCustomClassLabel] = useState(
    initialAgent?.classLabel ?? 'Masked · 假面侍从'
  );
  const [duranceId, setDuranceId] = useState<string>('none');
  const [duranceText, setDuranceText] = useState(initialAgent?.durance ?? '');
  const [refresh, setRefresh] = useState(
    initialAgent?.refresh ??
      CLASS_PRESETS.find((c) => c.id === 'masked')!.defaultRefresh
  );
  const [summary, setSummary] = useState(initialAgent?.summary ?? '');
  const [freeSlots, setFreeSlots] = useState<Record<ResistanceKey, number>>(() => {
    if (initialAgent) {
      return {
        blood: initialAgent.tracks.blood.freeSlots,
        mind: initialAgent.tracks.mind.freeSlots,
        silver: initialAgent.tracks.silver.freeSlots,
        shadow: initialAgent.tracks.shadow.freeSlots,
        reputation: initialAgent.tracks.reputation.freeSlots,
      };
    }
    const preset = CLASS_PRESETS.find((c) => c.id === 'masked')!;
    return {
      blood: preset.defaultFreeSlots.blood ?? 0,
      mind: preset.defaultFreeSlots.mind ?? 0,
      silver: preset.defaultFreeSlots.silver ?? 0,
      shadow: preset.defaultFreeSlots.shadow ?? 0,
      reputation: preset.defaultFreeSlots.reputation ?? 0,
    };
  });

  const selectedClass = useMemo(
    () => CLASS_PRESETS.find((c) => c.id === classId),
    [classId]
  );

  const selectedDurance = useMemo(
    () => DURANCE_PRESETS.find((d) => d.id === duranceId),
    [duranceId]
  );

  const computeSlotsFromClassAndDurance = (
    nextClassId: string,
    nextDuranceId: string
  ): Record<ResistanceKey, number> => {
    const cls = CLASS_PRESETS.find((c) => c.id === nextClassId);
    const dur = DURANCE_PRESETS.find((d) => d.id === nextDuranceId);
    const slots: Record<ResistanceKey, number> = {
      blood: cls?.defaultFreeSlots.blood ?? 0,
      mind: cls?.defaultFreeSlots.mind ?? 0,
      silver: cls?.defaultFreeSlots.silver ?? 0,
      shadow: cls?.defaultFreeSlots.shadow ?? 0,
      reputation: cls?.defaultFreeSlots.reputation ?? 0,
    };
    if (dur?.bonusResistance && dur.bonusSlots > 0) {
      slots[dur.bonusResistance] = Math.min(
        6,
        slots[dur.bonusResistance] + dur.bonusSlots
      );
    }
    return slots;
  };

  const handleClassChange = (nextClassId: string) => {
    setClassId(nextClassId);
    const preset = CLASS_PRESETS.find((c) => c.id === nextClassId);
    if (!preset) return;
    setCustomClassLabel(`${preset.nameEn} · ${preset.nameZh}`);
    if (!isEditing) {
      setRefresh(preset.defaultRefresh);
      setFreeSlots(computeSlotsFromClassAndDurance(nextClassId, duranceId));
    }
  };

  const handleDuranceChange = (nextDuranceId: string) => {
    setDuranceId(nextDuranceId);
    const dur = DURANCE_PRESETS.find((d) => d.id === nextDuranceId);
    if (!dur) return;
    if (dur.id === 'none') {
      setDuranceText('');
    } else {
      setDuranceText(`${dur.nameEn} · ${dur.nameZh} (${dur.grantText})`);
    }
    if (!isEditing) {
      setFreeSlots(computeSlotsFromClassAndDurance(classId, nextDuranceId));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || 'Desaine · 德赛恩';
    if (initialAgent) {
      onSave({
        ...initialAgent,
        name: cleanName,
        classId,
        classLabel: customClassLabel.trim() || 'Custom · 自定义职业',
        durance: duranceText.trim() || undefined,
        refresh: refresh.trim(),
        summary: summary.trim(),
        tracks: {
          blood: { ...initialAgent.tracks.blood, freeSlots: freeSlots.blood },
          mind: { ...initialAgent.tracks.mind, freeSlots: freeSlots.mind },
          silver: { ...initialAgent.tracks.silver, freeSlots: freeSlots.silver },
          shadow: { ...initialAgent.tracks.shadow, freeSlots: freeSlots.shadow },
          reputation: {
            ...initialAgent.tracks.reputation,
            freeSlots: freeSlots.reputation,
          },
        },
      });
    } else {
      const tracks = createEmptyTracks(freeSlots);
      onSave({
        id: `agent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        classId,
        classLabel: customClassLabel.trim() || 'Custom · 自定义职业',
        durance: duranceText.trim() || undefined,
        refresh: refresh.trim(),
        summary: summary.trim(),
        tracks,
        fallouts: [],
      });
    }
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel narrow"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <div className="modal-title">
            <h3>
              {isEditing ? 'EDIT DOSSIER · 编辑特工密档' : 'NEW AGENT · 登记新特工'}
            </h3>
            <span>已同步《Spire 5th Edition》全部 11 大核心职业与 Durance 出身加成</span>
          </div>
          <button className="btn btn-ghost btn-xs" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body">
          <div className="field-group">
            <label className="field-label">特工姓名 / 代号 (Name)</label>
            <input
              className="spire-input"
              placeholder="例如：Lozlyn · 洛兹琳"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>

          <div className="field-group">
            <label className="field-label">职业模板 (11 Core Classes)</label>
            <select
              className="spire-select"
              value={classId}
              onChange={(e) => handleClassChange(e.target.value)}
            >
              {CLASS_PRESETS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameEn} · {c.nameZh} — {c.tagline}
                </option>
              ))}
            </select>
            {selectedClass && (
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-muted)',
                  background: 'rgba(11,11,14,0.55)',
                  padding: '6px 8px',
                  borderLeft: '2px solid var(--brass-dim)',
                  lineHeight: 1.45,
                }}
              >
                {selectedClass.skills.length > 0 && (
                  <div>
                    <strong style={{ color: '#f3d7a0' }}>Skills/Domains：</strong>
                    {selectedClass.skills.join(', ')} |{' '}
                    {selectedClass.domains.join(', ')}
                  </div>
                )}
                <div>{selectedClass.coreAbilitiesSummary}</div>
              </div>
            )}
          </div>

          <div className="field-group">
            <label className="field-label">显示职业名称 (Class Label)</label>
            <input
              className="spire-input"
              value={customClassLabel}
              onChange={(e) => setCustomClassLabel(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label">
              <span>四年役期 / 出身 (Durance, p.30–31)</span>
            </label>
            <select
              className="spire-select"
              value={duranceId}
              onChange={(e) => handleDuranceChange(e.target.value)}
            >
              {DURANCE_PRESETS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nameZh} ({d.nameEn}) — {d.grantText}
                </option>
              ))}
            </select>
            {selectedDurance && selectedDurance.id !== 'none' && (
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {selectedDurance.summary}
              </div>
            )}
            <input
              className="spire-input"
              placeholder="出身描述（如：Occultist · 秘术助手 (+2 Shadow, Occult)）"
              value={duranceText}
              onChange={(e) => setDuranceText(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label className="field-label">
              <span>各项免费抗性槽 (Free Slots / Blood 兼作 Armour)</span>
            </label>
            <div className="clear-plan-grid">
              {RESISTANCE_ORDER.map((k) => (
                <div key={k} className="clear-cell">
                  <span>
                    {RESISTANCE_META[k].en} {RESISTANCE_META[k].zh}
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-xs"
                      onClick={() =>
                        setFreeSlots((prev) => ({
                          ...prev,
                          [k]: Math.max(0, prev[k] - 1),
                        }))
                      }
                    >
                      -
                    </button>
                    <strong style={{ fontFamily: 'var(--font-mono)' }}>
                      {freeSlots[k]}
                    </strong>
                    <button
                      type="button"
                      className="btn btn-xs"
                      onClick={() =>
                        setFreeSlots((prev) => ({
                          ...prev,
                          [k]: Math.min(6, prev[k] + 1),
                        }))
                      }
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label className="field-label">刷新减压条件 (Refresh)</label>
            <input
              className="spire-input"
              value={refresh}
              onChange={(e) => setRefresh(e.target.value)}
              placeholder="完成什么行为后可以刷新减压？"
            />
          </div>

          <div className="field-group">
            <label className="field-label">
              <span>自由摘要 (羁绊 Bonds / 秘密 / 核心装备)</span>
            </label>
            <textarea
              className="spire-textarea"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="写下最重要的羁绊 NPC、随身关键器物或身份秘密。LLM 编造恶果时会直接引用这里的细节。"
            />
          </div>

          <div
            className="modal-footer"
            style={{
              padding: '12px 0 0',
              border: 'none',
              background: 'transparent',
            }}
          >
            <button type="button" className="btn" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn btn-crimson">
              {isEditing ? '保存修改' : '登记入队'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
