ARG WOLFI_IMAGE=cgr.dev/chainguard/wolfi-base:latest@sha256:cc7d4006ee760d035bbfb8475cabbed324d2ee400bfce8972742a318608d31fd

FROM ${WOLFI_IMAGE} AS postgres-builder

ARG POSTGRES_VERSION=17.12
ARG POSTGRES_SHA256=9cf136a703d8ee2f83465c43be4e9e8e7930c82b0bfba13be7e2537be769ac55
ARG PGVECTOR_COMMIT=8ee86c96f0fd72390f890aa8a336fda6d3ab4c6c
ARG PGVECTOR_SHA256=d076a3098010905fd60256649327809651f6288327db6413f0938305f62ea299
ARG ENTRYPOINT_COMMIT=5f4fd2610c1a678ef1bc7ec2962e39f32d895387
ARG ENTRYPOINT_SHA256=8f8c9ccf8f7040f7d3493f4e0d3c402db9eecc1a32e03cef04da3e429f742c70

ADD --checksum=sha256:${ENTRYPOINT_SHA256} \
    https://raw.githubusercontent.com/docker-library/postgres/${ENTRYPOINT_COMMIT}/docker-entrypoint.sh \
    /usr/bin/docker-entrypoint.sh
RUN chmod 755 /usr/bin/docker-entrypoint.sh

RUN apk add --no-cache \
        build-base=1-r11 \
        bison=3.8.2-r65 \
        bzip2-dev=1.0.8-r31 \
        ca-certificates-bundle=20261118-r0 \
        flex=2.7.16-r0 \
        icu-dev=79.1-r2 \
        libedit-dev=3.1-r21 \
        libxml2-dev=2.15.4-r6 \
        libxslt-dev=1.1.45-r8 \
        lz4-dev=1.11.1-r0 \
        openssl-dev=3.6.5-r7 \
        perl=5.44.0-r5 \
        util-linux-dev=2.42.4-r4 \
        zlib-dev=1.4-r0 \
        zstd-dev=1.6.0-r0
ADD --checksum=sha256:${POSTGRES_SHA256} \
    https://ftp.postgresql.org/pub/source/v${POSTGRES_VERSION}/postgresql-${POSTGRES_VERSION}.tar.bz2 \
    /tmp/postgresql.tar.bz2
RUN mkdir -p /tmp/postgresql \
    && tar --extract --bzip2 --file /tmp/postgresql.tar.bz2 \
        --directory /tmp/postgresql --strip-components=1 \
    && cd /tmp/postgresql \
    && ./configure \
        --prefix=/usr \
        --bindir=/usr/lib/postgresql17 \
        --datadir=/usr/share/postgresql17 \
        --includedir=/usr/include/postgresql/17 \
        --libdir=/usr/lib \
        --mandir=/usr/share/postgresql17/man \
        --with-icu \
        --with-libedit-preferred \
        --with-libxml \
        --with-libxslt \
        --with-lz4 \
        --with-openssl \
        --with-uuid=e2fs \
        --with-zstd \
    && make -j2 \
    && make install \
    && make -C contrib -j2 \
    && make -C contrib install
ADD --checksum=sha256:${PGVECTOR_SHA256} \
    https://github.com/pgvector/pgvector/archive/${PGVECTOR_COMMIT}.tar.gz \
    /tmp/pgvector.tar.gz
RUN mkdir -p /tmp/pgvector \
    && tar --extract --gzip --file /tmp/pgvector.tar.gz --directory /tmp/pgvector --strip-components=1 \
    && make -C /tmp/pgvector PG_CONFIG=/usr/lib/postgresql17/pg_config OPTFLAGS="" with_llvm=no \
    && make -C /tmp/pgvector PG_CONFIG=/usr/lib/postgresql17/pg_config with_llvm=no install \
    && test -f /usr/share/postgresql17/extension/vector.control

FROM ${WOLFI_IMAGE}

RUN addgroup -S -g 70 postgres \
    && adduser -S -D -u 70 -G postgres -h /home/postgres -s /bin/sh postgres \
    && apk add --no-cache \
        bash=5.3-r15 \
        ca-certificates-bundle=20261118-r0 \
        glibc-2.44-locale-en=2.44-r32 \
        gosu=1.20-r2 \
        libcrypto3=3.6.5-r5 \
        libedit=3.1-r21 \
        libicu79=79.1-r2 \
        liblz4-1=1.11.1-r0 \
        libssl3=3.6.5-r5 \
        libuuid=2.42.4-r4 \
        libxml2-16=2.15.4-r6 \
        libxslt=1.1.45-r8 \
        libzstd1=1.6.0-r0 \
        posix-libc-utils-bin-2.44=2.44-r32 \
        tzdata=2026f-r1 \
        zlib=1.4-r0 \
    && mkdir -p /docker-entrypoint-initdb.d /var/lib/postgres/initdb /var/lib/postgresql/data /var/run/postgresql \
    && chown -R postgres:postgres /var/lib/postgres /var/lib/postgresql /var/run/postgresql

COPY --from=postgres-builder /usr/bin/docker-entrypoint.sh /usr/bin/docker-entrypoint.sh
COPY --from=postgres-builder /usr/lib/postgresql /usr/lib/postgresql
COPY --from=postgres-builder /usr/lib/postgresql17 /usr/lib/postgresql17
COPY --from=postgres-builder /usr/lib/libecpg.so* /usr/lib/
COPY --from=postgres-builder /usr/lib/libecpg_compat.so* /usr/lib/
COPY --from=postgres-builder /usr/lib/libpgtypes.so* /usr/lib/
COPY --from=postgres-builder /usr/lib/libpq.so* /usr/lib/
COPY --from=postgres-builder /usr/share/postgresql17 /usr/share/postgresql17

ENV LANG=en_US.UTF-8 \
    PATH=/usr/lib/postgresql17:/usr/local/sbin:/usr/local/bin:/usr/bin:/usr/sbin:/sbin:/bin \
    PGDATA=/var/lib/postgresql/data \
    PG_MAJOR=17 \
    PG_VERSION=17.12

LABEL org.opencontainers.image.title="CareerTwin PostgreSQL with pgvector" \
      org.opencontainers.image.description="PostgreSQL 17.12 from verified upstream source on Wolfi/glibc 2.44 with pgvector 0.8.6" \
      org.opencontainers.image.source="https://github.com/fsantibanezleal/CAOS_CareerTwin" \
      org.opencontainers.image.version="17.12"

RUN test "$(postgres --version)" = "postgres (PostgreSQL) 17.12" \
    && test -f /usr/share/postgresql17/extension/vector.control \
    && ! command -v cc \
    && ! command -v make

ENTRYPOINT ["/usr/bin/docker-entrypoint.sh"]
CMD ["postgres", "-c", "listen_addresses=*"]
