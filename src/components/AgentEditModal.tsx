import React, { useState } from 'react';
import { X } from 'lucide-react';
import { CLASS_PRESETS } from '../data/spireData';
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
    initialAgent?.classLabel ?? 'Masked · 假面猎手'
  );
  const [refresh, setRefresh] = useState(
    initialAgent?.refresh ?? CLASS_PRESETS[7].defaultRefresh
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

  const handleClassChange = (nextClassId: string) => {
    setClassId(nextClassId);
    const preset = CLASS_PRESETS.find((c) => c.id === nextClassId);
    if (!preset) return;
    setCustomClassLabel(`${preset.nameEn} · ${preset.nameZh}`);
    if (!isEditing) {
      setRefresh(preset.defaultRefresh);
      setFreeSlots({
        blood: preset.defaultFreeSlots.blood ?? 0,
        mind: preset.defaultFreeSlots.mind ?? 0,
        silver: preset.defaultFreeSlots.silver ?? 0,
        shadow: preset.defaultFreeSlots.shadow ?? 0,
        reputation: preset.defaultFreeSlots.reputation ?? 0,
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || '无名特工 · Nameless Drow';
    if (initialAgent) {
      onSave({
        ...initialAgent,
        name: cleanName,
        classId,
        classLabel: customClassLabel.trim() || 'Custom · 自定义职业',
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
            <span>精简档案会直接注入 Gemini 作为动态恶果的上下文</span>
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
              placeholder="例如：Lyra · 莱拉"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>

          <div className="field-group">
            <label className="field-label">职业模板 (Class Preset)</label>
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
              <span>各项免费抗性槽 (Free Slots / Blood 兼作 Armor)</span>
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
              <span>自由摘要 (羁绊 / 秘密 / 核心特色)</span>
            </label>
            <textarea
              className="spire-textarea"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="写下最重要的羁绊 NPC、随身关键器物或身份秘密。LLM 编造恶果时会直接引用这里的细节。"
            />
          </div>

          <div className="modal-footer" style={{ padding: '12px 0 0', border: 'none', background: 'transparent' }}>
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
