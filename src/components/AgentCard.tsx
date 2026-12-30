import React, { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Dices,
  Edit3,
  Flame,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  Agent,
  LastDiceEvent,
  ResistanceKey,
  StressDieSize,
} from '../types/spire';
import {
  RESISTANCE_META,
  RESISTANCE_ORDER,
  clearBloodArmourStress,
  getAgentFalloutThreshold,
  getAgentTotalCountableStress,
  getRiskLabel,
  getRiskTier,
  getTrackCountableStress,
} from '../utils/spireRules';

interface AgentCardProps {
  agent: Agent;
  lessLethalFallout: boolean;
  needsFalloutCheck: boolean;
  lastFalloutEvent?: LastDiceEvent | null;
  onStressChange: (agentId: string, key: ResistanceKey, nextStress: number) => void;
  onFreeSlotsChange: (agentId: string, key: ResistanceKey, nextFree: number) => void;
  onRollStressDie: (agentId: string, key: ResistanceKey, die: StressDieSize) => void;
  onRollFallout: (agent: Agent) => void;
  onManualFallout: (agent: Agent) => void;
  onEditAgent: (agent: Agent) => void;
  onDeleteAgent: (agentId: string) => void;
  onToggleFalloutCleared: (agentId: string, falloutId: string) => void;
  onRemoveFallout: (agentId: string, falloutId: string) => void;
}

export const AgentCard: React.FC<AgentCardProps> = ({
  agent,
  lessLethalFallout,
  needsFalloutCheck,
  lastFalloutEvent,
  onStressChange,
  onFreeSlotsChange,
  onRollStressDie,
  onRollFallout,
  onManualFallout,
  onEditAgent,
  onDeleteAgent,
  onToggleFalloutCleared,
  onRemoveFallout,
}) => {
  const [expandedFalloutIds, setExpandedFalloutIds] = useState<Record<string, boolean>>({});
  const [showCleared, setShowCleared] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const totalCountable = getAgentTotalCountableStress(agent);
  const falloutThreshold = getAgentFalloutThreshold(agent, lessLethalFallout);
  const riskTier = getRiskTier(totalCountable);
  const riskLabel = getRiskLabel(riskTier);

  const activeFallouts = agent.fallouts.filter((f) => !f.cleared);
  const clearedFallouts = agent.fallouts.filter((f) => f.cleared);

  const toggleExpand = (id: string) => {
    setExpandedFalloutIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <article className={`dossier-card tier-${riskTier}`}>
      {/* Header */}
      <div className="dossier-header">
        <div className="dossier-identity">
          <h3 className="agent-name">{agent.name}</h3>
          <div className="agent-class">{agent.classLabel}</div>
          {agent.durance && (
            <div className="agent-durance">
              Durance: {agent.durance}
            </div>
          )}
          <div className="agent-actions-row">
            <button
              className="btn btn-xs btn-ghost"
              onClick={() => onEditAgent(agent)}
              title="编辑特工密档"
            >
              <Edit3 size={12} />
              <span>编辑密档</span>
            </button>
            {!confirmDelete ? (
              <button
                className="btn btn-xs btn-ghost"
                onClick={() => setConfirmDelete(true)}
                title="移除特工"
              >
                <Trash2 size={12} />
              </button>
            ) : (
              <button
                className="btn btn-xs btn-crimson"
                onClick={() => onDeleteAgent(agent.id)}
                onMouseLeave={() => setConfirmDelete(false)}
              >
                确认删除?
              </button>
            )}
          </div>
        </div>

        <div className="diamond-wrap">
          <div
            className={`diamond-badge tier-${riskTier}`}
            title="总计压值 Total Countable Stress（不含免费槽；d10 < 总计压触发恶果）"
          >
            <div className="diamond-shape" />
            <div className="diamond-content">
              <div className="diamond-value">{totalCountable}</div>
              <div className="diamond-caption">TOTAL</div>
            </div>
          </div>
          <span className={`risk-label tier-${riskTier}`}>
            {riskLabel.zh}
          </span>
        </div>
      </div>

      {/* Refresh & Summary */}
      <div className="dossier-meta">
        {agent.refresh && (
          <div className="meta-line">
            <span className="meta-label">Refresh · 减压</span>
            {agent.refresh}
          </div>
        )}
        {agent.summary && (
          <div className="meta-line">
            <span className="meta-label">Summary · 密档摘要</span>
            {agent.summary}
          </div>
        )}
      </div>

      {/* 5 Resistance Tracks */}
      <div className="tracks-list">
        {RESISTANCE_ORDER.map((key) => {
          const meta = RESISTANCE_META[key];
          const track = agent.tracks[key];
          const countable = getTrackCountableStress(track);
          const totalSlots = Math.max(10, track.freeSlots + 8, track.stress + 1);
          const isLast = agent.lastTriggeredResistance === key;
          const hasAbsorbedArmour =
            key === 'blood' && track.freeSlots > 0 && track.stress > 0;

          return (
            <div
              key={key}
              className={`track-row ${isLast ? 'is-last-triggered' : ''}`}
            >
              <div className="track-top">
                <div className="track-name-group" title={meta.hint}>
                  <span className="track-name-en">{meta.en}</span>
                  <span className="track-name-zh">{meta.zh}</span>
                  {key === 'blood' && track.freeSlots > 0 && (
                    <span
                      style={{
                        fontSize: '10px',
                        color: 'var(--brass)',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      [Armour {track.freeSlots}]
                    </span>
                  )}
                  {hasAbsorbedArmour && (
                    <button
                      type="button"
                      className="btn btn-xs btn-ghost"
                      style={{ padding: '1px 5px', fontSize: 10, color: '#f3d7a0' }}
                      onClick={() =>
                        onStressChange(
                          agent.id,
                          'blood',
                          clearBloodArmourStress(track)
                        )
                      }
                      title="原书 p.25：场景结束时自动清除护甲槽吸收的压力（保留有效计压）"
                    >
                      <ShieldCheck size={10} />
                      <span>清护甲</span>
                    </button>
                  )}
                </div>

                <div className="track-controls">
                  <span className="track-stats">
                    计压 <strong>{countable}</strong>
                    <span style={{ opacity: 0.6 }}> (总{track.stress})</span>
                  </span>

                  <div
                    className="free-adjust"
                    title="免费抗性槽 Free Slots（不计入总压力）"
                  >
                    <span>免</span>
                    <button
                      className="mini-step-btn"
                      onClick={() =>
                        onFreeSlotsChange(agent.id, key, track.freeSlots - 1)
                      }
                      aria-label={`减少 ${meta.en} 免费槽`}
                    >
                      -
                    </button>
                    <span>{track.freeSlots}</span>
                    <button
                      className="mini-step-btn"
                      onClick={() =>
                        onFreeSlotsChange(agent.id, key, track.freeSlots + 1)
                      }
                      aria-label={`增加 ${meta.en} 免费槽`}
                    >
                      +
                    </button>
                  </div>

                  <div className="die-btn-group">
                    {([3, 6, 8] as StressDieSize[]).map((die) => (
                      <button
                        key={die}
                        className="die-btn"
                        onClick={() => onRollStressDie(agent.id, key, die)}
                        title={`对 ${meta.en} 掷 d${die} 加压`}
                      >
                        +d{die}
                      </button>
                    ))}
                    <button
                      className="die-btn"
                      onClick={() =>
                        onStressChange(agent.id, key, track.stress + 1)
                      }
                      title="手动 +1"
                    >
                      +1
                    </button>
                    <button
                      className="die-btn"
                      onClick={() =>
                        onStressChange(agent.id, key, track.stress - 1)
                      }
                      title="手动 -1"
                    >
                      -1
                    </button>
                  </div>
                </div>
              </div>

              <div className="notches-bar">
                {Array.from({ length: totalSlots }).map((_, idx) => {
                  const slotNumber = idx + 1;
                  const isFree = slotNumber <= track.freeSlots;
                  const isFilled = slotNumber <= track.stress;
                  return (
                    <button
                      key={slotNumber}
                      type="button"
                      className={`notch ${isFree ? 'is-free' : 'is-countable'} ${
                        isFilled ? 'is-filled' : ''
                      }`}
                      onClick={() =>
                        onStressChange(
                          agent.id,
                          key,
                          track.stress === slotNumber ? slotNumber - 1 : slotNumber
                        )
                      }
                      title={
                        isFree
                          ? `免费槽 #${slotNumber}（不计入总压）`
                          : `计压槽 #${slotNumber - track.freeSlots}`
                      }
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Prominent Interactive Fallout Check Bar (d10 < threshold) */}
      <div className="fallout-action-bar">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span
            className={`fallout-check-hint ${
              needsFalloutCheck && falloutThreshold >= 2 ? 'needs-check' : ''
            }`}
          >
            {falloutThreshold <= 1
              ? `安全 (计压 ${falloutThreshold} · ≥2 才触发)`
              : needsFalloutCheck
              ? `⚠ 压力变动 · 检定 d10 < ${falloutThreshold}`
              : `恶果命中：d10 < ${falloutThreshold}${
                  lessLethalFallout ? ' [Less Lethal]' : ''
                }`}
          </span>
          {lastFalloutEvent && (
            <span
              style={{
                fontSize: 10,
                fontFamily: 'var(--font-mono)',
                color: lastFalloutEvent.triggered ? '#ff8e9b' : '#8ee0a8',
              }}
            >
              上次系统 d10: {lastFalloutEvent.rolled} (
              {lastFalloutEvent.triggered ? '命中触发' : '安全避过'})
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            className="btn btn-xs"
            onClick={() => onManualFallout(agent)}
            title="跳过掷骰直接挑选或用 AI 编造恶果"
          >
            <Flame size={12} />
            <span>直接派发</span>
          </button>
          <button
            className={`btn ${
              needsFalloutCheck || falloutThreshold >= 2
                ? 'btn-crimson'
                : 'btn-brass'
            }`}
            onClick={() => onRollFallout(agent)}
            disabled={falloutThreshold < 2}
            title={
              falloutThreshold < 2
                ? '原书规则 p.10：d10 必须严格小于计压值（至少 2 点）才会触发恶果'
                : `在系统内掷 1d10，若 < ${falloutThreshold} 立即触发恶果`
            }
          >
            <Dices size={14} />
            <span>投掷恶果骰 (d10)</span>
          </button>
        </div>
      </div>

      {/* Active & Cleared Fallouts */}
      {(activeFallouts.length > 0 || clearedFallouts.length > 0) && (
        <div className="fallout-list">
          {activeFallouts.map((fallout) => {
            const isOpen = expandedFalloutIds[fallout.id] ?? true;
            const resLabel =
              fallout.resistance === 'bond'
                ? 'BOND'
                : RESISTANCE_META[fallout.resistance].short;
            return (
              <div key={fallout.id} className="fallout-seal">
                <div className="fallout-seal-head">
                  <div
                    className="fallout-seal-title"
                    onClick={() => toggleExpand(fallout.id)}
                  >
                    {isOpen ? (
                      <ChevronDown size={13} />
                    ) : (
                      <ChevronRight size={13} />
                    )}
                    <span className="seal-tag">
                      {fallout.severity} · {resLabel}
                    </span>
                    <span>
                      {fallout.titleZh} · {fallout.titleEn}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button
                      className="btn btn-xs btn-ghost"
                      onClick={() =>
                        onToggleFalloutCleared(agent.id, fallout.id)
                      }
                      title="标记为已解除并归档"
                    >
                      <CheckCircle2 size={12} />
                      <span>解除</span>
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="fallout-seal-body">
                    <div>{fallout.narrative}</div>
                    <div className="fallout-mech">
                      <strong>效果：</strong>
                      {fallout.mechanicalEffect}
                    </div>
                    {fallout.resolution && (
                      <div className="fallout-res">
                        <strong>化解：</strong>
                        {fallout.resolution}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {clearedFallouts.length > 0 && (
            <div>
              <button
                className="btn btn-xs btn-ghost"
                onClick={() => setShowCleared((v) => !v)}
              >
                {showCleared ? (
                  <ChevronDown size={12} />
                ) : (
                  <ChevronRight size={12} />
                )}
                <span>已解除的旧恶果归档 ({clearedFallouts.length})</span>
              </button>
              {showCleared && (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    marginTop: '4px',
                  }}
                >
                  {clearedFallouts.map((fallout) => {
                    const resLabel =
                      fallout.resistance === 'bond'
                        ? 'BOND'
                        : RESISTANCE_META[fallout.resistance].short;
                    return (
                      <div key={fallout.id} className="fallout-seal is-cleared">
                        <div className="fallout-seal-head">
                          <div className="fallout-seal-title">
                            <span className="seal-tag">
                              {fallout.severity} · {resLabel}
                            </span>
                            <span>
                              {fallout.titleZh} · {fallout.titleEn}
                            </span>
                          </div>
                          <div style={{ display: 'flex', gap: '4px' }}>
                            <button
                              className="btn btn-xs btn-ghost"
                              onClick={() =>
                                onToggleFalloutCleared(agent.id, fallout.id)
                              }
                              title="恢复为生效状态"
                            >
                              <RotateCcw size={11} />
                            </button>
                            <button
                              className="btn btn-xs btn-ghost"
                              onClick={() =>
                                onRemoveFallout(agent.id, fallout.id)
                              }
                              title="彻底删除记录"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
};
