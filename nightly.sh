#!/bin/sh
# Install on a private host only. Inject secrets through the process environment.
set -eu
umask 077
cd "$(dirname "$0")"
if [ -n "${TIINGO_TOKEN:-}" ]; then node prices.mjs; fi
if [ "${ATLAS_AI:-0}" = 1 ]; then exec node daily.mjs --ai; fi
exec node daily.mjs
