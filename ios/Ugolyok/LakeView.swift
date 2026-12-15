import SwiftUI

struct LakeView: View {
    @Environment(Game.self) private var game
    @Environment(\.accessibilityReduceMotion) private var reduce

    private var suggestion: (line: String, page: Page) {
        let pet = game.player.pet
        if pet.nap > 0 { return (tr("Ещё пять\nминут…"), .pet) }
        if game.state.ready { return (tr("Пора\nрасширяться!"), .house) }
        if pet.food < 50 { return (tr("Угости\nугольком!"), .pet) }
        if pet.clean < 50 { return (tr("Смоем\nзолу?"), .pet) }
        if pet.rest < 50 { return (tr("Я бы\nвздремнул…"), .pet) }
        if game.player.plays == 0 { return (tr("Я %1$@.\nЗажжём?", pet.name), .prepare(.level, 0)) }
        if game.state.today.tier == 0 { return (tr("%1$@\nуже здесь!", game.state.today.name), .guest) }
        if game.state.today.tier == 1 && game.state.today.old != true {
            return (tr("Поборемся\nза +15?"), .guest)
        }
        return (tr("Завтра зайдёт\n%1$@!", game.menu.guests[game.state.tomorrow].name), .guest)
    }

    var body: some View {
        GeometryReader { g in
            let w = g.size.width
            let h = g.size.height + g.safeAreaInsets.top + g.safeAreaInsets.bottom
            let top = g.safeAreaInsets.top
            let petWidth = min(w * 0.55, h * 0.243)
            let small = h < 750
            let hint = suggestion
            let feast = game.house.tier == 4 ? game.menu.feasts[min(game.house.dinners, game.menu.feasts.count - 1)] : nil
            ZStack(alignment: .topLeading) {
                ArtFill(game.place.art, x: 0.594)
                    .id(game.house.tier)
                    .overlay {
                        LinearGradient(stops: [
                            .init(color: .black.opacity(0.41), location: 0),
                            .init(color: .clear, location: 0.27),
                            .init(color: .clear, location: 0.61),
                            .init(color: .black.opacity(0.67), location: 0.98)
                        ], startPoint: .top, endPoint: .bottom)
                    }
                if !reduce { Cinders().allowsHitTesting(false) }
                HStack(spacing: 7) {
                    Button { game.open(feast == nil ? .levels : .feasts) } label: {
                        HStack(spacing: 8) {
                            Text("\((feast?.index ?? game.player.at) + 1)").font(.poster(23)).foregroundStyle(Color.ink)
                                .frame(width: 36, height: 36)
                                .background(Color.gold, in: RoundedRectangle(cornerRadius: 10))
                                .rotationEffect(.degrees(-7))
                            VStack(alignment: .leading, spacing: 2) {
                                Tagline(feast == nil ? game.menu.venues[game.level.venue].name : tr("Банкет в зале"))
                                Text(feast?.name ?? game.level.name).font(.round(14, .black))
                                    .lineLimit(1).minimumScaleFactor(0.72)
                            }
                        }
                    }.accessibilityIdentifier("current-level")
                    Spacer(minLength: 2)
                    Button { game.open(.shop(0)) } label: { Wallet(amount: game.player.money) }
                    RoundIcon("gearshape.fill", tr("Настройки и сохранения")) { game.open(.settings) }
                        .accessibilityIdentifier("settings")
                    SoundButton()
                }
                .shadow(color: .black.opacity(0.48), radius: 3, y: 2)
                .padding(.horizontal, w*0.043).position(x: w*0.5, y: top + (small ? 26 : 30))
                .frame(width: w)
                GrillMark()
                    .frame(width: min(w*0.54, h*0.26), height: h*0.203)
                    .shadow(color: .black.opacity(0.59), radius: 9, y: 5)
                    .position(x: w*0.356, y: max(h*0.205, top+55+h*0.103))
                    .accessibilityLabel(tr("Держи жар"))
                if game.player.book.display >= 0 {
                    Button { game.open(.album) } label: {
                        Sprite("gifts", game.player.book.display).shadow(color: .black.opacity(0.6), radius: 8, y: 7)
                    }
                    .frame(width: w*0.22, height: w*0.22).position(x: w*0.258, y: h*0.637)
                    .accessibilityLabel(tr("Сувенир на прилавке"))
                }
                Button { game.open(.pet) } label: {
                    Mascot(art: game.state.suit, pose: game.player.pet.pose, animate: true)
                }
                .frame(width: petWidth, height: petWidth)
                .position(x: w*0.664, y: h*0.562)
                .accessibilityLabel(tr("Забота о питомце %1$@", game.player.pet.name))
                Button { game.open(hint.page) } label: {
                    Text(hint.line).font(.round(min(w*0.037, 17), .black)).multilineTextAlignment(.center)
                        .foregroundStyle(Color.ink).lineLimit(2).minimumScaleFactor(0.77)
                        .frame(width: w*0.34, height: h*0.071)
                        .background(Color.paper, in: RoundedRectangle(cornerRadius: 15))
                        .overlay(alignment: .trailing) {
                            Rectangle().fill(Color.paper).frame(width: 10, height: 10)
                                .rotationEffect(.degrees(45)).offset(x: 4)
                        }
                        .rotationEffect(.degrees(-5))
                        .shadow(color: .black.opacity(0.36), radius: 8, y: 5)
                }.accessibilityIdentifier("suggestion").position(x: w*0.337, y: h*0.515)
                VStack(spacing: small ? 11 : 16) {
                    if let message = game.permanentError {
                        Button(message) { game.open(.settings) }.foregroundStyle(Color.gold).font(.round(13))
                    }
                    Primary(game.house.tier == 4 ? tr("К банкетам") : tr("К мангалу"), compact: small) { game.openMain() }
                        .frame(width: w * 0.735).accessibilityIdentifier("cook")
                    Button { game.open(.house) } label: {
                        HStack(spacing: 6) {
                            Text(game.title).lineLimit(1)
                            Text("·").foregroundStyle(Color.gold)
                            Text(game.house.tier == 4 ? tr("Банкеты %1$@/5", game.house.dinners) : tr("Уровень %1$@ из 12", game.player.at+1))
                                .lineLimit(1)
                        }.font(.round(small ? 13 : 15, .heavy)).minimumScaleFactor(0.8)
                            .shadow(color: .black, radius: 3)
                    }
                    HStack(spacing: w*0.013) {
                        tab(tr("Моё дело"), "house", .house, hot: game.state.ready) { Item(0, small ? 30 : 36) }
                        tab(tr("Уровни"), "levels", .levels) { Item(1, small ? 30 : 36) }
                        tab(tr("Магазин"), "shop", .shop(0)) { Item(14, small ? 30 : 36) }
                        tab(tr("Гость дня"), "guest", .guest, hot: game.state.today.tier == 0) {
                            Sprite("guests", game.state.today.guest?.i ?? 0)
                                .frame(width: small ? 30 : 36, height: small ? 30 : 36)
                        }
                        tab(game.player.pet.name, "pet", .pet, hot: game.state.bonus == 0) { Item(3, small ? 30 : 36) }
                    }.padding(.top, small ? 1 : 6)
                }
                .frame(width: w*0.95)
                .frame(width: w, height: h - max(14, g.safeAreaInsets.bottom + 4), alignment: .bottom)
            }
            .frame(width: w, height: h)
            .offset(y: -top)
        }.background(.black)
    }

    func tab<Picture: View>(_ label: String, _ key: String, _ page: Page, hot: Bool = false,
                            @ViewBuilder picture: () -> Picture) -> some View {
        Button { game.open(page) } label: {
            VStack(spacing: 4) {
                picture()
                Text(label).font(.round(11.5, .black)).minimumScaleFactor(0.69).lineLimit(1)
            }
            .padding(.vertical, 11).padding(.horizontal, 2)
            .frame(maxWidth: .infinity)
            .background(.black.opacity(0.52), in: RoundedRectangle(cornerRadius: 14))
            .card(hot, padding: 0, radius: 14)
            .overlay(alignment: .topTrailing) {
                if hot {
                    Circle().fill(Color.ember).frame(width: 11, height: 11)
                        .overlay(Circle().stroke(Color.paper, lineWidth: 1.5)).shadow(color: .orange, radius: 5)
                        .offset(x: -3, y: -3)
                }
            }
        }.accessibilityLabel(label).accessibilityIdentifier(key)
    }
}

struct SoundButton: View {
    @Environment(Game.self) private var game
    var body: some View {
        RoundIcon(game.preferences.sound ? "speaker.wave.2.fill" : "speaker.slash.fill",
                  game.preferences.sound ? tr("Выключить звук") : tr("Включить звук")) {
            game.preferences.sound.toggle()
            game.updateSettings()
            game.sound.play("tick")
        }.accessibilityIdentifier("sound")
    }
}

struct Cinders: View {
    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 24)) { timeline in
            Canvas { c, size in
                let t = timeline.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 1200)
                c.blendMode = .plusLighter
                for n in 1...36 {
                    let i = Double(n)
                    let v = (t * (0.12 + 0.02 * Double(n % 6)) + i * 0.727).truncatingRemainder(dividingBy: 1)
                    let x = size.width * (0.49 + 0.425 * sin(9.46*i) + 0.048 * cos(t*1.66+i))
                    let y = size.height * (0.525 + 0.377 * cos(2.74*i) - v*0.32)
                    let r = (0.42 + 0.69*abs(sin(i))) * max(0, sin(v * .pi))
                    c.fill(Path(ellipseIn: CGRect(x: x, y: y, width: 1.5*r, height: 3*r)),
                           with: .color(Color.ember.opacity(0.73)))
                }
            }
        }
    }
}
