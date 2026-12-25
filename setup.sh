#!/usr/bin/env bash
# First step on any computer (macOS, Linux, Windows via WSL). No admin rights needed.
#   bash setup.sh                 install what is missing, then: node pipeline/setup.mjs --defaults (if there is no studio.json yet)
#   bash setup.sh <options>       same, then: node pipeline/setup.mjs <options>   (e.g. --language ko --voice say)
#   bash setup.sh --doctor        change nothing here — report what this computer has (runs pipeline/doctor.mjs when Node is there;
#                                 its HyperFrames check may download that tool into npm's cache)
#
# What it installs, only when missing, into .tools/ inside this folder (git-ignored):
#   Node.js 24 — the official build from nodejs.org, checked against nodejs.org's SHA-256 list
#   ffmpeg + ffprobe — with Homebrew on macOS if you have it; otherwise the static builds from ffmpeg.martin-riedl.de
#                      (macOS and Linux, Intel and ARM), each checked against the SHA-256 the same site publishes
# If it installed anything, it adds .tools/bin to PATH in your shell profile (one marked line; --no-profile skips that).
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$PWD"; T="$ROOT/.tools"; BIN="$T/bin"
export PATH="$BIN:$PATH"
say() { printf '%s\n' "$*"; }
fail() { printf '✗ %s\n' "$*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }

DOCTOR=0; PROFILE=1; ARGS=()
for a in "$@"; do
  case "$a" in
    --doctor) DOCTOR=1 ;;
    --no-profile) PROFILE=0 ;;
    *) ARGS+=("$a") ;;
  esac
done

case "$(uname -s)" in Darwin) OS=macos; NODE_OS=darwin ;; Linux) OS=linux; NODE_OS=linux ;; *) fail "this needs macOS or Linux — on Windows, run it inside WSL (Ubuntu)";; esac
case "$(uname -m)" in arm64|aarch64) ARCH=arm64; NODE_ARCH=arm64 ;; x86_64|amd64) ARCH=amd64; NODE_ARCH=x64 ;; *) fail "unsupported processor: $(uname -m)";; esac
have curl || fail "curl is missing — install it with your system's package manager"
sha256() { if have shasum; then shasum -a 256 "$1" | cut -d' ' -f1; else sha256sum "$1" | cut -d' ' -f1; fi; }

node_ok() { have node && node -e 'process.exit(+process.versions.node.split(".")[0] >= 22 ? 0 : 1)' 2>/dev/null; }
ffmpeg_ok() { have ffmpeg && have ffprobe; }

if [ "$DOCTOR" = 1 ]; then
  node_ok && say "✓ Node $(node -v)" || say "✗ Node 22+ missing — bash setup.sh installs it into .tools/"
  ffmpeg_ok && say "✓ ffmpeg + ffprobe" || say "✗ ffmpeg missing — bash setup.sh installs it"
  node_ok && exec node pipeline/doctor.mjs
  exit 1
fi

INSTALLED=0
mkdir -p "$BIN"

if ! node_ok; then
  say "· Node.js 22+ not found — downloading the official Node.js 24 into .tools/ …"
  base="https://nodejs.org/dist/latest-v24.x"
  ext=tar.gz; [ "$OS" = linux ] && ext=tar.xz
  line=$(curl -fsSL "$base/SHASUMS256.txt" | grep -E "  node-v[0-9.]+-${NODE_OS}-${NODE_ARCH}\.${ext}\$" | head -1) || true
  [ -n "$line" ] || fail "could not find a Node.js build for ${NODE_OS}-${NODE_ARCH}"
  want=${line%% *}; file=${line##* }
  curl -fsSL "$base/$file" -o "$T/$file"
  [ "$(sha256 "$T/$file")" = "$want" ] || { rm -f "$T/$file"; fail "Node.js download failed its checksum — try again"; }
  rm -rf "$T/node"; mkdir -p "$T/node"
  tar -xf "$T/$file" -C "$T/node" --strip-components 1 || fail "could not unpack $file (Linux needs xz: sudo apt install xz-utils)"
  rm -f "$T/$file"
  for b in node npm npx; do ln -sf "../node/bin/$b" "$BIN/$b"; done
  node_ok || fail "Node.js did not install"
  say "  ✓ Node $(node -v) in .tools/node"
  INSTALLED=1
fi

if ! ffmpeg_ok; then
  if [ "$OS" = macos ] && have brew; then
    say "· ffmpeg not found — installing it with Homebrew …"
    brew install ffmpeg
  else
    say "· ffmpeg not found — downloading static ffmpeg + ffprobe into .tools/ …"
    have unzip || fail "unzip is missing — install it (Ubuntu: sudo apt install unzip)"
    for tool in ffmpeg ffprobe; do
      url=$(curl -fsSL -o /dev/null -w '%{url_effective}' "https://ffmpeg.martin-riedl.de/redirect/latest/${OS}/${ARCH}/release/${tool}.zip")
      curl -fsSL "$url" -o "$T/$tool.zip"
      want=$(curl -fsSL "$url.sha256" | cut -d' ' -f1)
      [ -n "$want" ] && [ "$(sha256 "$T/$tool.zip")" = "$want" ] || { rm -f "$T/$tool.zip"; fail "$tool download failed its checksum — try again"; }
      unzip -o -q "$T/$tool.zip" -d "$BIN" && rm -f "$T/$tool.zip"
      chmod +x "$BIN/$tool"
    done
    INSTALLED=1
  fi
  ffmpeg_ok || fail "ffmpeg did not install"
  say "  ✓ $(ffmpeg -version | head -1 | cut -c1-60)"
fi

if [ "$INSTALLED" = 1 ] && [ "$PROFILE" = 1 ]; then
  line="export PATH=\"$BIN:\$PATH\"  # NoTimeline tools"
  for rc in "$HOME/.zshrc" "$HOME/.bashrc" "$HOME/.profile"; do
    case "$rc" in
      *zshrc) [ "${SHELL##*/}" = zsh ] || [ -f "$rc" ] || continue ;;
      *bashrc) [ "${SHELL##*/}" = bash ] || [ -f "$rc" ] || continue ;;
    esac
    grep -qF "$BIN" "$rc" 2>/dev/null || { printf '\n%s\n' "$line" >> "$rc"; say "  · added .tools/bin to PATH in ${rc/#$HOME/~}"; }
  done
  say "  · new terminals find node and ffmpeg by themselves; in this one, start commands with: export PATH=\"$BIN:\$PATH\";"
fi

if [ ${#ARGS[@]} -eq 0 ] && [ ! -f studio.json ]; then ARGS=(--defaults); fi
exec node pipeline/setup.mjs "${ARGS[@]+"${ARGS[@]}"}"
