import React, { useMemo, useState } from 'react';
import {
  Dices,
  Minus,
  Plus,
  Search,
  Shield,
  Skull,
  Trash2,
  Zap,
} from 'lucide-react';
import { ADVERSARY_TEMPLATES, SPIRE_CHEAT_SHEET } from '../data/spireData';
import { Adversary, AdversaryTemplate, DomainKey } from '../types/spire';

interface AdversaryPanelProps {
  adversaries: Adversary[];
  onAddAdversary: (adv: Omit<Adversary, 'id'>) => void;
  onUpdateAdversary: (id: string, patch: Partial<Adversary>) => void;
  onRemoveAdversary: (id: string) => void;
}

const DOMAIN_FILTERS: Array<'ALL' | DomainKey> = [
  'ALL',
  'Order',
  'Crime',
  'Low Society',
  'Commerce',
  'Occult',
  'Religion',
  'Academia',
];

export const AdversaryPanel: React.FC<AdversaryPanelProps> = ({
  adversaries,
  onAddAdversary,
  onUpdateAdversary,
  onRemoveAdversary,
}) => {
  const [domainFilter, setDomainFilter] = useState<'ALL' | DomainKey>('ALL');
  const [templateQuery, setTemplateQuery] = useState('');
  const [showCustomForm, setShowCustomForm] = useState(false);

  const [nameZh, setNameZh] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [charName, setCharName] = useState('');
  const [maxRes, setMaxRes] = useState(5);
  const [armour, setArmour] = useState(2);
  const [difficulty, setDifficulty] = useState(0);
  const [stressDie, setStressDie] = useState('D6');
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

  const filteredTemplates = useMemo(() => {
    const q = templateQuery.trim().toLowerCase();
    return ADVERSARY_TEMPLATES.filter((t) => {
      if (domainFilter !== 'ALL' && t.domain !== domainFilter) return false;
      if (!q) return true;
      return (
        t.nameZh.toLowerCase().includes(q) ||
        t.nameEn.toLowerCase().includes(q) ||
        t.domain.toLowerCase().includes(q) ||
        t.weaponsText.toLowerCase().includes(q) ||
        t.tags.some((tg) => tg.toLowerCase().includes(q))
      );
    });
  }, [domainFilter, templateQuery]);

  const deployTemplate = (tpl: AdversaryTemplate) => {
    const pickedName =
      tpl.sampleNames[Math.floor(Math.random() * tpl.sampleNames.length)];
    const pickedDesc =
      tpl.descriptors[Math.floor(Math.random() * tpl.descriptors.length)];
    onAddAdversary({
      templateId: tpl.id,
      characterName: pickedName,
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
      descriptor: pickedDesc,
      tags: [...tpl.tags],
      specialMove: tpl.specialMove,
    });
  };

  const rerollAdversaryIdentity = (adv: Adversary) => {
    const tpl = ADVERSARY_TEMPLATES.find((t) => t.id === adv.templateId);
    if (!tpl) return;
    const otherNames = tpl.sampleNames.filter((n) => n !== adv.characterName);
    const nextName =
      otherNames.length > 0
        ? otherNames[Math.floor(Math.random() * otherNames.length)]
        : tpl.sampleNames[0];
    const nextDesc =
      tpl.descriptors[Math.floor(Math.random() * tpl.descriptors.length)];
    onUpdateAdversary(adv.id, {
      characterName: nextName,
      descriptor: nextDesc,
    });
  };

  // Standard hit: armour soaks first, overflow hits resistance
  const applyDamage = (adv: Adversary, dmg: number, bypassArmour: boolean) => {
    if (bypassArmour || adv.currentArmour <= 0) {
      onUpdateAdversary(adv.id, {
        currentResistance: Math.max(0, adv.currentResistance - dmg),
      });
      return;
    }
    const soaked = Math.min(adv.currentArmour, dmg);
    const remaining = dmg - soaked;
    onUpdateAdversary(adv.id, {
      currentArmour: Math.max(0, adv.currentArmour - soaked),
      currentResistance: Math.max(0, adv.currentResistance - remaining),
    });
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameZh.trim() && !nameEn.trim()) return;
    onAddAdversary({
      characterName: charName.trim() || undefined,
      nameZh: nameZh.trim() || nameEn.trim(),
      nameEn: nameEn.trim() || 'Custom Adversary',
      tier: '自定义 · Custom',
      maxResistance: Math.max(1, maxRes),
      currentResistance: Math.max(1, maxRes),
      armour: Math.max(0, armour),
      currentArmour: Math.max(0, armour),
      difficulty,
      stressDie: stressDie.trim() || 'D6',
      tags: tagsText
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean),
      specialMove: specialMove.trim() || '常规反击或呼喊援兵。',
    });
    setNameZh('');
    setNameEn('');
    setCharName('');
    setSpecialMove('');
    setShowCustomForm(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Official 24-Template Picker */}
      <div
        style={{
          border: '1px solid var(--border-strong)',
          background: 'rgba(11, 11, 14, 0.55)',
          padding: 12,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <strong style={{ fontSize: 13, color: '#f3d7a0' }}>
              规则书官方敌人模板库（5th Anniversary Edition · 共{' '}
              {ADVERSARY_TEMPLATES.length} 种）
            </strong>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              点击「+ 部署」将自动随机抽取原书人名（Names）与外貌特征（Descriptors）生成遭遇卡
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <Search
                size={13}
                style={{
                  position: 'absolute',
                  left: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
              <input
                className="spire-input"
                style={{ padding: '5px 8px 5px 26px', width: 200, fontSize: 12 }}
                placeholder="筛选模板/武器/词条..."
                value={templateQuery}
                onChange={(e) => setTemplateQuery(e.target.value)}
              />
            </div>
            <button
              className="btn btn-xs btn-brass"
              onClick={() => setShowCustomForm((v) => !v)}
            >
              <Plus size={11} />
              <span>{showCustomForm ? '收起新建' : '自定义模板'}</span>
            </button>
          </div>
        </div>

        <div className="chips-wrap">
          {DOMAIN_FILTERS.map((dom) => (
            <button
              key={dom}
              type="button"
              className={`chip-btn ${domainFilter === dom ? 'selected' : ''}`}
              onClick={() => setDomainFilter(dom)}
            >
              {dom === 'ALL' ? `全部 (${ADVERSARY_TEMPLATES.length})` : dom}
            </button>
          ))}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))',
            gap: 8,
            maxHeight: 290,
            overflowY: 'auto',
            paddingRight: 4,
          }}
        >
          {filteredTemplates.map((tpl) => (
            <div
              key={tpl.id}
              style={{
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-slate)',
                padding: '8px 10px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 5,
              }}
            >
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: 6,
                  }}
                >
                  <strong style={{ fontSize: 12 }}>
                    {tpl.nameZh} · {tpl.nameEn}
                  </strong>
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 10,
                      color: 'var(--brass)',
                    }}
                  >
                    {tpl.domain}
                  </span>
                </div>
                <div
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 10,
                    color: 'var(--text-muted)',
                    marginTop: 2,
                  }}
                >
                  抗性 {tpl.resistance} · 护甲 {tpl.armour} · Diff{' '}
                  {tpl.difficulty > 0 ? `+${tpl.difficulty}` : '0'} · {tpl.stressDie}
                </div>
                <div
                  style={{
                    fontSize: 11,
                    color: 'var(--text-muted)',
                    marginTop: 3,
                    lineHeight: 1.35,
                  }}
                >
                  {tpl.weaponsText}
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  paddingTop: 3,
                }}
              >
                <span style={{ fontSize: 10, color: 'var(--text-dim)' }}>
                  人名：{tpl.sampleNames.slice(0, 2).join('/')}
                </span>
                <button
                  type="button"
                  className="btn btn-xs btn-crimson"
                  onClick={() => deployTemplate(tpl)}
                >
                  <Plus size={11} />
                  <span>部署</span>
                </button>
              </div>
            </div>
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
            maxWidth: 660,
          }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
            <input
              className="spire-input"
              placeholder="个人名字 (如: Reyen)"
              value={charName}
              onChange={(e) => setCharName(e.target.value)}
            />
            <input
              className="spire-input"
              placeholder="单位中文名 (如: 教会密探)"
              value={nameZh}
              onChange={(e) => setNameZh(e.target.value)}
            />
            <input
              className="spire-input"
              placeholder="English Unit"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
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
              护甲 Armour
              <input
                type="number"
                min={0}
                max={10}
                className="spire-input"
                value={armour}
                onChange={(e) => setArmour(Number(e.target.value))}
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
            placeholder="特殊动作 / 武器描述"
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
          当前无在场敌人。从上方规则书模板库点击「+ 部署」，或从「即兴生成」直接转入。
        </div>
      ) : (
        <div className="workbench-grid">
          {adversaries.map((adv) => {
            const defeated = adv.currentResistance <= 0;
            const hasTemplate = Boolean(adv.templateId);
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
                      {adv.characterName ? `${adv.characterName} · ` : ''}
                      {adv.nameZh} ({adv.nameEn})
                    </div>
                    <div className="adv-sub">{adv.tier}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    {hasTemplate && (
                      <button
                        className="btn btn-xs btn-ghost"
                        onClick={() => rerollAdversaryIdentity(adv)}
                        title="重新随机抽取该模板的官方人名与特征"
                      >
                        <Dices size={12} />
                      </button>
                    )}
                    <button
                      className="btn btn-xs btn-ghost"
                      onClick={() => onRemoveAdversary(adv.id)}
                      title="移除此敌人卡片"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                {adv.descriptor && (
                  <div style={{ fontSize: 11, color: 'var(--text-parchment)' }}>
                    <span style={{ color: 'var(--brass)' }}>特征：</span>
                    {adv.descriptor}
                  </div>
                )}

                {/* Stats + Smart Damage Controls */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div className="adv-stats">
                    {adv.armour > 0 && (
                      <span className="stat-chip" style={{ color: '#f3d7a0' }}>
                        护甲 {adv.currentArmour}/{adv.armour}
                      </span>
                    )}
                    <span className="stat-chip">
                      抗性{' '}
                      <strong style={{ color: 'var(--crimson-bright)' }}>
                        {adv.currentResistance}
                      </strong>
                      /{adv.maxResistance}
                    </span>
                    <span
                      className="stat-chip"
                      title={adv.difficultyNote || ''}
                    >
                      Diff {adv.difficulty > 0 ? `+${adv.difficulty}` : '0'}
                    </span>
                    <span className="stat-chip">反击 {adv.stressDie}</span>
                  </div>

                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    <button
                      className="btn btn-xs"
                      onClick={() => applyDamage(adv, 1, false)}
                      title="普通伤害 -1（先扣护甲再扣抗性）"
                    >
                      <Minus size={11} />
                      <span>1</span>
                    </button>
                    <button
                      className="btn btn-xs btn-crimson"
                      onClick={() => applyDamage(adv, 3, false)}
                      title="普通伤害 -3（先扣护甲再扣抗性）"
                    >
                      -3
                    </button>
                    {adv.currentArmour > 0 && (
                      <button
                        className="btn btn-xs btn-brass"
                        onClick={() => applyDamage(adv, 2, true)}
                        title="穿甲直伤 -2（Piercing/Devastating 无视护甲）"
                      >
                        <Zap size={10} />
                        <span>穿甲-2</span>
                      </button>
                    )}
                    <button
                      className="btn btn-xs"
                      onClick={() =>
                        onUpdateAdversary(adv.id, {
                          currentResistance: Math.min(
                            adv.maxResistance,
                            adv.currentResistance + 1
                          ),
                        })
                      }
                      title="恢复 1 点抗性"
                    >
                      <Plus size={11} />
                    </button>
                    {adv.armour > 0 && adv.currentArmour < adv.armour && (
                      <button
                        className="btn btn-xs btn-ghost"
                        onClick={() =>
                          onUpdateAdversary(adv.id, {
                            currentArmour: adv.armour,
                          })
                        }
                        title="回满护甲"
                      >
                        <Shield size={11} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Armour Notches (Brass) */}
                {adv.armour > 0 && (
                  <div className="notches-bar">
                    <span
                      style={{
                        fontSize: 10,
                        fontFamily: 'var(--font-mono)',
                        color: 'var(--brass)',
                        marginRight: 4,
                      }}
                    >
                      ARM
                    </span>
                    {Array.from({ length: adv.armour }).map((_, idx) => {
                      const slot = idx + 1;
                      const active = slot <= adv.currentArmour;
                      return (
                        <button
                          key={`arm-${slot}`}
                          type="button"
                          className={`notch is-free ${active ? 'is-filled' : ''}`}
                          onClick={() =>
                            onUpdateAdversary(adv.id, {
                              currentArmour:
                                adv.currentArmour === slot ? slot - 1 : slot,
                            })
                          }
                          title={`设为剩余护甲 ${slot}`}
                        />
                      );
                    })}
                  </div>
                )}

                {/* Resistance Notches (Crimson) */}
                <div className="notches-bar">
                  <span
                    style={{
                      fontSize: 10,
                      fontFamily: 'var(--font-mono)',
                      color: '#ff8e9b',
                      marginRight: 4,
                    }}
                  >
                    RES
                  </span>
                  {Array.from({ length: adv.maxResistance }).map((_, idx) => {
                    const slot = idx + 1;
                    const active = slot <= adv.currentResistance;
                    return (
                      <button
                        key={`res-${slot}`}
                        type="button"
                        className={`notch is-countable ${active ? 'is-filled' : ''}`}
                        onClick={() =>
                          onUpdateAdversary(adv.id, {
                            currentResistance:
                              adv.currentResistance === slot ? slot - 1 : slot,
                          })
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

                {(adv.weaponsText || adv.difficultyNote || adv.specialMove) && (
                  <div
                    style={{
                      fontSize: 11,
                      lineHeight: 1.45,
                      color: 'var(--text-muted)',
                      borderTop: '1px dashed var(--border-subtle)',
                      paddingTop: 5,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                    }}
                  >
                    {adv.difficultyNote && (
                      <div>
                        <strong style={{ color: '#f3d7a0' }}>难度：</strong>
                        {adv.difficultyNote}
                      </div>
                    )}
                    {adv.weaponsText && (
                      <div>
                        <strong style={{ color: '#f3d7a0' }}>武装：</strong>
                        {adv.weaponsText}
                      </div>
                    )}
                    {adv.specialMove && <div>{adv.specialMove}</div>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
