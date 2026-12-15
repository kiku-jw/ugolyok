import SwiftUI

struct GrowthView: View {
    @Environment(Game.self) private var game
    @State private var confirm = false
    var body: some View {
        Header(tr("Моё дело  /  %1$@ из 5", game.house.tier + 1), game.title) {
            ZStack(alignment: .bottomLeading) {
                ArtFill(game.place.art)
                LinearGradient(colors: [.clear, .black.opacity(0.87)], startPoint: .center, endPoint: .bottom)
                HStack(alignment: .bottom) {
                    VStack(alignment: .leading, spacing: 4) {
                        Tagline(tr("Сейчас  ·  %1$@", game.place.short))
                        Text(game.place.story).font(.round(15, .heavy)).fixedSize(horizontal: false, vertical: true)
                    }
                    Spacer()
                    Mascot(art: game.state.suit).frame(width: 94, height: 94)
                }.padding(14)
            }.frame(height: 170).clipShape(RoundedRectangle(cornerRadius: 20))
            HStack(spacing: 5) {
                ForEach(game.menu.places, id: \.i) { place in
                    let owned = place.i <= game.house.tier
                    VStack(spacing: 6) {
                        Capsule().fill(owned ? Color.gold : Color.oat.opacity(0.2)).frame(height: 5)
                        Text(place.short).font(.round(12, .heavy)).lineLimit(1).minimumScaleFactor(0.7)
                    }.foregroundStyle(owned ? Color.gold : Color.oat)
                        .frame(maxWidth: .infinity)
                }
            }
            HStack {
                Button { game.go(.book) } label: {
                    HStack(spacing: 6) {
                        Plate(game.house.dish, radius: 9).frame(width: 41, height: 41)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(tr("Рецепты")).font(.round(15, .black))
                            Text(tr("%1$@ из 10", game.house.learned)).font(.round(12)).foregroundStyle(Color.gold)
                        }
                        Spacer(minLength: 0)
                    }.card(padding: 9, radius: 13)
                }.accessibilityIdentifier("recipes")
                Button { game.go(.personalise) } label: {
                    HStack(spacing: 6) {
                        Image(systemName: "paintbrush.pointed.fill").foregroundStyle(Color.gold)
                        Text(tr("Настроить")).lineLimit(1).minimumScaleFactor(0.74)
                    }.frame(maxWidth: .infinity, minHeight: 41).card(padding: 9, radius: 13)
                }.accessibilityIdentifier("personalise")
            }
            if let next = game.next {
                VStack(alignment: .leading, spacing: 12) {
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 5) {
                            Tagline(tr("Следующая остановка"))
                            Text(next.name).font(.round(21, .heavy))
                            Note(next.story)
                        }
                        Spacer(minLength: 4)
                        ArtFill(next.art, x: 0.6).frame(width: 108, height: 85).clipShape(RoundedRectangle(cornerRadius: 13))
                    }
                    let dishes = game.menu.dishes.filter { $0.tier == next.i }
                    HStack(spacing: 7) {
                        ForEach(dishes, id: \.i) { dish in
                            Plate(dish.i, radius: 8).frame(width: 36, height: 36)
                        }
                        Text(dishes.map(\.name).joined(separator: "\n")).font(.round(13, .heavy))
                        Spacer(minLength: 0)
                        Text(tr("+%1$@ чаевых\nза шампур", next.tips))
                            .font(.round(12, .bold)).multilineTextAlignment(.trailing).foregroundStyle(Color.gold)
                    }
                    VStack(spacing: 8) {
                        condition(tr("Уровни"), game.player.cleared, next.level)
                        if next.menu > 0 {
                            condition(tr("Разных блюд"), game.house.learned, next.menu)
                        }
                        condition(tr("Монеты"), game.player.money, next.cost)
                    }
                    if game.state.ready {
                        Primary(tr("Открыть за %1$@", next.cost), system: "sparkles", compact: true) {
                            confirm = true
                        }.accessibilityIdentifier("expand")
                    } else if game.house.learned < next.menu {
                        LinkButton(tr("Приготовить другое блюдо")) { game.go(.book) }
                    } else {
                        LinkButton(tr("К следующему заказу")) { game.go(.prepare(.level, 0)) }
                    }
                }
                .card(game.state.ready)
                .confirmationDialog(tr("Открыть «%1$@» за %2$@ монет?", next.name, next.cost),
                                    isPresented: $confirm, titleVisibility: .visible) {
                    Button(tr("Подтвердить покупку")) {
                        game.update("expand", next.i)
                        if game.house.tier == next.i {
                            game.sound.play("finish", gain: 0.7)
                            game.tap(.medium)
                            game.go(.opening(next.i))
                        }
                    }
                    Button(tr("Позже"), role: .cancel) {}
                }
            } else {
                VStack(alignment: .leading, spacing: 9) {
                    Tagline(tr("Большой зал  /  +5 за шампур"))
                    Text(game.house.dinners == 5 ? tr("Золотой шеф") : tr("Собери пять банкетов")).font(.round(21, .heavy))
                    Note(tr("На каждом банкете подай три разных блюда. За все пять получишь золотую форму шефа для Уголька."))
                    Primary(tr("Банкеты  %1$@/5", game.house.dinners), system: "fork.knife", compact: true) {
                        game.go(.feasts)
                    }
                }.card(true)
            }
        }
    }

    func condition(_ label: String, _ have: Int, _ need: Int) -> some View {
        HStack(spacing: 7) {
            Image(systemName: have >= need ? "checkmark.circle.fill" : "circle")
                .foregroundStyle(have >= need ? Color.mintLeaf : Color.oat)
            Text(label).font(.round(14, .semibold))
            Spacer()
            Text("\(min(have, need)) / \(need)").font(.round(14, .heavy)).monospacedDigit()
                .foregroundStyle(have >= need ? Color.mintLeaf : Color.gold)
        }
    }
}

struct OpeningView: View {
    @Environment(Game.self) private var game
    let index: Int
    var body: some View {
        let place = game.menu.places[index]
        Header(tr("Новое место  /  %1$@ из 5", index+1), place.name) {
            ZStack(alignment: .bottomTrailing) {
                ArtFill(place.art, x: 0.59)
                Mascot(art: game.state.suit, pose: 1, animate: true)
                    .frame(width: 147, height: 147).padding(.trailing, 19)
            }.frame(height: 255).clipShape(RoundedRectangle(cornerRadius: 20))
            Text(tr("Теперь +%1$@ за каждый шампур", place.tips)).font(.round(19, .black)).foregroundStyle(Color.gold)
            Note(place.story)
            ForEach(game.menu.dishes.filter { $0.tier == index }, id: \.i) { dish in
                Button {
                    game.update("dish", dish.i)
                    game.tap()
                    game.go(.prepare(.level, 0))
                } label: { DishTile(dish: dish, hint: tr("Приготовить"), selected: game.house.dish == dish.i) }
            }
            Primary(index == 4 ? tr("К банкетам") : tr("К мангалу")) { game.openMain() }
                .accessibilityIdentifier("opening-done")
        }
    }
}

struct DishTile: View {
    let dish: Dish
    let hint: String
    let selected: Bool
    var locked = false
    var body: some View {
        HStack(spacing: 11) {
            Plate(dish.i, radius: 12).frame(width: 75, height: 81)
                .saturation(locked ? 0.5 : 1)
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 5) {
                    if locked { Image(systemName: "lock.fill").font(.caption) }
                    Text(dish.name).font(.round(16, .black)).fixedSize(horizontal: false, vertical: true)
                    if selected { Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.mintLeaf) }
                }
                Note(dish.note)
                Text(hint).font(.round(13, .heavy)).foregroundStyle(Color.gold)
            }.frame(maxWidth: .infinity, alignment: .leading)
        }.multilineTextAlignment(.leading).card(selected, padding: 10)
    }
}

struct RecipesView: View {
    @Environment(Game.self) private var game

    func subtitle(_ d: Dish) -> String {
        if d.tier > game.house.tier { return game.menu.places[d.tier].name }
        let wins = game.house.wins[d.i]
        return [wins >= 3 ? tr("Фирменное +2") : tr("Победы %1$@/3", wins), d.reward]
            .filter { !$0.isEmpty }.joined(separator: "  ·  ")
    }

    var body: some View {
        Header(tr("Моё дело  /  %1$@ из 10", game.house.learned), tr("Рецепты")) {
            Note(tr("Выполни заказ с новым блюдом, чтобы освоить его. После трёх побед оно станет фирменным и принесёт ещё 2 монеты за каждый шампур."))
            ForEach(game.menu.dishes, id: \.i) { dish in
                let locked = dish.tier > game.house.tier
                Button {
                    game.update("dish", dish.i)
                    game.tap()
                    if case .prepare = game.page { game.back() }
                    else if game.stack.count > 1, case .prepare = game.stack.dropLast().last { game.back() }
                    else { game.go(.prepare(.level, 0)) }
                } label: {
                    DishTile(dish: dish, hint: subtitle(dish), selected: game.house.dish == dish.i, locked: locked)
                }
                .disabled(locked)
                .accessibilityIdentifier("dish-\(dish.i)")
            }
        }
    }
}

struct PersonaliseView: View {
    @Environment(Game.self) private var game
    @State private var name = ""
    @FocusState private var typing: Bool
    var body: some View {
        Header(tr("Моё дело"), tr("Вывеска и форма")) {
            ZStack(alignment: .bottomLeading) {
                ArtFill(game.place.art, x: 0.59)
                HStack(alignment: .bottom) {
                    Text(name.isEmpty ? game.place.name : name)
                        .font(.poster(25)).lineLimit(2).padding(13)
                        .background(.black.opacity(0.75), in: RoundedRectangle(cornerRadius: 12))
                    Spacer()
                    Mascot(art: game.state.suit, pose: 1).frame(width: 116)
                }.padding(14)
            }.frame(height: 202).clipShape(RoundedRectangle(cornerRadius: 19))
            HStack {
                TextField(tr("Название заведения"), text: $name)
                    .focused($typing).textInputAutocapitalization(.words)
                    .autocorrectionDisabled().submitLabel(.done)
                    .onSubmit(save).accessibilityIdentifier("house-name")
                    .onChange(of: name) { _, value in name = String(value.prefix(18)) }
                LinkButton(tr("Готово"), system: "checkmark", action: save)
            }.card(padding: 10)
            Tagline(tr("Форма для %1$@", game.player.pet.name))
            Button {
                game.update("suit", -1)
            } label: {
                HStack {
                    Text(tr("Менять при расширении"))
                    Spacer()
                    Image(systemName: game.house.suit == -1 ? "checkmark.circle.fill" : "circle")
                        .foregroundStyle(Color.gold)
                }.card(game.house.suit == -1)
            }
            LazyVGrid(columns: [.init(.flexible()), .init(.flexible())], spacing: 10) {
                ForEach(game.menu.uniforms, id: \.i) { suit in
                    let owned = suit.owned(game.house)
                    Button { game.update("suit", suit.i); game.tap() } label: {
                        VStack(spacing: 3) {
                            Mascot(art: suit.art, pose: 1).frame(height: 108)
                            Text(suit.name).font(.round(15, .black))
                            Text(owned ? (game.state.suit == suit.art ? tr("На мне") : tr("Надеть")) :
                                    (suit.i == 4 ? tr("Пять банкетов") : game.menu.places[suit.tier].name))
                                .font(.round(12)).foregroundStyle(Color.gold).lineLimit(1).minimumScaleFactor(0.8)
                        }
                        .frame(maxWidth: .infinity)
                        .card(game.state.suit == suit.art, padding: 9)
                    }.disabled(!owned).opacity(owned ? 1 : 0.57)
                        .accessibilityIdentifier("suit-\(suit.i)")
                }
            }
        }.onAppear { name = game.house.title }
    }
    func save() {
        game.update("title", name)
        name = game.house.title
        typing = false
        game.notify(tr("Вывеска обновлена"))
    }
}
