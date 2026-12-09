import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, MapPin, Save, Trash2, User } from 'lucide-react';
import type { BirthInputState } from '../types/domain';
import { CITY_LONGITUDES } from '../data/cities';
import { getLunarLeapMonth, getLunarMonthDays, getShichenName } from '../engine/baziEngine';

interface BirthScreenProps {
  birthInput: BirthInputState;
  profiles: BirthInputState[];
  onApplyBirth: (next: BirthInputState, switchToRecommend?: boolean) => void;
  onSaveProfile: (profile: BirthInputState) => void;
  onDeleteProfile: (id: string) => void;
}

const YEARS = Array.from({ length: 120 }, (_, i) => 2026 - i);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);

/** Tab 3：生辰排盘（独立姓名受控输入不吞字 + 公农历自动闰月/大小月校验 + 分钟级真太阳时 + 多生辰档案）。 */
export const BirthScreen: React.FC<BirthScreenProps> = ({
  birthInput,
  profiles,
  onApplyBirth,
  onSaveProfile,
  onDeleteProfile,
}) => {
  const [draft, setDraft] = useState<BirthInputState>(birthInput);
  // 独立受控姓名编辑态，防止用户清空或输入“缘主”时被外部状态吞字
  const [nameDraft, setNameDraft] = useState<string>(birthInput.userName);

  useEffect(() => {
    setDraft(birthInput);
    setNameDraft(birthInput.userName);
  }, [birthInput]);

  const leapMonth = useMemo(
    () => (draft.calendarType === 'lunar' ? getLunarLeapMonth(draft.year) : 0),
    [draft.calendarType, draft.year]
  );

  const maxDays = useMemo(() => {
    if (draft.calendarType === 'solar') {
      return new Date(draft.year, draft.month, 0).getDate();
    }
    return getLunarMonthDays(draft.year, draft.month, draft.isLeapMonth && leapMonth === draft.month);
  }, [draft.calendarType, draft.year, draft.month, draft.isLeapMonth, leapMonth]);

  const safeDay = Math.min(draft.day, maxDays);
  const days = useMemo(() => Array.from({ length: maxDays }, (_, i) => i + 1), [maxDays]);

  const buildSubmitted = (): BirthInputState => ({
    ...draft,
    day: safeDay,
    isLeapMonth: draft.calendarType === 'lunar' && leapMonth === draft.month ? draft.isLeapMonth : false,
    userName: nameDraft.trim().slice(0, 20) || '缘主',
  });

  return (
    <>
      <div className="card">
        <div className="card-header">
          <span className="card-title">
            <Calendar size={17} style={{ color: 'var(--accent-gold)' }} />
            生辰八字与真太阳时录入
          </span>
          <span style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
            当前：{getShichenName(draft.hour)}
          </span>
        </div>

        {/* 1. 缘主姓名 + 性别 */}
        <div className="grid-2" style={{ marginBottom: 12 }}>
          <div>
            <div className="section-label">
              <span className="row-center" style={{ gap: 4 }}>
                <User size={12} /> 缘主姓名（参与五格数理）
              </span>
            </div>
            <input
              type="text"
              maxLength={20}
              className="input-field"
              value={nameDraft}
              placeholder="输入中文姓名或留空"
              onChange={(e) => setNameDraft(e.target.value)}
            />
          </div>

          <div>
            <div className="section-label">命造性别（决定大运顺逆）</div>
            <div className="segmented" style={{ gridTemplateColumns: 'repeat(2, 1fr)', minHeight: 44 }}>
              <button
                className={`segmented-item ${draft.gender === 'male' ? 'active' : ''}`}
                onClick={() => setDraft((p) => ({ ...p, gender: 'male' }))}
              >
                乾造 (男)
              </button>
              <button
                className={`segmented-item ${draft.gender === 'female' ? 'active' : ''}`}
                onClick={() => setDraft((p) => ({ ...p, gender: 'female' }))}
              >
                坤造 (女)
              </button>
            </div>
          </div>
        </div>

        {/* 2. 公历 / 农历 切换 */}
        <div style={{ marginBottom: 12 }}>
          <div className="section-label">历法类型</div>
          <div className="segmented" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <button
              className={`segmented-item ${draft.calendarType === 'lunar' ? 'active' : ''}`}
              onClick={() => setDraft((p) => ({ ...p, calendarType: 'lunar', isLeapMonth: false }))}
            >
              农历 (传统阴历)
            </button>
            <button
              className={`segmented-item ${draft.calendarType === 'solar' ? 'active' : ''}`}
              onClick={() => setDraft((p) => ({ ...p, calendarType: 'solar', isLeapMonth: false }))}
            >
              公历 (阳历)
            </button>
          </div>
        </div>

        {/* 3. 年 / 月 / 日 选择 */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: 8, marginBottom: 10 }}>
          <div>
            <div className="section-label">出生年</div>
            <select
              className="input-field"
              value={draft.year}
              onChange={(e) => setDraft((p) => ({ ...p, year: Number(e.target.value), isLeapMonth: false }))}
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y} 年
                </option>
              ))}
            </select>
          </div>
          <div>
            <div className="section-label">月</div>
            <select
              className="input-field"
              value={draft.month}
              onChange={(e) => setDraft((p) => ({ ...p, month: Number(e.target.value), isLeapMonth: false }))}
            >
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m} 月
                </option>
              ))}
            </select>
          </div>
          <div>
            <div className="section-label">日</div>
            <select
              className="input-field"
              value={safeDay}
              onChange={(e) => setDraft((p) => ({ ...p, day: Number(e.target.value) }))}
            >
              {days.map((d) => (
                <option key={d} value={d}>
                  {d} 日
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 若当年当月存在闰月，自动展示闰月勾选项 */}
        {draft.calendarType === 'lunar' && leapMonth === draft.month && (
          <label
            className="row-between"
            style={{
              padding: '9px 12px',
              borderRadius: 11,
              background: 'var(--accent-gold-bg)',
              marginBottom: 10,
              fontSize: 13,
              fontWeight: 700,
              color: 'var(--accent-gold)',
              cursor: 'pointer',
            }}
          >
            <span>该年存在闰{leapMonth}月，勾选按闰月排盘</span>
            <input
              type="checkbox"
              checked={draft.isLeapMonth}
              onChange={(e) => setDraft((p) => ({ ...p, isLeapMonth: e.target.checked }))}
              style={{ width: 18, height: 18, accentColor: 'var(--accent-gold)' }}
            />
          </label>
        )}

        {/* 4. 分钟级精确出生时刻 */}
        <div className="grid-2" style={{ marginBottom: 12, alignItems: 'end' }}>
          <div>
            <div className="section-label">出生小时 (0-23)</div>
            <select
              className="input-field"
              value={draft.hour}
              onChange={(e) => setDraft((p) => ({ ...p, hour: Number(e.target.value) }))}
            >
              {HOURS.map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')} 时（{getShichenName(h)}）
                </option>
              ))}
            </select>
          </div>
          <div>
            <div className="section-label">出生分钟 (0-59)</div>
            <select
              className="input-field"
              value={draft.minute}
              onChange={(e) => setDraft((p) => ({ ...p, minute: Number(e.target.value) }))}
            >
              {MINUTES.map((m) => (
                <option key={m} value={m}>
                  {String(m).padStart(2, '0')} 分
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 5. 出生地城市经度（真太阳时校正） */}
        <div style={{ marginBottom: 12 }}>
          <div className="section-label">
            <span className="row-center" style={{ gap: 4 }}>
              <MapPin size={12} /> 出生地经度（真太阳时换算）
            </span>
            <span style={{ color: 'var(--accent-gold)' }}>{draft.longitude.toFixed(2)}°E</span>
          </div>
          <select
            className="input-field"
            value={draft.cityName}
            onChange={(e) => {
              const found = CITY_LONGITUDES.find((c) => c.name === e.target.value);
              if (found) {
                setDraft((p) => ({ ...p, cityName: found.name, longitude: found.longitude }));
              }
            }}
          >
            {CITY_LONGITUDES.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}（{c.province} · {c.longitude.toFixed(2)}°E）
              </option>
            ))}
          </select>
        </div>

        {/* 6. 专业历法选项 */}
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 12,
            background: 'var(--bg-elevated)',
            border: '0.5px solid var(--outline)',
            marginBottom: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            fontSize: 12.5,
          }}
        >
          <label className="row-between" style={{ cursor: 'pointer' }}>
            <span>叠加天文均时差 (Equation of Time)</span>
            <input
              type="checkbox"
              checked={draft.applyEot}
              onChange={(e) => setDraft((p) => ({ ...p, applyEot: e.target.checked }))}
              style={{ width: 17, height: 17, accentColor: 'var(--accent-gold)' }}
            />
          </label>
          <label className="row-between" style={{ cursor: 'pointer' }}>
            <span>1986-1991 中国夏令时校正（减 1 小时）</span>
            <input
              type="checkbox"
              checked={draft.isDst}
              onChange={(e) => setDraft((p) => ({ ...p, isDst: e.target.checked }))}
              style={{ width: 17, height: 17, accentColor: 'var(--accent-gold)' }}
            />
          </label>
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
            <span style={{ whiteSpace: 'nowrap' }}>23:00 晚子时流派</span>
            <div className="row-center" style={{ gap: 6, flexShrink: 0 }}>
              <button
                className={`chip ${draft.sect === 2 ? 'active' : ''}`}
                style={{ minHeight: 28, padding: '2px 9px', fontSize: 11, whiteSpace: 'nowrap' }}
                onClick={() => setDraft((p) => ({ ...p, sect: 2 }))}
              >
                晚子不换日(推荐)
              </button>
              <button
                className={`chip ${draft.sect === 1 ? 'active' : ''}`}
                style={{ minHeight: 28, padding: '2px 9px', fontSize: 11, whiteSpace: 'nowrap' }}
                onClick={() => setDraft((p) => ({ ...p, sect: 1 }))}
              >
                早换日派
              </button>
            </div>
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="row-between" style={{ gap: 8 }}>
          <button
            className="btn-secondary"
            onClick={() => {
              const sub = buildSubmitted();
              onSaveProfile({
                ...sub,
                id: `profile-${Date.now()}`,
                label: `${sub.userName} (${sub.year}.${sub.month}.${sub.day})`,
              });
            }}
          >
            <Save size={15} />
            存为档案
          </button>
          <button
            className="btn-primary"
            style={{ flex: 1 }}
            onClick={() => onApplyBirth(buildSubmitted(), true)}
          >
            <Check size={16} />
            立即排盘并刷新选号
          </button>
        </div>
      </div>

      {/* 多生辰档案管理 */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">已存生辰档案（{profiles.length}）</span>
          <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>点档案一键切换</span>
        </div>
        {profiles.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', textAlign: 'center', padding: '14px 0' }}>
            可保存自己与家人的多个生辰档案，随时一键切换排盘。
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {profiles.map((p) => (
              <div
                key={p.id}
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'var(--bg-elevated)',
                  border: '0.5px solid var(--outline)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <button
                  style={{ flex: 1, textAlign: 'left' }}
                  onClick={() => onApplyBirth(p, false)}
                >
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {p.userName} · {p.gender === 'female' ? '坤造' : '乾造'}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {p.calendarType === 'lunar' ? '农历' : '公历'} {p.year}年{p.isLeapMonth ? '闰' : ''}
                    {p.month}月{p.day}日 {String(p.hour).padStart(2, '0')}:{String(p.minute).padStart(2, '0')} · {p.cityName}
                  </div>
                </button>
                <button
                  className="icon-btn icon-btn-muted"
                  style={{ width: 32, height: 32, color: 'var(--accent-red)' }}
                  onClick={() => onDeleteProfile(p.id)}
                  aria-label="删除档案"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};
