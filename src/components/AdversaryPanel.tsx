import React, { useMemo, useState } from 'react';
import { Minus, Plus, Skull, Trash2 } from 'lucide-react';
import { ADVERSARY_PRESETS, SPIRE_CHEAT_SHEET } from '../data/spireData';
import { Adversary } from '../types/spire';

interface AdversaryPanelProps {
  adversaries: Adversary[];
  onAddAdversary: (adv: Omit<Adversary, 'id'>) => void;
  onUpdateResistance: (id: string, nextVal: number) => void;
  onRemoveAdversary: (id: string) => void;
}

export const AdversaryPanel: React.FC<AdversaryPanelProps> = ({
  adversaries,
  onAddAdversary,
  onUpdateResistance,
  onRemoveAdversary,
}) => {
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [nameZh, setNameZh] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [maxRes, setMaxRes] = useState(6);
  const [difficulty, setDifficulty] = useState(1);
  const [stressDie, setStressDie] = useState('d6');
  const [tagsText, setTagsText] = useState('Brutal, Reload');
  const [specialMove, setSpecialMove] = useState('');

  const tagMap = useMemo(() => {
    const map = new Map<string, { nameZh: string; summary: string }>();
    SPIRE_CHEAT_SHEET.filter((i) => i.category === 'tag').forEach((item) => {
      map.set(item.nameEn.toLowerCase(), {
        nameZh: item.nameZh,
        summary: item.summary,
      });
    });
    return map;
  }, []);

  const handleAddPreset = (presetIndex: number) => {
    const p = ADVERSARY_PRESETS[presetIndex];
    if (!p) return;
    onAddAdversary({ ...p });
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameZh.trim() && !nameEn.trim()) return;
    onAddAdversary({
      nameZh: nameZh.trim() || nameEn.trim(),
      nameEn: nameEn.trim() || 'Custom Adversary',
      tier: '自定义 · Custom',
      maxResistance: Math.max(1, maxRes),
      currentResistance: Math.max(1, maxRes),
      difficulty,
      stressDie: stressDie.trim() || 'd6',
      tags: tagsText
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      specialMove: specialMove.trim() || '常规反击或呼喊援兵。',
    });
    setNameZh('');
    setNameEn('');
    setSpecialMove('');
    setShowCustomForm(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Quick Presets */}
      <div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 8,
          }}
        >
          <span className="chips-row-label">
            快速拉取尖塔敌人预设 · 词条悬停查看双语释义
          </span>
          <button
            className="btn btn-xs btn-brass"
            onClick={() => setShowCustomForm((v) => !v)}
          >
            <Plus size={11} />
            <span>{showCustomForm ? '收起新建' : '自定义敌人'}</span>
          </button>
        </div>

        <div className="chips-wrap">
          {ADVERSARY_PRESETS.map((p, idx) => (
            <button
              key={p.nameEn}
              className="chip-btn"
              onClick={() => handleAddPreset(idx)}
              title={`点击加入：抗性 ${p.maxResistance} / 难度 +${p.difficulty} / 反击 ${p.stressDie}`}
            >
              + {p.nameZh} ({p.nameEn})
            </button>
          ))}
        </div>
      </div>

      {/* Custom Adversary Form */}
      {showCustomForm && (
        <form
          onSubmit={handleCreateCustom}
          style={{
            border: '1px solid var(--border-brass)',
            background: 'rgba(11, 11, 14, 0.7)',
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            maxWidth: 620,
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <input
              className="spire-input"
              placeholder="中文名 (如: 教会密探)"
              value={nameZh}
              onChange={(e) => setNameZh(e.target.value)}
            />
            <input
              className="spire-input"
              placeholder="English Name"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
            <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              抗性 Res
              <input
                type="number"
                min={1}
                max={30}
                className="spire-input"
                value={maxRes}
                onChange={(e) => setMaxRes(Number(e.target.value))}
              />
            </label>
            <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              难度 Diff
              <select
                className="spire-select"
                value={difficulty}
                onChange={(e) => setDifficulty(Number(e.target.value))}
              >
                <option value={0}>0 (标准)</option>
                <option value={1}>+1 (困难)</option>
                <option value={2}>+2 (极难)</option>
              </select>
            </label>
            <label style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              反击压力骰
              <input
                className="spire-input"
                value={stressDie}
                onChange={(e) => setStressDie(e.target.value)}
              />
            </label>
          </div>
          <input
            className="spire-input"
            placeholder="词条 Tags (逗号分隔，如: Piercing, Brutal)"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
          />
          <input
            className="spire-input"
            placeholder="特殊动作 / 威胁描述"
            value={specialMove}
            onChange={(e) => setSpecialMove(e.target.value)}
          />
          <button type="submit" className="btn btn-crimson btn-xs">
            加入冲突面板
          </button>
        </form>
      )}

      {/* Active Adversary Cards Grid */}
      {adversaries.length === 0 ? (
        <div
          style={{
            padding: 24,
            textAlign: 'center',
            fontSize: 12,
            color: 'var(--text-muted)',
            border: '1px dashed var(--border-subtle)',
          }}
        >
          当前无在场敌人。点击上方预设标签快速部署，或从「即兴生成」直接转入。
        </div>
      ) : (
        <div className="workbench-grid">
          {adversaries.map((adv) => {
            const defeated = adv.currentResistance <= 0;
            return (
              <div
                key={adv.id}
                className={`adv-card ${defeated ? 'is-defeated' : ''}`}
              >
                <div className="adv-header">
                  <div>
                    <div className="adv-title">
                      {defeated && (
                        <Skull
                          size={13}
                          style={{
                            marginRight: 5,
                            color: 'var(--crimson-bright)',
                            verticalAlign: 'middle',
                          }}
                        />
                      )}
                      {adv.nameZh} · {adv.nameEn}
                    </div>
                    <div className="adv-sub">{adv.tier}</div>
                  </div>
                  <button
                    className="btn btn-xs btn-ghost"
                    onClick={() => onRemoveAdversary(adv.id)}
                    title="移除此敌人卡片"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>

                {/* Resistance Bar + Controls */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div className="adv-stats">
                    <span className="stat-chip">
                      抗性{' '}
                      <strong style={{ color: 'var(--crimson-bright)' }}>
                        {adv.currentResistance}
                      </strong>
                      /{adv.maxResistance}
                    </span>
                    <span className="stat-chip">
                      Diff {adv.difficulty > 0 ? `+${adv.difficulty}` : '0'}
                    </span>
                    <span className="stat-chip">反击 {adv.stressDie}</span>
                  </div>

                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      className="btn btn-xs"
                      onClick={() =>
                        onUpdateResistance(adv.id, adv.currentResistance - 1)
                      }
                      title="扣减 1 点抗性"
                    >
                      <Minus size={11} />
                      <span>1</span>
                    </button>
                    <button
                      className="btn btn-xs btn-crimson"
                      onClick={() =>
                        onUpdateResistance(adv.id, adv.currentResistance - 3)
                      }
                      title="扣减 3 点抗性"
                    >
                      -3
                    </button>
                    <button
                      className="btn btn-xs"
                      onClick={() =>
                        onUpdateResistance(adv.id, adv.currentResistance + 1)
                      }
                      title="恢复 1 点抗性"
                    >
                      <Plus size={11} />
                    </button>
                  </div>
                </div>

                {/* Visual Notches for Adversary */}
                <div className="notches-bar">
                  {Array.from({ length: adv.maxResistance }).map((_, idx) => {
                    const slot = idx + 1;
                    const active = slot <= adv.currentResistance;
                    return (
                      <button
                        key={slot}
                        type="button"
                        className={`notch is-countable ${active ? 'is-filled' : ''}`}
                        onClick={() =>
                          onUpdateResistance(
                            adv.id,
                            adv.currentResistance === slot ? slot - 1 : slot
                          )
                        }
                        title={`设为剩余抗性 ${slot}`}
                      />
                    );
                  })}
                </div>

                {/* Tags with hover explanation */}
                {adv.tags.length > 0 && (
                  <div className="tag-row">
                    {adv.tags.map((tag) => {
                      const info = tagMap.get(tag.toLowerCase());
                      return (
                        <span key={tag} className="tag-pill-hover">
                          {tag}
                          {info ? ` · ${info.nameZh}` : ''}
                          <span className="tag-tooltip">
                            <strong>
                              {tag}
                              {info ? ` (${info.nameZh})` : ''}
                            </strong>
                            <br />
                            {info
                              ? info.summary
                              : '按 Ctrl+K 打开词条库查看详细规则。'}
                          </span>
                        </span>
                      );
                    })}
                  </div>
                )}

                <div
                  style={{
                    fontSize: 11,
                    lineHeight: 1.45,
                    color: 'var(--text-muted)',
                    borderTop: '1px dashed var(--border-subtle)',
                    paddingTop: 5,
                  }}
                >
                  {adv.specialMove}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
