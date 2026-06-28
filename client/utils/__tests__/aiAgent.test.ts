import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNoteToCardPlan, generateCoachInsight } from '../aiAgent';

test('buildNoteToCardPlan creates actionable card suggestions', () => {
  const plan = buildNoteToCardPlan('微积分导数与积分', '今天学习了导数的定义、链式法则和积分换元法。');

  assert.ok(plan.cards.length > 0);
  assert.ok(plan.keywords.length > 0);
  assert.match(plan.summary, /导数|积分|链式/i);
  assert.ok(plan.nextActions.length > 0);
});

test('generateCoachInsight produces a useful study recommendation', () => {
  const insight = generateCoachInsight({
    notesCount: 3,
    cardCount: 4,
    dueCount: 2,
    streakDays: 6,
    progress: 60,
    objective: '准备数学考试',
  });

  assert.ok(insight.title.length > 0);
  assert.ok(insight.message.length > 0);
  assert.ok(insight.actions.length > 0);
  assert.ok(insight.priority.length > 0);
});
