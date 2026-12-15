import SwiftUI
import AVFoundation

@main
struct UgolyokApp: App {
    @State private var game: Game?
    @State private var failed = false
    @State private var link: URL?
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            Group {
                if let game {
                    RootView().environment(game)
                } else if failed {
                    ContentUnavailableView("Данные игры недоступны", systemImage: "flame",
                                           description: Text("Закрой игру и попробуй открыть её снова."))
                } else {
                    Color.dusk.ignoresSafeArea().overlay {
                        Image("HeatLogo").resizable().scaledToFit().frame(width: 196)
                    }
                }
            }
            .preferredColorScheme(.dark)
            .environment(\.locale, Locale(identifier: "ru"))
            .task {
                guard game == nil else { return }
                do {
                    let kitchen = try Game()
                    game = kitchen
                    if let link { kitchen.deepLink(link); self.link = nil }
                } catch { failed = true }
            }
            .onChange(of: phase) { _, next in game?.phaseChanged(next) }
            .onOpenURL { url in
                if let game { game.deepLink(url) } else { link = url }
            }
            .onReceive(NotificationCenter.default.publisher(for: .NSCalendarDayChanged)) { _ in
                if game?.busy == false { game?.update() }
            }
            .onReceive(NotificationCenter.default.publisher(for: AVAudioSession.interruptionNotification)) { event in
                if event.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt == AVAudioSession.InterruptionType.began.rawValue {
                    game?.pause()
                    game?.sound.suspend()
                }
            }
        }
    }
}

struct RootView: View {
    @Environment(Game.self) private var game
    var body: some View {
        @Bindable var game = game
        ZStack {
            Color.dusk.ignoresSafeArea()
            if let run = game.service {
                if let close = game.outcome {
                    ResultView(run: run, outcome: close)
                } else {
                    Board(run: run)
                }
            } else {
                LakeView()
            }
        }
        .foregroundStyle(Color.paper).font(.round(16)).buttonStyle(TapStyle())
        .overlay(alignment: .top) { if game.page == nil { Banner() } }
        .sheet(item: $game.page) { page in
            NavigationStack(path: $game.stack) {
                Destination(page: page)
                    .navigationDestination(for: Page.self) { item in Destination(page: item) }
            }
            .overlay(alignment: .top) { Banner() }
            .presentationBackground(Color.dusk)
            .presentationDragIndicator(game.busy ? .hidden : .visible)
            .interactiveDismissDisabled(game.busy)
            .preferredColorScheme(.dark)
        }
        .alert("Сохранения", isPresented: Binding(get: { game.loadWarning != nil },
                                                   set: { if !$0 { game.loadWarning = nil } })) {
            Button("Понятно", role: .cancel) {}
        } message: { Text(game.loadWarning ?? "") }
    }
}

struct Banner: View {
    @Environment(Game.self) private var game
    var body: some View {
        if let message = game.notice {
            Text(message).font(.round(15, .heavy)).multilineTextAlignment(.center)
                .foregroundStyle(Color.ink).padding(.horizontal, 18).padding(.vertical, 11)
                .background(Color.gold, in: RoundedRectangle(cornerRadius: 17))
                .shadow(color: .black.opacity(0.46), radius: 12, y: 6)
                .padding(.horizontal, 16).padding(.top, 12)
                .allowsHitTesting(false).accessibilityAddTraits(.updatesFrequently)
        }
    }
}

struct Destination: View {
    let page: Page
    var body: some View {
        switch page {
        case .levels: LevelsView()
        case .house: GrowthView()
        case .opening(let i): OpeningView(index: i)
        case .book: RecipesView()
        case .personalise: PersonaliseView()
        case .feasts: FeastsView()
        case .album: AlbumView()
        case .guest: GuestView()
        case .pet: PetView()
        case .shop(let tab): ShopView(tab: tab)
        case .settings: SettingsView()
        case .pause: PauseView()
        case .prepare(let mode, let i): PrepareView(mode: mode, index: i)
        }
    }
}
