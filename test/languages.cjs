// Validate the catalogs on any host, including the strings supplied by the shared rules.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const languages = ['en', 'ru', 'uk', 'de', 'fr', 'ja', 'ko', 'zh-Hans', 'zh-Hant'];
const placeholders = value => (value.match(/%\d+\$@/g) || []).sort();
const ios = folder => path.join(__dirname, '../ios', folder);
function strings(file) {
    const result = new Map();
    for (const line of read(file).trim().split('\n')) {
        const parts = /^("(?:[^"\\]|\\.)*") = ("(?:[^"\\]|\\.)*");$/.exec(line);
        assert(parts, file + ': ' + line);
        const [key, value] = parts.slice(1).map(s => JSON.parse(s));
        assert(value.trim().length && !result.has(key), file + ': ' + key);
        assert.deepEqual(placeholders(key), placeholders(value), file + ': ' + key);
        if (placeholders(key).length) {
            assert(!value.replace(/%\d+\$@|%%/g, '').includes('%'), 'Unsafe format in ' + key);
        }
        result.set(key, value);
    }
    return result;
}

const source = strings('ios/Shared/ru.lproj/Localizable.strings');
const keys = [...source.keys()].sort();
for (const folder of ['Shared', 'Guest', 'Ugolyok']) {
    assert.deepEqual(fs.readdirSync(ios(folder)).filter(f => f.endsWith('.lproj')).sort(),
        languages.map(l => l + '.lproj').sort());
}
for (const language of languages) {
    const table = strings('ios/Shared/' + language + '.lproj/Localizable.strings');
    assert.deepEqual([...table.keys()].sort(), keys);
    for (const bundle of ['Guest', 'Ugolyok']) {
        const info = strings('ios/' + bundle + '/' + language + '.lproj/InfoPlist.strings');
        assert(info.has('CFBundleDisplayName'));
        if (bundle === 'Guest') assert.equal(info.get('CFBundleDisplayName'), table.get('Гость дня'));
    }
    for (const [key, value] of table) {
        if (language === 'ru') assert.equal(key, value);
        if (!['ru', 'uk'].includes(language)) assert(!/\p{Script=Cyrillic}/u.test(value), language + ': ' + key);
    }
}

const needed = new Set();
for (const target of ['Ugolyok', 'Guest']) {
    for (const filename of fs.readdirSync(ios(target)).filter(f => f.endsWith('.swift'))) {
        const code = read('ios/' + target + '/' + filename);
        for (const [, literal] of code.matchAll(/\btr\(("(?:[^"\\]|\\.)*")/g)) {
            needed.add(JSON.parse(literal));
        }
    }
}
const files = ['ui/regulars.js', 'ui/restaurant.js', 'ui/life.js', 'ios/Ugolyok/Bridge.js'];
const rules = vm.runInNewContext(files.map(read).join('\n;\n'), {});
const catalog = JSON.parse(rules.catalog());
for (const rows of Object.values(catalog)) {
    for (const obj of Array.isArray(rows) ? rows : [rows]) {
        for (const field of ['name', 'short', 'job', 'gift', 'lines', 'thanks', 'story', 'desc', 'note']) {
            for (const entry of [obj[field]].flat()) if (entry) needed.add(entry);
        }
    }
}
assert.deepEqual([...needed].filter(key => !source.has(key)), []);
console.log('PASS iPhone and widget •', languages.length, 'locales ×', keys.length, 'strings • formats, Swift and game data');
