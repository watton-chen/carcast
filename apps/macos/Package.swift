// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "CarCastMac",
    platforms: [
        .macOS(.v13)
    ],
    products: [
        .library(name: "CarCastCore", targets: ["CarCastCore"]),
        .executable(name: "CarCastApp", targets: ["CarCastApp"])
    ],
    dependencies: [],
    targets: [
        .binaryTarget(
            name: "WebRTC",
            url: "https://github.com/stasel/WebRTC/releases/download/159.0.0/WebRTC-M159.xcframework.zip",
            checksum: "34c3be7fbb40818e1f56215d58998811771692c8324d4583a1237ecc6fbaffa7"
        ),
        .target(
            name: "CarCastCore",
            path: "Sources/CarCastCore"
        ),
        .executableTarget(
            name: "CarCastApp",
            dependencies: [
                "CarCastCore",
                "WebRTC"
            ],
            path: "Sources/CarCastApp",
            resources: [
                .copy("Resources/car-web")
            ]
        ),
        .testTarget(
            name: "CarCastCoreTests",
            dependencies: ["CarCastCore"],
            path: "Tests/CarCastCoreTests"
        )
    ],
    swiftLanguageModes: [.v5]
)
