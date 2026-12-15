import SwiftUI

struct ResultView: View {
    @Environment(Game.self) private var game
    @Environment(\.accessibilityReduceMotion) private var reduce
    let run: Service
    let outcome: Closeout
    private var ticket: Ticket { run.ticket }
    private var s: Snapshot { run.snapshot }
    private var guest: Bool { ticket.kind == .guest }
    private var endless: Bool { ticket.kind == .endless }
    private var last: Bool { ticket.kind == .feast && ticket.o.index == 4 && outcome.passed }

    var heading: String {
        if endless { return outcome.best ? tr("Личный рекорд!") : tr("Смена закрыта") }
        if !outcome.passed { return tr("Ещё немного") }
        if guest { return outcome.gold == true ? tr("Золотой заказ") : outcome.found == true ? tr("Новый сувенир") : tr("Гость доволен") }
        if last { return tr("Золотой шеф!") }
        if ticket.kind == .feast { return tr("Банкет удался!") }
        if ticket.o.i == 11 && outcome.fresh { return tr("Все 12 уровней!") }
        return outcome.star == 3 ? tr("Идеальная смена!") : tr("Заказ готов!")
    }
    var nextAction: String {
        if !outcome.passed { return endless ? tr("Ещё смена") : tr("Попробовать ещё") }
        if guest { return tr("В альбом") }
        if last { return tr("Мой ресторан") }
        if ticket.kind == .feast { return tr("Следующий банкет") }
        if game.state.ready { return tr("Расшириться") }
        if ticket.o.i == 11 { return game.house.tier == 4 ? tr("К банкетам") : tr("Моё дело") }
        return tr("Следующий заказ")
    }
    func next() {
        let target: Page
        if !outcome.passed {
            target = guest ? .guest : .prepare(ticket.kind, ticket.o.index ?? 0)
        } else if guest { target = .album }
        else if last { target = .house }
        else if ticket.kind == .feast { target = .prepare(.feast, (ticket.o.index ?? 0)+1) }
        else if game.state.ready || (ticket.o.i == 11 && game.house.tier != 4) { target = .house }
        else { target = ticket.o.i == 11 ? .feasts : .prepare(.level, 0) }
        game.home()
        game.open(target)
    }
    var body: some View {
        GeometryReader { g in
            let h = g.size.height
            VStack(spacing: 0) {
                ZStack(alignment: .bottomLeading) {
                    if s.dish != 0 {
                        Plate(s.dish, radius: 0)
                    } else {
                        Cutaway(name: s.served > 0 ? "plate" : "ignite", animated: game.preferences.cinematic, paused: false)
                    }
                    LinearGradient(colors: [.black.opacity(0.2), .clear, Color.dusk],
                                   startPoint: .top, endPoint: .bottom)
                    if !reduce && outcome.passed { Cinders() }
                    VStack(alignment: .leading, spacing: 4) {
                        Tagline(ticket.label + "   /   " + ticket.o.name)
                        Text(heading.uppercased()).font(.poster(36)).lineLimit(2)
                            .minimumScaleFactor(0.72).accessibilityIdentifier("verdict")
                        if !guest && !endless { Stars(count: outcome.star, size: 22) }
                    }.padding(.horizontal, 21).padding(.bottom, 9)
                }.frame(height: max(191, h*0.345))
                ScrollView {
                    VStack(alignment: .leading, spacing: 13) {
                        HStack {
                            Wallet(amount: game.player.money)
                            Text("+\(outcome.coins)").foregroundStyle(Color.mintLeaf).font(.round(20, .black))
                                .accessibilityIdentifier("earnings")
                            Spacer()
                            VStack(alignment: .trailing, spacing: 2) {
                                Tagline(outcome.best ? tr("Рекорд") : tr("Очки"))
                                Text("\(s.points)").font(.round(23,.black))
                            }
                        }
                        HStack {
                            metric(tr("Подано"), "\(s.served)" + (endless ? "" : "/\(3 * ticket.o.rounds)"))
                            metric(tr("В центр"), "\(s.ideal)")
                            metric(tr("В жаре"), "\(s.hot)")
                            metric(tr("Серия"), "\(Int(s[4]))")
                        }.card()
                        reward
                        if !outcome.passed && !endless {
                            Text(tr("Цель  ·  %1$@", ticket.o.goal)).font(.round(16, .heavy)).foregroundStyle(Color.gold)
                            if guest && s.special < ticket.o.rounds { Note(tr("Пропущен шампур со звёздочкой.")) }
                            else { Note(tr("Замедление и щит помогут уследить за тремя шампурами.")) }
                        }
                        if let place = game.next, !guest {
                            HStack(spacing: 11) {
                                ArtFill(place.art, x: 0.59).frame(width: 99, height: 80)
                                    .clipShape(RoundedRectangle(cornerRadius: 12))
                                VStack(alignment: .leading, spacing: 4) {
                                    Tagline(game.state.ready ? tr("Можно открывать") : tr("Следующая цель"))
                                    Text(place.name).font(.round(18, .black))
                                    if game.state.ready {
                                        Note(tr("+%1$@ за шампур и два новых блюда", place.tips))
                                    } else {
                                        Note(place.menu > 0 ?
                                             tr("Уровни %1$@/%2$@  ·  Рецепты %3$@/%4$@", min(game.player.cleared, place.level), place.level, min(game.house.learned, place.menu), place.menu) :
                                             tr("Первый уровень и %1$@ монет", place.cost))
                                    }
                                }
                                Spacer(minLength: 0)
                            }.card(game.state.ready, padding: 10)
                        } else if !guest && !last {
                            HStack {
                                Mascot(art: game.state.suit, pose: outcome.passed ? 1 : 0).frame(width: 84)
                                VStack(alignment: .leading, spacing: 5) {
                                    Tagline(tr("Большой зал"))
                                    Text(tr("Банкеты %1$@ из 5", game.house.dinners)).font(.round(18, .black))
                                    Note(tr("Собрано %1$@ из 51 звезды.", game.player.total))
                                }
                                Spacer(minLength: 0)
                            }.card()
                        }
                    }.frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 20).padding(.vertical, 12)
                }.scrollIndicators(.hidden)
                VStack(spacing: 11) {
                    Primary(nextAction, compact: h < 700, action: next).accessibilityIdentifier("next")
                    HStack {
                        Button { game.home() } label: {
                            Label(tr("Домой"), systemImage: "house.fill").frame(maxWidth: .infinity, minHeight: 45)
                        }.accessibilityIdentifier("home")
                        if outcome.passed {
                            Button {
                                game.home()
                                if !guest && ticket.kind == .level { game.update("level", ticket.o.i) }
                                game.open(guest ? .guest : .prepare(ticket.kind, ticket.o.index ?? 0))
                            } label: {
                                Label(tr("Повторить"), systemImage: "arrow.counterclockwise")
                                    .frame(maxWidth: .infinity, minHeight: 45)
                            }.accessibilityIdentifier("retry")
                        }
                    }.foregroundStyle(Color.gold)
                }.padding(.horizontal, 20).padding(.top, 8)
            }
        }
    }
    @ViewBuilder var reward: some View {
        if let guest = ticket.o.guest, outcome.passed {
            HStack {
                Sprite("gifts", guest.i).frame(width: 83, height: 83)
                VStack(alignment: .leading, spacing: 6) {
                    Text(guest.gift).font(.round(17, .heavy))
                    Note(outcome.found == true ? guest.thanks : tr("Завтра заглянет %1$@.", game.menu.guests[game.state.tomorrow].name))
                }
            }
        } else if last {
            HStack {
                Mascot(art: "golden", pose: 1, animate: true).frame(width: 91)
                VStack(alignment: .leading) {
                    Text(tr("Пять банкетов из пяти")).font(.round(17, .black))
                    Note(tr("Золотая форма доступна в разделе «Моё дело». Собрано %1$@ из 51 звезды.", game.player.total))
                }
            }
        } else if let report = outcome.kitchen {
            if !report.first.isEmpty || !report.signature.isEmpty {
                let ids = report.first + report.signature
                ForEach(ids, id: \.self) { i in
                    HStack(spacing: 10) {
                        Plate(i, radius: 10).frame(width: 53, height: 53)
                        VStack(alignment: .leading, spacing: 3) {
                            Tagline(report.signature.contains(i) ? tr("Фирменное блюдо  +2") : tr("Новый рецепт освоен"))
                            Text(game.menu.dishes[i].name)
                        }
                    }
                }
            }
            if report.tips + report.food > 0 {
                Note(tr("В выручке уже учтены чаевые заведения +%1$@ и бонусы за блюда +%2$@.", report.tips, report.food))
            }
        }
    }
    func metric(_ name: String, _ amount: String) -> some View {
        VStack(spacing: 5) {
            Text(amount).font(.round(21, .black)).monospacedDigit()
            Text(name).font(.round(13, .semibold)).foregroundStyle(Color.oat).lineLimit(1).minimumScaleFactor(0.71)
        }.frame(maxWidth: .infinity)
    }
}
