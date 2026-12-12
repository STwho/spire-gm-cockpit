import React, { useState } from 'react';
import { Dices, Sparkles, Swords, Trash2, Wand2 } from 'lucide-react';
import { IMPROV_TABLES } from '../data/spireData';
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
  onSendToAdversaries: (adv: Omit<Adversary, 'id'>) => void;
  onOpenSettings: () => void;
}

export const ImprovPanel: React.FC<ImprovPanelProps> = ({
  items,
  settings,
  prepNotes,
  onPrependItem,
  onUpdateItem,
  onRemoveItem,
  onSendToAdversaries,
  onOpenSettings,
}) => {
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const rollSeed = (kind: ImprovKind) => {
    const table = IMPROV_TABLES[kind];
    const seeds = table.columns.map((col) => ({
      label: col.label,
      value: col.options[Math.floor(Math.random() * col.options.length)],
    }));

    const item: ImprovItem = {
      id: `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      titleZh: table.labelZh,
      titleEn: table.labelEn,
      seeds,
      blurb: seeds.map((s) => s.value).join(' · '),
    };
    onPrependItem(item);
  };

  const handleExpandAi = async (item: ImprovItem) => {
    if (!settings.apiKey.trim()) {
      setErrorMsg('请先配置 Gemini API Key 再使用 AI 扩写。');
      return;
    }
    setErrorMsg(null);
    setLoadingId(item.id);
    try {
      const expansion = await expandImprovSeed(settings, prepNotes, item);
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
      onSendToAdversaries({
        nameZh: s.nameZh,
        nameEn: s.nameEn,
        tier: `即兴转入 · ${item.titleZh}`,
        maxResistance: Math.max(2, s.maxResistance || 6),
        currentResistance: Math.max(2, s.maxResistance || 6),
        difficulty: Math.max(0, Math.min(2, s.difficulty ?? 1)),
        stressDie: s.stressDie || 'd6',
        tags: s.tags?.length ? s.tags : ['Concealable'],
        specialMove: s.specialMove,
      });
      return;
    }

    const isAelfir = item.kind === 'aelfir';
    onSendToAdversaries({
      nameZh: isAelfir ? '即兴高等精灵权贵' : '即兴街头人物/伏兵',
      nameEn: isAelfir ? 'Improvised Aelfir' : 'Improvised Contact',
      tier: `即兴种子 · ${item.titleZh}`,
      maxResistance: isAelfir ? 8 : 5,
      currentResistance: isAelfir ? 8 : 5,
      difficulty: isAelfir ? 1 : 0,
      stressDie: isAelfir ? 'd6' : 'd3',
      tags: isAelfir ? ['Piercing', 'Surprising'] : ['Concealable'],
      specialMove: item.seeds.map((s) => `${s.label}: ${s.value}`).join('；'),
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <div className="chips-row-label" style={{ marginBottom: 6 }}>
          本地尖塔词表 · 一键零延迟抽卡（当前扩写模型：{settings.model}）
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
        <div className="banner-error">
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
          点击上方按钮，立刻抽取高等精灵面具、街头线人、谣言或任务钩子；需要时可点「✨ AI 扩写」并用 Gemini 4 Hydrogen / 3.8 润色，或直接转成敌人卡片。
        </div>
      ) : (
        <div className="workbench-grid">
          {items.map((item) => {
            const isLoading = loadingId === item.id;
            const isReviewing = reviewingId === item.id;
            return (
              <div key={item.id} className="improv-card">
                <div className="adv-header">
                  <div>
                    <div className="adv-title">
                      {item.aiExpansion
                        ? `${item.aiExpansion.titleZh} · ${item.aiExpansion.titleEn}`
                        : `${item.titleZh} · ${item.titleEn}`}
                    </div>
                  </div>
                  <button
                    className="btn btn-xs btn-ghost"
                    onClick={() => onRemoveItem(item.id)}
                  >
                    <Trash2 size={12} />
                  </button>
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

                  {(item.kind === 'aelfir' ||
                    item.kind === 'drow' ||
                    item.aiExpansion?.suggestedAdversary) && (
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
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
