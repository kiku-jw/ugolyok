import JavaScriptCore
import SwiftUI
import WidgetKit

struct Invitation: TimelineEntry {
    let date: Date
    let id: Int
    let name, job, line: String
    static let sample = Invitation(date: Date(), id: 2, name: tr("Джаз"), job: tr("Гитарист"),
                                   line: tr("У меня перерыв между песнями. Успеем перекусить?"))
}

// The shared rotation depends on the local calendar, never on a server or tracking.
// The widget exposes no saved food, currency, personal names or visit history.
struct Guests: TimelineProvider {
    func placeholder(in context: Context) -> Invitation { .sample }
    func getSnapshot(in context: Context, completion: @escaping (Invitation) -> Void) {
        completion(entries().first ?? .sample)
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Invitation>) -> Void) {
        let list = entries()
        if list.count > 1 {
            completion(Timeline(entries: list, policy: .after(list[1].date)))
        } else {
            completion(Timeline(entries: [.sample], policy: .after(Date().addingTimeInterval(3600))))
        }
    }
    func entries() -> [Invitation] {
        guard let path = Bundle.main.url(forResource: "regulars", withExtension: "js"),
              let source = try? String(contentsOf: path, encoding: .utf8), let c = JSContext(),
              let guest = c.evaluateScript(source + "\n;(ms) => Guestbook.guests[Guestbook.who(Guestbook.day(ms))]"),
              c.exception == nil else { return [] }
        let calendar = Calendar.current
        let now = Date()
        return (0..<10).compactMap { offset in
            guard let day = calendar.date(byAdding: .day, value: offset, to: now) else { return nil }
            let date = offset == 0 ? day : calendar.startOfDay(for: day)
            guard let item = guest.call(withArguments: [date.timeIntervalSince1970 * 1000])?.toDictionary(),
                  let name = item["name"] as? String, let title = item["job"] as? String,
                  let lines = item["lines"] as? [String], let line = lines.first,
                  let i = item["i"] as? Int else { return nil }
            return Invitation(date: date, id: i, name: tr(name), job: tr(title), line: tr(line))
        }
    }
}
struct InvitationView: View {
    @Environment(\.widgetFamily) private var family
    let entry: Invitation
    var body: some View {
        HStack(spacing: 10) {
            VStack(spacing: 1) {
                Text(tr("ГОСТЬ ДНЯ")).font(.system(size: 11, weight: .black, design: .rounded))
                    .tracking(1).foregroundStyle(.yellow)
                Sprite("guests", entry.id).shadow(color: .black.opacity(0.3), radius: 4, y: 3)
                Text(entry.name).font(.system(.headline, design: .rounded, weight: .black))
                    .lineLimit(1).minimumScaleFactor(0.6)
            }
            .frame(maxWidth: family == .systemSmall ? .infinity : 108)
            if family == .systemMedium {
                VStack(alignment: .leading, spacing: 6) {
                    Text(entry.job).font(.caption.bold()).foregroundStyle(.yellow)
                    Text(entry.line).font(.system(.subheadline, design: .rounded, weight: .semibold))
                        .lineLimit(4).minimumScaleFactor(0.78)
                    Label(tr("К мангалу"), systemImage: "flame.fill").font(.caption.bold()).foregroundStyle(.orange)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .foregroundStyle(.white)
        .widgetURL(URL(string: "ugolyokgame://guest"))
        .containerBackground(for: .widget) {
            LinearGradient(colors: [Color(red: 0.37, green: 0.14, blue: 0.05), Color(red: 0.1, green: 0.065, blue: 0.066)],
                           startPoint: .topLeading, endPoint: .bottomTrailing)
        }
    }
}

@main
struct GuestWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GuestOfTheDay", provider: Guests()) { InvitationView(entry: $0) }
            .configurationDisplayName(tr("Гость дня"))
            .description(tr("Узнай, кто сегодня у мангала. Нажми, чтобы принять заказ."))
            .supportedFamilies([.systemSmall, .systemMedium])
    }
}
