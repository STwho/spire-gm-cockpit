import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { SPIRE_CHEAT_SHEET } from '../data/spireData';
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
];

export const CheatSheetModal: React.FC<CheatSheetModalProps> = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | CheatSheetCategory>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SPIRE_CHEAT_SHEET.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.nameEn.toLowerCase().includes(q) ||
        item.nameZh.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-panel"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="modal-header">
          <div className="modal-title">
            <h3>CODEX & TAGS · 尖塔词条与规则速查</h3>
            <span>输入英文或中文关键词实时检索（快捷键 Ctrl+K / Esc 关闭）</span>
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
              placeholder="搜索词条或规则，例如：Piercing / 穿甲 / Reload / 骰池 / Sneak..."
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

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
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
                  }}
                >
                  <strong style={{ fontFamily: 'var(--font-serif)', fontSize: 14 }}>
                    {item.nameEn} · {item.nameZh}
                  </strong>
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
                未找到匹配的词条或规则。
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
