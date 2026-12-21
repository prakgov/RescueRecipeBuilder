#!/usr/bin/env node
// Build src/data/nutrition.json from the curated map and USDA SR Legacy rows.
//
// Usage: node scripts/build-nutrition.mjs <path to tempolife-foods.csv>
//
// The CSV comes from the tempo-food-db npm package (CC-BY-4.0, TempoLife),
// which republishes USDA FoodData Central SR Legacy data (public domain).
// Only rows with source "usda_sr_legacy" are used. The output is committed,
// so the app and CI never need the dataset.

import fs from 'node:fs';
import path from 'node:path';
import { SOURCES } from './nutrition-sources.mjs';

/** Minimal CSV parser: quoted fields, doubled quotes, commas inside quotes. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  const [head, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const round1 = (n) => Math.round(n * 10) / 10;

function per100g(row) {
  return {
    kcal: Math.round(Number(row.calories)),
    proteinG: round1(Number(row.protein)),
    fatG: round1(Number(row.fat)),
    carbsG: round1(Number(row.carbs)),
  };
}

export function buildTable(csvRows) {
  const usda = new Map();
  for (const r of csvRows) {
    if (r.source === 'usda_sr_legacy' && !usda.has(r.name)) usda.set(r.name, r); // first row wins
  }
  const find = (name) => {
    const row = usda.get(name);
    if (!row) throw new Error(`USDA row not found: "${name}"`);
    return row;
  };

  const foods = {};
  const aliases = {};
  for (const s of SOURCES) {
    const food = s.zero ? { kcal: 0, proteinG: 0, fatG: 0, carbsG: 0, usda: null } : { ...per100g(find(s.usda)), usda: s.usda };
    if (s.cooked) food.cooked = { ...per100g(find(s.cooked)), usda: s.cooked };
    if (s.each) food.each = s.each;
    if (s.units) food.units = s.units;
    if (s.gPerMl) food.gPerMl = s.gPerMl;
    if (foods[s.key]) throw new Error(`Duplicate key: ${s.key}`);
    foods[s.key] = food;
    for (const a of s.aliases ?? []) {
      if (aliases[a] || foods[a]) throw new Error(`Duplicate alias: ${a}`);
      aliases[a] = s.key;
    }
  }
  return {
    about:
      'Calories and macros per 100 g. Source: USDA FoodData Central, SR Legacy (public domain), ' +
      'via the tempo-food-db dataset by TempoLife (CC-BY-4.0). Gram weights and densities are curated estimates.',
    foods,
    aliases,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const csvPath = process.argv[2];
  if (!csvPath) {
    console.error('Usage: node scripts/build-nutrition.mjs <tempolife-foods.csv>');
    process.exit(1);
  }
  const table = buildTable(parseCsv(fs.readFileSync(csvPath, 'utf8')));
  const out = path.resolve('src/data/nutrition.json');
  fs.writeFileSync(out, JSON.stringify(table, null, 1) + '\n');
  console.log(`Wrote ${Object.keys(table.foods).length} foods and ${Object.keys(table.aliases).length} aliases to ${out}`);
}
