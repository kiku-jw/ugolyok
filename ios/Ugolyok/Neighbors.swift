import SwiftUI

struct ShopView: View {
    @Environment(Game.self) private var game
    @State var tab: Int
    var body: some View {
        Header(game.busy ? tr("Пауза  /  Время остановлено") : tr("Лавка у мангала"), game.busy ? tr("Суперсилы") : tr("Магазин")) {
            if !game.busy {
                Picker(tr("Магазин"), selection: $tab) {
                    Text(tr("Запасы")).tag(0)
                    Text(tr("Суперсилы")).tag(1)
                    Text(tr("Улучшения")).tag(2)
                }.pickerStyle(.segmented)
            }
            ForEach(Array(game.menu.goods[(tab*3)..<(tab*3+3)]), id: \.key) { item in
                let owned = (item.bit ?? 0) & game.player.gear != 0
                let count = game.player.stock[item.key] ?? 0
                VStack(alignment: .leading, spacing: 10) {
                    HStack(spacing: 12) {
                        Item(item.art, 70)
                        VStack(alignment: .leading, spacing: 5) {
                            Text(item.name).font(.round(18, .black))
                            Tagline(item.bit == nil ? tr("В запасе  ·  %1$@", count) : tr("Навсегда"))
                            Note(item.desc)
                        }
                        Spacer(minLength: 0)
                    }
                    if owned {
                        Label(tr("Куплено"), systemImage: "checkmark.circle.fill")
                            .foregroundStyle(Color.mintLeaf).frame(maxWidth: .infinity)
                    } else {
                        HStack {
                            ForEach(item.bit == nil ? [1, 3] : [1], id: \.self) { number in
                                let price = (item.price ?? 0) * number
                                let canBuy = game.player.money >= price && count + number <= 99
                                Button {
                                    game.update("buy", item.key, count: number)
                                    game.sound.play("serve", gain: 0.5)
                                    game.tap(.light)
                                } label: {
                                    HStack(spacing: 6) {
                                        Text(item.bit == nil ? "+\(number)" : tr("Купить"))
                                        Item(2, 24)
                                        Text("\(price)")
                                    }
                                    .font(.round(16, .black))
                                    .foregroundStyle(canBuy ? Color.gold : Color.oat)
                                    .frame(maxWidth: .infinity, minHeight: 44)
                                    .background(Color.gold.opacity(canBuy ? 0.13 : 0.03),
                                                in: RoundedRectangle(cornerRadius: 12))
                                }
                                .disabled(!canBuy).opacity(canBuy ? 1 : 0.55)
                                .accessibilityLabel(tr("Купить %1$@ за %2$@ монет, количество %3$@", item.name, price, number))
                                .accessibilityIdentifier("buy-\(item.key)-\(number)")
                            }
                        }
                    }
                }.card()
            }
            HStack {
                Note(tr("Монеты дают за заказы."))
                Spacer()
                if game.busy { LinkButton(tr("К паузе")) { game.back() } }
                else if game.stack.isEmpty { LinkButton(tr("К заказу")) { game.openMain() } }
                else { LinkButton(tr("Вернуться")) { game.back() } }
            }
        }
    }
}

struct GuestView: View {
    @Environment(Game.self) private var game
    var body: some View {
        let today = game.state.today
        let visitor = today.guest ?? game.menu.guests[0]
        let tier = today.tier ?? 0
        Header(tier == 0 ? tr("Гость дня") : tier == 1 ? tr("Заказ выполнен") : tr("Золотой заказ"), visitor.name) {
            HStack(spacing: 8) {
                Sprite("guests", visitor.i)
                    .frame(width: 123, height: 135)
                    .shadow(color: .black.opacity(0.45), radius: 7, y: 4)
                VStack(alignment: .leading, spacing: 7) {
                    Tagline(visitor.job)
                    Text(today.line.map { tr($0) } ?? "").font(.round(16, .bold)).fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: 0)
            }
            .padding(12).background {
                ArtFill(game.menu.venues[visitor.venue].art)
                    .overlay(LinearGradient(colors: [.black.opacity(0.18), .black.opacity(0.9)],
                                            startPoint: .leading, endPoint: .trailing))
            }.clipShape(RoundedRectangle(cornerRadius: 19))
            VStack(alignment: .leading, spacing: 8) {
                Tagline(tr("Классический шашлык  /  %1$@ × 3", today.rounds))
                Text(today.goal).font(.round(19, .black))
                Note(tr("Подай отмеченный шампур в каждой партии. Он жарится чуть быстрее остальных."))
                if let extra = today.target {
                    Label(extra, systemImage: "star.fill").foregroundStyle(Color.gold)
                    Note(tr("За первый заказ дня +45 монет, за дополнительную цель ещё +15."))
                }
                if today.old == true { Note(tr("За эту дату награда уже учтена. Можно сыграть для тренировки.")) }
                else if tier > 0 { Text(tr("Рекорд дня   %1$@", today.best ?? 0)).foregroundStyle(Color.mintLeaf) }
            }.frame(maxWidth: .infinity, alignment: .leading).card()
            Button { game.go(.pet) } label: {
                HStack(spacing: 10) {
                    Item(8, 37)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(game.state.bonus > 0 ? tr("Щит за дружбу") : tr("Подготовь Уголька"))
                        Note(game.state.bonus > 0 ? tr("Бесплатный щит на каждую попытку.") :
                                tr("Пусть сытость, бодрость и чистота будут хотя бы на 50%."))
                    }
                    Spacer()
                    Image(systemName: "chevron.right")
                }.frame(minHeight: 52)
            }
            Primary(tier == 0 ? tr("Принять заказ") : tr("Ещё раз")) { game.start(.guest) }
                .accessibilityIdentifier("serve-guest")
            HStack {
                Text(tr("Завтра  ·  %1$@", game.menu.guests[game.state.tomorrow].name)).font(.round(14))
                Spacer()
                LinkButton(tr("Альбом %1$@/9", game.player.book.count)) { game.go(.album) }
                    .accessibilityIdentifier("album")
            }
            Note(tr("Пропуск дня ничего не отнимает. Каждый гость возвращается через девять дней и помнит прошлую встречу."))
        }
    }
}

struct AlbumView: View {
    @Environment(Game.self) private var game
    @State private var selected: Int?
    var body: some View {
        let book = game.player.book
        let i = selected ?? (book.display >= 0 ? book.display : game.state.today.guest?.i ?? 0)
        let guest = game.menu.guests[i]
        let found = book.visits[i] > 0
        Header(tr("Постоянные гости  /  %1$@ из 9", book.count), tr("Сувениры")) {
            LazyVGrid(columns: Array(repeating: .init(.flexible()), count: 3), spacing: 9) {
                ForEach(game.menu.guests, id: \.i) { v in
                    Button { selected = v.i } label: {
                        VStack(spacing: 3) {
                            ZStack(alignment: .topTrailing) {
                                Sprite(book.visits[v.i] > 0 ? "gifts" : "guests", v.i)
                                    .frame(height: 72)
                                if book.gold[v.i] > 0 {
                                    Image(systemName: "star.fill").font(.caption.bold()).foregroundStyle(Color.gold)
                                }
                            }
                            Text(v.name).font(.round(13, .heavy)).lineLimit(1)
                        }.frame(maxWidth: .infinity).card(i == v.i, padding: 8, radius: 14)
                    }.accessibilityLabel(v.name)
                }
            }
            HStack(spacing: 12) {
                Sprite(found ? "gifts" : "guests", i).frame(width: 91, height: 104)
                VStack(alignment: .leading, spacing: 5) {
                    Tagline(guest.name + "  /  " + guest.job)
                    Text(found ? guest.gift : tr("До первой встречи")).font(.round(18, .black))
                    Note(found ? guest.thanks : tr("Выполни заказ этого гостя, чтобы получить сувенир."))
                    if found {
                        Text(tr("Встречи %1$@  ·  Золото %2$@", book.visits[i], book.gold[i]))
                            .font(.round(13, .heavy)).foregroundStyle(Color.gold)
                    }
                }
                Spacer(minLength: 0)
            }.card()
            if found {
                Primary(book.display == i ? tr("Убрать с прилавка") : tr("На прилавок"),
                        system: book.display == i ? "minus" : "plus", compact: true) {
                    game.update("gift", book.display == i ? -1 : i)
                    game.page = nil
                }
            }
        }
    }
}

struct PetView: View {
    @Environment(Game.self) private var game
    @State private var naming = false
    @State private var name = ""
    @State private var joy = false
    @State private var task: Task<Void, Never>?
    var body: some View {
        let pet = game.player.pet
        Header(tr("%1$@  /  Дружба %2$@", game.state.rank, pet.bond), pet.name) {
            HStack(spacing: 11) {
                Button { care("eat") } label: {
                    Mascot(art: game.state.suit, pose: joy && pet.nap == 0 ? 1 : pet.pose, animate: true)
                        .frame(maxWidth: 163)
                }.accessibilityLabel(tr("Угостить Уголька"))
                VStack(alignment: .leading, spacing: 13) {
                    stat(tr("Сытость"), pet.food)
                    stat(tr("Бодрость"), pet.rest)
                    stat(tr("Чистота"), pet.clean)
                }
            }
            if pet.nap > 0 {
                ProgressView(timerInterval: Date(timeIntervalSince1970: pet.nap/1000-30)...Date(timeIntervalSince1970: pet.nap/1000),
                             countsDown: true) { Text(tr("Сплю…")) }.tint(Color.gold)
            }
            HStack {
                Tagline(game.state.bonus > 0 ? tr("Бонус  +%1$@%% к выручке", game.state.bonus) : tr("Нужно по 50% для бонуса"))
                Spacer(minLength: 0)
                LinkButton(tr("Имя"), system: "pencil") { name = pet.name; naming = true }
            }
            LazyVGrid(columns: [.init(.flexible()), .init(.flexible())], spacing: 10) {
                careButton("eat", tr("Покормить"), tr("+30 · бесплатно"), 7)
                careButton("wash", tr("Умыть"), tr("Чистота до 100%"), 15)
                careButton("nap", pet.nap > 0 ? tr("Разбудить") : tr("Вздремнуть"), tr("30 секунд"), 10)
                careButton("wood", tr("Вишня"), tr("В запасе %1$@", game.player.stock["wood"] ?? 0), 7)
            }
            Note(tr("Дружба увеличивает чаевые. Сытый и отдохнувший Уголёк помогает со щитом у гостя дня."))
            HStack {
                LinkButton(tr("Сменить форму")) { game.go(.personalise) }
                Spacer()
                LinkButton(tr("Купить дрова")) { game.go(.shop(0)) }
            }
        }
        .task(id: pet.nap) {
            while !Task.isCancelled && game.player.pet.nap > 0 {
                try? await Task.sleep(for: .seconds(1))
                if !Task.isCancelled { game.update(save: false) }
            }
            if !Task.isCancelled { game.persist() }
        }
        .onDisappear { task?.cancel() }
        .alert(tr("Имя питомца"), isPresented: $naming) {
            TextField(tr("До 12 букв или цифр"), text: $name)
            Button(tr("Сохранить")) { if name != pet.name { game.update("pet", name) } }
            Button(tr("Отмена"), role: .cancel) {}
        }
    }
    func care(_ key: String) {
        if key == "wood" && game.player.stock["wood"] == 0 { game.go(.shop(0)); return }
        game.update("care", key)
        game.sound.play(key == "wash" ? "cool" : "serve", gain: 0.4)
        game.tap()
        task?.cancel()
        joy = true
        task = Task {
            try? await Task.sleep(for: .seconds(1))
            if !Task.isCancelled { joy = false }
        }
    }
    func stat(_ title: String, _ val: Double) -> some View {
        VStack(spacing: 6) {
            HStack { Text(title); Spacer(); Text("\(Int(val))%").monospacedDigit() }
                .font(.round(13, .heavy))
            ProgressView(value: val, total: 100).tint(val < 50 ? Color.ember : Color.mintLeaf)
        }
    }
    func careButton(_ key: String, _ title: String, _ caption: String, _ icon: Int) -> some View {
        Button { care(key) } label: {
            VStack(spacing: 4) {
                Item(icon, 47)
                Text(title).font(.round(16, .black)).lineLimit(1).minimumScaleFactor(0.72)
                Text(caption).font(.round(12, .medium)).foregroundStyle(Color.oat)
            }.frame(maxWidth: .infinity).card(padding: 10)
        }
        .disabled(game.player.pet.nap > 0 && key != "nap")
        .accessibilityIdentifier("care-\(key)")
    }
}
