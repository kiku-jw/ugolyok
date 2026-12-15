import MetalKit
import SwiftUI

private struct Volume {
    let vertices, indices: MTLBuffer
    let count: Int

    init(_ device: MTLDevice, _ row: Int) throws {
        let points = buildVolume(Int32(row))
        count = Int(indicesCount())
        guard count > 0, verticesCount() > 0,
              let v = device.makeBuffer(bytes: points, length: Int(verticesCount())*32),
              let i = device.makeBuffer(bytes: facesPtr(), length: count*2) else { throw ProfileError.internalData }
        vertices = v
        indices = i
    }
}

private struct Tray {
    let sheet: String
    let volume: [Volume]
    let texture: MTLTexture
    static func key(_ dish: Int) -> String {
        dish == 0 ? "grill" : ["skewersA", "skewersB", "skewersC"][(dish-1)/3]
    }
    init(device: MTLDevice, dish: Int) throws {
        sheet = Self.key(dish)
        let pixels = pixelsAddress()
        let w = 1536, h = 1024
        guard let image = Art.image(sheet).cgImage, image.width == w, image.height == h,
              let context = CGContext(data: pixels, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w*4,
                                      space: CGColorSpaceCreateDeviceRGB(),
                                      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else {
            throw ProfileError.internalData
        }
        context.setBlendMode(.copy)
        context.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
        context.flush()
        let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba8Unorm, width: w, height: h, mipmapped: false)
        d.usage = [.shaderRead]
        guard let t = device.makeTexture(descriptor: d) else { throw ProfileError.internalData }
        t.replace(region: MTLRegionMake2D(0, 0, w, h), mipmapLevel: 0, withBytes: pixels, bytesPerRow: w*4)
        texture = t
        volume = try (0..<3).map { try Volume(device, $0) }
    }
}

private typealias Four = SIMD4<Float>

private struct Lighting {
    var timeHeat: Four
    var shadow: Four
    var flame: Four
}
private struct Spit {
    let move: Four
    let angle: Four
    let color: Four
    let recipe: Four

    init(_ s: Snapshot, _ lane: Lane, ratio: Float, time: Float, reduce: Bool) {
        let f = lane.turn
        let lift: Float = lane.state == 1 ? sin(f * .pi) : 0
        let progress = lane.departure
        let late = lane.late ? (lane.heat-lane.target-lane.width)/max(0.01, 1-lane.target-lane.width) : 0
        let initial = 0.12 + 0.58 * lane.heat
        let cooked: Float = lane.state == 0 ? initial : lane.state == 1 ? initial+(0.94-initial)*f : 0.94
        let burnt: Float = lane.state == 4 ? 1 : max(0, late*0.77)
        let pulse: Float = lane.ready ? 0.53 + 0.29*sin(time*7) : 0
        let flash: Float = lane.state == 1 ? exp(-lane.elapsed*5.5) : lane.state == 3 ? exp(-lane.elapsed*4) : 0
        let entry: Float = reduce ? 0 : 1-Self.ease((s[12]+0.04-Float(lane.id)*0.043)/0.37)
        let scale: Float = 1 + (reduce ? 0 : lift*0.047 + 0.055*progress + entry*0.027)
        let slip: Float = reduce ? 0 : ((lane.state == 3 ? 0.89 : 0.08)*progress*progress + 0.38*entry)
        let off: Float = reduce ? 0 : -lift*0.0235 - 0.016*entry - 0.04*progress
        let rotation: Float = reduce ? (f > 0.5 ? .pi : 0) : .pi*f + lift*0.18 + progress*0.2
        let opacity = (1-Self.ease((progress-0.24)/0.68))*(1-0.87*entry)
        let flare = pulse*0.5 + late*0.82 + flash*0.87
        move = Four(Float(lane.id), scale, slip, off)
        angle = Four(rotation, ratio, s.dish == 0 ? 0 : Float(lane.row), time)
        color = Four(cooked, burnt, flash, opacity)
        recipe = Four(s[22], s[39], flare, min(1,s[10]*1.6))
    }
    static func ease(_ value: Float) -> Float {
        let v = max(0, min(1, value))
        return v*v*(3-2*v)
    }
}

private final class Renderer {
    let device: MTLDevice
    let queue: MTLCommandQueue
    let background, kebab, sparks: MTLRenderPipelineState
    let depth, overlayDepth: MTLDepthStencilState
    let fuel, noise: MTLTexture
    var tray: Tray?
    private var last: Float = 0

    init(_ metal: MTLDevice) throws {
        device = metal
        guard let library = metal.makeDefaultLibrary(), let commands = metal.makeCommandQueue(),
              let image = Art.image("coals").cgImage else { throw ProfileError.internalData }
        queue = commands
        func pipeline(_ vertex: String, _ fragment: String, blend: Bool, additive: Bool = false) throws -> MTLRenderPipelineState {
            let d = MTLRenderPipelineDescriptor()
            d.vertexFunction = library.makeFunction(name: vertex)
            d.fragmentFunction = library.makeFunction(name: fragment)
            d.depthAttachmentPixelFormat = .depth32Float
            let target = d.colorAttachments[0]!
            target.pixelFormat = .bgra8Unorm
            target.isBlendingEnabled = blend
            target.sourceRGBBlendFactor = .sourceAlpha
            target.destinationRGBBlendFactor = additive ? .one : .oneMinusSourceAlpha
            target.sourceAlphaBlendFactor = .one
            target.destinationAlphaBlendFactor = .oneMinusSourceAlpha
            return try metal.makeRenderPipelineState(descriptor: d)
        }
        background = try pipeline("fullScreen", "charcoal", blend: false)
        kebab = try pipeline("skewer", "finishFood", blend: true)
        sparks = try pipeline("ember", "afterglow", blend: true, additive: true)
        let z = MTLDepthStencilDescriptor()
        z.isDepthWriteEnabled = true
        z.depthCompareFunction = .less
        guard let state = metal.makeDepthStencilState(descriptor: z) else { throw ProfileError.internalData }
        depth = state
        // Both backdrop and embers draw straight to the color target. Passing
        // nil here loses the depth state on a depth-backed simulator encoder.
        let flat = MTLDepthStencilDescriptor()
        flat.depthCompareFunction = .always
        flat.isDepthWriteEnabled = false
        guard let overlay = metal.makeDepthStencilState(descriptor: flat) else { throw ProfileError.internalData }
        overlayDepth = overlay
        fuel = try MTKTextureLoader(device: metal).newTexture(cgImage: image, options: [.SRGB: false])
        let seed = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .r8Unorm, width: 128, height: 128, mipmapped: false)
        guard let grain = metal.makeTexture(descriptor: seed) else { throw ProfileError.internalData }
        var random: UInt32 = 8741
        let bytes = (0..<16_384).map { _ -> UInt8 in
            random ^= random << 13
            random ^= random >> 17
            random ^= random << 5
            return UInt8(truncatingIfNeeded: random)
        }
        grain.replace(region: MTLRegionMake2D(0,0,128,128), mipmapLevel: 0, withBytes: bytes, bytesPerRow: 128)
        noise = grain
    }

    @MainActor func render(in view: MTKView, snapshot s: Snapshot, elapsed: Double, reduced: Bool) throws {
        if tray?.sheet != Tray.key(s.dish) { tray = try Tray(device: device, dish: s.dish) }
        guard let tray, let pass = view.currentRenderPassDescriptor, let frame = view.currentDrawable,
              let cmd = queue.makeCommandBuffer(), let encoder = cmd.makeRenderCommandEncoder(descriptor: pass) else { return }
        let ratio = Float(view.drawableSize.height/max(1, view.drawableSize.width))
        let time = reduced ? 0 : Float(elapsed)
        var light = Lighting(timeHeat: Four(time, max(0,(s[17]-100)/186), ratio, min(1,s[10]*1.6)),
                             shadow: Four(0,0,0,s[19]), flame: Four(0,0,0,min(1,s[18])))
        let skewers = (0..<3).map { i -> Spit in
            let spit = Spit(s, s.lane(i), ratio: ratio, time: time, reduce: reduced)
            light.shadow[i] = spit.color.w
            light.flame[i] = spit.recipe.z * spit.color.w
            return spit
        }
        encoder.setRenderPipelineState(background)
        encoder.setDepthStencilState(overlayDepth)
        encoder.setFragmentTexture(fuel, index: 0)
        encoder.setFragmentTexture(noise, index: 1)
        encoder.setFragmentBytes(&light, length: MemoryLayout<Lighting>.stride, index: 0)
        encoder.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 3)
        encoder.setRenderPipelineState(kebab)
        encoder.setDepthStencilState(depth)
        encoder.setFragmentTexture(tray.texture, index: 0)
        for i in 0..<3 where skewers[i].color.w > 0.01 {
            var params = skewers[i]
            let row = s.dish == 0 ? s.lane(i).row : (s.dish-1)%3
            let volume = tray.volume[row]
            encoder.setVertexBuffer(volume.vertices, offset: 0, index: 0)
            encoder.setVertexBytes(&params, length: MemoryLayout<Spit>.stride, index: 1)
            encoder.setFragmentBytes(&params, length: MemoryLayout<Spit>.stride, index: 0)
            encoder.drawIndexedPrimitives(type: .triangle, indexCount: volume.count,
                                          indexType: .uint16, indexBuffer: volume.indices, indexBufferOffset: 0)
        }
        if !reduced {
            let particles = advanceSparks(max(0,min(0.07,time-last)), 1/ratio, 0.02)
            // Three subranges keep each inline upload within Metal's 4 KB limit.
            encoder.setRenderPipelineState(sparks)
            encoder.setDepthStencilState(overlayDepth)
            for offset in stride(from: 0, to: 320, by: 112) {
                let count = min(112, 320-offset)
                encoder.setVertexBytes(particles.advanced(by: 8*offset), length: 32*count, index: 0)
                encoder.drawPrimitives(type: .point, vertexStart: 0, vertexCount: count)
            }
        }
        last = time
        encoder.endEncoding()
        cmd.present(frame)
        cmd.commit()
    }
}

struct MetalGrill: UIViewRepresentable {
    let frame: Snapshot
    let time: Double
    let reduced: Bool
    @Binding var failed: Bool
    final class Coordinator: NSObject, MTKViewDelegate {
        fileprivate var renderer: Renderer?
        var parent: MetalGrill
        init(_ source: MetalGrill) { parent = source }
        func mtkView(_ view: MTKView, drawableSizeWillChange size: CGSize) {}
        @MainActor func draw(in view: MTKView) {
            do {
                if let renderer {
                    try renderer.render(in: view, snapshot: parent.frame, elapsed: parent.time, reduced: parent.reduced)
                } else { parent.failed = true }
            } catch { parent.failed = true }
        }
    }
    func makeCoordinator() -> Coordinator { Coordinator(self) }
    func makeUIView(context: Context) -> MTKView {
        let device = MTLCreateSystemDefaultDevice()
        let view = MTKView(frame: .zero, device: device)
        view.isPaused = true
        view.enableSetNeedsDisplay = true
        view.isUserInteractionEnabled = false
        view.clearColor = MTLClearColor(red: 0.07, green: 0.05, blue: 0.04, alpha: 1)
        view.depthStencilPixelFormat = .depth32Float
        view.delegate = context.coordinator
        if let device { context.coordinator.renderer = try? Renderer(device) }
        return view
    }
    func updateUIView(_ view: MTKView, context: Context) {
        context.coordinator.parent = self
        view.setNeedsDisplay()
    }
}

struct StillGrill: View {
    let frame: Snapshot
    var body: some View {
        GeometryReader { g in
            let w = g.size.width, h = g.size.height
            ZStack {
                Image(uiImage: Art.image("coals")).resizable()
                    .frame(width: h*0.805, height: w).rotationEffect(.degrees(90))
                    .position(x: w/2, y: h*0.463)
                ForEach(0..<3, id: \.self) { i in
                    let lane = frame.lane(i)
                    let row = frame.dish == 0 ? lane.row : (frame.dish-1)%3
                    let atlas = Art.image(Tray.key(frame.dish))
                    if lane.state < 5, let piece = atlas.cgImage?.cropping(to:
                        CGRect(x: 0, y: row*341, width: 1536, height: 341)) {
                        Image(uiImage: UIImage(cgImage: piece)).resizable()
                            .frame(width: h*0.70, height: h*0.156)
                            .scaleEffect(y: lane.turn > 0.5 ? -1 : 1)
                            .rotationEffect(.degrees(90))
                            .position(x: w * (0.213 + 0.287*CGFloat(i)), y: h*0.46)
                            .opacity(1-Double(lane.departure))
                    }
                }
            }.clipped()
        }
    }
}
