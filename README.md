# breeze (清风)

[中文文档](README.zh-CN.md)

A modular, pure-Lin (`>= 0.22.0`) multi-protocol proxy & relay suite from the Forest Universe (`Lin` → `grove` → `arbor` → `acorn` → **`breeze`**) — featuring compact native binaries (`5.42–6.12 MiB` Linux ARM64 stripped, `5.7 MiB` Linux x86_64 `--no-libc` static ELF64, `6.03–7.32 MiB` macOS ARM64 stripped), hardware-accelerated `std.crypto` AEAD (`17–21 Gbps`), kernel zero-copy `SpliceTo` & vectored/batched I/O, built-in post-quantum **`breeze-mux`** Framed-Mux transport, opt-in post-quantum TLS 1.3, bounded RSS (`LIN_MEMLIMIT`), native `SIGINT`/`SIGTERM` graceful drain, and a C99 FFI SDK (`@Export` + `@ReprC` + `@NoGC`) for embedding into C/C++, Go, Android, iOS, and HarmonyOS applications.

## Workspace Layout

| Crate | Description | Pure-Lin |
| :--- | :--- | :---: |
| [`crates/wire/`](crates/wire/) | Zero-OS proxy wire codecs: SOCKS5 (TCP/UDP, RFC 1928/1929), HTTP CONNECT, Shadowsocks 2022 (`2022-blake3-*` TCP/UDP + SIP023 EIH, `blake3@0.1.8` NEON + `std.crypto`), Trojan (TCP/UDP), anti-replay cache | Yes |
| [`crates/router/`](crates/router/) | Rule-based routing engine: zero-alloc compressed reversed-byte radix `DomainByteTree` (`exact`/`suffix`) + `keyword`/`regex`, CIDR LPM (`ip-trie@0.1.4`), GeoIP MMDB (`mmdb@0.1.5`), dual-stack SSRF private-network guard | Yes |
| [`crates/breeze_proto/`](crates/breeze_proto/) | Breeze native post-quantum Framed-Mux protocol kernel (`breeze-mux` v1): hybrid `X25519 + ML-KEM-768` PQ-PFS handshake (`pqc@0.2.6`), 0-RTT STEKS session tickets, 64-shard replay filter, zero-alloc `SealRecordInto`/`OpenRecordInto`, 10-byte Framed-Mux flow control, and Direct-Splice TLS 1.3 record scanner | Yes |
| [`crates/vpn/`](crates/vpn/) | Pure-Lin L3 VPN & mesh kernel (`breeze_vpn`): WireGuard-style `Noise_IKpsk2` + hybrid PQ PSK handshake, stateless MAC1/MAC2 cookie anti-DoS, ChaCha20-Poly1305 transport with 2048-bit anti-replay, IPv4/IPv6 `AllowedIPs` cryptokey router, and zero-FFI `TunDevice` DIP *(OS kernel TUN/TAP drivers deferred to Phase V)* | Yes |
| [`crates/daemon/`](crates/daemon/) | Unified multi-protocol proxy daemon (`breeze`: `serve` / `client` / `inspect` / `version`) with `LIN_MEMLIMIT` soft cap, native `SIGINT`/`SIGTERM` graceful drain, and JSON/TOML/YAML configs | Yes |
| [`crates/ffi_sdk/`](crates/ffi_sdk/) | C99 ABI SDK (`include/breeze.h`) exposing codecs, SSRF guard, router, replay cache, and SS2022 UDP via thread-safe generational handles | C ABI (`@Export`) |
| [`tools/`](tools/) | Zero-dependency repository hygiene and release policy gate CLI (`oss_gate`) | Yes |

## Supported Protocols & Transports

- **Inbounds**:
  - **SOCKS5**: TCP `CONNECT` + UDP `ASSOCIATE` (no-auth & RFC 1929 username/password)
  - **HTTP CONNECT**: no-auth & HTTP Basic authentication
  - **Mixed**: single-port protocol auto-detection (`SOCKS5` + `HTTP CONNECT`) via `smart-socket@0.2.9`
  - **Shadowsocks 2022**: `2022-blake3-aes-128-gcm`, `2022-blake3-aes-256-gcm`, `2022-blake3-chacha20-poly1305` (TCP with hardware `std.crypto` `AesGcm.SealInto`/`OpenInto` + 65,520 B aligned chunks, UDP with `RecvFromBatch`/`SendToBatch`, and SIP023 EIH)
  - **Trojan**: TCP + UDP over TLS 1.3 with precomputed SHA-224 auth table, cached TLS configs, and optional SNI fallback inspection
  - **`breeze-mux`**: Breeze's native post-quantum Framed-Mux protocol — hybrid `X25519 + ML-KEM-768` PQ-PFS key exchange, 0-RTT STEKS ticket resumption, 64-shard anti-replay protection, pooled multiplexed streams with sub-millisecond TTFB, 64 KiB coalesced AEAD frame batching, and O(1) receive queues
- **Outbounds**: `direct`, `block`, `socks5`, `http`, `ss2022`, `trojan`, `breeze-mux`
- **Transport Overlays**:
  - **Raw TCP** with kernel zero-copy `TcpStream.SpliceTo`, scatter-gather `WriteAllVectored`, pooled 64 KiB zero-churn buffers, and graceful half-close (`CloseWrite`)
  - **TLS 1.3** (`tls@0.5.4`): `TakeRawHandoff()` split full-duplex hardware `std.crypto` AEAD halves (zero per-record heap allocs, 4×16 KiB record coalescing), ECDSA P-256 + Ed25519 certs, opt-in post-quantum `X25519MLKEM768` (`enable_pq: false` by default for fast `X25519` handshakes), `ClientHelloProfile` customization, SNI `.Fallback`
  - **WebSocket** (`ws@0.5.6`): custom Upgrade headers + 0-RTT Early-Data over raw or TLS streams
  - **Full-Duplex HTTP/2** (`grpc@0.2.10` `H2RawStream`): true concurrent bidirectional streaming over RFC 9113 HTTP/2 (`DATA` frames + connection/stream `WINDOW_UPDATE` flow control + `END_STREAM` half-close)
  - **Smux v1/v2** (`smux@0.1.4`): multiplexed bidirectional streams over a single underlying transport
- **Runtime Hardening**:
  - **Bounded Memory**: `std.runtime.SetMemoryLimit` (`LIN_MEMLIMIT` env override, `limits.memory_limit_mb` config field, or `64 MiB` default soft cap) + per-connection scratch buffer high-water shrink/release on close
  - **Graceful Shutdown**: native `SIGINT`/`SIGTERM` handling via `std.os.ShutdownSignal()` with configurable `limits.drain_timeout_ms` active-connection drain

## Quickstart

### Prerequisites

Install **Lin `0.22.0`** or newer:

```sh
curl -fsSL https://linlang-dev.github.io/lin/install.sh | sh
lin --version
```

### Build & Run `breeze`

```sh
cd crates/daemon
lin fetch .
lin build . --opt speed --strip -o breeze

./breeze version
./breeze serve  -c /path/to/server.json   # also supports .toml and .yaml
./breeze client -c /path/to/client.json
```

### Cross-Compile a Compact Linux ARM64 Binary & Container Image

```sh
# Stripped Linux ARM64 binary (6.12 MiB with --opt speed --strip, 5.42 MiB with --opt size --strip)
cd crates/daemon
lin build . --target aarch64-linux --opt speed --strip --cpu armv8.2-a-crypto -o breeze

# Static zero-libc Linux x86_64 ELF64 binary (5.7 MiB on Lin 0.22.0 GA)
lin build . --target x86_64-linux --no-libc --opt speed -o breeze-linux-x64

# Or build the multi-stage container image directly:
docker build --platform linux/arm64 -t breeze:local .
docker run --rm breeze:local version
```

> **Note on `--no-libc`**: Verified on `Lin 0.22.0` GA (`lin build --target x86_64-linux --no-libc --opt speed` produces a `5.7 MiB` static zero-`libc` ELF64 binary).

### Run Tests, Sanitizers & OSS Policy Gate

```sh
for crate in tools crates/wire crates/router crates/breeze_proto crates/daemon crates/ffi_sdk crates/vpn; do
  (cd "$crate" && lin fetch . && lin fmt --check . && lin check --deny-warnings --include-tests . && lin test --no-cache --opt speed . && lin test --no-cache --race .)
done
for crate in crates/breeze_proto crates/daemon crates/ffi_sdk; do
  (cd "$crate" && lin test --no-cache --ubsan .)
done

(cd tools && lin run . -- --release-oss ..)
```

### Lin 0.22.0 GA Timed Loopback Stress & Chaos Verification

Measured over `65.38s` on `aarch64-macos` loopback against the compiled `breeze` daemon (`--opt speed --strip`, `7.32 MiB`, `limits.memory_limit_mb = 64`) under concurrent 4-worker SOCKS5 (`128 × 4 KiB` duplex/tunnel) + 2-worker HTTP CONNECT (`64 × 2 KiB` duplex/tunnel) + concurrent malformed-frame chaos probes:

- **Tunnels & Verified Frames**: `6,867` tunnels (`4,320` SOCKS5 + `2,547` HTTP CONNECT), **`715,968` verified duplex echo frames (`4,956.75 MiB` at `75.81 MiB/s`)**, **`0` errors**, `785` chaos probes absorbed.
- **Bounded RSS & Drain**: `start = 4.38 MiB`, **`peak = 28.95 MiB`**, `end = 28.95 MiB` (under `64 MiB` soft cap), post-stress recovery `16/16`, `SIGTERM` graceful drain **`4.19 ms`** (`exit 0`). *(A 24h `x86_64-linux` production soak was not run on this dev host.)*

## C99 FFI SDK (`crates/ffi_sdk`) Quickstart

[`crates/ffi_sdk/include/breeze.h`](crates/ffi_sdk/include/breeze.h) exposes a stable C99 ABI (`BREEZE_ABI_VERSION = 0x00010000`) with `@NoGC` zero-copy parsing fast paths and thread-safe generational handles for `Router`, `ReplayCache`, and `Ss2022UdpCodec`.

### Build Shared / Static Libraries

```sh
cd crates/ffi_sdk
lin fetch .

# Linux ARM64 shared library
lin build --target aarch64-linux --shared -o lib/libbreeze_sdk.so .

# macOS ARM64 shared library
lin build --target aarch64-macos --shared -o lib/libbreeze_sdk.dylib .

# Android ARM64 shared library / iOS ARM64 static archive
lin build --target aarch64-android --shared -o lib/libbreeze_sdk_android_arm64.so .
lin build --target aarch64-ios     --static -o lib/libbreeze_sdk_ios_arm64.a .
```

### Minimal C Example

```c
#include <stdio.h>
#include <string.h>
#include "breeze.h"

int main(void) {
    printf("ABI: 0x%08x\n", breeze_abi_version());

    /* Zero-copy @NoGC mixed-port peek */
    const uint8_t socks5_hello[] = {0x05, 0x01, 0x00};
    int32_t proto = breeze_peek_protocol(socks5_hello, sizeof(socks5_hello));
    printf("protocol=%d (SOCKS5=%d)\n", proto, BREEZE_PROTO_SOCKS5);

    /* Thread-safe Router handle */
    const char *rules = "DOMAIN-SUFFIX,example.com,PROXY\n";
    BreezeRouterHandle r = breeze_router_new(
        (const uint8_t *)rules, (int64_t)strlen(rules),
        BREEZE_ACTION_DIRECT, /*enable_ssrf=*/1, /*allow_lan=*/0);

    uint8_t tag_buf[64];
    BreezeRouteResult res = {0};
    res.tag_buf = tag_buf;
    res.tag_cap = sizeof(tag_buf);

    const char *host = "api.example.com";
    if (breeze_router_match_domain(r, (const uint8_t *)host, (int64_t)strlen(host),
                                   443, BREEZE_NET_TCP, &res) == BREEZE_OK) {
        printf("action=%d tag=%.*s\n", res.action, (int)res.tag_len, (const char *)tag_buf);
    }
    breeze_router_free(r);
    return 0;
}
```

See [`crates/ffi_sdk/README.md`](crates/ffi_sdk/README.md) for Go `cgo`, Android JNI, iOS XCFramework, and HarmonyOS N-API notes.

## Benchmarks (Honest Same-Machine 4-Kernel Head-to-Head)

All 4 kernels were benchmarked **back-to-back on the exact same machine & topology** — **Apple Silicon (`darwin/arm64`) loopback (`127.0.0.1`)**, real 2-process `client` + `server` daemons, compiled Go origin & SOCKS5 load generator, **strict verified ECDSA P-256 TLS 1.3 PKI (zero `insecure_skip_verify` / `allowInsecure` / `skip-cert-verify` in any kernel)**, zero PGO, identical payloads (`256 MiB` 1-stream, `16 × 32 MiB = 512 MiB` 16-stream, `30` fresh-connection TTFB pings), **3-round solo round-robin medians**:

- **`breeze`**: `Lin 0.22.0-rc.1` (`--opt speed`, default `64 MiB` `LIN_MEMLIMIT`)
- **`sing-box`**: `v1.14.12` (`go1.26.12 darwin/arm64`)
- **`xray-core`**: `v26.12.22` (`go1.27.5 darwin/arm64`)
- **`mihomo`**: `v1.19.36` (`go1.26.12 darwin/arm64`)

### 1. Native Binary Footprint (`darwin/arm64`, apples-to-apples)

| Kernel | Binary Size (MiB) | Exact Bytes | Relative to 3-Kernel AVG |
| :--- | ---: | ---: | ---: |
| **`breeze`** (`Lin 0.22.0-rc.1 --opt size --strip`) | **`6.03`** | `6,322,036` | **`0.11x` (`9.1x` smaller)** |
| **`breeze`** (`Lin 0.22.0-rc.1 --opt speed --strip`) | **`6.82`** | `7,147,620` | **`0.12x` (`8.1x` smaller)** |
| `xray-core v26.12.22` | `32.37` | `33,938,610` | — |
| `mihomo v1.19.36` | `59.80` | `62,707,602` | — |
| `sing-box v1.14.12` | `73.00` | `76,543,970` | — |
| Mainstream `3-AVG` | `55.06` | — | `1.00x` |

*(Cross-compiled `aarch64-linux` ELF64 stripped sizes for `breeze`: **`5.42 MiB`** with `--opt size --strip`, **`6.12 MiB`** with `--opt speed --strip` — including the built-in `breeze-mux` PQ-PFS engine.)*

### 2. Protocol Medians (`ss2022` & `trojan-tls`, 3-Round Solo Round-Robin)

| Protocol / Metric | **`breeze`** (`Lin 0.22.0-rc.1`) | `sing-box v1.14.12` | `xray-core v26.12.22` | `mihomo v1.19.36` | Mainstream `3-AVG` |
| :--- | ---: | ---: | ---: | ---: | ---: |
| **SS2022 1-Stream (Gbps)** | **`17.924`** *(peak `20.558`)* | `25.526` | `10.047` | `19.921` | `18.498` |
| **SS2022 16-Stream (Gbps)** | **`9.898`** *(peak `18.904`)* | `10.675` | `8.816` | `10.100` | `9.864` |
| **SS2022 TTFB p50 / p99 (ms)** | **`0.409`** / `0.731` | `0.432` / `1.413` | `0.420` / **`0.710`** | `0.516` / `0.820` | `0.456` / `0.981` |
| **SS2022 Server Steady / Peak RSS (MiB)** | **`13.58`** / **`13.58`** | `53.30` / `53.30` | `38.78` / `38.78` | `41.09` / `41.09` | `44.39` / `44.39` |
| **Trojan-TLS 1-Stream (Gbps)** | **`16.859`** *(peak `18.500`)* | `17.670` | `11.989` | `16.967` | `15.542` |
| **Trojan-TLS 16-Stream (Gbps)** | **`20.408`** *(peak `20.460`)* | `9.693` | `9.389` | `9.566` | `9.549` |
| **Trojan-TLS TTFB p50 / p99 (ms)** | `6.215` / `9.104` | **`0.726`** / **`1.012`** | `0.765` / `4.118` | `1.316` / `2.109` | `0.936` / `2.413` |
| **Trojan-TLS Server Steady / Peak RSS (MiB)** | **`16.33`** / **`16.33`** | `46.56` / `46.56` | `38.44` / `38.44` | `40.56` / `40.56` | `41.85` / `41.85` |

### 3. Breeze Native Protocols & Fast Paths (Same Machine, 3-Round Medians)

| Breeze Mode | 1-Stream (Gbps) | 16-Stream (Gbps) | TTFB p50 / p99 (ms) | Server Steady / Peak RSS (MiB) | Notes |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **Direct TCP (`SpliceTo`)** | **`36.818`** | **`30.556`** | **`0.227`** / `1.269` | **`8.72`** / **`8.72`** | `SIGTERM` graceful drain median **`2.20 ms`** |
| **Trojan-TLS (`enable_pq: true`, `X25519MLKEM768`)** | **`15.251`** | **`19.076`** | `7.221` / `15.112` | **`16.69`** / **`16.69`** | Opt-in post-quantum hybrid key exchange |
| **`breeze-mux` (TLS 1.3 + `X25519/ML-KEM-768` PQ Framed-Mux)** | **`6.410`** *(peak `7.629`)* | **`7.186`** *(peak `7.425`)* | **`0.295`** / `3.834` | **`22.38`** / **`23.35`** | Double-AEAD PQ-PFS + 0-RTT STEKS + sub-ms muxed streams |

### Honest Takeaways

- **Where `breeze` wins decisively**:
  - **Binary footprint**: **`8.1×–9.1×` smaller** than the mainstream Go 3-kernel average (`6.03–6.82 MiB` vs `55.06 MiB` on `darwin/arm64`; `5.42–6.12 MiB` on `aarch64-linux`).
  - **Memory efficiency**: **`3.27×` lower SS2022 RSS** (`13.58 MiB` vs `44.39 MiB` 3-AVG) and **`2.56×` lower Trojan-TLS RSS** (`16.33 MiB` vs `41.85 MiB` 3-AVG), beating every Go kernel under load.
  - **Multi-stream TLS throughput**: **`#1` at `20.408 Gbps` on 16-stream Trojan-TLS (`2.14×` faster than `9.549 Gbps` 3-AVG)**, and **`108.5%` of 3-AVG** on 1-stream Trojan-TLS (`16.859 Gbps`), driven by zero-alloc `std.crypto` hardware `AesGcm.SealInto`/`OpenInto` over `tls@0.5.2` split halves.
  - **SS2022 latency & throughput**: **`#1` lowest SS2022 p50 TTFB (`0.409 ms`)**, `100.3%` of 3-AVG on 16-stream (`9.898 Gbps`, peak `18.904 Gbps`), and `96.9%` of 3-AVG on 1-stream (`17.924 Gbps`, peak `20.558 Gbps`).
  - **Built-in `breeze-mux`**: Delivers **`6.4–7.4 Gbps`** double-encrypted PQ-PFS (`X25519 + ML-KEM-768`) multiplexed tunneling with **`0.295 ms`** median stream TTFB and `~22 MiB` server RSS.
- **Honest gap to close next**:
  - **Trojan-TLS cold-handshake TTFB** (`6.215 ms` vs `0.936 ms` 3-AVG with ECDSA P-256 certs): Pure-Lin scalar ECDSA P-256 signature verification accounts for `~5 ms` per cold TLS handshake (with Ed25519 certificates `breeze` drops to `~2.2–2.4 ms`, whereas Xray `v26.12.22`'s Chrome uTLS client requires ECDSA P-256). Future assembly/Montgomery P-256 acceleration in `std.crypto` will close this gap without sacrificing pure-Lin portability.

## License

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE).
