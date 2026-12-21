import { describe, it, expect } from 'vitest';
import { parseFeature, compilePattern } from './gherkin.js';

describe('Gherkin runner', () => {
  it('parses background, scenarios and data tables', () => {
    const f = parseFeature(`
# comment
@tag
Feature: Sample
  Background:
    Given a base
  Scenario: One
    Given a table
      | name | kcal |
      | rice | 130  |
    When something happens
    Then it works
`);
    expect(f.name).toBe('Sample');
    expect(f.background).toEqual([{ keyword: 'Given', text: 'a base' }]);
    expect(f.scenarios).toHaveLength(1);
    expect(f.scenarios[0].steps[0].table).toEqual([
      ['name', 'kcal'],
      ['rice', '130'],
    ]);
  });

  it('expands Scenario Outlines with Examples', () => {
    const f = parseFeature(`
Feature: Outline
  Scenario Outline: Age <age>
    Given I am <age> years old
    Then I see "<result>"
    Examples:
      | age | result |
      | 17  | no     |
      | 30  | yes    |
`);
    expect(f.scenarios.map((s) => s.steps[0].text)).toEqual(['I am 17 years old', 'I am 30 years old']);
    expect(f.scenarios[1].steps[1].text).toBe('I see "yes"');
  });

  it('rejects unknown lines and outlines without examples', () => {
    expect(() => parseFeature('Feature: X\n  Scenario: Y\n    Given a\n    Maybe this')).toThrow(/Unrecognised/);
    expect(() => parseFeature('Feature: X\n  Scenario Outline: Y\n    Given <a>')).toThrow(/no Examples/);
  });

  it('skips description text under headers', () => {
    const f = parseFeature('Feature: X\n  As a user\n  I want Y\n  Scenario: Z\n    Some context\n    Given a');
    expect(f.scenarios[0].steps).toEqual([{ keyword: 'Given', text: 'a' }]);
  });

  it('groups scenarios under a Rule', () => {
    const f = parseFeature('Feature: X\n  Rule: Safe\n    Some text\n    Scenario: A\n      Given a\n  Rule: Fast\n    Scenario: B\n      Given b');
    expect(f.scenarios.map((s) => s.name)).toEqual(['Safe › A', 'Fast › B']);
  });

  it('compiles Cucumber expressions', () => {
    const { re, convert } = compilePattern('I weigh {float} kg and am {int} with goal {string}');
    const m = 'I weigh 80.5 kg and am 30 with goal "recomp"'.match(re);
    expect(m.slice(1)).toEqual(['80.5', '30', 'recomp']);
    expect(convert).toEqual(['float', 'int', 'string']);
  });
});
