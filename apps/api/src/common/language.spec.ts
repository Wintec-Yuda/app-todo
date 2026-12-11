import { langFromHeader } from './language.js';

describe('langFromHeader', () => {
  it('memakai bahasa Indonesia kalau header kosong atau tidak didukung', () => {
    expect(langFromHeader(undefined)).toBe('id');
    expect(langFromHeader('')).toBe('id');
    expect(langFromHeader('fr-FR,de;q=0.8')).toBe('id');
  });

  it('mengenali id dan en, termasuk dengan kode negara', () => {
    expect(langFromHeader('en')).toBe('en');
    expect(langFromHeader('en-US,en;q=0.9')).toBe('en');
    expect(langFromHeader('id-ID')).toBe('id');
  });

  it('mengikuti urutan dan nilai q', () => {
    expect(langFromHeader('fr, en;q=0.5, id;q=0.8')).toBe('id');
    expect(langFromHeader('id;q=0, en')).toBe('en');
  });
});
