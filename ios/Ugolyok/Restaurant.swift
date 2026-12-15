import SwiftUI

struct GrowthView: View {
    @Environment(Game.self) private var game
    @State private var confirm = false
    var body: some View {
        Header("Моё дело  /  \(game.house.tier + 1) из 5", game.title) {
            ZStack(alignment: .bottomLeading) {
                ArtFill(game.place.art)
                LinearGradient(colors: [.clear, .black.opacity(0.87)], startPoint: .center, endPoint: .bottom)
                HStack(alignment: .bottom) {
                    VStack(alignment: .leading, spacing: 4) {
                        Tagline("Сейчас  ·  \(game.place.short)")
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
                            Text("Рецепты").font(.round(15, .black))
                            Text("\(game.house.learned) из 10").font(.round(12)).foregroundStyle(Color.gold)
                        }
                        Spacer(minLength: 0)
                    }.card(padding: 9, radius: 13)
                }.accessibilityIdentifier("recipes")
                Button { game.go(.personalise) } label: {
                    HStack(spacing: 6) {
                        Image(systemName: "paintbrush.pointed.fill").foregroundStyle(Color.gold)
                        Text("Настроить").lineLimit(1).minimumScaleFactor(0.74)
                    }.frame(maxWidth: .infinity, minHeight: 41).card(padding: 9, radius: 13)
                }.accessibilityIdentifier("personalise")
            }
            if let next = game.next {
                VStack(alignment: .leading, spacing: 12) {
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 5) {
                            Tagline("Следующая остановка")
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
                        Text("+\(next.tips) чаевых\nза шампур")
                            .font(.round(12, .bold)).multilineTextAlignment(.trailing).foregroundStyle(Color.gold)
                    }
                    VStack(spacing: 8) {
                        condition("Уровни", game.player.cleared, next.level)
                        if next.menu > 0 {
                            condition("Разных блюд", game.house.learned, next.menu)
                        }
                        condition("Монеты", game.player.money, next.cost)
                    }
                    if game.state.ready {
                        Primary("Открыть за \(next.cost)", system: "sparkles", compact: true) {
                            confirm = true
                        }.accessibilityIdentifier("expand")
                    } else if game.house.learned < next.menu {
                        LinkButton("Приготовить другое блюдо") { game.go(.book) }
                    } else {
                        LinkButton("К следующему заказу") { game.go(.prepare(.level, 0)) }
                    }
                }
                .card(game.state.ready)
                .confirmationDialog("Открыть «\(next.name)» за \(next.cost) монет?",
                                    isPresented: $confirm, titleVisibility: .visible) {
                    Button("Подтвердить покупку") {
                        game.update("expand", next.i)
                        if game.house.tier == next.i {
                            game.sound.play("finish", gain: 0.7)
                            game.tap(.medium)
                            game.go(.opening(next.i))
                        }
                    }
                    Button("Позже", role: .cancel) {}
                }
            } else {
                VStack(alignment: .leading, spacing: 9) {
                    Tagline("Большой зал  /  +5 за шампур")
                    Text(game.house.dinners == 5 ? "Золотой шеф" : "Собери пять банкетов").font(.round(21, .heavy))
                    Note("Три подачи из разных блюд. В конце тебя ждёт праздничная форма для Уголька.")
                    Primary("Банкеты  \(game.house.dinners)/5", system: "fork.knife", compact: true) {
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
        Header("Новое место  /  \(index+1) из 5", place.name) {
            ZStack(alignment: .bottomTrailing) {
                ArtFill(place.art, x: 0.59)
                Mascot(art: game.state.suit, pose: 1, animate: true)
                    .frame(width: 147, height: 147).padding(.trailing, 19)
            }.frame(height: 255).clipShape(RoundedRectangle(cornerRadius: 20))
            Text("Теперь +\(place.tips) за каждый шампур").font(.round(19, .black)).foregroundStyle(Color.gold)
            Note(place.story)
            ForEach(game.menu.dishes.filter { $0.tier == index }, id: \.i) { dish in
                Button {
                    game.update("dish", dish.i)
                    game.tap()
                    game.go(.prepare(.level, 0))
                } label: { DishTile(dish: dish, hint: "Приготовить", selected: game.house.dish == dish.i) }
            }
            Primary(index == 4 ? "К банкетам" : "К мангалу") { game.openMain() }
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
        return [wins >= 3 ? "Фирменное +2" : "Победы \(wins)/3", d.reward]
            .filter { !$0.isEmpty }.joined(separator: "  ·  ")
    }

    var body: some View {
        Header("Моё дело  /  \(game.house.learned) из 10", "Рецепты") {
            Note("Выполни заказ с новым блюдом, чтобы освоить его. После трёх побед оно станет фирменным и принесёт ещё 2 монеты за каждый шампур.")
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
        Header("Моё дело", "Вывеска и форма") {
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
                TextField("Название заведения", text: $name)
                    .focused($typing).textInputAutocapitalization(.words)
                    .autocorrectionDisabled().submitLabel(.done)
                    .onSubmit(save).accessibilityIdentifier("house-name")
                    .onChange(of: name) { _, value in name = String(value.prefix(18)) }
                LinkButton("Готово", system: "checkmark", action: save)
            }.card(padding: 10)
            Tagline("Форма для \(game.player.pet.name)")
            Button {
                game.update("suit", -1)
            } label: {
                HStack {
                    Text("Менять при расширении")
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
                            Text(owned ? (game.state.suit == suit.art ? "На мне" : "Надеть") :
                                    (suit.i == 4 ? "Пять банкетов" : game.menu.places[suit.tier].name))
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
        game.notify("Вывеска обновлена")
    }
}
