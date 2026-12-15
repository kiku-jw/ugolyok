import QuartzCore
import SwiftUI

struct Lane {
    let id, state, row: Int
    let heat, target, width, elapsed, turn, departure: Float
    let marked: Bool
    var live: Bool { state == 0 || state == 2 }
    var ready: Bool { live && abs(heat - target) <= width }
    var late: Bool { live && heat > target + width }
    var label: String {
        switch state {
        case 0: return tr("Перевернуть")
        case 1: return tr("Переворот")
        case 2: return tr("Подать")
        case 3, 5: return tr("Подано")
        default: return tr("Сгорело")
        }
    }
}

struct Snapshot {
    // Read only at the render boundary. Never keep references into the shared mutable array.
    private let values: [Float]
    init() { values = Array(UnsafeBufferPointer(start: snapshotGame(), count: 81)) }
    subscript(_ i: Int) -> Float { values[i] }
    var phase: Int { Int(self[0]) }
    var batch: Int { Int(self[1]) }
    var points: Int { Int(self[2]) }
    var served: Int { Int(self[5]) }
    var ideal: Int { Int(self[6]) }
    var held: Bool { self[9] > 0 }
    var temperature: Int { Int(self[17].rounded()) }
    var inBand: Bool { (165...215).contains(self[17]) }
    var hot: Int { Int(self[20]) }
    var dish: Int { Int(self[39]) }
    var special: Int { Int(self[38]) }
    var free: Bool { self[11] > 0 }
    var film: String { batch == 1 ? "ignite" : batch % 2 == 0 ? "flare" : "season" }
    func lane(_ id: Int) -> Lane {
        let i = 24 + id * 16
        return Lane(id: id, state: Int(self[i]), row: Int(self[i+5]),
                    heat: self[i+1], target: self[i+2], width: self[i+3],
                    elapsed: self[i+4], turn: self[i+8], departure: self[i+9], marked: self[i+13] > 0)
    }
    func score() throws -> String {
        let parts = (0..<3).map { n -> [String: Int] in
            let i = 72 + 3*n
            return ["served": Int(self[i]), "ideal": Int(self[i+1]), "hot": Int(self[i+2])]
        }
        let result: [String: Any] = [
            "points": points, "served": served, "ideal": ideal, "hot": hot,
            "rounds": batch, "special": special, "burnt": Int(self[7]), "chain": Int(self[4]),
            "parts": parts
        ]
        return String(decoding: try JSONSerialization.data(withJSONObject: result), as: UTF8.self)
    }
}

@MainActor @Observable
final class Service {
    unowned let game: Game
    let ticket: Ticket
    var snapshot = Snapshot()
    var paused = true
    var protection: Int
    var flashes = Array(repeating: "", count: 3)
    var assistLane: Int?
    var elapsed: Double = 0
    @ObservationIgnored private var until = [Double](repeating: 0, count: 3)
    @ObservationIgnored private var last: CFTimeInterval = 0
    @ObservationIgnored private var display: CADisplayLink?
    @ObservationIgnored private var guided: Bool = false
    @ObservationIgnored private var lastAnnouncement: String?

    init(game: Game, ticket: Ticket) {
        self.game = game
        self.ticket = ticket
        protection = ticket.loyalty > 0 ? 1 : 0
    }
    func start() {
        let order = ticket.o
        guided = !game.player.trained && ticket.kind != .endless
        if ticket.kind == .guest {
            guestOrder(order.seed ?? 1, guided ? 1 : 0, Int32(order.i),
                       Int32(order.rounds), Int32(order.mark ?? 0))
        } else {
            let endless = ticket.kind == .endless
            startMenu(UInt32.random(in: 1...UInt32.max), guided ? 1 : 0, endless ? 1 : 0,
                      Int32(endless ? game.player.at : order.i), Int32(order.rounds),
                      Int32(ticket.sauce), Int32(game.player.gear), ticket.menu)
        }
        resume()
        refresh()
    }
    func resume() {
        guard paused else { return }
        paused = false
        game.sound.start()
        last = CACurrentMediaTime()
        let link = CADisplayLink(target: self, selector: #selector(tick(_:)))
        link.preferredFrameRateRange = CAFrameRateRange(minimum: 30, maximum: 60, preferred: 60)
        link.add(to: .main, forMode: .common)
        display = link
    }
    func stop() {
        paused = true
        display?.invalidate()
        display = nil
    }
    @objc private func tick(_ display: CADisplayLink) {
        guard !paused else { return }
        let now = CACurrentMediaTime()
        var dt = min(0.075, max(0, now - last))
        last = now
        if !game.preferences.cinematic && snapshot.phase == 1 { dt = 0.25 }
        if assistLane != nil && !game.preferences.training && !UIAccessibility.isVoiceOverRunning {
            assistLane = nil
        }
        if assistLane == nil {
            advanceTime(dt)
            refresh()
        }
        elapsed += dt
        for i in 0..<3 where !flashes[i].isEmpty && until[i] < elapsed { flashes[i] = "" }
    }
    private func refresh() {
        snapshot = Snapshot()
        while true {
            let signal = readEvent()
            if signal == 0 { break }
            let type = signal & 255, lane = Int((signal >> 8) & 15)
            let grade = (signal >> 12) & 15, points = signal >> 16
            switch type {
            case 1:
                game.sound.play(snapshot.film == "season" ? "salt" : "fire")
                flashes = Array(repeating: "", count: 3)
            case 2, 3:
                let word = grade == 3 ? tr("Идеально") : grade == 2 ? tr("Точно") : tr("Поздно")
                flash(lane, "\(word)\n+\(points)")
                sparksBurst(0.204 + 0.296 * Float(lane), 0.45, grade == 3 ? 44 : 22, 0.84)
                game.sound.play(type == 2 ? "turn" : "serve", lane: lane)
                game.tap(grade == 3 ? .medium : .light)
                if type == 3 && lane == 0 && guided {
                    guided = false
                    game.update("trained")
                }
            case 4:
                flash(lane, tr("Сгорело"))
                sparksBurst(0.204 + 0.296 * Float(lane), 0.53, 59, 1.03)
                game.sound.play("char", lane: lane)
                game.tap(.heavy)
            case 5: flash(lane, tr("Ещё рано")); game.sound.play("close", gain: 0.45, lane: lane)
            case 6: game.sound.play("cool")
            case 8: stop(); game.finish(self); return
            case 9:
                game.sound.play("tick", gain: 0.35, lane: lane)
                game.tap(.soft)
            case 10: game.sound.play("close", gain: 0.34, lane: lane)
            case 11:
                if ticket.kind == .guest { protection = 0 } else { game.update("use", "shield") }
                game.notify(tr("Щит спас шампур %1$@", lane+1))
                game.sound.play("cool")
            case 12: game.notify(tr("%1$@ у мангала на 4,5 с", game.player.pet.name))
            case 13: game.sound.play("fire", gain: 0.32)
            default: break
            }
        }
        if snapshot.phase == 2 && !snapshot.held && snapshot[18] <= 0 &&
            (game.preferences.training || UIAccessibility.isVoiceOverRunning) {
            // A pause at the target leaves the decision and the tap to the player.
            assistLane = (0..<3).first { i in
                let l = snapshot.lane(i)
                return l.live && l.heat >= l.target && snapshot[24+i*16+11] <= 0
            }
        }
        if (snapshot.held || assistLane != nil) && UIAccessibility.isVoiceOverRunning {
            let i = assistLane ?? 0
            let cue = tr("Шампур %1$@. %2$@", i+1, snapshot.lane(i).label)
            if cue != lastAnnouncement {
                lastAnnouncement = cue
                UIAccessibility.post(notification: .announcement, argument: cue)
            }
        } else {
            lastAnnouncement = nil
        }
    }
    func flash(_ lane: Int, _ message: String) {
        flashes[lane] = message
        until[lane] = elapsed + 0.96
    }
    func hit(_ i: Int) {
        guard !paused, snapshot.phase == 2 else { return }
        if let target = snapshot.held ? 0 : assistLane, target != i {
            flash(i, tr("Сначала №%1$@", target+1))
            return
        }
        if touchSpit(Int32(i)) > 0 { assistLane = nil }
        refresh()
    }
    func adjust(_ delta: Int32) {
        guard !paused, airflow(delta) == 1 else { return }
        game.tap()
        refresh()
    }
    func count(_ id: Int) -> Int {
        let free = id == 0 && snapshot.free ? 1 : 0
        if ticket.kind == .guest { return free + (id == 1 ? protection : 0) }
        return free + (game.player.stock[["ice", "shield", "chef"][id]] ?? 0)
    }
    func use(_ id: Int) {
        guard !paused, !snapshot.held, snapshot.phase == 2 else { return }
        guard count(id) > 0 else {
            guard ticket.kind != .guest else { return }
            game.pause()
            game.go(.shop(1))
            return
        }
        let free = id == 0 && snapshot.free
        guard (free ? slowHeat() : usePower(Int32(id))) == 1 else { return }
        if !free && id != 1 { game.update("use", id == 0 ? "ice" : "chef") }
        if id == 1 { game.notify(tr("Щит спасёт один шампур")) }
        game.tap(.rigid)
        refresh()
    }
}
