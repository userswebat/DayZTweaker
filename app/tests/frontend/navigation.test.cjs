const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../src/DayZTweaker.App/wwwroot/app.js'), 'utf8');
const syncSource = source.slice(source.indexOf('function syncLangButton(){'), source.indexOf('// Оверлей на время смены языка'));

for (const [lang, target] of [['ru', 'EN'], ['en', 'RU']]) {
  test(`language button offers ${target} in ${lang} without a hover tooltip`, () => {
    const code = { textContent: '' };
    const button = {
      querySelector: selector => selector === '.lang-code' ? code : null,
      attributes: {},
      setAttribute(name, value) { this.attributes[name] = value; },
      set textContent(value) { throw new Error('Replacing the button text destroys its sidebar label'); }
    };
    const context = vm.createContext({
      document: { getElementById: id => id === 'langBtn' ? button : null },
      I18N: { lang }, t: () => lang === 'ru' ? 'Язык интерфейса' : 'Interface language'
    });
    vm.runInContext(syncSource + '\nsyncLangButton();', context);
    assert.equal(code.textContent, target);
    assert.ok(button.attributes['aria-label'].includes(target));
    assert.equal(button.title, undefined);
  });
}
