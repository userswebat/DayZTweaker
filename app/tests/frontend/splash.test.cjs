const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../src/DayZTweaker.App/wwwroot/app.js'), 'utf8');
const splashSource = source.slice(source.indexOf('function hideSplash(){'), source.indexOf('(function bgfx(){'));

function startSplash(reducedMotion) {
  let now = 0, nextId = 0;
  const scheduled = new Map();
  const elements = {};
  function element(id) {
    const classes = new Set();
    return elements[id] = {
      style: {}, textContent: id === 'splashPct' ? '0%' : '', attributes: {}, animations: [],
      classList: { contains: name => classes.has(name), add: name => classes.add(name) },
      setAttribute(name, value) { this.attributes[name] = value; },
      remove() { this.removed = true; },
      animate(frames, options) {
        const started = now;
        const animation = {
          frames, cancelled: false,
          effect: { getComputedTiming: () => ({ progress: Math.min(1, (now - started) / options.duration) }) },
          cancel() { this.cancelled = true; }
        };
        this.animations.push(animation);
        return animation;
      }
    };
  }
  ['splash', 'splashBar', 'splashPct'].forEach(element);
  elements.splashBar.parentElement = element('progress');
  const schedule = (callback, delay) => {
    const id = ++nextId;
    scheduled.set(id, { at: now + delay, callback });
    return id;
  };
  const context = vm.createContext({
    document: { getElementById: id => elements[id]?.removed ? null : elements[id] },
    matchMedia: () => ({ matches: reducedMotion }),
    requestAnimationFrame: callback => schedule(callback, 16),
    cancelAnimationFrame: id => scheduled.delete(id),
    setTimeout: schedule, clearTimeout: id => scheduled.delete(id),
    // Keep the dashboard pending to exercise both the initial fill and timeout.
    loadHome: () => new Promise(() => {}),
    homePoller: { start() {} },
    ...Object.fromEntries(['initBackupPager', 'syncInitialLanguage', 'loadGraphics', 'loadWinTweaks', 'loadBinds', 'refreshProfiles',
      'loadStats', 'loadSettings', 'loadProfile', 'upgradeSwitches'].map(name => [name, () => {}]))
  });
  vm.runInContext(splashSource, context);
  return {
    elements,
    advanceTo(time) {
      for (;;) {
        const next = [...scheduled].sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!next || next[1].at > time) break;
        now = next[1].at;
        scheduled.delete(next[0]);
        next[1].callback(now);
      }
      now = time;
    },
    finishAgain() { vm.runInContext('finishSplash()', context); }
  };
}

for (const reducedMotion of [false, true]) {
  test(`starts at 0% and fills gradually with reduced motion ${reducedMotion}`, () => {
    const splash = startSplash(reducedMotion);
    assert.equal(splash.elements.splashPct.textContent, '0%');
    assert.equal(splash.elements.splashBar.animations.length, 1);
    assert.match(splash.elements.splashBar.animations[0].frames[0].transform, /scaleX\(0\.0+\)/);
    splash.advanceTo(100);
    const early = parseInt(splash.elements.splashPct.textContent);
    assert.ok(early > 0 && early < 10, `early progress must be gradual, got ${early}%`);
    splash.advanceTo(1000);
    const later = parseInt(splash.elements.splashPct.textContent);
    assert.ok(later > early && later < 82);
  });

  test(`finishes once after timeout with reduced motion ${reducedMotion}`, () => {
    const splash = startSplash(reducedMotion);
    splash.advanceTo(7400);
    assert.equal(splash.elements.splashPct.textContent, '100%');
    assert.equal(splash.elements.progress.attributes['aria-valuenow'], '100');
    const count = splash.elements.splashBar.animations.length;
    splash.finishAgain();
    assert.equal(splash.elements.splashBar.animations.length, count);
    splash.advanceTo(7800);
    assert.equal(splash.elements.splash.removed, true);
    assert.ok(splash.elements.splashBar.animations.every(a => a.cancelled));
  });
}
