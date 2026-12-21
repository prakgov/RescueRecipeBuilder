/**
 * A small Gherkin runner on top of Vitest.
 *
 * Feature files are plain Gherkin (Feature, Rule, Background, Scenario, Scenario
 * Outline + Examples, Given/When/Then/And/But, data tables), so they can move
 * to a full tool such as Cucumber later without changes.
 *
 * Step patterns use Cucumber-style placeholders:
 *   {int} {float} {string} ("quoted") {word}
 * or a plain RegExp. Each scenario gets a fresh `world` object, passed as the
 * first argument to every step.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'vitest';

const STEP_RE = /^(Given|When|Then|And|But|\*)\s+(.*)$/;

/** Parse Gherkin text into { name, background, scenarios }. */
export function parseFeature(text) {
  const feature = { name: '', background: [], scenarios: [] };
  let current = null; // the step list being filled
  let outline = null; // scenario outline waiting for Examples
  let examplesHeader = null;
  let lastStep = null;
  let description = false; // free text allowed right after a header
  let rule = ''; // current Rule: name, used as a prefix for its scenarios

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('@')) continue;

    if (line.startsWith('Feature:')) {
      feature.name = line.slice(8).trim();
      description = true;
    } else if (line.startsWith('Rule:')) {
      rule = line.slice(5).trim();
      current = null;
      outline = null;
      description = true;
    } else if (line.startsWith('Background:')) {
      current = feature.background;
      outline = null;
      description = true;
    } else if (/^Scenario( Outline| Template)?:/.test(line)) {
      const isOutline = /^Scenario (Outline|Template):/.test(line);
      const name = line.replace(/^Scenario( Outline| Template)?:/, '').trim();
      const scenario = { name: rule ? `${rule} › ${name}` : name, steps: [], outline: isOutline, examples: [] };
      feature.scenarios.push(scenario);
      current = scenario.steps;
      outline = isOutline ? scenario : null;
      examplesHeader = null;
      description = true;
    } else if (line.startsWith('Examples:') || line.startsWith('Scenarios:')) {
      if (!outline) throw new Error(`Examples without a Scenario Outline: "${line}"`);
      current = null;
      examplesHeader = null;
    } else if (line.startsWith('|')) {
      const cells = line
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      if (outline && current === null) {
        // a row of an Examples table
        if (!examplesHeader) examplesHeader = cells;
        else outline.examples.push(Object.fromEntries(examplesHeader.map((h, i) => [h, cells[i]])));
      } else if (lastStep) {
        (lastStep.table ||= []).push(cells);
      } else {
        throw new Error(`Table row outside a step: "${line}"`);
      }
    } else {
      const m = line.match(STEP_RE);
      if (!m && description) continue; // description text under a header
      if (!m || !current) throw new Error(`Unrecognised Gherkin line: "${line}"`);
      description = false;
      lastStep = { keyword: m[1], text: m[2] };
      current.push(lastStep);
    }
  }

  // Expand outlines into one scenario per Examples row
  feature.scenarios = feature.scenarios.flatMap((s) => {
    if (!s.outline) return [s];
    if (!s.examples.length) throw new Error(`Scenario Outline "${s.name}" has no Examples`);
    return s.examples.map((row) => {
      const fill = (t) => t.replace(/<([^>]+)>/g, (_, k) => (k in row ? row[k] : `<${k}>`));
      return {
        name: `${fill(s.name)} (${Object.values(row).join(', ')})`,
        steps: s.steps.map((st) => ({ ...st, text: fill(st.text), table: st.table?.map((r) => r.map(fill)) })),
      };
    });
  });
  return feature;
}

/** Turn a Cucumber expression into a RegExp plus value converters. */
export function compilePattern(pattern) {
  if (pattern instanceof RegExp) return { re: pattern, convert: [] };
  const convert = [];
  const escaped = pattern.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  const source = escaped.replace(/\{(int|float|string|word)\}/g, (_, type) => {
    convert.push(type);
    if (type === 'int') return '(-?\\d+)';
    if (type === 'float') return '(-?\\d+(?:\\.\\d+)?)';
    if (type === 'string') return '"([^"]*)"';
    return '([^\\s]+)';
  });
  return { re: new RegExp(`^${source}$`), convert };
}

function matchStep(steps, text) {
  for (const step of steps) {
    const { re, convert } = step.compiled;
    const m = text.match(re);
    if (m) {
      const args = m.slice(1).map((v, i) => {
        const type = convert[i];
        return type === 'int' ? parseInt(v, 10) : type === 'float' ? parseFloat(v) : v;
      });
      return { step, args };
    }
  }
  return null;
}

/**
 * Register a feature file's scenarios as Vitest tests.
 * @param {string} file feature path, relative to the repo root
 * @param {Array<[string|RegExp, Function]>} definitions step patterns and handlers
 * @param {{ world?: () => object }} [options] factory for each scenario's world
 */
export function runFeature(file, definitions, options = {}) {
  const text = fs.readFileSync(path.resolve(process.cwd(), file), 'utf8');
  const feature = parseFeature(text);
  const steps = definitions.map(([pattern, fn]) => ({ pattern, fn, compiled: compilePattern(pattern) }));

  describe(`Feature: ${feature.name}`, () => {
    for (const scenario of feature.scenarios) {
      it(`Scenario: ${scenario.name}`, async () => {
        const world = options.world ? options.world() : {};
        for (const s of [...feature.background, ...scenario.steps]) {
          const found = matchStep(steps, s.text);
          if (!found) throw new Error(`Undefined step: ${s.keyword} ${s.text}`);
          await found.step.fn(world, ...found.args, s.table);
        }
      });
    }
  });
}
