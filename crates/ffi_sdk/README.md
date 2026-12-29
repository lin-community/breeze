# breeze `ffi_sdk`

C99 ABI SDK (`@Export` + `@ReprC` + `@NoGC`) exposing `breeze` wire codecs, dual-stack SSRF guard, routing engine, anti-replay cache, and Shadowsocks 2022 UDP packet codec to C, C++, Go `cgo`, Android JNI, iOS Swift, and HarmonyOS N-API.

## Header & Exported API

Include [`include/breeze.h`](include/breeze.h).

- **ABI & Memory (`@NoGC`)**: `breeze_abi_version`, `breeze_alloc`, `breeze_free`
- **Stateless Codecs**:
  - `@NoGC`: `breeze_peek_protocol`, `breeze_parse_target_addr`, `breeze_socks5_decode_udp_header`
  - Managed: `breeze_trojan_hash_password`, `breeze_ss2022_derive_session_key`, `breeze_ssrf_check_ip`
- **Thread-Safe Generational Handles** (mutex-backed, deterministic free, double-free safe):
  - `Router`: `breeze_router_new`, `breeze_router_match_domain`, `breeze_router_match_ip`, `breeze_router_free`
  - `ReplayCache`: `breeze_replay_new`, `breeze_replay_check_salt`, `breeze_replay_free`
  - `Ss2022UdpCodec`: `breeze_ss2022_udp_new`, `breeze_ss2022_udp_seal`, `breeze_ss2022_udp_open`, `breeze_ss2022_udp_free`

## Building Artifacts

```sh
# macOS ARM64 shared library (Go cgo / local C tests)
lin build --target aarch64-macos --shared -o lib/libbreeze_sdk.dylib .
install_name_tool -id @rpath/libbreeze_sdk.dylib lib/libbreeze_sdk.dylib
# Note (Lin 0.21.3 macOS Mach-O workaround): if dyld/ld reports
# `indirect symbol table iundefsym != iextdefsym+nextdefsym`, set LC_DYSYMTAB.iundefsym = iextdefsym + nextdefsym
# and re-sign with `codesign --force --sign - lib/libbreeze_sdk.dylib`.

# Linux ARM64 shared library
lin build --target aarch64-linux --shared -o lib/libbreeze_sdk_linux_arm64.so .

# Android ARM64 shared library (16 KB page alignment audit recommended for Android 15+)
lin build --target aarch64-android --shared -o lib/libbreeze_sdk_android_arm64.so .

# iOS ARM64 static archive (for XCFramework packaging)
lin build --target aarch64-ios --static -o lib/libbreeze_sdk_ios_arm64.a .
```

## Integration Notes

- **C / C++**: Include `include/breeze.h` (guarded with `extern "C"`) and link against `libbreeze_sdk`.
- **Go `cgo`**: Add `#cgo CFLAGS: -I<path-to-include>` and `#cgo LDFLAGS: -L<path-to-lib> -lbreeze_sdk -Wl,-rpath,<path-to-lib>`. All stateful handle calls are thread-safe across concurrent goroutines.
- **Android (`android-bridge`)**: Ship `libbreeze_sdk_android_arm64.so` under `jniLibs/arm64-v8a/` with a thin JNI wrapper calling `breeze.h`. Verify ELF `PT_LOAD` `p_align == 0x4000` (16 KB) for Android 15+ compatibility.
- **iOS (`ios-bridge`)**: Package `libbreeze_sdk_ios_arm64.a` + `include/breeze.h` (plus a modulemap or Objective-C/Swift bridging header) into an `.xcframework` via `xcodebuild -create-xcframework`.
- **HarmonyOS (`ohos-bridge`)**: Build `--target aarch64-ohos --shared` (or link the ARM64 `.so`) inside an ArkTS N-API C++ wrapper that calls `breeze.h` and converts `napi_value` buffers without extra copies.
