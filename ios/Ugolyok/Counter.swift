import AVFoundation
import Observation
import SwiftUI

enum Page: Hashable, Identifiable {
    case levels, house, book, personalise, feasts, album, guest, pet, shop(Int), settings, pause
    case prepare(Mode, Int)
    case opening(Int)
    var id: Self { self }
}

@MainActor @Observable
final class Game {
    let menu: Menu
    private let rules: Rules
    let files: SaveFiles
    let sound = Soundboard()
    private(set) var state: Counter
    var preferences: Preferences
    var page: Page?
    var stack: [Page] = []
    var service: Service?
    var outcome: Closeout?
    var notice: String?
    var loadWarning: String?
    var permanentError: String?
    @ObservationIgnored private var dismissal: Task<Void, Never>?
    @ObservationIgnored private var lastSave: String?
    @ObservationIgnored private var pendingGuest = false
    @ObservationIgnored private var blockWrites = false

    var player: Player { state.player }
    var house: House { player.house }
    var place: Place { menu.places[house.tier] }
    var title: String { house.title.isEmpty ? place.name : house.title }
    var next: Place? { house.tier < 4 ? menu.places[house.tier + 1] : nil }
    var dish: Dish { menu.dishes[house.dish] }
    var level: Order { menu.levels[player.at] }
    var busy: Bool { service != nil && outcome == nil }
    var saveText: String? { try? rules.text("save") }

    init() throws {
        let files = try SaveFiles()
        let rules = try Rules()
        self.files = files
        self.rules = rules
        menu = try rules.get("catalog")
        preferences = files.settings()
        var profile: Counter?
        var damaged = false
        for url in [files.primary, files.backup] where FileManager.default.fileExists(atPath: url.path) {
            do {
                let text = try files.read(url)
                profile = try rules.get("load", [text])
                lastSave = text
                break
            } catch { damaged = true }
        }
        if let profile {
            state = profile
            if damaged { loadWarning = tr("Восстановлена предыдущая рабочая копия.") }
        } else {
            state = try rules.get("load", [""])
            if damaged {
                blockWrites = true
                loadWarning = tr("Прежняя игра повреждена. Оригинал сохранён. Открой настройки и загрузи свою копию.")
                permanentError = tr("Игра в памяти · Нужна копия")
            }
        }
        sound.enabled = preferences.sound
        persist()
    }

    func persist() {
        guard !blockWrites else { return }
        do {
            let current = try rules.text("save")
            guard current != lastSave else { return }
            try files.write(current, previous: lastSave)
            lastSave = current
            permanentError = nil
        } catch {
            permanentError = tr("Сохранение недоступно · Сделай копию")
        }
    }

    func updateSettings() {
        do { try JSONEncoder().encode(preferences).write(to: files.preferences, options: .atomic) }
        catch { notify(tr("Не удалось сохранить настройки")) }
        sound.enabled = preferences.sound
    }

    func preview(_ text: String) throws -> Player {
        try rules.get("preview", [text])
    }

    func restore(_ text: String) throws {
        guard !busy else { return }
        let _: Player = try preview(text)
        let current = try rules.text("save")
        try Data(current.utf8).write(to: files.beforeImport, options: .atomic)
        let restored: Counter = try rules.get("load", [text])
        do {
            let saved = try rules.text("save")
            try files.write(saved, previous: current)
            lastSave = saved
        } catch {
            let _: Counter = try rules.get("load", [current])
            throw error
        }
        blockWrites = false
        permanentError = nil
        state = restored
        outcome = nil
        service = nil
        page = nil
        notify(tr("Игра восстановлена · %1$@", title))
    }

    func update(_ command: String = "tick", _ value: Any = 0, count: Int = 1, save: Bool = true) {
        do {
            state = try rules.get("command", [command, value, count])
            if save { persist() }
            if let key = state.bought, let product = menu.goods.first(where: { $0.key == key }) {
                let item = product.name + (count > 1 ? " ×\(count)" : "")
                notify(tr("%1$@ · Куплено", item))
            } else if let gain = state.affection {
                notify(tr("%1$@  +%2$@ к дружбе", tr(state.note), gain))
            } else if !state.note.isEmpty {
                notify(tr(state.note))
            }
        } catch { notify(tr("Не удалось применить изменение")) }
    }

    func open(_ destination: Page) {
        if !busy { update(save: false) }
        stack.removeAll()
        notice = nil
        page = destination
        sound.play("tick", gain: 0.25)
    }
    func go(_ destination: Page) {
        if page == nil { open(destination) }
        else { stack.append(destination) }
    }
    func back() {
        if stack.isEmpty { page = nil } else { stack.removeLast() }
    }

    func notify(_ message: String) {
        notice = message
        dismissal?.cancel()
        dismissal = Task { [weak self] in
            try? await Task.sleep(for: .seconds(2.6))
            if !Task.isCancelled { self?.notice = nil }
        }
    }
    func tap(_ type: UIImpactFeedbackGenerator.FeedbackStyle = .light) {
        if preferences.tactile { UIImpactFeedbackGenerator(style: type).impactOccurred() }
    }
    func openMain() {
        go(house.tier == 4 ? .feasts : .prepare(.level, 0))
    }
    func start(_ mode: Mode, index: Int = 0, sauce: Int = 0) {
        guard !busy else { return }
        do {
            let ticket: Ticket = try rules.get("begin", [mode.rawValue, index, sauce])
            update()
            outcome = nil
            page = nil
            notice = nil
            let run = Service(game: self, ticket: ticket)
            service = run
            tap(.medium)
            run.start()
        } catch { notify(tr("Проверь меню и запас маринада")) }
    }
    func finish(_ run: Service) {
        guard run === service, outcome == nil else { return }
        do {
            state = try rules.get("finish", [try run.snapshot.score()])
            outcome = state.result
            persist()
            sound.end()
            sound.play(run.snapshot.served > 0 ? "finish" : "char", gain: 0.8)
            if preferences.tactile {
                UINotificationFeedbackGenerator().notificationOccurred(outcome?.passed == true ? .success : .warning)
            }
        } catch {
            // The JS bridge rejects a duplicate settlement. Never pay the same order twice.
            home()
            notify(tr("Не удалось завершить смену"))
        }
    }
    func home() {
        service?.stop()
        service = nil
        outcome = nil
        page = nil
        sound.end()
        update()
        if pendingGuest {
            pendingGuest = false
            Task { [weak self] in
                try? await Task.sleep(for: .milliseconds(380))
                guard let self, page == nil, service == nil else { return }
                open(.guest)
            }
        }
    }
    func pause() {
        guard let service, busy, !service.paused else { return }
        service.stop()
        sound.end()
        open(.pause)
    }
    func resume() {
        guard let service, busy, service.paused else { return }
        page = nil
        service.resume()
    }
    func deepLink(_ url: URL) {
        guard url.scheme == "ugolyokgame", url.host == "guest" else { return }
        if busy {
            pendingGuest = true
            pause()
            notify(tr("Гость подождёт до конца смены"))
        } else {
            if service != nil { home() }
            if page == nil { open(.guest) } else { go(.guest) }
        }
    }
    func phaseChanged(_ phase: ScenePhase) {
        if phase != .active {
            pause()
            sound.suspend()
            persist()
        } else if !busy {
            update()
        }
    }
}
