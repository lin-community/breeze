(() => {
  const R = document.documentElement, zh = R.dataset.defaultLang === "zh" || R.lang.toLowerCase().startsWith("zh");
  const base = R.dataset.base || "./", P = (a, b) => (zh ? b : a), $ = (id) => document.getElementById(id);
  const Q = (s, el = document) => el.querySelectorAll(s);

  let tt;
  function toast(m) {
    const t = $("toast");
    if (!t) return;
    t.textContent = m;
    t.classList.add("show");
    clearTimeout(tt);
    tt = setTimeout(() => t.classList.remove("show"), 1800);
  }

  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); } catch {
      const a = document.createElement("textarea");
      a.value = text;
      a.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(a);
      a.select();
      document.execCommand("copy");
      a.remove();
    }
    if (btn) { btn.classList.add("copied"); setTimeout(() => btn.classList.remove("copied"), 1400); }
    toast(P("Copied to clipboard", "已复制到剪贴板"));
  }

  $("themeBtn")?.addEventListener("click", () => {
    const n = R.dataset.theme === "dark" ? "light" : "dark";
    R.dataset.theme = n;
    try { localStorage.setItem("lin-doc-theme", n); } catch {}
  });

  $("langBtn")?.addEventListener("click", () => { location.href = zh ? base : "./zh/"; });

  const mb = $("menuBtn"), mn = $("mainNav");
  if (mb && mn) {
    const set = (o) => { mn.classList.toggle("open", o); mb.setAttribute("aria-expanded", String(o)); };
    mb.addEventListener("click", () => set(!mn.classList.contains("open")));
    Q("a", mn).forEach((a) => a.addEventListener("click", () => set(false)));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  }

  Q("[data-copy]").forEach((b) => b.addEventListener("click", () => copy(b.getAttribute("data-copy") || "", b)));

  const TABS = {
    quickstart: [
      "crates/daemon · JSON / TOML / YAML",
      P("Read breeze-mux v1 Guide", "阅读 breeze-mux v1 指南"),
      base + "guides/pq-breeze-mux/",
      `cd crates/daemon\nlin fetch .\nlin build . --opt speed --strip -o breeze\n\n./breeze version\n./breeze serve  -c server.json   # .json / .toml / .yaml\n./breeze client -c client.json\n./breeze inspect socks5 050100`
    ],
    cross: [
      "5.42–6.12 MiB ARM64 · 5.7 MiB --no-libc",
      P("Compare vs sing-box / mihomo / Xray", "对比 sing-box / mihomo / Xray"),
      base + "vs/sing-box-mihomo-xray/",
      `# Linux ARM64 (6.12 MiB speed / 5.42 MiB size)\nlin build . --target aarch64-linux --opt speed --strip \\\n  --cpu armv8.2-a-crypto -o breeze\n\n# Zero-libc static Linux x86_64 ELF64 (5.7 MiB)\nlin build . --target x86_64-linux --no-libc --opt speed -o breeze-x64\n\ndocker build --platform linux/arm64 -t breeze:local .`
    ],
    mux_cfg: [
      P("X25519 + ML-KEM-768 · 0-RTT STEKS · 64 MiB cap", "X25519 + ML-KEM-768 · 0-RTT STEKS · 64 MiB 封顶"),
      P("Deep-dive breeze-mux v1", "深入解析 breeze-mux v1"),
      base + "guides/pq-breeze-mux/",
      `{\n  "inbounds": [{\n    "tag": "mux-in", "type": "breeze-mux",\n    "listen": "0.0.0.0:443",\n    "node_psk_hex": "<64-hex-32-byte-psk>",\n    "cipher": "aes-256-gcm", "enable_0rtt": true,\n    "tls": { "enabled": true, "cert_path": "cert.pem", "key_path": "key.pem" }\n  }],\n  "limits": { "memory_limit_mb": 64, "drain_timeout_ms": 5000 }\n}`
    ],
    ffi_c: [
      "C99 ABI 0x00010000 · @Export + @ReprC + @NoGC",
      P("Open llms.txt reference", "查看 llms.txt 索引"),
      base + "llms.txt",
      `#include "breeze.h"\nconst uint8_t hello[] = {0x05, 0x01, 0x00};\nint32_t proto = breeze_peek_protocol(hello, 3); /* @NoGC */\nBreezeRouterHandle r = breeze_router_new(\n  (const uint8_t *)"DOMAIN-SUFFIX,example.com,PROXY\\n", 32,\n  BREEZE_ACTION_DIRECT, 1, 0);\nbreeze_router_free(r);`
    ]
  };

  const hc = document.querySelector("#heroCode code");
  let curTab = "quickstart";
  function setTab(k) {
    const t = TABS[k];
    if (!t || !hc) return;
    curTab = k;
    hc.textContent = t[3];
    if ($("heroFootTag")) $("heroFootTag").textContent = t[0];
    if ($("heroFootHint")) $("heroFootHint").textContent = t[1];
    if ($("heroFootLink")) $("heroFootLink").setAttribute("href", t[2]);
    Q("[data-hero-tab]").forEach((b) => {
      const on = b.getAttribute("data-hero-tab") === k;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
  }
  Q("[data-hero-tab]").forEach((b) => b.addEventListener("click", () => setTab(b.getAttribute("data-hero-tab"))));
  $("heroCopyBtn")?.addEventListener("click", () => copy(TABS[curTab][3], $("heroCopyBtn")));
  setTab("quickstart");

  // [id, cat, name, badge, kex, wire, tput, lat, mini, bar, desc, cfg]
  const ROWS = [
    ["breeze-mux", "tunnel", "breeze-mux v1 PQ", P("Native PQ Mux", "原生后量子"),
      "X25519 + ML-KEM-768 (pqc@0.2.6) + 0-RTT STEKS",
      P("10B Framed-Mux + 16B AEAD + 2B len (max 16,412B)", "10B 帧头 + 16B AEAD + 2B 长度 (最大 16,412B)"),
      P("6.410 Gbps 1-str (pk 7.629) · 7.186 Gbps 16-str", "单流 6.410 Gbps (峰 7.629) · 16 流 7.186 Gbps"),
      P("0.295 ms p50 TTFB · 22.38 / 23.35 MiB RSS", "0.295 ms p50 TTFB · 22.38 / 23.35 MiB RSS"),
      "7.19 Gbps · 0.295 ms", 56,
      P("Native PQ-PFS Framed-Mux: hybrid X25519 + ML-KEM-768, 74B STEKS tickets, 64-shard replay filter, 64 KiB coalesced AEAD, and 1:1 Direct-Splice TLS 1.3 scanner.",
        "原生后量子 Framed-Mux：混合 X25519 + ML-KEM-768、74B STEKS 票据、64 分片防重放、64 KiB 合并 AEAD 与 1:1 Direct-Splice TLS 1.3 扫描器。"),
      `{"outbounds":[{"tag":"pq-edge","type":"breeze-mux","server":"edge.example.com","server_port":443,"node_psk_hex":"<64-hex-psk>","uuid":"01950000-0000-7000-8000-000000000001","cipher":"aes-256-gcm","enable_0rtt":true,"tls":{"enabled":true,"server_name":"edge.example.com"}}]}`
    ],
    ["ss2022", "tunnel", "SS2022", P("HW AEAD", "硬件 AEAD"),
      "BLAKE3 KDF (blake3@0.1.8 NEON) + SIP023 EIH · AES-GCM / ChaCha20",
      P("16/32B Salt + 65,520 B chunks + 16B tag; UDP batch I/O", "16/32B Salt + 65,520 B 分块 + 16B 标签；UDP 批收发"),
      P("17.924 Gbps 1-str (pk 20.558) · 9.898 Gbps 16-str", "单流 17.924 Gbps (峰 20.558) · 16 流 9.898 Gbps"),
      P("0.409 ms p50 TTFB (#1) · 13.58 MiB RSS (3.27x lower)", "0.409 ms p50 (#1) · 13.58 MiB RSS (低 3.27×)"),
      "17.92 Gbps · 13.58 MiB", 86,
      P("Hardware std.crypto AesGcm.SealInto/OpenInto with 65,520 B chunks, replay cache, and SIP023 EIH. #1 lowest SS2022 TTFB & RSS vs Go kernels.",
        "硬件 std.crypto AesGcm.SealInto/OpenInto 与 65,520 B 对齐分块、防重放及 SIP023 EIH；延迟与内存领先全部 Go 内核。"),
      `{"outbounds":[{"tag":"ss-out","type":"ss2022","server":"relay.example.com","server_port":8388,"method":"2022-blake3-aes-128-gcm","psk":"<base64-16B-psk>"}]}`
    ],
    ["trojan", "tunnel", "Trojan", P("#1 16-Str TLS", "16 流第一"),
      "TLS 1.3 (tls@0.5.4 Split-AEAD) + opt-in X25519MLKEM768 + SHA-224",
      P("56B hex SHA-224 + CRLF + 4x16 KiB TLS coalescing", "56B 十六进制 SHA-224 + CRLF + 4×16 KiB TLS 合并"),
      P("20.408 Gbps 16-str (2.14x 3-AVG) · 16.859 Gbps 1-str", "16 流 20.408 Gbps (2.14×) · 单流 16.859 Gbps"),
      P("16.33 MiB RSS (2.56x lower) · ECDSA 6.215 ms (Ed25519 ~2.3 ms)", "16.33 MiB RSS (低 2.56×) · ECDSA 6.215 ms (Ed25519 ~2.3 ms)"),
      "20.41 Gbps · 16.33 MiB", 94,
      P("tls@0.5.4 TakeRawHandoff() split full-duplex hardware AEAD (0 per-record allocs), SNI fallback, and opt-in PQ TLS (19.076 Gbps 16-stream).",
        "tls@0.5.4 TakeRawHandoff() 读写分离硬件 AEAD（零单帧堆分配）、SNI 回落与可选后量子 TLS（16 流 19.076 Gbps）。"),
      `{"outbounds":[{"tag":"trojan-out","type":"trojan","server":"edge.example.com","server_port":443,"password":"change-me","tls":{"enabled":true,"server_name":"edge.example.com","enable_pq":true}}]}`
    ],
    ["socks5", "inbound", "SOCKS5", "RFC 1928/1929",
      P("No-auth or RFC 1929 user/pass · shareable via Mixed port", "无认证或 RFC 1929 账密 · 支持 Mixed 单端口"),
      P("TCP CONNECT + UDP ASSOCIATE zero-OS codec + SpliceTo", "TCP/UDP 零 OS 编解码 + 内核 SpliceTo 零拷贝"),
      P("Direct SpliceTo: 36.818 Gbps 1-str · 30.556 Gbps 16-str", "直连 SpliceTo: 单流 36.818 · 16 流 30.556 Gbps"),
      P("0.227 ms p50 · 8.72 MiB RSS · 4,320 stress tunnels 0 err", "0.227 ms p50 · 8.72 MiB RSS · 压测 4,320 隧道 0 错"),
      "36.82 Gbps · 0.227 ms", 100,
      P("Zero-OS SOCKS5 codec in crates/wire paired with kernel TcpStream.SpliceTo and smart-socket@0.2.9 single-port Mixed auto-detection.",
        "crates/wire 零 OS SOCKS5 编解码，配合内核 SpliceTo 与 smart-socket@0.2.9 单端口 Mixed 自动识别。"),
      `{"inbounds":[{"tag":"local-mixed","type":"mixed","listen":"127.0.0.1:1080","udp":true}]}`
    ],
    ["http", "inbound", "HTTP CONNECT", P("Inbound/Outbound", "入站 / 出站"),
      P("No-auth or HTTP Basic Proxy-Authorization", "无认证或 HTTP Basic 鉴权"),
      P("Strict header bounds + WriteAllVectored + CloseWrite", "严格头部校验 + WriteAllVectored + CloseWrite"),
      P("Direct SpliceTo 36.818 Gbps · 2,547 stress tunnels 0 err", "直连 SpliceTo 36.818 Gbps · 压测 2,547 隧道 0 错"),
      P("65.38s stress: 4,956.75 MiB · 28.95 MiB peak · 4.19 ms drain", "65.38s 压测 4,956.75 MiB · 峰值 28.95 MiB · 退出 4.19 ms"),
      "0 err · 4.19 ms", 92,
      P("HTTP CONNECT tunneling with Basic auth, absorbing 785 malformed-frame chaos probes at zero errors in timed loopback stress.",
        "支持 HTTP CONNECT 与 Basic 鉴权，在 65.38s 回环压测中零错误吸收 785 次畸形报文混沌探测。"),
      `{"inbounds":[{"tag":"http-in","type":"http","listen":"127.0.0.1:8080","username":"ops","password":"change-me"}]}`
    ],
    ["h2", "transport", "gRPC H2RawStream", "RFC 9113",
      "TLS 1.3 (ALPN h2) + grpc@0.2.10 pure-Lin HTTP/2 overlay",
      P("9B DATA frames + WINDOW_UPDATE flow control + END_STREAM", "9B DATA 帧 + WINDOW_UPDATE 流控 + END_STREAM"),
      P("True concurrent bidirectional stream (0 C gRPC deps)", "真正并发全双工双向流（纯 Lin，零 C 依赖）"),
      P("Shared TLS carrier under 64 MiB LIN_MEMLIMIT cap", "共享单一 TLS 承载，受 64 MiB 内存封顶保护"),
      "RFC 9113 · Duplex", 72,
      P("Pure-Lin grpc@0.2.10 H2RawStream for concurrent bidirectional RFC 9113 streaming with flow control and clean half-close.",
        "基于纯 Lin grpc@0.2.10 H2RawStream，提供真正并发全双工 RFC 9113 双向流、流控与半关闭语义。"),
      `{"transport":{"type":"h2","path":"/breeze.Tunnel/Stream","h2_authority":"edge.example.com"}}`
    ],
    ["ws", "transport", "WebSocket", "ws@0.5.6 · 0-RTT",
      P("Raw TCP or TLS 1.3 + custom Upgrade Headers", "裸 TCP 或 TLS 1.3 + 自定义 Upgrade 头部"),
      P("WS framing + 0-RTT Early-Data (Sec-WebSocket-Protocol)", "WS 帧 + 0-RTT Early-Data 头部携带首包"),
      P("CDN / reverse-proxy friendly with pooled 64 KiB buffers", "适配 CDN 与反代穿透，64 KiB 池化零抖动缓冲"),
      P("Early-Data cuts first-packet RTT under idle-timeout caps", "Early-Data 降低首包往返，受统一超时保护"),
      "0-RTT Early-Data", 68,
      P("Pure-Lin ws@0.5.6 overlay supporting custom Upgrade headers, Host override, and 0-RTT Early-Data over raw or TLS streams.",
        "纯 Lin ws@0.5.6 传输叠加层，支持自定义 Upgrade Header、Host 覆盖与 0-RTT Early-Data。"),
      `{"transport":{"type":"ws","path":"/ws","host":"cdn.example.com","early_data_header":"Sec-WebSocket-Protocol","max_early_data":2048}}`
    ],
    ["smux", "transport", "smux", "smux@0.1.4 · v1/v2",
      P("Composable over TCP / TLS / WebSocket carrier", "可叠加于 TCP / TLS / WebSocket 底层承载"),
      P("8B Smux header (v1/v2) · multiplexed bidirectional streams", "8B Smux 帧头 (v1/v2) · 单连接多路复用双向流"),
      P("Amortizes handshake overhead across logical streams", "复用单条长连接，摊薄重复建连开销"),
      P("Integrates with limits.max_conns & buffer shrink on close", "协同 limits.max_conns 与关闭高水位回缩"),
      "v1 / v2 Mux", 64,
      P("Pure-Lin smux@0.1.4 stream multiplexer providing lightweight v1/v2 connection reuse over classic transports.",
        "纯 Lin smux@0.1.4 多路复用叠加层，为传统传输提供轻量级 v1/v2 单连接复用。"),
      `{"transport":{"type":"smux","smux_version":2}}`
    ]
  ];

  const grid = $("protoGrid"), ic = document.querySelector("#inspCode code");
  let fCat = "all", selId = "breeze-mux";
  const fmt = (s) => { try { return JSON.stringify(JSON.parse(s), null, 2); } catch { return s; } };

  function pickRow(r) {
    if (!r || !$("inspTitle")) return;
    selId = r[0];
    $("inspTitle").textContent = r[2];
    $("inspBadge").textContent = r[3];
    $("inspDesc").textContent = r[10];
    $("inspKex").textContent = r[4];
    $("inspWire").textContent = r[5];
    $("inspThroughput").textContent = r[6];
    $("inspLatency").textContent = r[7];
    if (ic) ic.textContent = fmt(r[11]);
    if (grid) Q(".proto-card", grid).forEach((c) => {
      const on = c.getAttribute("data-proto") === r[0];
      c.classList.toggle("active", on);
      c.setAttribute("aria-pressed", String(on));
    });
  }

  function render() {
    if (!grid) return;
    const list = fCat === "all" ? ROWS : ROWS.filter((r) => r[1] === fCat);
    if (!list.some((r) => r[0] === selId) && list.length) selId = list[0][0];
    grid.innerHTML = list.map((r) =>
      `<button type="button" class="proto-card${r[0] === selId ? " active" : ""}" data-proto="${r[0]}" aria-pressed="${r[0] === selId}">` +
      `<div class="proto-top"><span class="proto-name">${r[2]}</span><span class="proto-badge">${r[3]}</span></div>` +
      `<div class="proto-kex">${r[4]}</div>` +
      `<div class="proto-bar-row"><div class="proto-bar-track"><div class="proto-bar-fill" style="width:${r[9]}%"></div></div>` +
      `<span class="proto-metric-mini">${r[8]}</span></div></button>`
    ).join("");
    Q(".proto-card", grid).forEach((c) =>
      c.addEventListener("click", () => pickRow(ROWS.find((x) => x[0] === c.getAttribute("data-proto")))));
    pickRow(list.find((r) => r[0] === selId) || list[0]);
  }

  Q("[data-filter]").forEach((b) => b.addEventListener("click", () => {
    fCat = b.getAttribute("data-filter") || "all";
    Q("[data-filter]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    render();
  }));
  $("inspCopyBtn")?.addEventListener("click", () => {
    const r = ROWS.find((x) => x[0] === selId);
    if (r) copy(fmt(r[11]), $("inspCopyBtn"));
  });
  render();
})();
