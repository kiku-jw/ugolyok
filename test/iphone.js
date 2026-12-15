// Run the same bundled bridge in a fresh, browser-free JS context.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const life = require('../ui/life.js');
const source = ['ui/regulars.js', 'ui/restaurant.js', 'ui/life.js', 'ios/Ugolyok/Bridge.js']
    .map(file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8')).join('\n;\n');
const bridge = vm.runInNewContext(source, {});
const call = (method, ...args) => JSON.parse(bridge[method](...args));
const change = (...args) => call('command', ...args);
const catalog = call('catalog');
assert.equal(catalog.levels.length, 12);
assert.equal(catalog.dishes.length, 10);
function verify() {
    const exported = call('save');
    const u = life.readProfile(exported);
    for (const key of ['money','served','plays','stars','records','house','book','stock','cleared','at','trained','gear']) {
        assert.deepEqual(u[key], exported[key], key);
    }
    return u;
}
const newPlayer = life.newProfile();
newPlayer.v = 1;
delete newPlayer.house;
assert.equal(call('load', JSON.stringify(newPlayer)).player.v, 2);
const original = bridge.save();
for (const bad of ['', '<script>', 'null', '{}', '{"v":2}']) {
    assert.throws(() => bridge.preview(bad));
    assert.equal(bridge.save(), original);
}
assert.equal(change('expand', 1).player.house.tier, 0);
assert.equal(change('dish', 9).player.house.dish, 0);
const purchase = change('buy', 'wood', 3);
assert.equal(purchase.player.money, 49);
assert.equal(purchase.bought, 'wood');
assert.equal(change('buy', 'wood', 9).bought, undefined);
assert.equal(change('use','shield').player.stock.shield, 1);
const care = change('care', 'wood');
assert.equal(care.player.stock.wood, 4);
assert.equal(care.affection, 5);
assert.equal(care.note, 'Обожаю вишню!');
change('title', 'Три уголька');
change('pet', 'Искорка');
const stats = rounds => JSON.stringify({
    points: 1415*rounds, served: 3*rounds, ideal: 6*rounds, hot: 3*rounds, burnt: 0, rounds,
    chain: 6*rounds, special: rounds, parts: Array.from({length: rounds}, () => ({served: 3, ideal: 6, hot: 3}))
});
function finish(ticket) {
    const scored = stats(ticket.o.rounds);
    const state = call('finish', scored);
    assert.equal(state.result.passed, true);
    const before = bridge.save();
    assert.throws(() => bridge.finish(scored));
    assert.equal(bridge.save(), before);
    return state;
}
assert.throws(() => bridge.begin('feast',0,0));
for (let i=0; i<12; i++) {
    const tier = verify().house.tier;
    const dish = tier*2 + i%2;
    change('dish', dish);
    const ticket = call('begin','level',0,i===0 ? 1 : 0);
    assert.equal(ticket.o.i, i);
    assert.equal(ticket.menu, dish*0x111);
    assert.equal(finish(ticket).result.star, 3);
    const next = catalog.places[tier+1];
    if (next && i+1 === next.level) {
        const state = change('expand', next.i);
        assert.equal(state.player.house.tier, next.i);
        assert.equal(change('expand',next.i).player.money, state.player.money);
    }
    call('load', bridge.save());
}
assert.equal(verify().stock.ruby,0);
assert.throws(() => bridge.begin('level',0,1));
for (const [i, order] of catalog.feasts.entries()) {
    const ticket = call('begin','feast',i,0);
    const [a,b,c] = order.courses;
    assert.equal(ticket.menu, a + 16*b + 256*c);
    assert.equal(finish(ticket).result.star,3);
}
const account = change('suit', 4);
assert.equal(account.suit, 'golden');
assert.equal(account.player.house.title, 'Три уголька');
const stock = verify().stock;
const visit = call('begin','guest',0,2);
assert.equal(visit.sauce,0);
assert.equal(finish(visit).result.coins,60);
assert.equal(finish(call('begin','guest',0,0)).result.coins,0);
assert.deepEqual(verify().stock, stock);
const final = verify();
assert.equal(final.pet.name, 'Искорка');
assert.equal(final.house.medals.concat(final.stars).reduce((a,b)=>a+b),51);
console.log('PASS iPhone rules • v1/v2 round trip • 12 shifts • 5 banquets • 51 stars • duplicate settlement and guest rewards');
