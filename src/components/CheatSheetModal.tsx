import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { CLASS_ABILITIES_CODEX } from '../data/classAbilitiesData';
import { CLASS_PRESETS, SPIRE_CHEAT_SHEET } from '../data/spireData';
import { CheatSheetCategory } from '../types/spire';

interface CheatSheetModalProps {
  onClose: () => void;
}

const CATEGORY_TABS: { id: 'all' | CheatSheetCategory; label: string }[] = [
  { id: 'all', label: '全部 All' },
  { id: 'tag', label: '装备词条 Tags' },
  { id: 'skill', label: '技能 Skills' },
  { id: 'domain', label: '领域 Domains' },
  { id: 'rule', label: '判定规则 Rules' },
  { id: 'glossary', label: '暗精灵术语 Glossary' },
  {
    id: 'ability',
    label: `职业能力 Abilities (${CLASS_ABILITIES_CODEX.length})`,
  },
];

const TIER_FILTERS: Array<'ALL' | 'Core' | 'Low' | 'Medium' | 'High'> = [
  'ALL',
  'Core',
  'Low',
  'Medium',
  'High',
];

const CORE_CLASS_OPTIONS = CLASS_PRESETS.filter((c) => c.id !== 'custom');

export const CheatSheetModal: React.FC<CheatSheetModalProps> = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | CheatSheetCategory>('all');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [tierFilter, setTierFilter] = useState<
    'ALL' | 'Core' | 'Low' | 'Medium' | 'High'
  >('ALL');

  const allItems = useMemo(
    () => [...SPIRE_CHEAT_SHEET, ...CLASS_ABILITIES_CODEX],
    []
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((item) => {
      if (category === 'all') {
        // When on 'all' with an empty search query, keep initial view fast by showing core rules/tags/skills/domains/glossary
        if (!q && item.category === 'ability') return false;
      } else if (item.category !== category) {
        return false;
      }

      if (category === 'ability') {
        if (classFilter !== 'ALL' && item.classId !== classFilter) return false;
        if (tierFilter !== 'ALL' && item.tier !== tierFilter) return false;
      }

      if (!q) return true;
      return (
        item.nameEn.toLowerCase().includes(q) ||
        item.nameZh.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.detail.toLowerCase().includes(q) ||
        (item.className?.toLowerCase().includes(q) ?? false) ||
        item.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [allItems, query, category, classFilter, tierFilter]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        style={{ maxWidth: 920 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <div className="modal-title">
            <h3>
              CODEX & ABILITIES · 尖塔词条、规则与 11 职业官方能力全书
            </h3>
            <span>
              支持中英关键词全局搜索（如 Martyr / Back Door / 血巫 / Piercing /
              Divine）· 快捷键 Ctrl+K
            </span>
          </div>
          <button className="btn btn-ghost btn-xs" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          <div style={{ position: 'relative' }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              className="spire-input"
              style={{ paddingLeft: 32 }}
              placeholder="全局检索词条、技能、领域、术语或任意职业能力（如：Piercing / Martyr / Glamour / 血巫 / Divine）..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>

          <div className="chips-wrap">
            {CATEGORY_TABS.map((t) => (
              <button
                key={t.id}
                className={`chip-btn ${category === t.id ? 'selected' : ''}`}
                onClick={() => setCategory(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Secondary Class & Tier Filters for Abilities */}
          {category === 'ability' && (
            <div
              style={{
                border: '1px solid var(--border-subtle)',
                background: 'rgba(11,11,14,0.5)',
                padding: 8,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div className="chips-wrap">
                <button
                  className={`chip-btn ${classFilter === 'ALL' ? 'selected' : ''}`}
                  onClick={() => setClassFilter('ALL')}
                >
                  全部 11 职业
                </button>
                {CORE_CLASS_OPTIONS.map((c) => (
                  <button
                    key={c.id}
                    className={`chip-btn ${classFilter === c.id ? 'selected' : ''}`}
                    onClick={() => setClassFilter(c.id)}
                  >
                    {c.nameEn} · {c.nameZh}
                  </button>
                ))}
              </div>

              <div className="chips-wrap">
                {TIER_FILTERS.map((tf) => (
                  <button
                    key={tf}
                    className={`chip-btn ${tierFilter === tf ? 'selected' : ''}`}
                    onClick={() => setTierFilter(tf)}
                  >
                    {tf === 'ALL' ? '全部等级 (Core/Low/Med/High)' : tf}
                  </button>
                ))}
              </div>
            </div>
          )}

          {category === 'all' && !query.trim() && (
            <div
              style={{
                fontSize: 11,
                color: 'var(--brass)',
                background: 'rgba(194, 155, 89, 0.08)',
                borderLeft: '2px solid var(--brass)',
                padding: '5px 8px',
              }}
            >
              提示：当前展示全部词条、技能、领域、规则与暗精灵术语（共{' '}
              {SPIRE_CHEAT_SHEET.length} 条）；输入关键词可同时搜索全部{' '}
              {CLASS_ABILITIES_CODEX.length} 项职业能力，或点击上方「职业能力
              Abilities」按职业浏览。
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
              gap: '10px',
            }}
          >
            {filtered.map((item) => (
              <div
                key={item.id}
                style={{
                  border: '1px solid var(--border-strong)',
                  background: 'var(--bg-slate)',
                  padding: '10px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '5px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <strong style={{ fontFamily: 'var(--font-serif)', fontSize: 14 }}>
                    {item.nameEn} · {item.nameZh}
                  </strong>
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                    {item.className && (
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 10,
                          padding: '1px 5px',
                          border: '1px solid var(--border-brass)',
                          color: '#f3d7a0',
                        }}
                      >
                        {item.className}
                      </span>
                    )}
                    {item.tier && (
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 10,
                          padding: '1px 5px',
                          border: '1px solid var(--border-crimson)',
                          color: '#ffb8c0',
                        }}
                      >
                        {item.tier}
                      </span>
                    )}
                    {item.magicType && (
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 10,
                          color: 'var(--brass)',
                        }}
                      >
                        [{item.magicType}]
                      </span>
                    )}
                    {!item.className && (
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 10,
                          color: 'var(--brass)',
                          textTransform: 'uppercase',
                        }}
                      >
                        {item.category}
                      </span>
                    )}
                  </div>
                </div>
                <div style={{ fontSize: 12, color: '#f3d7a0', lineHeight: 1.45 }}>
                  {item.summary}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--text-muted)',
                    lineHeight: 1.5,
                    whiteSpace: 'pre-line',
                  }}
                >
                  {item.detail}
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                未找到匹配的词条、规则或职业能力。
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
