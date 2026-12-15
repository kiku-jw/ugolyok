import SwiftUI
import UIKit

enum Art {
    static func url(_ file: String) -> URL {
        Bundle.main.resourceURL!.appending(path: "Media").appending(path: file)
    }

    private static let cache: NSCache<NSString, UIImage> = {
        let storage = NSCache<NSString, UIImage>()
        storage.totalCostLimit = 52 * 1024 * 1024
        return storage
    }()

    static func image(_ name: String) -> UIImage {
        if let cached = cache.object(forKey: name as NSString) { return cached }
        let file = name + ".webp"
        let path = Bundle.main.url(forResource: name, withExtension: "webp") ?? url(file)
        guard let image = UIImage(contentsOfFile: path.path),
              let raw = image.cgImage else { return UIImage() }
        cache.setObject(image, forKey: name as NSString, cost: raw.width * raw.height * 4)
        return image
    }

    static func sprite(_ name: String, _ index: Int, _ grid: Int) -> UIImage {
        let key = "\(name)-\(index)-\(grid)" as NSString
        if let hit = cache.object(forKey: key) { return hit }
        guard let sheet = image(name).cgImage else { return UIImage() }
        let w = CGFloat(sheet.width) / CGFloat(grid), h = CGFloat(sheet.height) / CGFloat(grid)
        let rect = CGRect(x: w * CGFloat(index % grid), y: h * CGFloat(index / grid), width: w, height: h)
        guard let cut = sheet.cropping(to: rect.insetBy(dx: 1, dy: 1).integral) else { return UIImage() }
        // Own the small crop independently so a single widget doesn't retain a whole atlas.
        let result = UIImage(cgImage: cut).preparingForDisplay() ?? UIImage(cgImage: cut)
        cache.setObject(result, forKey: key, cost: cut.width * cut.height * 4)
        return result
    }
}

struct Sprite: View {
    let name: String
    let index, grid: Int
    init(_ name: String, _ index: Int, grid: Int = 3) {
        self.name = name
        self.index = index
        self.grid = grid
    }
    var body: some View {
        let picture = Image(uiImage: Art.sprite(name, index, grid))
            .resizable().interpolation(.high).scaledToFit().accessibilityHidden(true)
        if name == "guests" {
            picture.aspectRatio(1, contentMode: .fit)
                .clipShape(Circle()).overlay(Circle().strokeBorder(.yellow.opacity(0.55), lineWidth: 1.3))
        } else {
            picture
        }
    }
}
