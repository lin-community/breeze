# breeze_vpn (`crates/vpn`)

Pure-Lin L3 VPN & mesh kernel for `breeze` (`v0.1.0`, `Lin >= 0.22.0`, `Apache-2.0`, **zero external dependencies**, `0 unsafe`, `0 FFI`).

## Modules

| File | Responsibility |
| :--- | :--- |
| `src/error.lin` | Typed `VpnError` / `VpnErrorKind` (`HandshakeFailed`, `BadMac`, `InvalidCookie`, `UnknownPeer`, `ReplayDetected`, `AllowedIpDenied`, `SessionExpired`, `MtuExceeded`, `TunIoError`, `InvalidConfig`, `InvalidPacket`, `CryptoError`) |
| `src/cookie_kdf.lin` | Stateless rotating-secret anti-DoS MAC1/MAC2 `CookieGenerator` (64-byte encrypted cookie reply) and HKDF-SHA256 / ChaCha20-Poly1305 transcript helpers |
| `src/handshake.lin` | WireGuard-style `Noise_IKpsk2` + hybrid PQ PSK (`HybridPsk.Derive`) handshake state machine (`CreateHandshakeInitiation`, `ProcessHandshakeInitiation`, `ConsumeHandshakeResponse`), `RekeyPolicy`, and explicit volatile key zeroization (`crypto.Zeroize`) |
| `src/transport.lin` | `type=4` transport data packet codec (`SealPacketInto`/`OpenPacketInto` zero-alloc paths), ChaCha20-Poly1305 AEAD, 2048-bit sliding `ReplayWindow`, zero-length keepalives, and expiry/zeroization fail-closed guards |
| `src/routing.lin` | Thread-safe `CryptokeyRouter` with IPv4/IPv6 CIDR `AllowedIPs` longest-prefix matching (`RouteOutbound`, `RouteOutboundPacket`) and fail-closed reverse-path source-IP anti-spoof verification (`VerifyInboundSource`, `VerifyInboundPacket`) |
| `src/tun.lin` | Zero-FFI `TunDevice` DIP trait, deterministic in-memory `MockTun`, and thread-safe `TunnelSession` L3 packet pump with seamless session rekey rotation |

## Verification & Benchmarks (`Lin 0.22.0`, `aarch64-macos`)

- `lin fmt --check .`: PASS
- `lin check --deny-warnings --include-tests .`: PASS
- `lin test --no-cache` (default, `--opt speed`, `--race`): **PASS**
- `lin bench --opt speed --time 100ms --samples 3 .`:
  - `BenchReplayWindowCheckAndMark`: **`20.4 ns`** (`0 B / 0 allocs`)
  - `BenchCryptokeyRouterLpmIpv4`: **`729.2 ns`** (`113 B / 2 allocs`)
  - `BenchTransportSealOpen1280B`: **`6.6 us`** (`185.2 MB/s`, `0 B / 0 allocs`)
  - `BenchNoiseIkPsk2HandshakeFull`: **`3.0 ms`** (`0 B / 0 allocs`)

## Scope Boundary

`breeze_vpn` is strictly pure-Lin and zero-FFI: it provides the complete cryptographic handshake, AEAD transport, anti-replay, cryptokey routing, and `TunDevice` DIP contract. Platform OS kernel TUN/TAP drivers (`/dev/net/tun`, macOS `utun`, Windows Wintun) are intentionally excluded from this core crate and deferred to the Phase V Hardware/OS Track.
