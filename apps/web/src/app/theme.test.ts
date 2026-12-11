import { readFileSync } from 'node:fs';
import path from 'node:path';
import { colors } from '@app-todo/shared';

/** Warna di globals.css harus sama dengan packages/shared (sumber yang juga dipakai mobile). */
describe('warna tema web', () => {
  const css = readFileSync(path.join(__dirname, 'globals.css'), 'utf8');

  it.each(Object.entries(colors.light))('--%s sama dengan shared', (name, value) => {
    const variable = name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    const match = css.match(new RegExp(`--${variable}:\\s*(#[0-9A-Fa-f]{6});`));
    expect(match?.[1]?.toUpperCase()).toBe(value);
  });
});
