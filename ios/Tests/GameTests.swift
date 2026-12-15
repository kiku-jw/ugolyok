import XCTest

@MainActor
final class GameTests: XCTestCase {
    let app = XCUIApplication()
    let suite = UUID().uuidString

    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    private func launch(_ language: String = "ru", locale: String = "ru_RU") {
        app.launchArguments = ["-isolated", "-AppleLanguages", "(\(language))", "-AppleLocale", locale]
        app.launchEnvironment["UGOLYOK_SUITE"] = suite
        app.launch()
        XCTAssertTrue(app.buttons["cook"].waitForExistence(timeout: 35), "The dining room did not open")
    }

    private func tap(_ id: String, timeout: TimeInterval = 12) {
        let target = app.buttons[id].firstMatch
        XCTAssertTrue(target.waitForExistence(timeout: timeout), "Missing button \(id)")
        if !target.isHittable { app.swipeUp() }
        XCTAssertTrue(target.isEnabled, "Disabled button \(id)")
        target.tap()
    }

    private func capture(_ name: String) {
        RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.72))
        let photo = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        photo.name = name
        photo.lifetime = .keepAlways
        add(photo)
    }

    private func assist() {
        tap("settings")
        let toggle = app.switches["assist"].firstMatch
        XCTAssertTrue(toggle.waitForExistence(timeout: 10))
        if toggle.value as? String != "1" {
            XCTAssertTrue(toggle.isHittable)
            // Give the embedded switch a full press even if the simulator is dropping frames.
            let thumb = toggle.coordinate(withNormalizedOffset: CGVector(dx: 0.92, dy: 0.5))
            thumb.press(forDuration: 0.18)
            let enabled = expectation(for: NSPredicate(format: "value == '1'"), evaluatedWith: toggle)
            wait(for: [enabled], timeout: 5)
        }
        XCTAssertEqual(toggle.value as? String, "1")
        capture("Options")
        tap("close")
    }

    private func serve(_ count: Int, firstPhoto: String? = nil) {
        let waiting = app.buttons.matching(NSPredicate(format: "identifier BEGINSWITH 'lane-' AND value == 'Сейчас'")).firstMatch
        for step in 0..<count {
            XCTAssertTrue(waiting.waitForExistence(timeout: 20), "No active lane at step \(step+1)")
            if step == 0, let firstPhoto { capture(firstPhoto) }
            waiting.tap()
        }
        XCTAssertTrue(app.buttons["home"].waitForExistence(timeout: 20))
    }

    func testFirstShiftAndRelaunch() {
        launch()
        capture("FirstCamp")
        assist()
        tap("suggestion")
        capture("FirstOrder")
        tap("change-dish")
        tap("dish-1")
        tap("sauce-2")
        tap("start")
        XCTAssertTrue(app.descendants(matching: .any)["metal-board"].waitForExistence(timeout: 18))
        tap("pause")
        capture("Paused")
        tap("resume")
        serve(6, firstPhoto: "FirstGrill")
        capture("FirstReceipt")
        tap("home")
        tap("house")
        capture("FirstGrowth")
        tap("expand")
        let choice = app.buttons["Подтвердить покупку"].firstMatch
        XCTAssertTrue(choice.waitForExistence(timeout: 10))
        choice.tap()
        XCTAssertTrue(app.buttons["opening-done"].waitForExistence(timeout: 10))
        capture("NewCart")
        tap("opening-done")
        XCTAssertTrue(app.buttons["start"].waitForExistence(timeout: 10))
        app.terminate()
        launch()
        XCTAssertTrue(app.staticTexts["Уличная тележка"].waitForExistence(timeout: 6))
        capture("AfterRelaunch")
        tap("house")
        tap("recipes")
        XCTAssertTrue(app.buttons["dish-3"].waitForExistence(timeout: 10))
        XCTAssertTrue(app.buttons["dish-3"].isEnabled)
        XCTAssertFalse(app.buttons["dish-4"].isEnabled)
    }

    func testLanguageSwitchKeepsTheSameSave() {
        launch("en", locale: "en_US")
        XCTAssertTrue(app.buttons["Coins: 85"].waitForExistence(timeout: 8))
        tap("shop")
        tap("buy-wood-1")
        tap("close")
        XCTAssertTrue(app.buttons["Coins: 73"].waitForExistence(timeout: 8))
        app.terminate()
        launch("uk", locale: "uk_UA")
        XCTAssertTrue(app.buttons["Монет 73"].waitForExistence(timeout: 8))
        app.terminate()
        launch("ja", locale: "ja_JP")
        XCTAssertTrue(app.buttons["コイン73枚"].waitForExistence(timeout: 8))
        app.open(URL(string: "ugolyokgame://guest")!)
        XCTAssertTrue(app.buttons["serve-guest"].waitForExistence(timeout: 14))
        capture("GuestJA")
    }

    func testGuestWidgetLink() {
        launch()
        app.open(URL(string: "ugolyokgame://guest")!)
        XCTAssertTrue(app.buttons["serve-guest"].waitForExistence(timeout: 14))
        tap("close")
        XCTAssertTrue(app.buttons["cook"].waitForExistence(timeout: 10))
    }

    func testGuestShopAndPet() {
        launch()
        tap("shop")
        capture("Shop")
        tap("buy-wood-1")
        tap("close")
        tap("pet")
        tap("care-wood")
        capture("Care")
        tap("close")
        assist()
        tap("guest")
        capture("Daily")
        tap("serve-guest")
        serve(6, firstPhoto: "Special")
        capture("Souvenir")
        tap("next")
        XCTAssertTrue(app.staticTexts["СУВЕНИРЫ"].waitForExistence(timeout: 8))
        capture("Album")
    }
}
