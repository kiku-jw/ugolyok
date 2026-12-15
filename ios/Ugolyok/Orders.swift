import SwiftUI

struct LevelsView: View {
    @Environment(Game.self) private var game
    var body: some View {
        Header(tr("Маршрут  /  %1$@ из 51 звезды", game.player.total), tr("Уровни")) {
            ForEach(0..<3, id: \.self) { i in
                let venue = game.menu.venues[i]
                VStack(alignment: .leading, spacing: 12) {
                    VenueBanner(venue: venue, title: venue.name)
                    HStack(spacing: 7) {
                        ForEach(4*i..<4*i+4, id: \.self) { index in
                            let order = game.menu.levels[index]
                            let locked = index > game.player.cleared
                            Button {
                                game.update("level", index)
                                game.go(.prepare(.level, 0))
                            } label: {
                                VStack(spacing: 8) {
                                    if locked {
                                        Image(systemName: "lock.fill").font(.title3).frame(height: 28)
                                    } else {
                                        Text("\(index+1)").font(.poster(27)).frame(height: 28)
                                    }
                                    Stars(count: game.player.stars[index], size: 10)
                                }
                                .frame(maxWidth: .infinity)
                                .card(index == game.player.at, padding: 9, radius: 12)
                                .opacity(locked ? 0.53 : 1)
                            }
                            .accessibilityLabel(tr("Уровень %1$@, %2$@. Звёзд %3$@", index+1, order.name, game.player.stars[index]))
                            .accessibilityIdentifier("level-\(index)").disabled(locked)
                        }
                    }
                }.card(padding: 10)
            }
            Button { game.go(.prepare(.endless, 0)) } label: {
                HStack {
                    Image(systemName: "infinity").font(.title2.bold()).foregroundStyle(Color.gold)
                    VStack(alignment: .leading) {
                        Text(tr("На вылет")).font(.round(18, .black))
                        Note(tr("До первого сгоревшего шампура"))
                    }
                    Spacer()
                    Text("\(game.player.records[12])").foregroundStyle(Color.gold)
                    Image(systemName: "chevron.right")
                }.card()
            }.accessibilityIdentifier("endless")
            if game.house.tier == 4 {
                Primary(tr("Банкеты"), system: "fork.knife", compact: true) { game.go(.feasts) }
            }
        }
    }
}

struct VenueBanner: View {
    let venue: Venue
    let title: String
    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(title).font(.round(18, .black)).fixedSize(horizontal: false, vertical: true)
            Text(venue.note).font(.round(13, .medium)).fixedSize(horizontal: false, vertical: true)
        }
        .padding(14).frame(maxWidth: .infinity, minHeight: 87, alignment: .leading)
        .shadow(color: .black, radius: 2)
        .background {
            ArtFill(venue.art)
                .overlay(LinearGradient(colors: [.black.opacity(0.89), .black.opacity(0.35)],
                                        startPoint: .leading, endPoint: .trailing))
        }.clipShape(RoundedRectangle(cornerRadius: 15))
    }
}

struct FeastsView: View {
    @Environment(Game.self) private var game
    var body: some View {
        Header(tr("Ресторан  /  %1$@ из 5", game.house.dinners), tr("Банкеты")) {
            Note(tr("В каждой партии новое блюдо. Прими пять банкетов, чтобы открыть золотую форму шефа."))
            ForEach(game.menu.feasts, id: \.index) { order in
                let n = order.index ?? 0
                let locked = n > game.house.dinners
                Button { game.go(.prepare(.feast, n)) } label: {
                    HStack(spacing: 12) {
                        HStack(spacing: -16) {
                            ForEach(order.courses ?? [], id: \.self) { dish in
                                Plate(dish, radius: 9).frame(width: 37, height: 67)
                                    .shadow(color: .black, radius: 3, x: -3)
                            }
                        }
                        VStack(alignment: .leading, spacing: 6) {
                            Text(order.name).font(.round(17, .heavy))
                            Stars(count: game.house.medals[n], size: 13)
                            Text(game.house.medals[n] > 0 ? tr("Рекорд  %1$@", game.house.best[n]) :
                                    tr("+%1$@ за победу", order.prize ?? 0))
                                .font(.round(13)).foregroundStyle(Color.gold)
                        }
                        Spacer(minLength: 0)
                        Image(systemName: locked ? "lock.fill" : "chevron.right")
                    }
                    .card(n == game.house.dinners)
                }.disabled(locked).opacity(locked ? 0.54 : 1).accessibilityIdentifier("feast-\(n)")
            }
            LinkButton(tr("Обычный заказ")) { game.go(.prepare(.level, 0)) }
        }
    }
}

struct PrepareView: View {
    @Environment(Game.self) private var game
    let mode: Mode
    let index: Int
    @State private var sauce = 0
    var order: Order {
        switch mode {
        case .feast: return game.menu.feasts[index]
        case .endless: return game.menu.endless
        default: return game.level
        }
    }
    var tag: String {
        switch mode {
        case .feast: return tr("Банкет %1$@  /  %2$@", index + 1, game.title)
        case .endless: return tr("Свободная игра")
        default: return tr("Уровень %1$@  /  %2$@", order.i+1, game.menu.venues[order.venue].name)
        }
    }
    var body: some View {
        Header(tag, order.name) {
            VenueBanner(venue: game.menu.venues[order.venue], title: order.goal)
            if let courses = order.courses {
                Tagline(tr("Меню из трёх подач"))
                ForEach(courses, id: \.self) { index in
                    let d = game.menu.dishes[index]
                    HStack(spacing: 12) {
                        Plate(index).frame(width: 68, height: 68)
                        VStack(alignment: .leading, spacing: 4) {
                            Text(d.name).font(.round(16, .heavy))
                            Note(d.note)
                        }.frame(maxWidth: .infinity, alignment: .leading)
                    }.card(padding: 8, radius: 14)
                }
            } else {
                Button { game.go(.book) } label: {
                    HStack(spacing: 11) {
                        Plate(game.dish.i).frame(width: 61, height: 62)
                        VStack(alignment: .leading, spacing: 4) {
                            Text(game.dish.name).font(.round(16, .heavy))
                            Note(game.dish.note)
                            if !game.dish.reward.isEmpty {
                                Text(game.dish.reward).font(.round(12)).foregroundStyle(Color.gold)
                            }
                        }
                        Spacer(minLength: 0)
                        Text(tr("Меню ›")).font(.round(14, .black)).foregroundStyle(Color.gold)
                    }.card(padding: 10)
                }.accessibilityIdentifier("change-dish")
                VStack(alignment: .leading, spacing: 5) {
                    HStack {
                        Text(tr("Маринад")).font(.round(18, .black))
                        Spacer()
                        LinkButton(tr("Докупить")) { game.go(.shop(0)) }
                    }
                    HStack(alignment: .top, spacing: 7) {
                        ForEach(0..<3, id: \.self) { i in
                            let v = game.menu.sauces[i]
                            let count = game.player.stock[v.key] ?? 0
                            Button {
                                if i > 0 && count == 0 { game.go(.shop(0)) }
                                else { sauce = i; game.tap() }
                            } label: {
                                VStack(spacing: 5) {
                                    Text(i == 0 ? "∞" : "×\(count)").font(.round(14, .black))
                                        .frame(maxWidth: .infinity, alignment: .trailing)
                                        .foregroundStyle(Color.gold)
                                    Item(v.art, 53)
                                    Text(v.name).font(.round(14, .black)).lineLimit(1).minimumScaleFactor(0.76)
                                    Text(v.desc).font(.round(12.5, .medium)).foregroundStyle(Color.oat)
                                        .multilineTextAlignment(.center).lineLimit(3, reservesSpace: true)
                                        .minimumScaleFactor(0.82)
                                }
                                .frame(maxWidth: .infinity).card(sauce == i, padding: 8, radius: 13)
                            }
                            .accessibilityAddTraits(sauce == i ? .isSelected : [])
                            .accessibilityIdentifier("sauce-\(i)")
                        }
                    }
                }
            }
            HStack(spacing: 9) {
                Item(11, 34)
                VStack(alignment: .leading, spacing: 3) {
                    Text(tr("Держи 165–215° кнопками − и +")).font(.round(14, .heavy)).foregroundStyle(Color.mintLeaf)
                    Note(tr("В этом диапазоне за подачу +4 монеты."))
                }
            }
            HStack {
                Button { game.go(.shop(1)) } label: {
                    HStack(spacing: 3) {
                        Item(10, 24)
                        Text("\(1 + (game.player.stock["ice"] ?? 0))")
                        Item(8, 24)
                        Text("\(game.player.stock["shield"] ?? 0)")
                        Item(9, 24)
                        Text("\(game.player.stock["chef"] ?? 0)")
                    }.font(.round(14, .black)).frame(minHeight: 49)
                }.accessibilityLabel(tr("Запас способностей"))
                Spacer(minLength: 4)
                Primary(tr("Жарить"), compact: true) { game.start(mode, index: index, sauce: sauce) }
                    .frame(maxWidth: 190).accessibilityIdentifier("start")
            }
            if game.state.bonus > 0 {
                Text(tr("%1$@ в форме  ·  +%2$@%% к выручке", game.player.pet.name, game.state.bonus))
                    .font(.round(13, .heavy)).foregroundStyle(Color.gold)
            }
            if !game.player.trained {
                Note(tr("Нажми на шампур, когда метка дойдёт до середины золотой полоски. Первое нажатие переворачивает, второе подаёт."))
            }
        }
    }
}
