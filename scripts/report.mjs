import { appendFileSync, copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const writeJson = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n');
const percent = (part, total) => total ? Math.round(part / total * 10000) / 100 : null;
const show = value => value === null ? '—' : value;

export function updateHistory(previous, run, limit = 20) {
    // Повторная генерация отчёта одного запуска не увеличивает выборку.
    return [...previous.filter(item => item.id !== run.id), run].slice(-limit);
}

export function summarize(runs) {
    const groups = new Map();
    for (const run of runs) {
        for (const result of run.results) {
            if (!groups.has(result.id)) groups.set(result.id, { id: result.id, name: result.name, samples: [] });
            groups.get(result.id).samples.push(result);
        }
    }
    const tests = [...groups.values()].map(({ id, name, samples }) => {
        const passed = samples.filter(sample => sample.status === 'passed').length;
        const failed = samples.filter(sample => sample.status === 'failed').length;
        const broken = samples.filter(sample => sample.status === 'broken').length;
        const skipped = samples.filter(sample => sample.status === 'skipped').length;
        const unknown = samples.length - passed - failed - broken - skipped;
        const executed = passed + failed + broken;
        const durations = samples.filter(sample => ['passed', 'failed', 'broken'].includes(sample.status))
            .map(sample => sample.durationMs).filter(Number.isFinite).sort((a, b) => a - b);
        return { id, name, samples: samples.length, executed, passed, failed, broken, skipped, unknown,
            passRate: percent(passed, executed),
            meanDurationMs: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null,
            p95DurationMs: durations.length ? durations[Math.ceil(durations.length * 0.95) - 1] : null,
            mixedOutcomes: passed > 0 && failed + broken > 0 };
    }).sort((a, b) => a.id.localeCompare(b.id));
    const executed = tests.reduce((sum, item) => sum + item.executed, 0);
    const passed = tests.reduce((sum, item) => sum + item.passed, 0);
    return { runs: runs.length, executed, passed, passRate: percent(passed, executed),
        successfulRuns: runs.filter(run => run.complete && run.results.every(item => item.status === 'passed')).length,
        mixedOutcomeTests: tests.filter(item => item.mixedOutcomes).length, tests };
}

export function markdown(metrics) {
    const lines = [
        '## Стабильность UI-тестов', '',
        `Выборка: ${metrics.runs} прогонов (окно до 20). Успешные полные прогоны: ${metrics.successfulRuns}.`,
        `Успешные выполнения: ${metrics.passed}/${metrics.executed}; доля: ${show(metrics.passRate)}%.`,
        `Тестов с успешными и неуспешными исходами: ${metrics.mixedOutcomeTests}.`, '',
        '| Тест | Выполнено | Passed | Failed | Broken | Skipped | Unknown | Успех, % | Среднее, мс | P95, мс | Смешанные исходы |',
        '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|',
        ...metrics.tests.map(test => `| ${test.name.replaceAll('|', '\\|').replaceAll('\n', ' ')} | ${test.executed} | ${test.passed} | ${test.failed} | ${test.broken} | ${test.skipped} | ${test.unknown} | ${show(test.passRate)} | ${show(test.meanDurationMs)} | ${show(test.p95DurationMs)} | ${test.mixedOutcomes ? 'да' : 'нет'} |`), '',
        'Успех = passed / (passed + failed + broken). Skipped и unknown показаны отдельно.',
        'Смешанные исходы — сигнал для анализа; сами по себе не доказывают flaky-поведение.',
        'Автоматические повторы отключены. Небольшой выборки недостаточно для уверенной оценки стабильности.', ''
    ];
    return lines.join('\n');
}

export function collect(root = process.cwd(), env = process.env) {
    const resultsDir = join(root, 'target/allure-results');
    const output = join(root, 'target/stability');
    const historyDir = join(root, '.ci-history');
    mkdirSync(output, { recursive: true });
    mkdirSync(historyDir, { recursive: true });
    const files = existsSync(resultsDir) ? readdirSync(resultsDir).filter(file => file.endsWith('-result.json')) : [];
    if (!files.length) {
        const note = 'Не найдено результатов Allure. Метрики не рассчитаны: проверьте сборку и запуск JUnit.\n';
        writeFileSync(join(output, 'summary.md'), note);
        if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, note);
        throw new Error(note);
    }
    const raw = files.map(file => ({ file, data: readJson(join(resultsDir, file)) }));
    const results = raw.map(({ data }) => ({ id: data.historyId || data.fullName, name: data.name,
        status: data.status || 'unknown',
        durationMs: Number.isFinite(data.start) && Number.isFinite(data.stop) ? Math.max(0, data.stop - data.start) : null }));
    if (new Set(results.map(item => item.id)).size !== results.length) {
        throw new Error('В allure-results есть повторные результаты теста. Начинайте прогон с mvn clean test.');
    }
    const historyFile = join(historyDir, 'stability.json');
    const previous = existsSync(historyFile) ? readJson(historyFile) : [];
    const runId = env.GITHUB_RUN_ID ? `${env.GITHUB_RUN_ID}-${env.GITHUB_RUN_ATTEMPT || 1}`
        : results.map(item => item.id).sort().join('-') + '-' + Math.max(...raw.map(item => item.data.start));
    const expectedCount = Number(env.EXPECTED_TEST_COUNT || 6);
    const run = { id: runId, timestamp: new Date().toISOString(),
        complete: results.length === expectedCount, results };
    const runs = updateHistory(previous, run);
    const metrics = summarize(runs);
    const summary = markdown(metrics) + (run.complete ? '' : `\nВнимание: текущий прогон неполный, ожидалось ${expectedCount} тестов.\n`);
    writeJson(historyFile, runs);
    writeJson(join(output, 'metrics.json'), metrics);
    writeFileSync(join(output, 'summary.md'), summary);
    const columns = ['id', 'name', 'samples', 'executed', 'passed', 'failed', 'broken', 'skipped', 'unknown', 'passRate', 'meanDurationMs', 'p95DurationMs', 'mixedOutcomes'];
    const csv = value => '"' + String(value ?? '').replaceAll('"', '""') + '"';
    writeFileSync(join(output, 'metrics.csv'), [columns.join(','), ...metrics.tests.map(test => columns.map(key => csv(test[key])).join(','))].join('\n') + '\n');
    if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, summary);
    // В каждом тесте Allure есть вложение с текущей метрикой стабильности.
    for (const { file, data } of raw) {
        const id = data.historyId || data.fullName;
        const test = metrics.tests.find(item => item.id === id);
        const source = `${data.uuid}-stability.txt`;
        writeFileSync(join(resultsDir, source), markdown({ ...metrics, tests: [test] }));
        data.attachments = [...(data.attachments || []).filter(item => item.name !== 'Стабильность теста'),
            { name: 'Стабильность теста', source, type: 'text/plain' }];
        writeJson(join(resultsDir, file), data);
    }
    const savedAllure = join(historyDir, 'allure');
    if (existsSync(savedAllure)) cpSync(savedAllure, join(resultsDir, 'history'), { recursive: true });
    const properties = {
        'Base URL': env.BASE_URL || 'https://automationintesting.online',
        'Browser': 'Chrome headless', 'OS': process.platform,
        'Stability runs': metrics.runs, 'Successful executions (%)': show(metrics.passRate),
        'Tests with mixed outcomes': metrics.mixedOutcomeTests,
        'Commit': env.GITHUB_SHA || 'local', 'Branch': env.GITHUB_REF_NAME || 'local'
    };
    writeFileSync(join(resultsDir, 'environment.properties'), Object.entries(properties)
        .map(([key, value]) => `${key.replaceAll(' ', '\\ ')}=${value}`).join('\n') + '\n');
    const executor = env.GITHUB_RUN_ID ? {
        name: 'GitHub Actions', type: 'github',
        buildName: `UI tests #${env.GITHUB_RUN_NUMBER}, attempt ${env.GITHUB_RUN_ATTEMPT}`,
        buildOrder: Number(env.GITHUB_RUN_NUMBER) * 1000 + Number(env.GITHUB_RUN_ATTEMPT || 1),
        buildUrl: `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`
    } : { name: 'Local Maven', type: 'maven', buildName: `Local run ${runs.length}`, buildOrder: runs.length };
    writeJson(join(resultsDir, 'executor.json'), executor);
    console.log(summary);
    if (!run.complete) throw new Error(`Неполный прогон: получено ${results.length}, ожидалось ${expectedCount} тестов`);
    return metrics;
}

export function saveHistory(root = process.cwd()) {
    const source = join(root, 'target/allure-report/history');
    if (!existsSync(join(source, 'history.json'))) throw new Error('Allure history не сформирована');
    const destination = join(root, '.ci-history/allure');
    mkdirSync(destination, { recursive: true });
    for (const file of readdirSync(source)) copyFileSync(join(source, file), join(destination, file));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    try {
        if (process.argv[2] === 'collect') collect();
        else if (process.argv[2] === 'save-history') saveHistory();
        else throw new Error('Usage: node scripts/report.mjs collect|save-history');
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}
