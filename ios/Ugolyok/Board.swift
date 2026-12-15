import SwiftUI
import AVFoundation

private final class PlayerSurface: UIView {
    override class var layerClass: AnyClass { AVPlayerLayer.self }
    var screen: AVPlayerLayer { layer as! AVPlayerLayer }
}
private struct Clip: UIViewRepresentable {
    let name: String
    let playing: Bool
    func makeUIView(context: Context) -> PlayerSurface {
        let view = PlayerSurface()
        view.screen.videoGravity = .resizeAspectFill
        let player = AVPlayer(url: Art.url(name + ".mp4"))
        player.isMuted = true
        player.automaticallyWaitsToMinimizeStalling = false
        player.actionAtItemEnd = .pause
        view.screen.player = player
        return view
    }
    func updateUIView(_ view: PlayerSurface, context: Context) {
        if playing { view.screen.player?.play() }
        else { view.screen.player?.pause() }
    }
    static func dismantleUIView(_ view: PlayerSurface, coordinator: ()) {
        view.screen.player?.pause()
        view.screen.player = nil
    }
}
struct Cutaway: View {
    let name: String
    let animated: Bool
    let paused: Bool
    @Environment(\.accessibilityReduceMotion) private var reduce
    var body: some View {
        ZStack {
            ArtFill(name)
            if animated && !reduce {
                Clip(name: name, playing: !paused).id(name).accessibilityHidden(true)
            }
        }.clipped()
    }
}

struct Board: View {
    @Environment(Game.self) private var game
    @Environment(\.accessibilityReduceMotion) private var reduce
    let run: Service
    @State private var failed = false
    private var s: Snapshot { run.snapshot }
    private var order: Order { run.ticket.o }
    var body: some View {
        GeometryReader { geo in
            let small = geo.size.height < 695
            VStack(spacing: small ? 5 : 10) {
                status
                ZStack {
                    if failed {
                        StillGrill(frame: s)
                    } else {
                        MetalGrill(frame: s, time: run.elapsed, reduced: reduce, failed: $failed)
                    }
                    tapping
                }.clipped()
                HStack(spacing: 7) {
                    ForEach(0..<3, id: \.self) { i in
                        LanePad(lane: s.lane(i), held: focus == i, compact: small) { run.hit(i) }
                    }
                }.padding(.horizontal, 10)
                VStack(spacing: 5) {
                    Text(tip).font(.round(small ? 13 : 15, .heavy)).foregroundStyle(focus == nil ? Color.paper : Color.gold)
                        .lineLimit(2).minimumScaleFactor(0.8)
                        .multilineTextAlignment(.center).frame(maxWidth: .infinity)
                        .accessibilityIdentifier("instruction")
                    Text(targets).font(.round(small ? 12 : 13, .bold)).foregroundStyle(Color.oat)
                        .lineLimit(1).minimumScaleFactor(0.76)
                }
                .padding(.horizontal, 12).frame(height: small ? 48 : 59)
                controls
            }
            .padding(.bottom, 5)
            .background(Color(red: 0.074, green: 0.049, blue: 0.041).ignoresSafeArea())
            .accessibilityElement(children: .contain)
            .accessibilityIdentifier(failed ? "still-board" : "metal-board")
        }
        .overlay {
            if s.phase == 1 && game.preferences.cinematic {
                ZStack(alignment: .bottomLeading) {
                    Cutaway(name: s.film, animated: true, paused: run.paused)
                    LinearGradient(colors: [.clear, .black.opacity(0.93)], startPoint: .center, endPoint: .bottom)
                    VStack(alignment: .leading, spacing: 7) {
                        Tagline(tr("%1$@   /   Партия %2$@", run.ticket.label, s.batch))
                        Text(game.menu.dishes[s.dish].name.uppercased()).font(.poster(40))
                            .foregroundStyle(Color.paper).lineLimit(2).minimumScaleFactor(0.7)
                    }.padding(.horizontal, 22).padding(.bottom, 95)
                }.ignoresSafeArea().accessibilityIdentifier("cutaway")
            }
        }
    }

    private var focus: Int? { s.held ? 0 : run.assistLane }
    var status: some View {
        HStack(spacing: 7) {
            readout(tr("Партия"), "\(s.batch)", order.rounds > 0 ? "/\(order.rounds)" : "")
            readout(tr("Подано"), "\(s.served)", order.rounds > 0 ? "/\(order.rounds*3)" : "")
            readout(tr("Очки"), "\(s.points)", "", accent: true)
            Spacer(minLength: 0)
            SoundButton()
            RoundIcon("pause.fill", tr("Пауза")) { game.pause() }.accessibilityIdentifier("pause")
        }.padding(.horizontal, 13).frame(height: 49)
    }

    func readout(_ title: String, _ main: String, _ suffix: String, accent: Bool = false) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(title.uppercased()).font(.round(10, .heavy)).tracking(0.6).foregroundStyle(Color.oat)
            HStack(alignment: .firstTextBaseline, spacing: 2) {
                Text(main).font(.round(20, .black)).foregroundStyle(accent ? Color.gold : Color.paper)
                if !suffix.isEmpty { Text(suffix).font(.round(14)).foregroundStyle(Color.oat) }
            }.monospacedDigit().lineLimit(1).minimumScaleFactor(0.67)
        }.frame(maxWidth: .infinity, alignment: .leading)
    }

    var tapping: some View {
        GeometryReader { geo in
            let size = geo.size
            ForEach(0..<3, id: \.self) { i in
                let l = s.lane(i)
                let marked = l.marked && l.state < 3
                let center = size.width * (0.213 + CGFloat(i)*0.287)
                Button { run.hit(i) } label: {
                    Color.clear.contentShape(Rectangle())
                }.frame(width: size.width*0.286, height: size.height)
                    .position(x: center, y: size.height/2).accessibilityHidden(true)
                if focus == i || marked {
                    Image(systemName: marked ? "star.fill" : "arrow.down")
                        .font(.system(size: 17, weight: .black)).foregroundStyle(Color.ink)
                        .frame(width: 33, height: 33).background(Color.gold, in: Circle())
                        .overlay(Circle().stroke(Color.paper, lineWidth: 2))
                        .shadow(color: .orange.opacity(0.7), radius: 8)
                        .position(x: center, y: size.height*0.06)
                        .allowsHitTesting(false)
                }
                if !run.flashes[i].isEmpty {
                    Text(run.flashes[i]).font(.round(14, .black)).foregroundStyle(Color.gold)
                        .multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.68)
                        .frame(maxWidth: size.width*0.245)
                        .padding(.vertical, 7).padding(.horizontal, 4)
                        .background(.black.opacity(0.78), in: RoundedRectangle(cornerRadius: 13))
                        .position(x: center, y: size.height*0.44).allowsHitTesting(false)
                }
            }
        }
    }
    var tip: String {
        if let focus {
            return s.lane(focus).state == 0 ? tr("Нажми на шампур %1$@, чтобы перевернуть", focus+1) :
                tr("Нажми на шампур %1$@, чтобы подать", focus+1)
        }
        if s[18] > 0 { return tr("У мангала %1$@  ·  %2$@ с", game.player.pet.name, Int(ceil(s[18]))) }
        if s[10] > 0 { return tr("Замедление  ·  целься в центр золотой зоны") }
        if s[8] > 0 { return tr("Жди, пока метка попадёт в золотую зону") }
        if !s.inBand { return s[17] < 165 ? tr("Угли остывают. Добавь жара кнопкой +") : tr("Слишком жарко. Сбавь жар кнопкой −") }
        if run.ticket.kind == .guest { return tr("В каждой партии подай шампур со звездой") }
        if s[3] >= 3 { return tr("Серия ×%1$@  ·  %2$@", Int(s[3]), game.menu.dishes[s.dish].name) }
        return game.menu.dishes[s.dish].name + "  ·  " + game.menu.dishes[s.dish].note
    }
    var targets: String {
        if run.ticket.kind == .endless { return tr("До первого подгорания   ·   Серия %1$@", Int(s[3])) }
        if run.ticket.kind == .guest {
            return tr("Подай %1$@/%2$@   ·   ★ %3$@/%4$@   ·   %5$@", s.served, order.serve, s.special, order.rounds, order.target ?? "")
        }
        var detail = [tr("Подай %1$@/%2$@", min(s.served,order.serve), order.serve)]
        if order.perfect > 0 { detail.append(tr("В центр %1$@/%2$@", min(s.ideal,order.perfect), order.perfect)) }
        if order.hot > 0 { detail.append(tr("В жаре %1$@/%2$@", min(s.hot,order.hot), order.hot)) }
        if detail.count == 1 { detail.append(tr("Лучший жар 165–215°")) }
        return detail.joined(separator: "   ·   ")
    }
    var controls: some View {
        HStack(spacing: 7) {
            HStack(spacing: 0) {
                temperatureButton(-1)
                VStack(spacing: 6) {
                    Text("\(s.temperature)°").font(.round(16, .black)).monospacedDigit()
                        .foregroundStyle(s.inBand ? Color.mintLeaf : Color.ember)
                    GeometryReader { g in
                        Capsule().fill(Color.oat.opacity(0.26)).frame(height: 5)
                        Capsule().fill(Color.mintLeaf)
                            .frame(width: g.size.width*50/186, height: 5)
                            .offset(x: g.size.width*65/186)
                        Capsule().fill(Color.paper).frame(width: 3, height: 11)
                            .offset(x: (g.size.width-3)*CGFloat(s[17]-100)/186, y: -3)
                    }.frame(height: 7)
                }
                .padding(.horizontal, 2).frame(maxWidth: 61)
                temperatureButton(1)
            }.frame(minWidth: 127).layoutPriority(1)
            Spacer(minLength: 0)
            ability(0, tr("Замедлить"), 10, s[10] > 0)
            if run.ticket.kind != .guest || run.protection > 0 {
                ability(1, tr("Щит"), 8, s[19] > 0)
            }
            if run.ticket.kind != .guest { ability(2, tr("Автоповар"), 9, s[18] > 0) }
        }
        .padding(.horizontal, 10).frame(height: 67)
    }
    func temperatureButton(_ number: Int32) -> some View {
        Button { run.adjust(number) } label: {
            Image(systemName: number < 0 ? "minus" : "plus")
                .font(.system(size: 17, weight: .black))
                .foregroundStyle(Color.paper)
                .frame(width: 42, height: 58).card(padding: 0, radius: 12)
        }
        .accessibilityLabel(number < 0 ? tr("Убавить жар") : tr("Добавить жар"))
        .accessibilityIdentifier(number < 0 ? "air-minus" : "air-plus")
        .opacity(s[23] > 0 ? 0.5 : 1)
    }
    func ability(_ i: Int, _ title: String, _ icon: Int, _ active: Bool) -> some View {
        let n = run.count(i)
        return Button { run.use(i) } label: {
            VStack(spacing: 2) {
                Item(icon, 33)
                Text(title).font(.round(10.5, .heavy)).lineLimit(1).minimumScaleFactor(0.66)
            }
            .frame(maxWidth: 78, minHeight: 61).frame(minWidth: 41)
            .background([Color.cyan, Color.blue, Color.orange][i].opacity(0.105), in: RoundedRectangle(cornerRadius: 13))
            .card(active, padding: 0, radius: 13)
            .overlay(alignment: .topTrailing) {
                Text(n == 0 && run.ticket.kind != .guest ? "+" : "\(n)")
                    .font(.round(11, .black)).foregroundStyle(Color.ink)
                    .padding(.horizontal, 4).frame(minWidth: 18, minHeight: 18)
                    .background(active ? Color.gold : Color.paper, in: Capsule()).offset(x: 3, y: -4)
            }
        }
        .accessibilityIdentifier("power-\(i)")
        .accessibilityLabel(title).accessibilityValue(active ? tr("Действует") : "\(n)")
        .disabled(active || (n == 0 && run.ticket.kind == .guest))
    }
}

private struct LanePad: View {
    let lane: Lane
    let held: Bool
    let compact: Bool
    let action: () -> Void
    var text: String {
        if held { return tr("Сейчас") }
        if lane.late { return tr("Скорее") }
        if lane.ready { return tr("В зоне") }
        return lane.label
    }
    var body: some View {
        let active = lane.ready || held
        Button(action: action) {
            VStack(spacing: compact ? 6 : 9) {
                HStack(spacing: 5) {
                    if lane.marked { Image(systemName: "star.fill").foregroundStyle(Color.gold).font(.caption) }
                    Text("\(lane.id+1)").font(.round(15, .black))
                        .frame(width: 24, height: 23).foregroundStyle(active ? Color.ink : Color.paper)
                        .background(active ? Color.gold : .white.opacity(0.13), in: RoundedRectangle(cornerRadius: 7))
                }
                Text(lane.label).font(.round(compact ? 12 : 13.5, .black)).foregroundStyle(active ? Color.gold : Color.paper)
                    .lineLimit(1).minimumScaleFactor(0.7)
                if lane.live {
                    GeometryReader { g in
                        let w = g.size.width
                        ZStack(alignment: .leading) {
                            Capsule().fill(Color.oat.opacity(0.24)).frame(height: 7)
                            Capsule().fill(LinearGradient(colors: [.clear, .red], startPoint: .leading, endPoint: .trailing))
                                .frame(width: w*0.27, height: 7).offset(x: w*0.73)
                            RoundedRectangle(cornerRadius: 3).fill(Color.gold)
                                .frame(width: w*CGFloat(2*lane.width), height: 11)
                                .overlay(Color.paper.frame(width: w*CGFloat(0.7*lane.width), height: 11))
                                .offset(x: w*CGFloat(lane.target-lane.width))
                            Capsule().fill(Color.paper).frame(width: 4, height: 19)
                                .shadow(color: .black, radius: 2.3)
                                .offset(x: (w-4)*CGFloat(lane.heat))
                        }.frame(height: 19)
                    }.frame(height: 19)
                } else {
                    Image(systemName: lane.state == 1 ? "arrow.triangle.2.circlepath" :
                            lane.state == 3 || lane.state == 5 ? "checkmark" : "xmark")
                        .foregroundStyle(Color.gold).font(.subheadline.bold()).frame(height: 19)
                }
            }
            .padding(.horizontal, 9)
            .frame(maxWidth: .infinity, minHeight: compact ? 81 : 101)
            .card(active, padding: 0, radius: 14)
            .shadow(color: active ? Color.orange.opacity(0.21) : .clear, radius: 7)
        }
        .accessibilityIdentifier("lane-\(lane.id)")
        .accessibilityLabel(tr("Шампур %1$@. %2$@", lane.id+1, lane.label))
        .accessibilityValue(text)
    }
}
