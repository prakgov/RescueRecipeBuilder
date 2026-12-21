import { describe, expect, it } from 'vitest';
import { buildTable, parseCsv } from './build-nutrition.mjs';
import { SOURCES } from './nutrition-sources.mjs';
import TABLE from '../src/data/nutrition.json';

describe('build-nutrition', () => {
  it('parses quoted CSV fields with commas and doubled quotes', () => {
    const rows = parseCsv('name,calories,source\n"Onions, raw",40,usda_sr_legacy\n"Say ""hi""",1,x\n');
    expect(rows).toEqual([
      { name: 'Onions, raw', calories: '40', source: 'usda_sr_legacy' },
      { name: 'Say "hi"', calories: '1', source: 'x' },
    ]);
  });

  it('uses only USDA SR Legacy rows and fails loudly on a missing one', () => {
    const rows = [{ name: 'Onions, raw', calories: '40', protein: '1.1', fat: '0.1', carbs: '9.3', source: 'curated' }];
    expect(() => buildTable(rows)).toThrow(/USDA row not found/);
  });

  it('the committed table covers every curated food', () => {
    expect(Object.keys(TABLE.foods).sort()).toEqual(SOURCES.map((s) => s.key).sort());
  });
});
