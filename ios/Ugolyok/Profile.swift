import Foundation
import JavaScriptCore
import SwiftUI
import UniformTypeIdentifiers

struct House: Decodable {
    let tier, dish, suit: Int
    let title: String
    let wins, medals, best: [Int]
    var learned: Int { wins.filter { $0 > 0 }.count }
    var dinners: Int { medals.filter { $0 > 0 }.count }
}
struct Pet: Decodable {
    let name: String
    let food, rest, clean, nap: Double
    let bond: Int
    var pose: Int { nap > 0 ? 2 : min(food, rest, clean) < 50 ? 3 : 0 }
}
struct Album: Decodable {
    let display: Int
    let visits, gold: [Int]
    var count: Int { visits.filter { $0 > 0 }.count }
}
struct Player: Decodable {
    let house: House
    let pet: Pet
    let book: Album
    let money, at, cleared, gear, served, plays: Int
    let trained: Bool
    let stock: [String: Int]
    let stars, records: [Int]
    var total: Int { stars.reduce(0, +) + house.medals.reduce(0, +) }
}
struct Place: Decodable {
    let i, cost, level, menu, tips: Int
    let name, short, story, art: String
}
struct Dish: Decodable {
    let i, tier: Int
    let name, note, reward: String
}
struct Suit: Decodable {
    let i, tier: Int
    let name, art: String
    func owned(_ house: House) -> Bool { i == 4 ? house.dinners == 5 : tier <= house.tier }
}
struct Product: Decodable {
    let key, name, desc: String
    let art: Int
    let bit, price: Int?
}
struct Venue: Decodable { let name, art, note: String }
struct Guest: Decodable {
    let i, venue: Int
    let name, job, gift, thanks: String
}
struct Order: Decodable {
    let name: String
    let i, rounds, serve, perfect, hot, venue: Int
    let courses: [Int]?
    let index, prize, d, best, tier, mark: Int?
    let seed: UInt32?
    let guest: Guest?
    let target, line: String?
    let old: Bool?
    var goal: String {
        if rounds == 0 { return "До первого сгоревшего шампура" }
        var parts = ["Подай \(serve) из \(3*rounds)"]
        if perfect > 0 { parts.append("в центр ×\(perfect)") }
        if hot > 0 { parts.append("в жаре ×\(hot)") }
        if guest != nil { parts.append("со звёздочкой ×\(rounds)") }
        return parts.joined(separator: "  ·  ")
    }
}
struct Menu: Decodable {
    let levels, feasts: [Order]
    let endless: Order
    let goods, sauces: [Product]
    let venues: [Venue]
    let places: [Place]
    let dishes: [Dish]
    let uniforms: [Suit]
    let guests: [Guest]
}
struct Closeout: Decodable {
    struct Kitchen: Decodable {
        let tips, food: Int
        let first, signature: [Int]
    }
    let passed, fresh, best: Bool
    let coins, star: Int
    let found, gold: Bool?
    let kitchen: Kitchen?
}
struct Counter: Decodable {
    let player: Player
    let today: Order
    let tomorrow, bonus: Int
    let rank, suit, note: String
    let ready: Bool
    let result: Closeout?
}
enum Mode: String, Hashable, Decodable {
    case level, endless, guest, feast
}
struct Ticket: Decodable {
    let o: Order
    let kind: Mode
    let sauce, loyalty, dish: Int
    let menu: UInt32
    var label: String {
        switch kind {
        case .level: return "Уровень \(o.i + 1)"
        case .feast: return "Банкет \((o.index ?? 0) + 1)"
        case .guest: return "Гость дня"
        case .endless: return "На вылет"
        }
    }
}

enum ProfileError: LocalizedError {
    case invalid, internalData
    var errorDescription: String? {
        switch self {
        case .invalid: "Не удалось прочитать копию. Выбери файл JSON из игры «Уголёк»."
        case .internalData: "Не получилось открыть данные игры."
        }
    }
}

struct Transfer: FileDocument {
    static let readableContentTypes: [UTType] = [.json]
    let data: Data
    init(_ text: String) { data = Data(text.utf8) }
    init(configuration: ReadConfiguration) throws {
        guard let data = configuration.file.regularFileContents else { throw ProfileError.invalid }
        self.data = data
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper {
        FileWrapper(regularFileWithContents: data)
    }
}

// Only the bundled, platform-independent rules are evaluated. Saves cross the
// boundary as strings and are validated by the same reader used in the browser.
final class Rules {
    private let context: JSContext
    private let bridge: JSValue
    init() throws {
        guard let ctx = JSContext() else { throw ProfileError.internalData }
        context = ctx
        let source = try ["regulars", "restaurant", "life", "Bridge"].map { file -> String in
            guard let url = Bundle.main.url(forResource: file, withExtension: "js") else {
                throw ProfileError.internalData
            }
            return try String(contentsOf: url, encoding: .utf8)
        }.joined(separator: "\n;\n")
        guard let value = ctx.evaluateScript(source), value.isObject, ctx.exception == nil else {
            throw ProfileError.internalData
        }
        bridge = value
    }
    func text(_ method: String, _ args: [Any] = []) throws -> String {
        context.exception = nil
        let result = bridge.invokeMethod(method, withArguments: args)
        guard context.exception == nil, let result, result.isString,
              let value = result.toString() else { throw ProfileError.invalid }
        return value
    }
    func get<T: Decodable>(_ method: String, _ args: [Any] = []) throws -> T {
        let raw = try text(method, args)
        return try JSONDecoder().decode(T.self, from: Data(raw.utf8))
    }
}

struct Preferences: Codable {
    var sound = true
    var tactile = true
    var training = false
    var cinematic = true
}

struct SaveFiles {
    let root: URL
    var primary: URL { root.appending(path: "Ugolyok.json") }
    var backup: URL { root.appending(path: "Previous.json") }
    var preferences: URL { root.appending(path: "Settings.json") }
    var beforeImport: URL { root.appending(path: "BeforeImport.json") }

    init() throws {
        var base = URL.applicationSupportDirectory.appending(path: "Kitchen")
        #if DEBUG
        if ProcessInfo.processInfo.arguments.contains("-isolated") {
            // Automated tests never replace the player's real profile.
            base = URL.applicationSupportDirectory.appending(path: "UITests")
            if let supplied = ProcessInfo.processInfo.environment["UGOLYOK_SUITE"],
               let id = UUID(uuidString: supplied) {
                base.append(path: id.uuidString)
            }
        }
        #endif
        root = base
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
    }
    func read(_ url: URL) throws -> String {
        let handle = try FileHandle(forReadingFrom: url)
        defer { try? handle.close() }
        guard let data = try handle.read(upToCount: 65_537), data.count <= 65_536,
              let text = String(data: data, encoding: .utf8), !text.isEmpty else {
            throw ProfileError.invalid
        }
        return text
    }
    func write(_ text: String, previous: String?) throws {
        if let previous, previous != text {
            try Data(previous.utf8).write(to: backup, options: .atomic)
        }
        try Data(text.utf8).write(to: primary, options: .atomic)
    }
    func settings() -> Preferences {
        guard let data = try? Data(contentsOf: preferences),
              let settings = try? JSONDecoder().decode(Preferences.self, from: data) else { return Preferences() }
        return settings
    }
}
