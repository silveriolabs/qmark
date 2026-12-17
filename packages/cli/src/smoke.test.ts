import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileComposeDirectory, compileComposeYaml } from '@silverio-labs/qmark-core';
import { writeQuizPdf } from './export-pdf';
import { loadCompileInput } from './load-input';

const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../..');
const samplesDir = resolve(repoRoot, '_quiz_samples');

const files = loadCompileInput(samplesDir);
assert.ok(files.length >= 1);

const ast = compileComposeDirectory(files);
assert.equal(ast.name, 'Quiz 1 + Simple Medical Quiz + Simple Science Quiz');
assert.ok(ast.sections.length >= 1);
assert.ok(ast.sources?.includes('qmark-compose.yml'));
assert.ok(ast.sources?.includes('1-medical-quiz.qmc.yml'));
assert.ok(ast.sources?.includes('2-science-quiz.qmc.yml'));

const pdfYaml = (preview: string) => `version: "1.0.0"
name: PDF fixture
${preview}sections:
  - sectionType: Warmup
    goal: Basics
    instructions: Pick one.
    questions:
      - question: Two plus two?
        type: multiple-choice
        options: ["3", "4", "5"]
        answer: "4"
`;

const countPages = (path: string): number =>
  (readFileSync(path, 'latin1').match(/\/Type \/Page\b/g) ?? []).length;

async function checkAnswerPreviewPdf(): Promise<void> {
  const pdfDir = mkdtempSync(join(tmpdir(), 'qmark-pdf-'));
  try {
    const withAnswers = join(pdfDir, 'with-answers.pdf');
    const questionsOnly = join(pdfDir, 'questions-only.pdf');
    await writeQuizPdf(compileComposeYaml(pdfYaml('')), withAnswers, { tier: 'pro', photos: new Map() });
    await writeQuizPdf(compileComposeYaml(pdfYaml('answer-preview: false\n')), questionsOnly, {
      tier: 'pro',
      photos: new Map(),
    });
    // title, section intro, question, answer, answer key
    assert.equal(countPages(withAnswers), 5);
    // title, section intro, question
    assert.equal(countPages(questionsOnly), 3);
  } finally {
    rmSync(pdfDir, { recursive: true, force: true });
  }
}

checkAnswerPreviewPdf().then(
  () => console.log('cli smoke tests passed'),
  (error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  },
);
