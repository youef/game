import Foundation
import Dispatch

let root=URL(fileURLWithPath:CommandLine.arguments[1],isDirectory:true)
let server=try GameHTTPServer(root:root,version:"test")
assert(GameHTTPServer.byteRange("bytes=0-9",size:50)!.1 == 9)
assert(GameHTTPServer.byteRange("bytes=45-",size:50)!.1 == 49)
assert(GameHTTPServer.byteRange("bytes=-8",size:50)!.0 == 42)
assert(GameHTTPServer.byteRange("bytes=100-",size:50)==nil)
server.start { result in
    switch result { case .success: print("ready"); case .failure(let e): fputs("\(e)\n",stderr); exit(1) }
}
dispatchMain()
