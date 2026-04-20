'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { fetchBudgetData } from './data';

function getStatus(pct) {
  if (pct <= 0.7) return 'on-track';
  if (pct <= 1.0) return 'warning';
  return 'over';
}

function getStatusColor(s) {
  return s === 'on-track' ? '#22c55e' : s === 'warning' ? '#f59e0b' : '#ef4444';
}

function getStatusBg(s) {
  return s === 'on-track' ? 'rgba(34,197,94,0.06)' : s === 'warning' ? 'rgba(245,158,11,0.06)' : 'rgba(239,68,68,0.04)';
}

function fmt(n) {
  return `$${Math.round(Math.abs(n)).toLocaleString()}`;
}

function fmtShort(n) {
  if (Math.abs(n) >= 1000) return `$${(Math.abs(n) / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `$${Math.round(Math.abs(n))}`;
}

function getPace(cat, day, days) {
  const left = days - day;
  const timePct = day / days;
  const spendPct = cat.budget > 0 ? cat.spent / cat.budget : cat.spent > 0 ? 2 : 0;
  const rate = day > 0 ? cat.spent / day : 0;
  const budgetRate = cat.budget / days;
  const projected = rate * days;
  const remaining = cat.budget - cat.spent;
  const allowedPerDay = left > 0 ? Math.max(0, remaining) / left : 0;
  const paceRatio = budgetRate > 0 ? rate / budgetRate : rate > 0 ? 999 : 0;

  let msg, color;
  if (cat.fixed) { msg = 'Fixed cost'; color = '#94a3b8'; }
  else if (cat.spent === 0) { msg = 'No spend yet'; color = '#94a3b8'; }
  else if (spendPct > 1) { msg = `Already ${fmt(cat.spent - cat.budget)} over — stop spending here`; color = '#ef4444'; }
  else if (paceRatio <= 0.6) { msg = `Well under pace · ${fmt(allowedPerDay)}/day left`; color = '#22c55e'; }
  else if (paceRatio <= 1.0) { msg = `On pace · ${fmt(allowedPerDay)}/day left`; color = '#22c55e'; }
  else if (paceRatio <= 1.3) { msg = `Slightly fast · Ease to ${fmt(allowedPerDay)}/day`; color = '#f59e0b'; }
  else { msg = `Too fast · Only ${fmt(allowedPerDay)}/day left`; color = '#ef4444'; }

  return { rate, budgetRate, projected, remaining, allowedPerDay, paceRatio, msg, color, timePct, spendPct, daysLeft: left };
}

function CategoryCard({ cat, day, days, expanded, onToggle }) {
  const p = getPace(cat, day, days);
  const status = getStatus(p.spendPct);
  const color = getStatusColor(status);
  const barW = Math.min(p.spendPct * 100, 100);
  const label = cat.fixed ? 'Fixed' : p.spendPct > 1.5 ? 'Way over' : p.spendPct > 1 ? 'Over' : p.paceRatio > 1.3 ? 'Too fast' : p.paceRatio > 1.0 ? 'A bit fast' : p.spendPct === 0 ? '—' : 'On track';

  const f = "'DM Sans', sans-serif";
  const fm = "'Space Mono', monospace";

  return (
    <div onClick={onToggle} style={{ background: getStatusBg(status), borderRadius: 16, padding: '14px 16px', borderLeft: `4px solid ${color}`, cursor: 'pointer' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 20 }}>{cat.icon}</span>
          <span style={{ fontFamily: f, fontWeight: 600, fontSize: 14, color: '#1e293b' }}>{cat.name}</span>
        </div>
        <span style={{ fontFamily: f, fontSize: 11, fontWeight: 700, color: cat.fixed ? '#94a3b8' : color, background: cat.fixed ? '#f1f5f9' : `${color}15`, padding: '2px 10px', borderRadius: 20 }}>{label}</span>
      </div>

      <div style={{ height: 8, background: '#e2e8f0', borderRadius: 100, overflow: 'hidden', position: 'relative', marginBottom: 8 }}>
        <div style={{ position: 'absolute', left: `${p.timePct * 100}%`, top: -1, bottom: -1, width: 2.5, background: '#475569', zIndex: 2, borderRadius: 2 }} />
        <div style={{ height: '100%', width: `${barW}%`, background: `linear-gradient(90deg, ${color}88, ${color})`, borderRadius: 100, transition: 'width 0.5s ease' }} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontFamily: f, fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{fmt(cat.spent)}<span style={{ fontWeight: 400, color: '#94a3b8' }}> / {fmt(cat.budget)}</span></span>
        <span style={{ fontFamily: f, fontSize: 12, color: p.remaining >= 0 ? '#64748b' : color, fontWeight: p.remaining >= 0 ? 400 : 600 }}>
          {p.remaining >= 0 ? `${fmtShort(p.remaining)} left` : `${fmtShort(Math.abs(p.remaining))} over`}
        </span>
      </div>

      {!cat.fixed && cat.spent > 0 && (
        <div style={{ marginTop: 8, padding: '8px 10px', background: `${p.color}08`, borderRadius: 10, border: `1px solid ${p.color}18`, display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: p.color, flexShrink: 0 }} />
          <span style={{ fontFamily: f, fontSize: 12, color: '#475569', lineHeight: 1.3 }}>{p.msg}</span>
        </div>
      )}

      {expanded && !cat.fixed && cat.spent > 0 && (
        <div style={{ marginTop: 10, padding: '10px 12px', background: 'white', borderRadius: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px' }}>
          {[
            ['Your rate', `${fmt(p.rate)}/day`, p.color],
            ['Budget rate', `${fmt(p.budgetRate)}/day`, '#1e293b'],
            ['Projected total', fmt(p.projected), p.projected > cat.budget ? '#ef4444' : '#22c55e'],
            [`${p.daysLeft} days left`, `${fmt(p.allowedPerDay)}/day ok`, '#1e293b'],
          ].map(([lbl, val, c], i) => (
            <div key={i}>
              <div style={{ fontFamily: f, fontSize: 10, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5 }}>{lbl}</div>
              <div style={{ fontFamily: fm, fontSize: 15, fontWeight: 600, color: c }}>{val}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function HeroCard({ totalBudget, totalSpent, income, day, days, varBudget, varSpent }) {
  const rem = totalBudget - totalSpent;
  const pct = totalBudget > 0 ? totalSpent / totalBudget : 0;
  const color = getStatusColor(getStatus(pct));
  const timePct = day / days;
  const left = days - day;
  const varRem = varBudget - varSpent;
  const varDaily = left > 0 ? Math.max(0, varRem) / left : 0;
  const varRate = day > 0 ? varSpent / day : 0;
  const varPace = varBudget / days > 0 ? varRate / (varBudget / days) : 0;

  const f = "'DM Sans', sans-serif";
  const fm = "'Space Mono', monospace";

  return (
    <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', borderRadius: 24, padding: '24px 20px 20px', color: 'white', position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', top: -60, right: -60, width: 200, height: 200, borderRadius: '50%', background: `radial-gradient(circle, ${color}12, transparent)` }} />

      <div style={{ fontFamily: f, fontSize: 12, color: '#94a3b8', marginBottom: 4, fontWeight: 500, letterSpacing: 0.3 }}>TOTAL SPENT THIS MONTH</div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 }}>
        <div>
          <span style={{ fontFamily: fm, fontSize: 34, fontWeight: 700, letterSpacing: -1 }}>{fmt(totalSpent)}</span>
          <span style={{ fontFamily: f, fontSize: 15, color: '#94a3b8', marginLeft: 4 }}>/ {fmt(totalBudget)}</span>
        </div>
        <div style={{ background: `${color}20`, borderRadius: 12, padding: '6px 12px', textAlign: 'center' }}>
          <div style={{ fontFamily: fm, fontSize: 20, fontWeight: 700, color }}>{Math.round(pct * 100)}%</div>
          <div style={{ fontFamily: f, fontSize: 10, color: '#94a3b8' }}>used</div>
        </div>
      </div>

      <div style={{ height: 10, background: '#334155', borderRadius: 100, overflow: 'hidden', position: 'relative', marginBottom: 16 }}>
        <div style={{ position: 'absolute', left: `${timePct * 100}%`, top: -2, bottom: -2, width: 2.5, background: 'white', zIndex: 2, opacity: 0.5 }} />
        <div style={{ height: '100%', width: `${Math.min(pct * 100, 100)}%`, background: `linear-gradient(90deg, ${color}99, ${color})`, borderRadius: 100, transition: 'width 0.8s ease' }} />
      </div>

      <div style={{ background: '#1e293b', borderRadius: 14, padding: '12px 14px', border: '1px solid #334155', marginBottom: 14 }}>
        <div style={{ fontFamily: f, fontSize: 11, color: '#94a3b8', marginBottom: 6, fontWeight: 500 }}>VARIABLE SPENDING PACE</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontFamily: f, fontSize: 13, color: '#e2e8f0' }}>
            Spending <span style={{ fontFamily: fm, fontWeight: 700, color: varPace > 1.1 ? '#ef4444' : varPace > 0.9 ? '#f59e0b' : '#22c55e' }}>{fmt(varRate)}</span>/day
          </span>
          <span style={{ fontFamily: f, fontSize: 13, color: '#94a3b8' }}>
            budget <span style={{ fontFamily: fm, fontWeight: 600, color: '#e2e8f0' }}>{fmt(varBudget / days)}</span>/day
          </span>
        </div>
        {varRem > 0 && left > 0 ? (
          <div style={{ fontFamily: f, fontSize: 12, color: '#94a3b8', marginTop: 6 }}>
            You can spend <span style={{ fontFamily: fm, fontWeight: 600, color: '#22c55e' }}>{fmt(varDaily)}</span>/day for the next {left} days
          </div>
        ) : (
          <div style={{ fontFamily: f, fontSize: 12, color: '#ef4444', marginTop: 6, fontWeight: 500 }}>
            Variable budget tapped out — hold off for {left} days
          </div>
        )}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        {[
          [rem >= 0 ? fmt(rem) : `-${fmt(Math.abs(rem))}`, 'remaining', rem >= 0 ? '#22c55e' : '#ef4444'],
          [left.toString(), 'days left', 'white'],
          [fmt(income), 'income', 'white'],
        ].map(([val, lbl, c], i, arr) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
            <div style={{ textAlign: 'center', flex: 1 }}>
              <div style={{ fontFamily: fm, fontSize: 16, fontWeight: 600, color: c }}>{val}</div>
              <div style={{ fontFamily: f, fontSize: 11, color: '#94a3b8' }}>{lbl}</div>
            </div>
            {i < arr.length - 1 && <div style={{ width: 1, height: 30, background: '#334155' }} />}
          </div>
        ))}
      </div>
    </div>
  );
}

function AlertBanner({ categories }) {
  const over = categories.filter(c => !c.fixed && c.budget > 0 && c.spent / c.budget > 1);
  const near = categories.filter(c => !c.fixed && c.budget > 0 && c.spent / c.budget > 0.8 && c.spent / c.budget <= 1);
  const f = "'DM Sans', sans-serif";

  if (!over.length && !near.length) {
    return (
      <div style={{ background: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.15)', borderRadius: 14, padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 20 }}>✅</span>
        <span style={{ fontFamily: f, fontSize: 13, color: '#166534', fontWeight: 500 }}>All categories on track — nice work!</span>
      </div>
    );
  }

  return (
    <div style={{ background: over.length ? 'rgba(239,68,68,0.04)' : 'rgba(245,158,11,0.06)', border: `1px solid ${over.length ? 'rgba(239,68,68,0.12)' : 'rgba(245,158,11,0.15)'}`, borderRadius: 14, padding: '12px 16px' }}>
      {over.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: near.length ? 8 : 0 }}>
          <span style={{ fontSize: 16, lineHeight: 1.4 }}>🔴</span>
          <span style={{ fontFamily: f, fontSize: 13, color: '#7f1d1d', lineHeight: 1.4 }}><strong>{over.length} over budget</strong> — {over.map(c => c.name).join(', ')}</span>
        </div>
      )}
      {near.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          <span style={{ fontSize: 16, lineHeight: 1.4 }}>🟡</span>
          <span style={{ fontFamily: f, fontSize: 13, color: '#78350f', lineHeight: 1.4 }}><strong>{near.length} close</strong> — {near.map(c => c.name).join(', ')}</span>
        </div>
      )}
    </div>
  );
}

function LoadingScreen() {
  return (
    <div style={{ maxWidth: 420, margin: '0 auto', padding: '0 12px', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontFamily: "'DM Sans', sans-serif" }}>
      <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700, fontSize: 18, marginBottom: 16, animation: 'pulse 1.5s ease infinite' }}>GP</div>
      <div style={{ fontSize: 16, fontWeight: 600, color: '#1e293b', marginBottom: 4 }}>Loading budget data...</div>
      <div style={{ fontSize: 13, color: '#94a3b8' }}>Fetching from Google Sheets</div>
      <style>{`@keyframes pulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.1); opacity: 0.8; } }`}</style>
    </div>
  );
}

function ErrorScreen({ error, onRetry }) {
  return (
    <div style={{ maxWidth: 420, margin: '0 auto', padding: '40px 20px', textAlign: 'center', fontFamily: "'DM Sans', sans-serif" }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>😕</div>
      <div style={{ fontSize: 18, fontWeight: 600, color: '#1e293b', marginBottom: 8 }}>Couldn't load data</div>
      <div style={{ fontSize: 14, color: '#64748b', marginBottom: 20 }}>{error}</div>
      <button onClick={onRetry} style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 14, fontWeight: 600, padding: '10px 24px', borderRadius: 12, border: 'none', background: '#0f172a', color: 'white', cursor: 'pointer' }}>Try again</button>
    </div>
  );
}

export default function Home() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [showProblems, setShowProblems] = useState(false);
  const [expanded, setExpanded] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchBudgetData();
      setData(result);
    } catch (err) {
      setError(err.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  if (loading) return <LoadingScreen />;
  if (error) return <ErrorScreen error={error} onRetry={loadData} />;
  if (!data) return null;

  const { categories: cats, income, currentMonth, dayOfMonth, daysInMonth, lastFetched } = data;
  const totalBudget = cats.reduce((s, c) => s + c.budget, 0);
  const totalSpent = cats.reduce((s, c) => s + c.spent, 0);
  const varCats = cats.filter(c => !c.fixed);
  const varBudget = varCats.reduce((s, c) => s + c.budget, 0);
  const varSpent = varCats.reduce((s, c) => s + c.spent, 0);

  let filtered = cats;
  if (filter !== 'all') filtered = filtered.filter(c => c.group === filter);
  if (showProblems) filtered = filtered.filter(c => !c.fixed && c.budget > 0 && (c.spent / c.budget > 0.7 || (c.spent > 0 && c.spent / c.budget > (dayOfMonth / daysInMonth) * 1.2)));
  filtered = [...filtered].sort((a, b) => {
    if (a.fixed && !b.fixed) return 1;
    if (!a.fixed && b.fixed) return -1;
    return (b.budget > 0 ? b.spent / b.budget : 0) - (a.budget > 0 ? a.spent / a.budget : 0);
  });

  const btns = [
    { key: 'all', label: 'All' },
    { key: 'problems', label: '⚠️ Needs attention' },
    { key: 'living', label: 'Living' },
    { key: 'lifestyle', label: 'Lifestyle' },
    { key: 'family', label: 'Family' },
  ];

  const f = "'DM Sans', sans-serif";

  return (
    <div style={{ maxWidth: 420, margin: '0 auto', padding: '0 12px 40px', background: '#f8fafc', minHeight: '100vh', fontFamily: f }}>
      <div style={{ padding: '20px 0 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontFamily: "'Space Mono', monospace", fontSize: 20, fontWeight: 700, color: '#0f172a', margin: 0, letterSpacing: -0.5 }}>Potter Budget</h1>
          <div style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>{currentMonth} · Day {dayOfMonth} of {daysInMonth}</div>
        </div>
        <button onClick={loadData} style={{ width: 40, height: 40, borderRadius: '50%', background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 700, fontSize: 14, border: 'none', cursor: 'pointer' }} title="Refresh data">GP</button>
      </div>

      <HeroCard totalBudget={totalBudget} totalSpent={totalSpent} income={income} day={dayOfMonth} days={daysInMonth} varBudget={varBudget} varSpent={varSpent} />

      <div style={{ marginTop: 12 }}><AlertBanner categories={cats} /></div>

      <div style={{ display: 'flex', gap: 6, marginTop: 16, overflowX: 'auto', paddingBottom: 4, WebkitOverflowScrolling: 'touch' }}>
        {btns.map(btn => {
          const active = (btn.key === 'problems' && showProblems) || (btn.key !== 'problems' && !showProblems && filter === btn.key);
          return (
            <button key={btn.key} onClick={() => { if (btn.key === 'problems') { setShowProblems(!showProblems); if (!showProblems) setFilter('all'); } else { setShowProblems(false); setFilter(btn.key); } }}
              style={{ fontFamily: f, fontSize: 12, fontWeight: 600, padding: '6px 14px', borderRadius: 20, border: 'none', cursor: 'pointer', whiteSpace: 'nowrap', background: active ? '#0f172a' : 'white', color: active ? 'white' : '#64748b', boxShadow: active ? 'none' : '0 1px 2px rgba(0,0,0,0.05)' }}>
              {btn.label}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 12, marginTop: 12, marginBottom: 4, padding: '0 4px', flexWrap: 'wrap' }}>
        {[{ c: '#22c55e', l: 'On track' }, { c: '#f59e0b', l: 'Watch it' }, { c: '#ef4444', l: 'Over' }].map(i => (
          <div key={i.l} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: i.c }} />
            <span style={{ fontSize: 11, color: '#94a3b8' }}>{i.l}</span>
          </div>
        ))}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <div style={{ width: 2.5, height: 10, background: '#475569', borderRadius: 1 }} />
          <span style={{ fontSize: 11, color: '#94a3b8' }}>Month pace</span>
        </div>
        <span style={{ fontSize: 11, color: '#94a3b8', fontStyle: 'italic' }}>Tap for detail</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
        {filtered.map(cat => (
          <CategoryCard key={cat.name} cat={cat} day={dayOfMonth} days={daysInMonth} expanded={expanded === cat.name} onToggle={() => setExpanded(expanded === cat.name ? null : cat.name)} />
        ))}
      </div>

      {!filtered.length && <div style={{ textAlign: 'center', padding: '40px 20px', color: '#94a3b8', fontSize: 14 }}>Nothing to show — all good here!</div>}

      <div style={{ textAlign: 'center', marginTop: 24, fontSize: 11, color: '#cbd5e1' }}>
        Updated: {lastFetched} · Tap GP to refresh
      </div>
    </div>
  );
}
