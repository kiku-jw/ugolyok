import Foundation

/// Use a localized template only from the bundle. Player names are arguments, never format strings.
func tr(_ key: String, _ values: CustomStringConvertible...) -> String {
    let format = Bundle.main.localizedString(forKey: key, value: nil, table: nil)
    guard !values.isEmpty else { return format }
    return String(format: format, arguments: values.map { $0.description as NSString })
}

/// The shared catalog is stored in the source language, independent of the save file.
@propertyWrapper
struct MenuText: Decodable {
    let wrappedValue: String

    init(from decoder: Decoder) throws {
        let value = try decoder.singleValueContainer().decode(String.self)
        wrappedValue = value.isEmpty ? "" : tr(value)
    }
}
