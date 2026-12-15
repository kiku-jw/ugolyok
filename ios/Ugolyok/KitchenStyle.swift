import SwiftUI

extension Color {
    static let paper = Color(red: 1.0, green: 0.955, blue: 0.86)
    static let gold = Color(red: 1, green: 0.78, blue: 0.39)
    static let ember = Color(red: 1, green: 0.36, blue: 0.125)
    static let dusk = Color(red: 0.106, green: 0.076, blue: 0.067)
    static let mintLeaf = Color(red: 0.54, green: 0.922, blue: 0.77)
    static let ink = Color(red: 0.15, green: 0.060, blue: 0.026)
    static let oat = Color.paper.opacity(0.75)
}

extension Font {
    static func poster(_ size: CGFloat) -> Font {
        .system(size: size, weight: .black, design: .default).width(.condensed).italic()
    }
    static func round(_ size: CGFloat, _ weight: Weight = .bold) -> Font {
        .system(size: size, weight: weight, design: .rounded)
    }
}

struct ArtFill: View {
    let image: UIImage
    var x: CGFloat
    var y: CGFloat
    init(_ name: String, x: CGFloat = 0.5, y: CGFloat = 0.5) {
        image = Art.image(name)
        self.x = x
        self.y = y
    }
    init(image: UIImage) {
        self.image = image
        x = 0.5
        y = 0.5
    }
    var body: some View {
        GeometryReader { g in
            let factor = max(g.size.width / max(1, image.size.width), g.size.height / max(1, image.size.height))
            let w = image.size.width * factor
            let h = image.size.height * factor
            Image(uiImage: image).resizable().interpolation(.high)
                .frame(width: w, height: h)
                .offset(x: (g.size.width - w) * x, y: (g.size.height - h) * y)
        }.clipped().accessibilityHidden(true)
    }
}

struct Item: View {
    let index: Int
    let size: CGFloat
    init(_ index: Int, _ size: CGFloat = 30) { self.index = index; self.size = size }
    var body: some View {
        Sprite("goods", index, grid: 4).frame(width: size, height: size)
    }
}

struct Mascot: View {
    let art: String
    var pose: Int = 0
    var animate = false
    @Environment(\.accessibilityReduceMotion) private var reduce
    @State private var breathing = false
    var body: some View {
        Sprite(art, pose, grid: 2)
            .shadow(color: .black.opacity(0.36), radius: 10, y: 10)
            .scaleEffect(x: breathing ? 1.012 : 1, y: breathing ? 0.972 : 1, anchor: .bottom)
            .onAppear {
                if animate && !reduce {
                    withAnimation(.easeInOut(duration: 1.6).repeatForever(autoreverses: true)) { breathing = true }
                }
            }
    }
}

struct Plate: View {
    let id: Int
    let radius: CGFloat
    init(_ id: Int, radius: CGFloat = 13) { self.id = id; self.radius = radius }
    var body: some View {
        ArtFill(image: id == 0 ? Art.image("plate") : Art.sprite("plates", id - 1, 3))
            .clipShape(RoundedRectangle(cornerRadius: radius))
            .overlay(RoundedRectangle(cornerRadius: radius).strokeBorder(.white.opacity(0.1)))
    }
}

struct TapStyle: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduce
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed && !reduce ? 0.967 : 1)
            .brightness(configuration.isPressed ? -0.055 : 0)
            .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
            .contentShape(Rectangle())
    }
}

struct Primary: View {
    let text: String
    var system = "play.fill"
    var compact = false
    let action: () -> Void
    @Environment(\.isEnabled) private var enabled
    init(_ text: String, system: String = "play.fill", compact: Bool = false, action: @escaping () -> Void) {
        self.text = text
        self.system = system
        self.compact = compact
        self.action = action
    }

    var body: some View {
        Button(action: action) {
            HStack(spacing: 10) {
                Image(systemName: system).font(.system(size: compact ? 14 : 18, weight: .black))
                Text(text.uppercased()).font(.poster(compact ? 22 : 26)).lineLimit(1).minimumScaleFactor(0.64)
            }
            .padding(.horizontal, compact ? 15 : 21)
            .frame(maxWidth: .infinity, minHeight: compact ? 48 : 59)
            .foregroundStyle(Color.ink)
            .background {
                let shape = TicketShape()
                shape.fill(LinearGradient(colors: [Color(red: 1, green: 0.56, blue: 0.225), Color.ember], startPoint: .topLeading, endPoint: .bottomTrailing))
                    .overlay(shape.stroke(Color.gold.opacity(0.72), lineWidth: 1))
                    .shadow(color: Color(red: 0.54, green: 0.15, blue: 0.025), radius: 0, y: 4)
                    .shadow(color: .black.opacity(0.33), radius: 9, y: 8)
            }
        }
        .buttonStyle(TapStyle()).accessibilityLabel(text)
        .saturation(enabled ? 1 : 0.25).opacity(enabled ? 1 : 0.52)
    }
}

struct TicketShape: Shape {
    func path(in rect: CGRect) -> Path {
        let d = rect.height * 0.18
        let shear = CGAffineTransform(a: 1, b: 0, c: -0.18, d: 1, tx: d, ty: 0)
        return Path(roundedRect: CGRect(x: 0, y: 0, width: max(0, rect.width - d), height: rect.height),
                    cornerRadius: 8).applying(shear)
    }
}
struct RoundIcon: View {
    let icon: String
    let label: String
    let action: () -> Void
    init(_ icon: String, _ label: String, action: @escaping () -> Void) {
        self.icon = icon
        self.label = label
        self.action = action
    }
    var body: some View {
        Button(action: action) {
            Image(systemName: icon).font(.system(size: 17, weight: .bold))
                .frame(width: 41, height: 41)
                .foregroundStyle(Color.paper)
                .background(.black.opacity(0.42), in: Circle())
                .overlay(Circle().strokeBorder(Color.paper.opacity(0.24)))
                .frame(width: 44, height: 44)
        }.accessibilityLabel(label).buttonStyle(TapStyle())
    }
}

struct Wallet: View {
    let amount: Int
    var body: some View {
        HStack(spacing: 4) {
            Item(2, 25)
            Text(amount, format: .number.grouping(.never)).font(.round(16, .black))
                .monospacedDigit().lineLimit(1).minimumScaleFactor(0.6).contentTransition(.numericText())
        }
        .foregroundStyle(Color.gold).padding(.leading, 7).padding(.trailing, 12).frame(minHeight: 37)
        .background(.black.opacity(0.4), in: Capsule())
        .overlay(Capsule().strokeBorder(Color.paper.opacity(0.21)))
        .accessibilityElement(children: .ignore).accessibilityLabel(tr("Монет %1$@", amount))
    }
}

struct Stars: View {
    let count: Int
    var size: CGFloat = 14
    var body: some View {
        HStack(spacing: 3) {
            ForEach(0..<3, id: \.self) { i in
                Image(systemName: i < count ? "star.fill" : "star")
                    .foregroundStyle(i < count ? Color.gold : Color.oat.opacity(0.36))
            }
        }
        .font(.system(size: size, weight: .bold)).accessibilityElement(children: .ignore)
        .accessibilityLabel(tr("Звёзд %1$@ из трёх", count))
    }
}

struct Tagline: View {
    let title: String
    init(_ title: String) { self.title = title }
    var body: some View {
        Text(title.uppercased()).tracking(1.0).font(.round(11, .black))
            .foregroundStyle(Color.gold).lineLimit(2).minimumScaleFactor(0.75)
    }
}

struct Note: View {
    let text: String
    init(_ text: String) { self.text = text }
    var body: some View {
        Text(text).font(.round(14, .medium)).foregroundStyle(Color.oat)
            .fixedSize(horizontal: false, vertical: true)
    }
}

struct LinkButton: View {
    let label: String
    var system: String
    let action: () -> Void
    init(_ label: String, system: String = "chevron.right", action: @escaping () -> Void) {
        self.label = label
        self.system = system
        self.action = action
    }
    var body: some View {
        Button(action: action) {
            HStack(spacing: 6) {
                Text(label).font(.round(15, .heavy)).lineLimit(2).minimumScaleFactor(0.77)
                Image(systemName: system).font(.system(size: 12, weight: .bold))
            }
            .foregroundStyle(Color.gold).padding(.horizontal, 8).frame(minHeight: 44)
        }.accessibilityLabel(label)
    }
}

extension View {
    func card(_ active: Bool = false, padding: CGFloat = 13, radius: CGFloat = 17) -> some View {
        let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
        return self.padding(padding)
            .background {
                shape.fill(active ? Color.ember.opacity(0.16) : Color.paper.opacity(0.057))
                    .overlay(shape.strokeBorder(active ? Color.gold.opacity(0.93) : Color.paper.opacity(0.15),
                                                lineWidth: active ? 1.45 : 1))
            }
            .contentShape(shape)
    }
    func shade() -> some View {
        background(
            LinearGradient(colors: [Color(red: 0.226, green: 0.14, blue: 0.099), Color.dusk, .black.opacity(0.96)],
                           startPoint: .topLeading, endPoint: .bottomTrailing).ignoresSafeArea()
        )
    }
}

struct Header<Content: View>: View {
    @Environment(Game.self) private var game
    let eyebrow: String
    let title: String
    let content: Content
    init(_ eyebrow: String, _ title: String, @ViewBuilder content: () -> Content) {
        self.eyebrow = eyebrow
        self.title = title
        self.content = content()
    }
    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 7) {
                if !game.stack.isEmpty {
                    RoundIcon("chevron.left",tr("Назад")) { game.back() }
                }
                VStack(alignment: .leading, spacing: 3) {
                    Tagline(eyebrow)
                    Text(title.uppercased()).font(.poster(29)).lineLimit(2).minimumScaleFactor(0.68)
                        .accessibilityAddTraits(.isHeader)
                }.frame(maxWidth: .infinity, alignment: .leading)
                Wallet(amount: game.player.money)
                RoundIcon("xmark", game.busy ? tr("Продолжить") : tr("Закрыть")) {
                    if game.busy { game.resume() } else { game.page = nil }
                }.accessibilityIdentifier("close")
            }
            .padding(.horizontal, 17).padding(.top, 23).padding(.bottom, 12)
            ScrollView {
                VStack(alignment: .leading, spacing: 14) { content }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 18).padding(.top, 4).padding(.bottom, 25)
            }.scrollIndicators(.hidden).scrollDismissesKeyboard(.interactively)
        }
        .shade().foregroundStyle(Color.paper).font(.round(16)).buttonStyle(TapStyle())
        .toolbar(.hidden, for: .navigationBar)
    }
}
