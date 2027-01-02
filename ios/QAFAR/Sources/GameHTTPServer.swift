import Foundation
import Network

/// Read-only static server, bound to the IPv4 loopback interface. The bundled Game folder is the only readable root.
/// A normal HTTP origin is intentionally used instead of file:// to support fetch, GLB, iframe, MP4 Range and IndexedDB.
final class GameHTTPServer {
    static let port: UInt16 = 38421
    private let root: URL
    private let version: String
    private let queue = DispatchQueue(label: "com.youef.qafar.http", qos: .userInitiated)
    private let listener: NWListener
    private var requests: [ObjectIdentifier: NWConnection] = [:]
    private(set) var ready = false
    private var callback: ((Result<Void, Error>) -> Void)?
    init(root: URL, version: String) throws {
        self.root = root.standardizedFileURL.resolvingSymlinksInPath()
        self.version = version.filter { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") }
        let params = NWParameters.tcp
        params.requiredLocalEndpoint = .hostPort(host: NWEndpoint.Host("127.0.0.1"), port: NWEndpoint.Port(rawValue: Self.port)!)
        params.allowLocalEndpointReuse = true
        listener = try NWListener(using: params)
    }
    func start(_ completion: @escaping (Result<Void, Error>) -> Void) {
        callback = completion
        listener.stateUpdateHandler = { [weak self] state in
            guard let self = self else { return }
            switch state {
            case .ready: self.ready = true; self.callback?(.success(())); self.callback = nil
            case .failed(let error): self.ready = false; self.callback?(.failure(error)); self.callback = nil
            case .cancelled: self.ready = false
            default: break
            }
        }
        listener.newConnectionHandler = { [weak self] conn in self?.accept(conn) }
        listener.start(queue: queue)
    }
    func stop() { queue.async { self.listener.cancel(); self.requests.values.forEach { $0.cancel() }; self.requests.removeAll() } }
    private func accept(_ connection: NWConnection) {
        guard requests.count < 96 else { connection.cancel(); return }
        let key = ObjectIdentifier(connection)
        requests[key] = connection
        connection.stateUpdateHandler = { [weak self] state in
            if case .failed = state { self?.requests.removeValue(forKey: key); connection.cancel() }
            if case .cancelled = state { self?.requests.removeValue(forKey: key) }
        }
        connection.start(queue: queue)
        receive(connection, Data())
        queue.asyncAfter(deadline: .now() + 60) { [weak self, weak connection] in
            if let c = connection, self?.requests[key] != nil { c.cancel() }
        }
    }
    private func receive(_ connection: NWConnection, _ accumulated: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 16384) { [weak self] data, _, complete, error in
            guard let self = self else { connection.cancel(); return }
            if error != nil { connection.cancel(); return }
            var all = accumulated; if let data = data { all.append(data) }
            if all.count > 32768 { self.respond(connection, status: "431 Request Header Fields Too Large", headers: [:]); return }
            if let marker = all.range(of: Data([13,10,13,10])), let header = String(data: all[..<marker.lowerBound], encoding: .utf8) {
                self.handle(connection, header: header); return
            }
            if complete { connection.cancel() } else { self.receive(connection, all) }
        }
    }
    private func respond(_ conn: NWConnection, status: String, headers: [String: String], file: URL? = nil, offset: UInt64 = 0, length: UInt64 = 0) {
        var h = headers; h["Connection"] = "close"; h["X-Content-Type-Options"] = "nosniff"
        if h["Content-Length"] == nil { h["Content-Length"] = String(length) }
        let head = "HTTP/1.1 \(status)\r\n" + h.map { "\($0.key): \($0.value)\r\n" }.sorted().joined() + "\r\n"
        guard let file = file, length > 0 else {
            conn.send(content: Data(head.utf8), isComplete: true, completion: .contentProcessed { _ in conn.cancel() }); return
        }
        guard let handle = try? FileHandle(forReadingFrom: file) else { conn.cancel(); return }
        do { try handle.seek(toOffset: offset) } catch { try? handle.close(); conn.cancel(); return }
        conn.send(content: Data(head.utf8), isComplete: false, completion: .contentProcessed { [weak self] err in
            guard err == nil, let self = self else { try? handle.close(); conn.cancel(); return }
            self.sendFile(conn, handle: handle, remaining: length)
        })
    }
    private func sendFile(_ conn: NWConnection, handle: FileHandle, remaining: UInt64) {
        guard remaining > 0 else { try? handle.close(); conn.cancel(); return }
        let amount = Int(min(remaining, 256 * 1024))
        guard let data = try? handle.read(upToCount: amount), !data.isEmpty else { try? handle.close(); conn.cancel(); return }
        let left = remaining - UInt64(data.count)
        conn.send(content: data, isComplete: left == 0, completion: .contentProcessed { [weak self] err in
            if err != nil || left == 0 { try? handle.close(); conn.cancel(); return }
            guard let self = self else { try? handle.close(); conn.cancel(); return }
            self.sendFile(conn, handle: handle, remaining: left)
        })
    }
    private func handle(_ conn: NWConnection, header: String) {
        let lines = header.components(separatedBy: "\r\n")
        let request = lines.first?.split(separator: " ") ?? []
        guard request.count == 3 else { respond(conn, status: "400 Bad Request", headers: [:]); return }
        let method = String(request[0]); guard method == "GET" || method == "HEAD" else { respond(conn, status: "405 Method Not Allowed", headers: ["Allow": "GET, HEAD"]); return }
        var fields: [String: String] = [:]
        for line in lines.dropFirst() { if let split = line.firstIndex(of: ":") { fields[String(line[..<split]).lowercased()] = line[line.index(after: split)...].trimmingCharacters(in: .whitespaces) } }
        // Reject foreign host names, including DNS rebind targets. No CORS headers, write methods or directory listings.
        guard fields["host"] == "127.0.0.1:\(Self.port)" else { respond(conn, status: "403 Forbidden", headers: [:]); return }
        let raw = String(request[1]).split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false).first.map(String.init) ?? ""
        guard raw.hasPrefix("/"), let decoded = raw.removingPercentEncoding, !decoded.contains("\\"), !decoded.contains("\0") else { respond(conn, status: "400 Bad Request", headers: [:]); return }
        let components = decoded.split(separator: "/").map(String.init)
        guard !components.contains(".."), !components.contains("."), !components.contains(where: { $0.hasPrefix(".") }) else { respond(conn, status: "403 Forbidden", headers: [:]); return }
        let rel = components.isEmpty ? "index.html" : components.joined(separator: "/")
        let file = root.appendingPathComponent(rel).standardizedFileURL.resolvingSymlinksInPath()
        guard file.path.hasPrefix(root.path + "/"), let attrs = try? FileManager.default.attributesOfItem(atPath: file.path), attrs[.type] as? FileAttributeType == .typeRegular, let size = (attrs[.size] as? NSNumber)?.uint64Value else { respond(conn, status: "404 Not Found", headers: [:]); return }
        let eTag = "\"\(version)-\(size)\""
        var h = ["Content-Type": Self.mime(file.pathExtension.lowercased()), "Accept-Ranges": "bytes", "Cache-Control": "no-cache", "ETag": eTag]
        if fields["if-none-match"] == eTag && fields["range"] == nil { respond(conn, status: "304 Not Modified", headers: h); return }
        var start: UInt64 = 0, end: UInt64 = size == 0 ? 0 : size - 1, partial = false
        if let range = fields["range"] {
            guard let pair = Self.byteRange(range, size: size) else { respond(conn, status: "416 Range Not Satisfiable", headers: ["Content-Range": "bytes */\(size)"]); return }
            start = pair.0; end = pair.1; partial = true; h["Content-Range"] = "bytes \(start)-\(end)/\(size)"
        }
        let length = size == 0 ? 0 : end - start + 1; h["Content-Length"] = String(length)
        respond(conn, status: partial ? "206 Partial Content" : "200 OK", headers: h, file: method == "GET" ? file : nil, offset: start, length: length)
    }
    static func byteRange(_ range: String, size: UInt64) -> (UInt64, UInt64)? {
        guard size > 0, range.hasPrefix("bytes="), !range.contains(",") else { return nil }
        let parts = range.dropFirst(6).split(separator: "-", maxSplits: 1, omittingEmptySubsequences: false)
        guard parts.count == 2 else { return nil }
        if parts[0].isEmpty { guard let n = UInt64(parts[1]), n > 0 else { return nil }; return (size - min(size,n),size-1) }
        guard let first = UInt64(parts[0]), first < size else { return nil }
        if parts[1].isEmpty { return (first,size-1) }
        guard let last = UInt64(parts[1]), last >= first else { return nil }; return (first,min(last,size-1))
    }
    private static func mime(_ ext: String) -> String {
        switch ext {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json", "gltf": return "application/json"
        case "webmanifest": return "application/manifest+json"
        case "wasm": return "application/wasm"
        case "glb": return "model/gltf-binary"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "svg": return "image/svg+xml"
        case "wav": return "audio/wav"
        case "mp3": return "audio/mpeg"
        case "ogg": return "audio/ogg"
        case "m4a": return "audio/mp4"
        case "mp4": return "video/mp4"
        case "webm": return "video/webm"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "ttf": return "font/ttf"
        case "txt", "md": return "text/plain; charset=utf-8"
        default: return "application/octet-stream"
        }
    }
}
