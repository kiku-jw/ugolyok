import SwiftUI
import UniformTypeIdentifiers

struct PlayOptions: View {
    @Environment(Game.self) private var game
    var body: some View {
        @Bindable var game = game
        VStack(alignment: .leading, spacing: 11) {
            Toggle(tr("Звук"), isOn: $game.preferences.sound)
                .onChange(of: game.preferences.sound) { _, _ in game.updateSettings(); game.sound.play("tick") }
            Toggle(tr("Вибрация"), isOn: $game.preferences.tactile)
                .onChange(of: game.preferences.tactile) { _, _ in game.updateSettings(); game.tap() }
            Toggle(tr("Кадры между партиями"), isOn: $game.preferences.cinematic)
                .onChange(of: game.preferences.cinematic) { _, _ in game.updateSettings() }
            Toggle(tr("Спокойная игра"), isOn: $game.preferences.training)
                .onChange(of: game.preferences.training) { _, _ in game.updateSettings() }
                .accessibilityIdentifier("assist")
            Note(tr("В этом режиме метка ждёт твоего касания в центре. С VoiceOver помощь включается автоматически."))
        }.tint(Color.ember).card()
    }
}

struct PendingSave: Identifiable {
    var id = UUID()
    let text: String
    let data: Player
}

struct SettingsView: View {
    private var guides: URL {
        let base = URL(string: "https://kiku-jw.github.io/ugolyok/")!
        let language = Bundle.main.preferredLocalizations.first ?? "en"
        return language == "ru" ? base : base.appendingPathComponent(language, isDirectory: true)
    }

    @Environment(Game.self) private var game
    @State private var showExport = false
    @State private var showImport = false
    @State private var exportFile: Transfer?
    @State private var filename = "Ugolyok"
    @State private var pending: PendingSave?
    @State private var error: String?
    var body: some View {
        Header(tr("Держи жар  /  Уголёк"), tr("Настройки")) {
            PlayOptions()
            VStack(alignment: .leading, spacing: 10) {
                Tagline(tr("Перенос игры  /  Звёзды %1$@ из 51", game.player.total))
                Text(tr("Сохранения")).font(.round(20, .black))
                Note(tr("В браузере открой «Как играть» и скачай копию. Если «Недавние» пусты, перейди в «Обзор» и выбери папку с файлом. Автоматической синхронизации нет."))
                HStack {
                    Button {
                        game.update()
                        guard let text = game.saveText else { error = tr("Не удалось создать копию"); return }
                        let clock = DateFormatter()
                        clock.locale = Locale(identifier: "en_US_POSIX")
                        clock.dateFormat = "yyyy-MM-dd-HHmmss"
                        filename = "Ugolyok-" + clock.string(from: Date())
                        exportFile = Transfer(text)
                        showExport = true
                    } label: { backupAction(tr("Сохранить"), "square.and.arrow.up") }
                    .accessibilityIdentifier("export")
                    Button { showImport = true } label: { backupAction(tr("Загрузить"), "square.and.arrow.down") }
                        .accessibilityIdentifier("import")
                }
                if FileManager.default.fileExists(atPath: game.files.beforeImport.path) {
                    LinkButton(tr("Вернуть игру до переноса"), system: "arrow.uturn.backward") {
                        load(game.files.beforeImport)
                    }.accessibilityIdentifier("undo-import")
                }
            }.card()
            VStack(alignment: .leading, spacing: 9) {
                Tagline(tr("Как играть"))
                Text(tr("Переверни, потом подай")).font(.round(19, .black))
                Note(tr("Коснись шампура, когда указатель дойдёт до золотой зоны. На второй стороне повтори. Чем ближе к центру, тем лучше."))
                Note(tr("Угли остывают, а сок с мяса раздувает огонь. Поддерживай 165–215°. Каждый заказ даёт монеты, а первая победа открывает следующий уровень."))
                Note(tr("Для трёх звёзд выполни заказ и подай всё. Для одной, двух или трёх партий попади в центр 4, 7 или 11 раз и подай как минимум половину шампуров в нужном жаре."))
                HStack(spacing: 8) {
                    Item(10, 34)
                    Note(tr("Каждая партия даёт бесплатное замедление. Дополнительные заряды продаются в магазине за игровые монеты."))
                }
                Note(tr("Прогресс хранится на этом устройстве. Перед удалением игры сохрани файл."))
            }.card()
            VStack(alignment: .leading, spacing: 12) {
                Tagline(tr("Держи жар  /  Версия 1.0"))
                if let settings = URL(string: UIApplication.openSettingsURLString) {
                    Link(destination: settings) {
                        Label(tr("Язык игры в настройках iPhone"), systemImage: "globe").frame(minHeight: 42)
                    }
                }
                Link(destination: guides.appendingPathComponent("privacy.html")) {
                    Label(tr("Конфиденциальность"), systemImage: "hand.raised.fill").frame(minHeight: 42)
                }
                Link(destination: guides.appendingPathComponent("support.html")) {
                    Label(tr("Помощь и связь"), systemImage: "questionmark.circle").frame(minHeight: 42)
                }
            }.foregroundStyle(Color.gold)
        }
        .fileExporter(isPresented: $showExport, document: exportFile, contentType: .json, defaultFilename: filename) { result in
            switch result {
            case .success: game.notify(tr("Копия сохранена"))
            case .failure(let e): if !cancelled(e) { error = tr("Не удалось сохранить копию.") }
            }
        }
        .fileImporter(isPresented: $showImport, allowedContentTypes: [.json]) { result in
            switch result {
            case .success(let url):
                let scoped = url.startAccessingSecurityScopedResource()
                defer { if scoped { url.stopAccessingSecurityScopedResource() } }
                load(url)
            case .failure(let e): if !cancelled(e) { error = tr("Не удалось открыть файл.") }
            }
        }
        .alert(item: $pending) { candidate in
            let profile = candidate.data
            let name = game.menu.places[profile.house.tier].name
            return Alert(title: Text(tr("Заменить текущую игру?")),
                         message: Text(tr("%1$@. Пройдено %2$@ из 12. Звёзд %3$@, монет %4$@. Питомец %5$@. Предыдущую игру можно вернуть из настроек.", name, profile.cleared, profile.total, profile.money, profile.pet.name)),
                         primaryButton: .default(Text(tr("Загрузить"))) {
                            do { try game.restore(candidate.text) }
                            catch { self.error = tr("Не удалось загрузить файл. Текущая игра сохранена.") }
                         },
                         secondaryButton: .cancel(Text(tr("Отмена"))))
        }
        .alert(tr("Сохранения"), isPresented: Binding(get: { error != nil }, set: { if !$0 { error = nil } })) {
            Button(tr("Понятно"), role: .cancel) {}
        } message: { Text(error ?? "") }
    }
    func cancelled(_ error: Error) -> Bool { (error as? CocoaError)?.code == .userCancelled }
    func backupAction(_ title: String, _ system: String) -> some View {
        Label(title, systemImage: system).font(.round(14, .heavy)).lineLimit(1).minimumScaleFactor(0.75)
            .frame(maxWidth: .infinity, minHeight: 45).foregroundStyle(Color.gold)
            .background(Color.gold.opacity(0.1), in: RoundedRectangle(cornerRadius: 13))
    }
    func load(_ url: URL) {
        do {
            let text = try game.files.read(url)
            pending = PendingSave(text: text, data: try game.preview(text))
        } catch { self.error = tr("Выбери исправную копию из «Уголька». Текущая игра сохранена.") }
    }
}

struct PauseView: View {
    @Environment(Game.self) private var game
    @State private var leaving = false
    var body: some View {
        Header(game.service?.ticket.o.name ?? tr("Уголёк"), tr("На паузе")) {
            if let run = game.service {
                HStack {
                    Mascot(art: game.state.suit, pose: 2).frame(width: 109, height: 109)
                    VStack(alignment: .leading, spacing: 6) {
                        Tagline(tr("Партия %1$@  /  Счёт %2$@", run.snapshot.batch, run.snapshot.points))
                        Text(run.ticket.o.goal).font(.round(19, .heavy))
                        Note(tr("Жар остановлен."))
                    }
                    Spacer(minLength: 0)
                }.card()
            }
            Primary(tr("Продолжить")) { game.resume() }.accessibilityIdentifier("resume")
            PlayOptions()
            if game.service?.ticket.kind != .guest {
                LinkButton(tr("Докупить суперсилы"), system: "bolt.fill") { game.go(.shop(1)) }
            }
            Button { leaving = true } label: {
                Text(tr("Закончить без награды")).font(.round(15)).frame(maxWidth: .infinity, minHeight: 46)
                    .foregroundStyle(Color.oat)
            }
        }
        .confirmationDialog(tr("Выйти из смены? Потраченные запасы не вернутся."), isPresented: $leaving,
                            titleVisibility: .visible) {
            Button(tr("Выйти"), role: .destructive) { game.home() }
            Button(tr("Остаться"), role: .cancel) {}
        }
    }
}
