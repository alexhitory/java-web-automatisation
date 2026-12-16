import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { collect, summarize, updateHistory } from './report.mjs';

const sample = (status, durationMs = 100) => ({ id: 'one', name: 'Test', status, durationMs });
const run = (id, ...results) => ({ id, complete: true, results });

test('pass rate counts failed and broken, but does not count skipped or unknown as passed', () => {
    const metrics = summarize(['passed', 'failed', 'broken', 'skipped', 'unknown'].map((status, i) => run(i, sample(status))));
    assert.equal(metrics.passRate, 33.33);
    assert.equal(metrics.tests[0].skipped, 1);
    assert.equal(metrics.tests[0].unknown, 1);
    assert.equal(metrics.tests[0].mixedOutcomes, true);
    assert.equal(metrics.successfulRuns, 1);
});

test('all skipped gives no pass rate; a single passing sample is not a mixed outcome', () => {
    assert.equal(summarize([run('a', sample('skipped'))]).passRate, null);
    assert.equal(summarize([run('a', sample('passed'))]).mixedOutcomeTests, 0);
});

test('history retains last 20 runs and report regeneration is idempotent', () => {
    let runs = [];
    for (let i = 0; i < 25; i++) runs = updateHistory(runs, run(i, sample('passed')));
    assert.equal(runs.length, 20);
    assert.equal(runs[0].id, 5);
    runs = updateHistory(runs, run(24, sample('failed')));
    assert.equal(runs.length, 20);
    assert.equal(runs.at(-1).results[0].status, 'failed');
});

test('duration mean and P95 use executed samples and ignore missing duration', () => {
    const metrics = summarize([run(1, sample('passed', 100)), run(2, sample('failed', 300)),
        run(3, sample('skipped', 0)), run(4, sample('broken', null))]);
    assert.equal(metrics.tests[0].meanDurationMs, 200);
    assert.equal(metrics.tests[0].p95DurationMs, 300);
});

test('missing test does not turn a partial suite into a successful run', () => {
    assert.equal(summarize([{ ...run(1, sample('passed')), complete: false }]).successfulRuns, 0);
});

test('collector writes artifacts, attaches metrics, and does not duplicate the same launch', () => {
    const root = mkdtempSync(join(tmpdir(), 'booker-metrics-'));
    const results = join(root, 'target/allure-results');
    mkdirSync(results, { recursive: true });
    writeFileSync(join(results, 'one-result.json'), JSON.stringify({ uuid: 'abc', historyId: 'one', name: 'Test',
        status: 'passed', start: 100, stop: 300 }));
    const env = { EXPECTED_TEST_COUNT: '1' };
    collect(root, env);
    assert.equal(collect(root, env).runs, 1);
    const result = JSON.parse(readFileSync(join(results, 'one-result.json'), 'utf8'));
    assert.equal(result.attachments.length, 1);
    assert.match(readFileSync(join(root, 'target/stability/metrics.csv'), 'utf8'), /100/);
    assert.throws(() => collect(mkdtempSync(join(tmpdir(), 'booker-empty-')), env), /Не найдено результатов/);
});
