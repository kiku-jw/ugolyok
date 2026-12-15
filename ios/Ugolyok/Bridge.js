// The app owns presentation. The same local rules as the web game own progression.
// Save strings are always parsed as JSON. None of their contents become executable.
(function () {
    let u, active;
    const catalog = { levels, endless, goods, sauces, venues,
        dishes: Restaurant.dishes, places: Restaurant.places, feasts: Restaurant.feasts,
        uniforms: Restaurant.uniforms, guests: Guestbook.guests };
    function state(note = '', result = null) {
        const h = u.house, today = Guestbook.plan(u.book);
        return JSON.stringify({
            player: u, today, tomorrow: Guestbook.who(today.d + 1),
            ready: Restaurant.ready(u), bonus: bonus(u), rank: friendship[petRank(u.pet)],
            suit: Restaurant.uniform(h).art, note, result
        });
    }
    return {
        catalog() { return JSON.stringify(catalog); },
        load(raw) {
            const next = raw ? readProfile(JSON.parse(raw)) : newProfile();
            u = next;
            return state();
        },
        preview(raw) { return JSON.stringify(readProfile(JSON.parse(raw))); },
        save() { return JSON.stringify(u); },
        command(cmd, arg, quantity) {
            age(u);
            const h = u.house;
            switch (cmd) {
                case 'tick': break;
                case 'buy':
                    if (!buy(u, arg, quantity)) return state('Проверь запас и баланс');
                    return state(pantry[arg].name + (quantity > 1 ? ' ×' + quantity : '') + ' · Куплено');
                case 'care': return state(care(u, arg));
                case 'level':
                    if (levels[arg] && arg <= u.cleared) u.at = arg;
                    break;
                case 'title': h.title = Restaurant.title(arg); break;
                case 'pet': u.pet.name = cleanName(arg); break;
                case 'expand':
                    if (!Restaurant.expand(u, arg)) return state('Пока не хватает опыта или монет');
                    break;
                case 'suit':
                    if (arg === -1 || Restaurant.canWear(h, arg)) h.suit = arg;
                    break;
                case 'dish': Restaurant.pickDish(h, arg); break;
                case 'gift':
                    if (arg === -1 || u.book.visits[arg]) u.book.display = arg;
                    break;
                case 'trained': u.trained = true; break;
                case 'use':
                    if (['shield', 'chef', 'ice'].includes(arg) && u.stock[arg] > 0) u.stock[arg]--;
                    break;
                default: throw Error('Неизвестная команда');
            }
            return state();
        },
        begin(kind, index, flavor) {
            age(u);
            const guest = kind === 'guest', feast = kind === 'feast';
            const o = guest ? Guestbook.plan(u.book) : feast ? Restaurant.feasts[index] :
                kind === 'endless' ? endless : levels[u.at];
            if (feast && !Restaurant.openFeast(u.house, index)) throw Error('Банкет закрыт');
            const sauce = guest || feast ? 0 : flavor;
            if (sauce && !u.stock[sauces[sauce].key]) throw Error('Маринад закончился');
            if (sauce) u.stock[sauces[sauce].key]--;
            active = { o, guest, kind, dish: guest ? 0 : u.house.dish, sauce, loyalty: bonus(u) };
            return JSON.stringify({ ...active, menu: Restaurant.courses(o.courses || [active.dish]) });
        },
        finish(raw) {
            if (!active) throw Error('Смена уже закрыта');
            const { o, guest, dish, sauce, loyalty } = active, r = JSON.parse(raw);
            const outcome = guest ? Guestbook.finish(u, o, r) : settle(u, o, r, sauce, loyalty, dish);
            active = null;
            return state('', outcome);
        }
    };
})()
