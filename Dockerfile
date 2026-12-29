# syntax=docker/dockerfile:1.7
# Multi-stage Dockerfile building a stripped native Linux ELF64 `breeze` proxy daemon
# with Lin >= 0.22.0-rc.1 (hardware std.crypto AES-GCM, SpliceTo, WriteAllVectored,
# SendToBatch/RecvFromBatch, LIN_MEMLIMIT, and native SIGINT/SIGTERM graceful drain).
#
# Build directly with Docker BuildKit:
#   docker build --platform linux/arm64 -t breeze:local .
#   docker build --platform linux/amd64 -t breeze:local .
#
# Or cross-compile locally with Lin >= 0.22.0-rc.1:
#   lin build crates/daemon --target aarch64-linux --opt speed --strip --cpu armv8.2-a-crypto -o dist/breeze
#   lin build crates/daemon --target x86_64-linux  --opt speed --strip -o dist/breeze
#
# Note on `--no-libc` / `FROM scratch`: on `Lin 0.22.0-rc.1`, `std.net` zero-copy/batch syscalls
# (`sendmmsg`/`recvmmsg`/`pipe2`/`splice`/`sendfile`) are already `@Export`ed by Linux runtime
# (`native_linux_sys.lin`), pending upstream compiler `BE003` allowlist registration (linlang-dev/lin#165).
# Once resolved in `Lin 0.22.0` GA, `--no-libc` + `FROM scratch` can be re-enabled directly.

ARG LIN_VERSION=0.22.0-rc.1
ARG OPT_LEVEL=speed

FROM --platform=$BUILDPLATFORM debian:trixie-slim AS builder

ARG LIN_VERSION
ARG OPT_LEVEL
ARG TARGETARCH
ARG LIN_CPU=

RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates curl git xz-utils && \
    rm -rf /var/lib/apt/lists/*

ENV LIN_HOME=/opt/lin
ENV PATH="/opt/lin/bin:${PATH}"

RUN LIN_NO_MODIFY_PATH=1 LIN_VERSION="${LIN_VERSION}" \
    curl -fsSL https://linlang-dev.github.io/lin/install.sh | sh && \
    if [ -d "${HOME}/.lin" ] && [ ! -d "${LIN_HOME}" ]; then mv "${HOME}/.lin" "${LIN_HOME}"; fi && \
    lin --version

WORKDIR /src
COPY crates/wire ./crates/wire
COPY crates/router ./crates/router
COPY crates/breeze_proto ./crates/breeze_proto
COPY crates/daemon ./crates/daemon

RUN set -eu; \
    case "${TARGETARCH}" in \
      arm64) TARGET_TRIPLE="aarch64-linux" ;; \
      amd64) TARGET_TRIPLE="x86_64-linux" ;; \
      *) echo "unsupported TARGETARCH: ${TARGETARCH}" >&2; exit 1 ;; \
    esac; \
    CPU_FLAGS=""; \
    if [ -n "${LIN_CPU}" ]; then \
      CPU_FLAGS="--cpu ${LIN_CPU}"; \
    elif [ "${TARGETARCH}" = "arm64" ]; then \
      CPU_FLAGS="--cpu armv8.2-a-crypto"; \
    fi; \
    cd /src/crates/daemon; \
    lin fetch .; \
    # shellcheck disable=SC2086 \
    lin build . --target "${TARGET_TRIPLE}" --opt "${OPT_LEVEL}" --strip ${CPU_FLAGS} -o /out/breeze; \
    chmod 0755 /out/breeze

FROM debian:trixie-slim AS runtime

RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates && \
    rm -rf /var/lib/apt/lists/*

COPY --from=builder /out/breeze /breeze

ENTRYPOINT ["/breeze"]
CMD ["version"]
