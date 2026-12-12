import React, { useState } from 'react';
import {
  Check,
  Dices,
  Edit3,
  RefreshCw,
  Sparkles,
  Swords,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { IMPROV_TABLES, rollSpireName } from '../data/spireData';
import {
  expandImprovSeed,
  reviewAndImproveImprov,
} from '../services/geminiService';
import {
  Adversary,
  GeminiSettings,
  ImprovItem,
  ImprovKind,
  PrepNoteFile,
} from '../types/spire';

interface ImprovPanelProps {
  items: ImprovItem[];
  settings: GeminiSettings;
  prepNotes: PrepNoteFile[];
  onPrependItem: (item: ImprovItem) => void;
  onUpdateItem: (item: ImprovItem) => void;
  onRemoveItem: (id: string) => void;
  onClearAllImprovs: () => void;
  onSendToAdversaries: (adv: Omit<Adversary, 'id'>) => void;
  onOpenSettings: () => void;
}

interface ImprovDraft {
  generatedName: string;
  titleZh: string;
  titleEn: string;
  seeds: { label: string; value: string }[];
  aiTitleZh: string;
  aiTitleEn: string;
  aiDescription: string;
  aiSecretHook: string;
}

export const ImprovPanel: React.FC<ImprovPanelProps> = ({
  items,
  settings,
  prepNotes,
  onPrependItem,
  onUpdateItem,
  onRemoveItem,
  onClearAllImprovs,
  onSendToAdversaries,
  onOpenSettings,
}) => {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<ImprovDraft | null>(null);

  const rollSeed = (kind: ImprovKind) => {
    const table = IMPROV_TABLES[kind];
    const generatedName = rollSpireName(kind);
    const seeds = table.columns.map((col) => ({
      label: col.label,
      value: col.options[Math.floor(Math.random() * col.options.length)],
    }));

    const item: ImprovItem = {
      id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      generatedName,
      titleZh: table.labelZh,
      titleEn: table.labelEn,
      seeds,
      blurb: seeds.map((s) => s.value).join(' · '),
    };
    onPrependItem(item);
  };

  const handleRerollName = (item: ImprovItem) => {
    const nextName = rollSpireName(item.kind);
    if (!nextName) return;
    onUpdateItem({
      ...item,
      generatedName: nextName,
    });
  };

  const startEditingItem = (item: ImprovItem) => {
    setEditingId(item.id);
    setEditDraft({
      generatedName: item.generatedName ?? '',
      titleZh: item.titleZh,
      titleEn: item.titleEn,
      seeds: item.seeds.map((s) => ({ ...s })),
      aiTitleZh: item.aiExpansion?.titleZh ?? '',
      aiTitleEn: item.aiExpansion?.titleEn ?? '',
      aiDescription: item.aiExpansion?.description ?? '',
      aiSecretHook: item.aiExpansion?.secretHook ?? '',
    });
  };

  const handleSaveEdit = (e: React.FormEvent, item: ImprovItem) => {
    e.preventDefault();
    if (!editDraft) return;
    const nextSeeds = editDraft.seeds.map((s) => ({
      label: s.label,
      value: s.value,
    }));
    const updated: ImprovItem = {
      ...item,
      generatedName: editDraft.generatedName.trim() || undefined,
      titleZh: editDraft.titleZh.trim() || item.titleZh,
      titleEn: editDraft.titleEn.trim() || item.titleEn,
      seeds: nextSeeds,
      blurb: nextSeeds.map((s) => s.value).join(' · '),
      aiExpansion: item.aiExpansion
        ? {
            ...item.aiExpansion,
            titleZh: editDraft.aiTitleZh.trim() || item.aiExpansion.titleZh,
            titleEn: editDraft.aiTitleEn.trim() || item.aiExpansion.titleEn,
            description: editDraft.aiDescription.trim(),
            secretHook: editDraft.aiSecretHook.trim(),
          }
        : undefined,
    };
    onUpdateItem(updated);
    setEditingId(null);
    setEditDraft(null);
  };

  const handleExpandAi = async (item: ImprovItem) => {
    if (!settings.apiKey.trim()) {
      setErrorMsg('请先配置 Gemini API Key 再使用 AI 扩写。');
      return;
    }
    setErrorMsg(null);
    setLoadingId(item.id);
    try {
      const enrichedItem = item.generatedName
        ? {
            ...item,
            seeds: [
              { label: '人物姓名 Name', value: item.generatedName },
              ...item.seeds,
            ],
          }
        : item;
      const expansion = await expandImprovSeed(settings, prepNotes, enrichedItem);
      onUpdateItem({
        ...item,
        aiExpansion: expansion,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '扩写失败');
    } finally {
      setLoadingId(null);
    }
  };

  const handleReviewImprov = async (item: ImprovItem, modelId: string) => {
    if (!settings.apiKey.trim()) {
      setErrorMsg('请先配置 Gemini API Key。');
      return;
    }
    setErrorMsg(null);
    setReviewingId(item.id);
    try {
      const improved = await reviewAndImproveImprov(
        settings,
        modelId,
        prepNotes,
        item
      );
      onUpdateItem({
        ...item,
        aiExpansion: improved,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '审校润色失败');
    } finally {
      setReviewingId(null);
    }
  };

  const handleConvertToAdversary = (item: ImprovItem) => {
    if (item.aiExpansion?.suggestedAdversary) {
      const s = item.aiExpansion.suggestedAdversary;
      const armourVal = Math.max(0, s.armour ?? 0);
      onSendToAdversaries({
        characterName: item.generatedName,
        nameZh: s.nameZh,
        nameEn: s.nameEn,
        tier: `即兴转入 · ${item.titleZh}`,
        maxResistance: Math.max(2, s.maxResistance || 6),
        currentResistance: Math.max(2, s.maxResistance || 6),
        armour: armourVal,
        currentArmour: armourVal,
        difficulty: Math.max(0, Math.min(2, s.difficulty ?? 1)),
        stressDie: s.stressDie || 'D6',
        tags: s.tags?.length ? s.tags : ['Concealable'],
        specialMove: s.specialMove,
      });
      return;
    }

    const isAelfir = item.kind === 'aelfir';
    const isGutterkin = item.kind === 'gutterkin';
    onSendToAdversaries({
      characterName: item.generatedName,
      nameZh: isAelfir
        ? '即兴高等精灵权贵'
        : isGutterkin
        ? '阴沟遗民'
        : '即兴街头人物',
      nameEn: isAelfir
        ? 'Improvised Aelfir'
        : isGutterkin
        ? 'Gutterkin'
        : 'Improvised Drow Contact',
      tier: `即兴种子 · ${item.titleZh}`,
      maxResistance: isAelfir ? 7 : isGutterkin ? 3 : 5,
      currentResistance: isAelfir ? 7 : isGutterkin ? 3 : 5,
      armour: isAelfir ? 2 : 0,
      currentArmour: isAelfir ? 2 : 0,
      difficulty: isAelfir ? 1 : 0,
      stressDie: isAelfir ? 'D6' : 'D3',
      tags: isAelfir
        ? ['Piercing', 'Surprising']
        : isGutterkin
        ? ['Unreliable']
        : ['Concealable'],
      specialMove: item.seeds.map((s) => `${s.label}: ${s.value}`).join('；'),
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <div className="chips-row-label" style={{ marginBottom: 6 }}>
          5th Edition 原书随机表（Appendix 1 / Appendix 6）· 生成后均可「编辑」与「删除」
        </div>
        <div className="chips-wrap">
          {(Object.keys(IMPROV_TABLES) as ImprovKind[]).map((kind) => {
            const t = IMPROV_TABLES[kind];
            return (
              <button
                key={kind}
                className="btn btn-brass"
                onClick={() => rollSeed(kind)}
              >
                <Dices size={13} />
                <span>
                  {t.labelZh} · {t.labelEn}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="notice-error">
          {errorMsg}{' '}
          <button
            className="btn btn-xs"
            style={{ marginLeft: 6 }}
            onClick={onOpenSettings}
          >
            打开设置
          </button>
        </div>
      )}

      {/* Header with Clear All */}
      {items.length > 0 && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span className="chips-row-label">已生成条目 ({items.length})</span>
          {!confirmClearAll ? (
            <button
              type="button"
              className="btn btn-xs btn-ghost"
              onClick={() => setConfirmClearAll(true)}
            >
              <Trash2 size={12} />
              <span>清空即兴记录</span>
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-xs"
                onClick={() => setConfirmClearAll(false)}
              >
                取消
              </button>
              <button
                type="button"
                className="btn btn-xs btn-crimson"
                onClick={() => {
                  onClearAllImprovs();
                  setConfirmClearAll(false);
                }}
              >
                确认清空 ({items.length})
              </button>
            </div>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <div
          style={{
            padding: 24,
            textAlign: 'center',
            fontSize: 12,
            color: 'var(--text-muted)',
            border: '1px dashed var(--border-subtle)',
          }}
        >
          点击上方按钮，立刻抽取带真实尖塔姓名的高精灵贵族、暗精灵人物、阴沟遗民、酒馆今夜事件、维米西安异象或 Appendix 6 双层阴谋派系网！
        </div>
      ) : (
        <div className="workbench-grid">
          {items.map((item) => {
            const isLoading = loadingId === item.id;
            const isReviewing = reviewingId === item.id;
            const isNamedNpc =
              item.kind === 'aelfir' ||
              item.kind === 'drow' ||
              item.kind === 'gutterkin';
            const isEditing = editingId === item.id && editDraft !== null;

            return (
              <div key={item.id} className="improv-card">
                {isEditing ? (
                  <form
                    onSubmit={(e) => handleSaveEdit(e, item)}
                    style={{ display: 'flex', flexDirection: 'column', gap: 7 }}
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
                        编辑即兴生成卡片
                      </span>
                      <button
                        type="button"
                        className="btn btn-xs btn-ghost"
                        onClick={() => {
                          setEditingId(null);
                          setEditDraft(null);
                        }}
                      >
                        <X size={13} />
                      </button>
                    </div>

                    <input
                      className="spire-input"
                      placeholder="人物/地点名称 (可留空)"
                      value={editDraft.generatedName}
                      onChange={(e) =>
                        setEditDraft({
                          ...editDraft,
                          generatedName: e.target.value,
                        })
                      }
                    />

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                      <input
                        className="spire-input"
                        placeholder="中文类型名"
                        value={editDraft.titleZh}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, titleZh: e.target.value })
                        }
                      />
                      <input
                        className="spire-input"
                        placeholder="English Type"
                        value={editDraft.titleEn}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, titleEn: e.target.value })
                        }
                      />
                    </div>

                    {editDraft.seeds.map((s, idx) => (
                      <div key={s.label} className="field-group">
                        <span style={{ fontSize: 10, color: 'var(--brass)' }}>
                          {s.label}
                        </span>
                        <input
                          className="spire-input"
                          value={s.value}
                          onChange={(e) => {
                            const nextSeeds = [...editDraft.seeds];
                            nextSeeds[idx] = { ...s, value: e.target.value };
                            setEditDraft({ ...editDraft, seeds: nextSeeds });
                          }}
                        />
                      </div>
                    ))}

                    {item.aiExpansion && (
                      <div
                        style={{
                          borderTop: '1px dashed var(--border-brass)',
                          paddingTop: 6,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                        }}
                      >
                        <span style={{ fontSize: 10, color: '#f3d7a0' }}>
                          AI 扩写内容编辑
                        </span>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                          <input
                            className="spire-input"
                            value={editDraft.aiTitleZh}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                aiTitleZh: e.target.value,
                              })
                            }
                            placeholder="扩写中文标题"
                          />
                          <input
                            className="spire-input"
                            value={editDraft.aiTitleEn}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                aiTitleEn: e.target.value,
                              })
                            }
                            placeholder="扩写英文标题"
                          />
                        </div>
                        <textarea
                          className="spire-textarea"
                          rows={3}
                          value={editDraft.aiDescription}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              aiDescription: e.target.value,
                            })
                          }
                          placeholder="现场描写..."
                        />
                        <textarea
                          className="spire-textarea"
                          rows={2}
                          value={editDraft.aiSecretHook}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              aiSecretHook: e.target.value,
                            })
                          }
                          placeholder="秘密钩子..."
                        />
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-xs"
                        onClick={() => {
                          setEditingId(null);
                          setEditDraft(null);
                        }}
                      >
                        取消
                      </button>
                      <button type="submit" className="btn btn-xs btn-crimson">
                        <Check size={12} />
                        <span>保存</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="wb-card-header">
                      <div>
                        <div className="wb-card-title">
                          {item.generatedName
                            ? item.generatedName
                            : item.aiExpansion
                            ? `${item.aiExpansion.titleZh} · ${item.aiExpansion.titleEn}`
                            : `${item.titleZh} · ${item.titleEn}`}
                        </div>
                        {item.generatedName && (
                          <div className="wb-card-sub">
                            {item.titleZh} · {item.titleEn}
                            {item.aiExpansion
                              ? ` — ${item.aiExpansion.titleZh}`
                              : ''}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
                        {isNamedNpc && (
                          <button
                            className="btn btn-xs btn-ghost"
                            onClick={() => handleRerollName(item)}
                            title="换一个尖塔名字"
                          >
                            <RefreshCw size={12} />
                          </button>
                        )}
                        <button
                          className="btn btn-xs btn-ghost"
                          onClick={() => startEditingItem(item)}
                          title="编辑此生成条目"
                        >
                          <Edit3 size={12} />
                          <span>编辑</span>
                        </button>
                        <button
                          className="btn btn-xs btn-ghost"
                          onClick={() => onRemoveItem(item.id)}
                          title="删除此条目"
                        >
                          <Trash2 size={12} />
                          <span>删除</span>
                        </button>
                      </div>
                    </div>

                    {item.seeds.map((s) => (
                      <div key={s.label} className="improv-seed-line">
                        <span>[{s.label}]</span>
                        {s.value}
                      </div>
                    ))}

                    {item.aiExpansion && (
                      <div
                        style={{
                          marginTop: 4,
                          padding: 9,
                          border: '1px solid var(--border-brass)',
                          background: 'rgba(11, 11, 14, 0.72)',
                          fontSize: 12,
                          lineHeight: 1.5,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 5,
                        }}
                      >
                        <div>{item.aiExpansion.description}</div>
                        <div style={{ color: '#f3d7a0' }}>
                          <strong>秘密钩子：</strong>
                          {item.aiExpansion.secretHook}
                        </div>
                        {item.aiExpansion.reviewNote && (
                          <div className="review-note-badge">
                            ✨ {item.aiExpansion.reviewNote}
                          </div>
                        )}
                      </div>
                    )}

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        flexWrap: 'wrap',
                        paddingTop: 4,
                      }}
                    >
                      <button
                        className="btn btn-xs btn-crimson"
                        onClick={() => handleExpandAi(item)}
                        disabled={isLoading || isReviewing}
                      >
                        <Sparkles size={11} />
                        <span>
                          {isLoading
                            ? '扩写中...'
                            : item.aiExpansion
                            ? '重新 AI 扩写'
                            : `✨ ${settings.model} 扩写`}
                        </span>
                      </button>

                      {item.aiExpansion && (
                        <>
                          <button
                            className="btn btn-xs btn-brass"
                            onClick={() =>
                              handleReviewImprov(item, 'gemini-4-hydrogen')
                            }
                            disabled={isLoading || isReviewing}
                          >
                            <Wand2 size={11} />
                            <span>
                              {isReviewing ? '润色中...' : '4 Hydrogen 润色'}
                            </span>
                          </button>
                          <button
                            className="btn btn-xs"
                            onClick={() =>
                              handleReviewImprov(item, 'gemini-3.8-flash')
                            }
                            disabled={isLoading || isReviewing}
                          >
                            <span>3.8 Flash 润色</span>
                          </button>
                        </>
                      )}

                      {(isNamedNpc || item.aiExpansion?.suggestedAdversary) && (
                        <button
                          className="btn btn-xs"
                          onClick={() => handleConvertToAdversary(item)}
                          title="推入「冲突敌人」面板"
                        >
                          <Swords size={11} />
                          <span>转为敌人卡</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
