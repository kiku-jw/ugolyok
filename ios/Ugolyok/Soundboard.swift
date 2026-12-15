import AVFoundation

// Opening an audio route and decoding the sample bank may block. Keep all
// engine work on the same queue so a pause always follows preceding sounds.
@MainActor
final class Soundboard {
    private let queue = DispatchQueue(label: "Ugolyok.Sound", qos: .userInitiated)
    private let mixer = Mixer()
    var enabled = true {
        didSet {
            let change = enabled
            queue.async { [mixer] in mixer.enabled = change }
        }
    }

    func start() { queue.async { [mixer] in mixer.start() } }
    func play(_ key: String, gain: Float = 0.7, lane: Int = 1) {
        queue.async { [mixer] in mixer.play(key, gain: gain, lane: lane) }
    }
    func end() { queue.async { [mixer] in mixer.end() } }
    func suspend() { queue.async { [mixer] in mixer.suspend() } }
}

// Confined to Soundboard.queue, including initial creation of the audio nodes.
private final class Mixer: @unchecked Sendable {
    private lazy var engine = AVAudioEngine()
    private lazy var loop = AVAudioPlayerNode()
    private lazy var effects = (0..<5).map { _ in AVAudioPlayerNode() }
    private var cue: [String: AVAudioPCMBuffer] = [:]
    private var index = 0
    private var looping = false
    private var prepared = false
    var enabled = true {
        didSet {
            if !enabled { suspend() }
            else if looping { start() }
        }
    }

    private func prepare() throws {
        if !prepared {
            let file = try AVAudioFile(forReading: Art.url("audio.mp3"))
            let format = file.processingFormat
            let sheet = try JSONDecoder().decode([String: [Double]].self,
                                                   from: Data(contentsOf: Art.url("audio.json")))
            for (name, times) in sheet where times.count == 2 {
                let length = AVAudioFrameCount((times[1] * format.sampleRate).rounded())
                let start = AVAudioFramePosition((times[0] * format.sampleRate).rounded())
                guard let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: length) else { continue }
                file.framePosition = start
                try file.read(into: buffer, frameCount: length)
                if buffer.frameLength > 0 { cue[name] = buffer }
            }
            for node in effects + [loop] {
                engine.attach(node)
                engine.connect(node, to: engine.mainMixerNode, format: format)
            }
            prepared = true
        }
        if !engine.isRunning {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.ambient, mode: .default)
            try session.setActive(true)
            try engine.start()
        }
    }
    func start() {
        looping = true
        guard enabled else { return }
        do {
            try prepare()
            guard let groove = cue["groove"], !loop.isPlaying else { return }
            loop.volume = 0.5
            loop.scheduleBuffer(groove, at: nil, options: .loops)
            loop.play()
        } catch { /* Audio route busy. Gameplay continues. */ }
    }
    func play(_ key: String, gain: Float = 0.7, lane: Int = 1) {
        guard enabled else { return }
        do {
            try prepare()
            guard let clip = cue[key], engine.isRunning else { return }
            let node = effects[index % effects.count]
            index += 1
            node.stop()
            node.pan = Float(lane - 1) * 0.27
            node.volume = gain
            node.scheduleBuffer(clip)
            node.play()
        } catch { /* Retry when the next action requests audio. */ }
    }
    func end() {
        looping = false
        if prepared { loop.stop() }
    }
    func suspend() {
        if prepared {
            for node in effects + [loop] { node.stop() }
            engine.pause()
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
    }
}
