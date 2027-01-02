# breeze（清风）

[English README](README.md)

源自森林宇宙（`Lin` → `grove` → `arbor` → `acorn` → **`breeze`**）的纯 Lin（`>= 0.22.0`）模块化多协议代理与中继套件——具备极致紧凑的原生二进制体积（Linux ARM64 strip 后 `5.42–6.12 MiB`，Linux x86_64 `--no-libc` 静态 ELF64 `5.7 MiB`，macOS ARM64 strip 后 `6.03–7.32 MiB`）、硬件加速 `std.crypto` AEAD（`17–21 Gbps`）、内核零拷贝 `SpliceTo` 与批量收发 I/O、原生内置后量子 **`breeze-mux`** Framed-Mux 传输协议、可选后量子 TLS 1.3、`LIN_MEMLIMIT` 内存封顶、原生 `SIGINT`/`SIGTERM` 优雅停机，以及面向 C/C++、Go、Android、iOS 和 HarmonyOS 的 C99 FFI SDK（`@Export` + `@ReprC` + `@NoGC`）。

## 仓库结构

| Crate | 说明 | 纯 Lin |
| :--- | :--- | :---: |
| [`crates/wire/`](crates/wire/) | 零 OS 依赖线格式编解码内核：SOCKS5（TCP/UDP，RFC 1928/1929）、HTTP CONNECT、Shadowsocks 2022（`2022-blake3-*` TCP/UDP + SIP023 EIH，`blake3@0.1.8` NEON 加速 + `std.crypto`）、Trojan（TCP/UDP）、防重放缓存 | 是 |
| [`crates/router/`](crates/router/) | 规则路由引擎：零分配压缩反转字节基数树 `DomainByteTree`（`exact`/`suffix`）+ `keyword`/`regex`、CIDR 最长前缀匹配（`ip-trie@0.1.4`）、GeoIP MMDB（`mmdb@0.1.5`）、双栈 SSRF 私网防护 | 是 |
| [`crates/breeze_proto/`](crates/breeze_proto/) | Breeze 原生后量子 Framed-Mux 协议内核（`breeze-mux` v1）：混合 `X25519 + ML-KEM-768` PQ-PFS 握手（`pqc@0.2.6`）、0-RTT STEKS 票据恢复、64 分片防重放、零分配 `SealRecordInto`/`OpenRecordInto`、10 字节 Framed-Mux 流控与 Direct-Splice TLS 1.3 记录扫描器 | 是 |
| [`crates/vpn/`](crates/vpn/) | 纯 Lin L3 VPN 与 Mesh 内核（`breeze_vpn`）：类 WireGuard `Noise_IKpsk2` + 混合后量子 PSK 握手、无状态 MAC1/MAC2 Cookie 防 DoS、ChaCha20-Poly1305 传输层与 2048 位防重放、IPv4/IPv6 `AllowedIPs` 密钥路由与零 FFI `TunDevice` 抽象 *（OS 内核 TUN/TAP 驱动归属 Phase V 硬件/OS 轨道）* | 是 |
| [`crates/daemon/`](crates/daemon/) | 统一多协议代理守护进程（`breeze`：`serve` / `client` / `inspect` / `version`），支持 `LIN_MEMLIMIT` 软上限、原生 `SIGINT`/`SIGTERM` 优雅停机与 JSON / TOML / YAML 配置 | 是 |
| [`crates/ffi_sdk/`](crates/ffi_sdk/) | C99 ABI SDK（`include/breeze.h`），通过线程安全的代际句柄导出编解码、SSRF 防护、路由引擎、防重放缓存与 SS2022 UDP | C ABI (`@Export`) |
| [`tools/`](tools/) | 零依赖开源卫生与发布规范门禁 CLI（`oss_gate`） | 是 |

## 支持的协议与传输层

- **入站（Inbounds）**：
  - **SOCKS5**：TCP `CONNECT` + UDP `ASSOCIATE`（无认证与 RFC 1929 用户名密码认证）
  - **HTTP CONNECT**：无认证与 HTTP Basic 认证
  - **Mixed**：基于 `smart-socket@0.2.9` 的单端口自动识别（`SOCKS5` + `HTTP CONNECT`）
  - **Shadowsocks 2022**：`2022-blake3-aes-128-gcm`、`2022-blake3-aes-256-gcm`、`2022-blake3-chacha20-poly1305`（TCP 采用硬件加速 `std.crypto` `AesGcm.SealInto`/`OpenInto` + 65,520 B 对齐分块，UDP 采用 `RecvFromBatch`/`SendToBatch`，支持 SIP023 EIH）
  - **Trojan**：基于 TLS 1.3 的 TCP + UDP 隧道，预计算 SHA-224 鉴权表与缓存 TLS 配置，支持可选 SNI 分流回落（Fallback）
  - **`breeze-mux`**：Breeze 原生后量子 Framed-Mux 协议——混合 `X25519 + ML-KEM-768` PQ-PFS 密钥协商、0-RTT STEKS 票据恢复、64 分片防重放、单连接多路复用池化流（亚毫秒级 TTFB）、64 KiB 合并 AEAD 帧批写与 O(1) 接收队列
- **出站（Outbounds）**：`direct`、`block`、`socks5`、`http`、`ss2022`、`trojan`、`breeze-mux`
- **传输叠加层（Transports）**：
  - **Raw TCP**：内核零拷贝 `TcpStream.SpliceTo`、分散聚集写 `WriteAllVectored`、64 KiB 池化零抖动缓冲与优雅半关闭（`CloseWrite`）
  - **TLS 1.3**（`tls@0.5.4`）：`TakeRawHandoff()` 读写分离硬件加速 `std.crypto` AEAD（零单帧堆分配、4×16 KiB 记录合并写出）、ECDSA P-256 与 Ed25519 证书、可选后量子 `X25519MLKEM768`（默认 `enable_pq: false` 优先低延迟 `X25519`）、`ClientHelloProfile` 指纹定制与 SNI `.Fallback`
  - **WebSocket**（`ws@0.5.6`）：自定义 Upgrade Header + 0-RTT Early-Data
  - **全双工 HTTP/2**（`grpc@0.2.10` `H2RawStream`）：基于 RFC 9113 的真正并发双向流式传输（`DATA` 帧 + 连接/流级 `WINDOW_UPDATE` 流控 + `END_STREAM` 半关闭）
  - **Smux v1/v2**（`smux@0.1.4`）：单连接多路复用双向流
- **运行时工程加固**：
  - **内存封顶**：通过 `std.runtime.SetMemoryLimit` 支持 `LIN_MEMLIMIT` 环境变量、`limits.memory_limit_mb` 配置及 `64 MiB` 默认软上限，配合连接级缓冲高水位回缩与关闭释放
  - **优雅停机**：通过 `std.os.ShutdownSignal()` 原生监听 `SIGINT`/`SIGTERM`，按 `limits.drain_timeout_ms` 优雅排空活跃连接

## 快速开始

### 环境要求

安装 **Lin `0.22.0`** 或更新版本：

```sh
curl -fsSL https://linlang-dev.github.io/lin/install.sh | sh
lin --version
```

### 编译与运行 `breeze`

```sh
cd crates/daemon
lin fetch .
lin build . --opt speed --strip -o breeze

./breeze version
./breeze serve  -c /path/to/server.json   # 同时支持 .toml 与 .yaml
./breeze client -c /path/to/client.json
```

### 交叉编译紧凑 Linux ARM64 二进制与容器镜像

```sh
# 紧凑 Linux ARM64 二进制（--opt speed --strip 6.12 MiB，--opt size --strip 5.42 MiB）
cd crates/daemon
lin build . --target aarch64-linux --opt speed --strip --cpu armv8.2-a-crypto -o breeze

# 零 libc 静态 Linux x86_64 ELF64 二进制（Lin 0.22.0 GA 实测 5.7 MiB）
lin build . --target x86_64-linux --no-libc --opt speed -o breeze-linux-x64

# 或直接通过多阶段 Dockerfile 构建容器镜像：
docker build --platform linux/arm64 -t breeze:local .
docker run --rm breeze:local version
```

> **关于 `--no-libc` 的说明**：已在 `Lin 0.22.0` GA 实测验证（`lin build --target x86_64-linux --no-libc --opt speed` 直接产出 `5.7 MiB` 零 `libc` 静态 ELF64 二进制）。

### 运行测试、Sanitizer 与开源门禁

```sh
for crate in tools crates/wire crates/router crates/breeze_proto crates/daemon crates/ffi_sdk crates/vpn; do
  (cd "$crate" && lin fetch . && lin fmt --check . && lin check --deny-warnings --include-tests . && lin test --no-cache --opt speed . && lin test --no-cache --race .)
done
for crate in crates/breeze_proto crates/daemon crates/ffi_sdk; do
  (cd "$crate" && lin test --no-cache --ubsan .)
done

(cd tools && lin run . -- --release-oss ..)
```

### Lin 0.22.0 GA 定时回环压测与混沌验证

在 `aarch64-macos` 回环下针对编译后的 `breeze` 守护进程（`--opt speed --strip`，`7.32 MiB`，`limits.memory_limit_mb = 64`）连续运行 `65.38s` 多协议并发负载（4 线程 SOCKS5 `128 × 4 KiB` 双向帧/隧道 + 2 线程 HTTP CONNECT `64 × 2 KiB` 双向帧/隧道 + 并发畸形报文混沌探测）：

- **隧道与校验帧**：`6,867` 条隧道（SOCKS5 `4,320` + HTTP CONNECT `2,547`），**`715,968` 帧全量双向回显校验通过（`4,956.75 MiB`，`75.81 MiB/s`）**，**`0` 错误**，吸收 `785` 次混沌探针。
- **内存封顶与停机**：RSS `起始 4.38 MiB` / **`峰值 28.95 MiB`** / `结束 28.95 MiB`（低于 `64 MiB` 软上限），压测后恢复验证 `16/16`，`SIGTERM` 优雅退出耗时 **`4.19 ms`**（`exit 0`）。*（未在本机执行 24h `x86_64-linux` 生产长稳压测。）*

## C99 FFI SDK（`crates/ffi_sdk`）快速上手

[`crates/ffi_sdk/include/breeze.h`](crates/ffi_sdk/include/breeze.h) 提供稳定的 C99 ABI（`BREEZE_ABI_VERSION = 0x00010000`），包含 `@NoGC` 零拷贝解析热路径以及线程安全的 `Router`、`ReplayCache`、`Ss2022UdpCodec` 代际句柄。

### 构建动态库 / 静态库

```sh
cd crates/ffi_sdk
lin fetch .

# Linux ARM64 动态库
lin build --target aarch64-linux --shared -o lib/libbreeze_sdk.so .

# macOS ARM64 动态库
lin build --target aarch64-macos --shared -o lib/libbreeze_sdk.dylib .

# Android ARM64 动态库 / iOS ARM64 静态库
lin build --target aarch64-android --shared -o lib/libbreeze_sdk_android_arm64.so .
lin build --target aarch64-ios     --static -o lib/libbreeze_sdk_ios_arm64.a .
```

### 最小 C 调用示例

```c
#include <stdio.h>
#include <string.h>
#include "breeze.h"

int main(void) {
    printf("ABI: 0x%08x\n", breeze_abi_version());

    /* @NoGC 零拷贝混合端口协议探测 */
    const uint8_t socks5_hello[] = {0x05, 0x01, 0x00};
    int32_t proto = breeze_peek_protocol(socks5_hello, sizeof(socks5_hello));
    printf("protocol=%d (SOCKS5=%d)\n", proto, BREEZE_PROTO_SOCKS5);

    /* 线程安全路由句柄 */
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

更多关于 Go `cgo`、Android JNI、iOS XCFramework 与 HarmonyOS N-API 的集成说明见 [`crates/ffi_sdk/README.md`](crates/ffi_sdk/README.md)。

## 基准评测（同机同拓扑 4 内核公平实测）

全部 4 个内核在**完全相同的机器与测试拓扑**下串行轮转实测——**Apple Silicon（`darwin/arm64`）本机回环（`127.0.0.1`）**，真实双进程 `client` + `server` 守护进程，编译型 Go 源站与 SOCKS5 压测端，**严格 ECDSA P-256 TLS 1.3 PKI 证书链校验（全部 4 内核均禁止 `insecure_skip_verify` / `allowInsecure` / `skip-cert-verify`）**，零 PGO，完全一致的数据量（单流 `256 MiB`、16 流 `16 × 32 MiB = 512 MiB`、`30` 次全新连接 TTFB），取 **3 轮串行轮转中位数**：

- **`breeze`**：`Lin 0.22.0-rc.1`（`--opt speed`，默认 `64 MiB` `LIN_MEMLIMIT`）
- **`sing-box`**：`v1.14.12`（`go1.26.12 darwin/arm64`）
- **`xray-core`**：`v26.12.22`（`go1.27.5 darwin/arm64`）
- **`mihomo`**：`v1.19.36`（`go1.26.12 darwin/arm64`）

### 1. 原生二进制体积对比（`darwin/arm64` 同平台实测）

| 内核 | 二进制体积（MiB） | 精确字节数 | 相对主流 3 内核均值 |
| :--- | ---: | ---: | ---: |
| **`breeze`**（`Lin 0.22.0-rc.1 --opt size --strip`） | **`6.03`** | `6,322,036` | **`0.11×`（小 `9.1×`）** |
| **`breeze`**（`Lin 0.22.0-rc.1 --opt speed --strip`） | **`6.82`** | `7,147,620` | **`0.12×`（小 `8.1×`）** |
| `xray-core v26.12.22` | `32.37` | `33,938,610` | — |
| `mihomo v1.19.36` | `59.80` | `62,707,602` | — |
| `sing-box v1.14.12` | `73.00` | `76,543,970` | — |
| 主流 `3-AVG` | `55.06` | — | `1.00×` |

*（`breeze` 交叉编译 `aarch64-linux` ELF64 strip 体积：**`--opt size --strip` 仅 `5.42 MiB`**，**`--opt speed --strip` 仅 `6.12 MiB`**——且已内置完整 `breeze-mux` 后量子多路复用协议栈。）*

### 2. 协议中位数对比（`ss2022` 与 `trojan-tls`，3 轮串行轮转）

| 协议 / 指标 | **`breeze`**（`Lin 0.22.0-rc.1`） | `sing-box v1.14.12` | `xray-core v26.12.22` | `mihomo v1.19.36` | 主流 `3-AVG` |
| :--- | ---: | ---: | ---: | ---: | ---: |
| **SS2022 单流吞吐（Gbps）** | **`17.924`** *（峰值 `20.558`）* | `25.526` | `10.047` | `19.921` | `18.498` |
| **SS2022 16 流吞吐（Gbps）** | **`9.898`** *（峰值 `18.904`）* | `10.675` | `8.816` | `10.100` | `9.864` |
| **SS2022 TTFB p50 / p99（ms）** | **`0.409`** / `0.731` | `0.432` / `1.413` | `0.420` / **`0.710`** | `0.516` / `0.820` | `0.456` / `0.981` |
| **SS2022 服务端稳态 / 峰值 RSS（MiB）** | **`13.58`** / **`13.58`** | `53.30` / `53.30` | `38.78` / `38.78` | `41.09` / `41.09` | `44.39` / `44.39` |
| **Trojan-TLS 单流吞吐（Gbps）** | **`16.859`** *（峰值 `18.500`）* | `17.670` | `11.989` | `16.967` | `15.542` |
| **Trojan-TLS 16 流吞吐（Gbps）** | **`20.408`** *（峰值 `20.460`）* | `9.693` | `9.389` | `9.566` | `9.549` |
| **Trojan-TLS TTFB p50 / p99（ms）** | `6.215` / `9.104` | **`0.726`** / **`1.012`** | `0.765` / `4.118` | `1.316` / `2.109` | `0.936` / `2.413` |
| **Trojan-TLS 服务端稳态 / 峰值 RSS（MiB）** | **`16.33`** / **`16.33`** | `46.56` / `46.56` | `38.44` / `38.44` | `40.56` / `40.56` | `41.85` / `41.85` |

### 3. Breeze 原生协议与快路径实测（同机 3 轮中位数）

| Breeze 模式 | 单流（Gbps） | 16 流（Gbps） | TTFB p50 / p99（ms） | 服务端稳态 / 峰值 RSS（MiB） | 说明 |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **直连 TCP（`SpliceTo`）** | **`36.818`** | **`30.556`** | **`0.227`** / `1.269` | **`8.72`** / **`8.72`** | `SIGTERM` 优雅退出中位数 **`2.20 ms`** |
| **Trojan-TLS（`enable_pq: true` `X25519MLKEM768`）** | **`15.251`** | **`19.076`** | `7.221` / `15.112` | **`16.69`** / **`16.69`** | 按需开启后量子混合密钥交换 |
| **`breeze-mux`（TLS 1.3 + `X25519/ML-KEM-768` 后量子 Framed-Mux）** | **`6.410`** *（峰值 `7.629`）* | **`7.186`** *（峰值 `7.425`）* | **`0.295`** / `3.834` | **`22.38`** / **`23.35`** | 双层 AEAD PQ-PFS + 0-RTT STEKS + 亚毫秒多路复用流 |

### 客观结论

- **`breeze` 的绝对优势**：
  - **体积优势**：比主流 Go 3 内核均值**小 `8.1×–9.1×`**（`darwin/arm64` 仅 `6.03–6.82 MiB` vs 均值 `55.06 MiB`；`aarch64-linux` 仅 `5.42–6.12 MiB`）。
  - **内存优势**：SS2022 服务端 RSS 仅 **`13.58 MiB`（比 3 内核均值 `44.39 MiB` 低 `3.27×`）**，Trojan-TLS 服务端 RSS 仅 **`16.33 MiB`（比均值 `41.85 MiB` 低 `2.56×`）**，全面领先全部 3 个 Go 内核。
  - **高并发 TLS 吞吐**：16 流 Trojan-TLS 实测 **`20.408 Gbps` 全场第一（达到 3 内核均值 `9.549 Gbps` 的 `2.14×`）**；单流 Trojan-TLS **`16.859 Gbps`（均值 `108.5%`）**，得益于基于 `tls@0.5.2` 读写分离的零分配硬件 `std.crypto` `AesGcm.SealInto`/`OpenInto`。
  - **SS2022 延迟与吞吐**：SS2022 p50 TTFB **`0.409 ms` 全场第一**，16 流吞吐 `9.898 Gbps`（峰值 `18.904 Gbps`，均值 `100.3%`），单流 `17.924 Gbps`（峰值 `20.558 Gbps`，均值 `96.9%`）。
  - **原生 `breeze-mux`**：在双层加密 + 后量子 `X25519 + ML-KEM-768` 前向安全下实现 **`6.4–7.4 Gbps`** 吞吐、**`0.295 ms`** 复用流中位 TTFB 与 `~22 MiB` 内存占用。
- **客观短板与演进方向**：
  - **Trojan-TLS 冷握手 TTFB**（ECDSA P-256 证书下 `6.215 ms` vs 均值 `0.936 ms`）：纯 Lin 标量 ECDSA P-256 验签在单次冷握手中耗时约 `5 ms`（改用 Ed25519 证书时 `breeze` 降至 `~2.2–2.4 ms`，本次为兼容 Xray `v26.12.22` 默认 Chrome uTLS 统一采用 ECDSA P-256 证书）。后续 `std.crypto` 引入汇编/蒙哥马利 P-256 加速后将直接补齐此短板。

## 许可证

采用 Apache License 2.0 开源协议，详见 [LICENSE](LICENSE)。
