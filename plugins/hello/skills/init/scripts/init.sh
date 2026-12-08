#!/usr/bin/env bash
# Installs the plugin runtime: --data ${dir} source | js | native, or --detect the environment.
# Without --data it uses CLAUDE_PLUGIN_DATA.
# Needs only bash 3.2, curl, tar and shasum/sha256sum.
# Generated from templates/runtime/skills/init/scripts/init.sh; do not edit the plugin copy.
set -eu

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
RELEASE_BASE="${CHEBETOS_RELEASE_BASE:-https://github.com/chebetos/chebetos-agents-plugins/releases/download}"

json_get() {
  sed -n 's/.*"'"$1"'"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$2" | head -n 1
}

PLUGIN="$(json_get name "$ROOT/plugin.json")"
VERSION="$(json_get version "$ROOT/plugin.json")"
DATA="${CLAUDE_PLUGIN_DATA:-}"
if [ "${1:-}" = "--data" ]; then
  DATA="${2:-}"
  shift "$(($# < 2 ? $# : 2))"
fi
if [ "${1:-}" != "--detect" ] && [ -z "$DATA" ]; then
  echo "error: no plugin data directory; pass --data \${dir} or set CLAUDE_PLUGIN_DATA" >&2
  exit 2
fi
RT="$DATA/runtime/$VERSION"

die() {
  echo "error: $*" >&2
  exit 1
}

detect_os() {
  case "$(uname -s)" in
    Darwin) echo darwin ;;
    Linux) echo linux ;;
    *) echo unsupported ;;
  esac
}

detect_arch() {
  case "$(uname -m)" in
    arm64 | aarch64) echo arm64 ;;
    x86_64 | amd64) echo x64 ;;
    *) echo unsupported ;;
  esac
}

tool_version() {
  if command -v "$1" >/dev/null 2>&1; then
    "$1" --version 2>/dev/null | head -n 1 | tr -d '\r'
  fi
}

sha256_of() {
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | cut -d ' ' -f 1
  else
    sha256sum "$1" | cut -d ' ' -f 1
  fi
}

has_native_scripts() {
  grep -l '"native"' "$ROOT"/skills/*/package.json >/dev/null 2>&1 && echo true || echo false
}

detect() {
  printf '{\n'
  printf '  "plugin": "%s",\n' "$PLUGIN"
  printf '  "version": "%s",\n' "$VERSION"
  printf '  "os": "%s",\n' "$(detect_os)"
  printf '  "arch": "%s",\n' "$(detect_arch)"
  printf '  "bun": "%s",\n' "$(tool_version bun)"
  printf '  "node": "%s",\n' "$(tool_version node)"
  printf '  "pnpm": "%s",\n' "$(tool_version pnpm)"
  printf '  "has_native_scripts": %s\n' "$(has_native_scripts)"
  printf '}\n'
}

write_state() {
  mkdir -p "$DATA"
  printf '{\n  "mode": "%s",\n  "version": "%s",\n  "platform": "%s-%s",\n  "native_scripts": "%s"\n}\n' \
    "$1" "$VERSION" "$(detect_os)" "$(detect_arch)" "${2:-}" >"$DATA/runtime.json"
}

reset_runtime() {
  [ ! -e "$DATA/runtime.json" ] || find "$DATA/runtime.json" -delete
  [ ! -d "$RT" ] || find "$RT" -delete
  mkdir -p "$RT"
}

download_asset() {
  local asset="$1" stage url sums expected actual
  stage="$(mktemp -d)"
  url="$RELEASE_BASE/${PLUGIN}-v${VERSION}"
  curl -fsSL -o "$stage/$asset" "$url/$asset" || die "cannot download $url/$asset"
  curl -fsSL -o "$stage/SHA256SUMS" "$url/SHA256SUMS" || die "cannot download $url/SHA256SUMS"
  expected="$(grep -F " $asset" "$stage/SHA256SUMS" | head -n 1 | cut -d ' ' -f 1)"
  [ -n "$expected" ] || die "no checksum listed for $asset"
  actual="$(sha256_of "$stage/$asset")"
  [ "$expected" = "$actual" ] || die "checksum mismatch for $asset"
  reset_runtime
  tar -xzf "$stage/$asset" -C "$RT" || die "cannot extract $asset"
  rm -rf "$stage"
}

install_source() {
  local skill_dir skill dest
  command -v bun >/dev/null 2>&1 || command -v pnpm >/dev/null 2>&1 \
    || die "source mode needs bun or pnpm on PATH"
  reset_runtime
  for skill_dir in "$ROOT"/skills/*/; do
    [ -f "${skill_dir}package.json" ] || continue
    skill="$(basename "$skill_dir")"
    dest="$RT/source/$skill"
    mkdir -p "$dest"
    cp "${skill_dir}package.json" "$dest/"
    [ -f "${skill_dir}pnpm-lock.yaml" ] && cp "${skill_dir}pnpm-lock.yaml" "$dest/"
    [ -d "${skill_dir}scripts" ] && cp -R "${skill_dir}scripts" "$dest/"
    if command -v pnpm >/dev/null 2>&1; then
      (cd "$dest" && pnpm install --frozen-lockfile) || die "pnpm install failed for $skill"
    else
      echo "warning: pnpm not found; bun install does not enforce the lockfile" >&2
      (cd "$dest" && bun install) || die "bun install failed for $skill"
    fi
  done
  write_state source ""
}

install_js() {
  command -v node >/dev/null 2>&1 || command -v bun >/dev/null 2>&1 \
    || die "js mode needs node or bun on PATH"
  download_asset "${PLUGIN}-${VERSION}-js.tar.gz"
  write_state js ""
}

install_native() {
  local os arch list
  os="$(detect_os)"
  arch="$(detect_arch)"
  [ "$os" != unsupported ] && [ "$arch" != unsupported ] || die "unsupported platform $(uname -sm)"
  download_asset "${PLUGIN}-${VERSION}-${os}-${arch}.tar.gz"
  [ -x "$RT/bin/$PLUGIN" ] || die "native binary missing in the downloaded archive"
  list="$("$RT/bin/$PLUGIN" --list | tr '\n' ',' | sed 's/^/,/')"
  write_state native "$list"
}

case "${1:-}" in
  --detect) detect ;;
  source) install_source ;;
  js) install_js ;;
  native) install_native ;;
  *) die "usage: init.sh --detect | --data \${dir} source | js | native" ;;
esac
[ "${1:-}" = "--detect" ] || echo "Runtime ${1} installed for ${PLUGIN} ${VERSION} in $RT"
