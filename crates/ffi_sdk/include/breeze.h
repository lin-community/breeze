/*
 * breeze.h - C99 ABI header for breeze ffi_sdk (v0.1.0, ABI 1.0.0)
 *
 * Compatible with C99+, C++, Go cgo, Android JNI, iOS Swift bridging headers,
 * and HarmonyOS N-API.
 */

#ifndef BREEZE_H
#define BREEZE_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* ABI Version: (major << 16) | (minor << 8) | patch */
#define BREEZE_ABI_VERSION 0x00010000u

/* Common status & error codes */
#define BREEZE_OK                  0
#define BREEZE_ERR_INVALID_ARG    -1
#define BREEZE_ERR_TRUNCATED      -2
#define BREEZE_ERR_BUFFER_TOO_SMALL -3
#define BREEZE_ERR_INVALID_DATA   -4
#define BREEZE_ERR_CRYPTO         -5
#define BREEZE_ERR_INVALID_HANDLE -6
#define BREEZE_ERR_CAPACITY       -7
#define BREEZE_ERR_INTERNAL       -8

/* Mixed-port protocol peek results */
#define BREEZE_PROTO_UNKNOWN 0
#define BREEZE_PROTO_SOCKS5  1
#define BREEZE_PROTO_HTTP    2

/* RFC 1928 / SIP022 / Trojan address types */
#define BREEZE_ATYP_IPV4   1u
#define BREEZE_ATYP_DOMAIN 3u
#define BREEZE_ATYP_IPV6   4u

/* Shadowsocks 2022 (SIP022) cipher methods */
#define BREEZE_SS2022_AES_128_GCM       1
#define BREEZE_SS2022_AES_256_GCM       2
#define BREEZE_SS2022_CHACHA20_POLY1305 3

/* SSRF guard return values */
#define BREEZE_SSRF_ALLOWED 0
#define BREEZE_SSRF_BLOCKED 1

/* Routing actions */
#define BREEZE_ACTION_DIRECT 0
#define BREEZE_ACTION_PROXY  1
#define BREEZE_ACTION_BLOCK  2

/* Transport network filters */
#define BREEZE_NET_ANY 0
#define BREEZE_NET_TCP 1
#define BREEZE_NET_UDP 2

/* Replay cache check return values */
#define BREEZE_REPLAY_DUPLICATE 0
#define BREEZE_REPLAY_FRESH     1

/* Opaque generational handles (0 = invalid / null) */
typedef uint64_t BreezeRouterHandle;
typedef uint64_t BreezeReplayHandle;
typedef uint64_t BreezeSs2022UdpHandle;

/* Zero-copy decoded view of a SOCKS5/SS2022/Trojan [ATYP][ADDR][PORT] wire tuple. */
typedef struct BreezeAddrView {
    uint8_t atyp;
    uint8_t _pad0;
    uint16_t port;
    uint32_t addr_len;
    int64_t addr_offset;
    int64_t consumed;
    const uint8_t *addr_ptr;
    uint8_t ip_bytes[16];
} BreezeAddrView;

/* Zero-copy decoded view of an RFC 1928 section 7 SOCKS5 UDP datagram header. */
typedef struct BreezeUdpHeader {
    BreezeAddrView addr;
    int64_t header_len;
    int64_t payload_offset;
    int64_t payload_len;
    const uint8_t *payload_ptr;
} BreezeUdpHeader;

/* Routing decision populated by breeze_router_match_domain / breeze_router_match_ip. */
typedef struct BreezeRouteResult {
    int32_t action;
    int32_t rule_index;
    uint8_t *tag_buf;
    int64_t tag_cap;
    int64_t tag_len;
} BreezeRouteResult;

/* Parameters for sealing a SIP022 UDP datagram via breeze_ss2022_udp_seal. */
typedef struct BreezeUdpSealParams {
    uint64_t session_id;
    uint64_t packet_id;
    uint64_t client_session_id;
    uint64_t timestamp;
    const uint8_t *target_wire;
    int64_t target_wire_len;
    const uint8_t *padding;
    int64_t padding_len;
    const uint8_t *nonce24;
    int64_t nonce24_len;
} BreezeUdpSealParams;

/* Output metadata and caller-owned buffers for breeze_ss2022_udp_open. */
typedef struct BreezeUdpOpenOutput {
    uint64_t session_id;
    uint64_t packet_id;
    uint64_t client_session_id;
    uint64_t timestamp;
    uint16_t padding_len;
    uint16_t target_port;
    uint8_t target_atyp;
    uint8_t _pad0;
    uint16_t _pad1;
    uint8_t *target_wire_buf;
    int64_t target_wire_cap;
    int64_t target_wire_len;
    uint8_t *payload_buf;
    int64_t payload_cap;
    int64_t payload_len;
} BreezeUdpOpenOutput;

/* -------------------------------------------------------------------------
 * ABI Version & Unmanaged Memory Helpers (@NoGC)
 * ------------------------------------------------------------------------- */

uint32_t breeze_abi_version(void);
uint8_t *breeze_alloc(int64_t size);
void breeze_free(uint8_t *ptr, int64_t size);

/* -------------------------------------------------------------------------
 * Stateless Wire Codecs & Guards
 * ------------------------------------------------------------------------- */

int32_t breeze_peek_protocol(const uint8_t *buf, int64_t len);
int32_t breeze_parse_target_addr(const uint8_t *buf, int64_t len, BreezeAddrView *out);
int32_t breeze_trojan_hash_password(const uint8_t *pw, int64_t pw_len, uint8_t *out56);
int32_t breeze_ss2022_derive_session_key(
    int32_t method,
    const uint8_t *psk,
    int64_t psk_len,
    const uint8_t *salt,
    int64_t salt_len,
    uint8_t *out_key,
    int64_t out_cap);
int32_t breeze_socks5_decode_udp_header(
    const uint8_t *pkt,
    int64_t pkt_len,
    BreezeUdpHeader *out);
int32_t breeze_ssrf_check_ip(int32_t allow_lan, const uint8_t *ip_utf8, int64_t ip_len);

/* -------------------------------------------------------------------------
 * Thread-Safe Opaque Handles: Router
 * ------------------------------------------------------------------------- */

BreezeRouterHandle breeze_router_new(
    const uint8_t *rules_utf8,
    int64_t rules_len,
    int32_t default_action,
    int32_t enable_ssrf,
    int32_t allow_lan);
int32_t breeze_router_match_domain(
    BreezeRouterHandle handle,
    const uint8_t *domain_utf8,
    int64_t domain_len,
    uint16_t port,
    int32_t network,
    BreezeRouteResult *out);
int32_t breeze_router_match_ip(
    BreezeRouterHandle handle,
    const uint8_t *ip_utf8,
    int64_t ip_len,
    uint16_t port,
    int32_t network,
    BreezeRouteResult *out);
int32_t breeze_router_free(BreezeRouterHandle handle);

/* -------------------------------------------------------------------------
 * Thread-Safe Opaque Handles: ReplayCache
 * ------------------------------------------------------------------------- */

BreezeReplayHandle breeze_replay_new(
    int64_t max_items_per_epoch,
    int64_t epoch_sec,
    int64_t now_sec);
int32_t breeze_replay_check_salt(
    BreezeReplayHandle handle,
    const uint8_t *salt,
    int64_t salt_len,
    int64_t now_sec);
int32_t breeze_replay_free(BreezeReplayHandle handle);

/* -------------------------------------------------------------------------
 * Thread-Safe Opaque Handles: Ss2022UdpCodec
 * ------------------------------------------------------------------------- */

BreezeSs2022UdpHandle breeze_ss2022_udp_new(
    int32_t method,
    const uint8_t *psk,
    int64_t psk_len,
    int32_t is_server);
int32_t breeze_ss2022_udp_seal(
    BreezeSs2022UdpHandle handle,
    const BreezeUdpSealParams *params,
    const uint8_t *payload,
    int64_t payload_len,
    uint8_t *out_packet,
    int64_t out_cap);
int32_t breeze_ss2022_udp_open(
    BreezeSs2022UdpHandle handle,
    const uint8_t *packet,
    int64_t packet_len,
    int64_t now_unix_sec,
    BreezeUdpOpenOutput *out);
int32_t breeze_ss2022_udp_free(BreezeSs2022UdpHandle handle);

#ifdef __cplusplus
}
#endif

#endif /* BREEZE_H */
