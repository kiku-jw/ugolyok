import SwiftUI

/// The original painted mark is available in Russian. Set type for every other script at display size.
struct GrillMark: View {
    var body: some View {
        if Bundle.main.preferredLocalizations.first == "ru" {
            Image("HeatLogo").resizable().scaledToFit()
        } else {
            GeometryReader { proxy in
                let side = min(proxy.size.width, proxy.size.height * 1.22)
                let top = tr("Держи").uppercased()
                let bottom = tr("Жар").uppercased()
                VStack(alignment: .leading, spacing: -side * 0.046) {
                    stamp(top, size: side * 0.31, light: true)
                    stamp(bottom, size: side * 0.42, light: false)
                    Capsule().fill(Color.ember).frame(width: side * 0.83, height: side * 0.022)
                        .rotationEffect(.degrees(-1.9)).offset(x: -side * 0.03, y: side * 0.047)
                }
                .frame(width: side * 0.96, alignment: .leading)
                .rotationEffect(.degrees(-6.6)).position(x: proxy.size.width/2, y: proxy.size.height/2)
            }
        }
    }

    func stamp(_ text: String, size: CGFloat, light: Bool) -> some View {
        Text(verbatim: text).font(.poster(size)).tracking(-size * 0.033)
            .lineLimit(1).minimumScaleFactor(0.47).allowsTightening(true)
            .foregroundStyle(LinearGradient(colors: light ? [.white, Color.paper] :
                    [Color(red: 1, green: 0.43, blue: 0.07), Color(red: 1, green: 0.16, blue: 0.05)],
                    startPoint: .top, endPoint: .bottom))
            .shadow(color: .black.opacity(0.91), radius: 1, y: size * 0.059)
            .padding(.horizontal, size * 0.06)
    }
}
