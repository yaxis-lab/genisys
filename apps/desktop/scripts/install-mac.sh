#!/usr/bin/env bash
set -euo pipefail

AGENT_DIR=""
APP_PATH=""
ENV_FILE=""
APP_DIR="/Applications"
LAUNCH=1

usage() {
  echo "Usage: $0 --agent DIR --app PATH [--env-file PATH] [--app-dir DIR] [--no-launch]"
  echo "  --agent DIR      directory containing keppler-agent (or keppler-api) and migrations/"
  echo "  --app PATH       Keppler.app to install"
  echo "  --env-file PATH  environment file for the agent"
  echo "  --app-dir DIR    install destination (default: /Applications)"
  echo "  --no-launch      install without opening the app"
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --agent)
      AGENT_DIR="$2"
      shift 2
      ;;
    --app)
      APP_PATH="$2"
      shift 2
      ;;
    --env-file)
      ENV_FILE="$2"
      shift 2
      ;;
    --app-dir)
      APP_DIR="$2"
      shift 2
      ;;
    --no-launch)
      LAUNCH=0
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage
      exit 1
      ;;
  esac
done

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "This installer is macOS-only." >&2
  exit 1
fi

if [[ -z "$AGENT_DIR" || -z "$APP_PATH" ]]; then
  usage
  exit 1
fi

if [[ ! -d "$AGENT_DIR" ]]; then
  echo "Agent directory not found: $AGENT_DIR" >&2
  exit 1
fi

if [[ ! -d "$APP_PATH" ]]; then
  echo "App bundle not found: $APP_PATH" >&2
  exit 1
fi

APP_PATH="$(cd "$(dirname "$APP_PATH")" && pwd)/$(basename "$APP_PATH")"
AGENT_DIR="$(cd "$AGENT_DIR" && pwd)"

BIN_SRC=""
if [[ -x "$AGENT_DIR/keppler-agent" ]]; then
  BIN_SRC="$AGENT_DIR/keppler-agent"
elif [[ -x "$AGENT_DIR/keppler-api" ]]; then
  BIN_SRC="$AGENT_DIR/keppler-api"
else
  echo "No keppler-agent or keppler-api binary in $AGENT_DIR" >&2
  exit 1
fi

if [[ ! -d "$AGENT_DIR/migrations" ]]; then
  echo "Missing migrations directory in $AGENT_DIR" >&2
  exit 1
fi

if [[ -n "$ENV_FILE" && ! -f "$ENV_FILE" ]]; then
  echo "Environment file not found: $ENV_FILE" >&2
  exit 1
fi

if [[ -n "$ENV_FILE" ]]; then
  ENV_FILE="$(cd "$(dirname "$ENV_FILE")" && pwd)/$(basename "$ENV_FILE")"
fi

VERSION="$(plutil -extract CFBundleShortVersionString raw "$APP_PATH/Contents/Info.plist" 2>/dev/null || true)"
if [[ -z "$VERSION" ]]; then
  VERSION="$(date +%Y%m%d%H%M%S)"
fi

INSTALL_ROOT="$HOME/Library/Application Support/Keppler"
AGENT_ROOT="$INSTALL_ROOT/agent"
VERSIONS_DIR="$AGENT_ROOT/versions"
VERSION_DIR="$VERSIONS_DIR/$VERSION"
CURRENT="$AGENT_ROOT/current"
DATA="$VERSION_DIR/data"
LOG="$INSTALL_ROOT/logs/agent.log"
APP_DEST="$APP_DIR/Keppler.app"

stop_agent() {
  local runtime="$CURRENT/data/.runtime/backend.json"
  local pid=""

  if [[ -f "$runtime" ]]; then
    pid="$(sed -n 's/.*"pid"[[:space:]]*:[[:space:]]*\([0-9][0-9]*\).*/\1/p' "$runtime" | head -1)"

    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
      for _ in $(seq 1 50); do
        kill -0 "$pid" 2>/dev/null || break
        sleep 0.1
      done
    fi

    rm -f "$runtime"
  fi
}

STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

mkdir -p "$STAGE/agent"
cp "$BIN_SRC" "$STAGE/agent/keppler-agent"
cp -R "$AGENT_DIR/migrations" "$STAGE/agent/migrations"
chmod +x "$STAGE/agent/keppler-agent"

stop_agent

mkdir -p "$VERSIONS_DIR" "$INSTALL_ROOT/logs"
rm -rf "$VERSION_DIR"
mkdir -p "$DATA"
cp -R "$STAGE/agent/." "$VERSION_DIR/"
ln -sfn "$VERSION_DIR" "$CURRENT"

if [[ -n "$ENV_FILE" ]]; then
  if [[ ! -f "$ENV_FILE" ]]; then
    echo "Environment file not found: $ENV_FILE" >&2
    exit 1
  fi
  install -m 600 "$ENV_FILE" "$AGENT_ROOT/.env"
fi

cd "$DATA"
if [[ -n "$ENV_FILE" ]]; then
  set -a
  . "$ENV_FILE"
  set +a
fi

PORT=0 \
API_TOKEN="$(openssl rand -hex 24)" \
DB_FILE_NAME="keppler.sqlite" \
MIGRATIONS_DIR="$VERSION_DIR/migrations" \
  nohup "$VERSION_DIR/keppler-agent" >"$LOG" 2>&1 &
LAUNCH_PID=$!
echo "$LAUNCH_PID" >"$DATA/agent.launch.pid"

READY=0
for _ in $(seq 1 150); do
  if [[ -f "$DATA/.runtime/backend.json" ]]; then
    API_URL="$(sed -n 's/.*"url"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$DATA/.runtime/backend.json" | head -1)"

    if [[ -n "$API_URL" ]] && curl -fsS "$API_URL/health" >/dev/null 2>&1; then
      READY=1
      break
    fi
  fi
  sleep 0.2
done

if [[ "$READY" != "1" ]]; then
  echo "The local agent did not become healthy. Last log lines:" >&2
  tail -80 "$LOG" >&2 || true
  kill "$LAUNCH_PID" 2>/dev/null || true
  exit 1
fi

if [[ "$APP_PATH" != "$APP_DEST" ]]; then
  if [[ ! -w "$APP_DIR" ]]; then
    APP_DIR="$HOME/Applications"
    APP_DEST="$APP_DIR/Keppler.app"
  fi

  mkdir -p "$APP_DIR"
  rm -rf "$APP_DEST"
  cp -R "$APP_PATH" "$APP_DEST"
fi

xattr -dr com.apple.quarantine "$APP_DEST" 2>/dev/null || true

if [[ "$LAUNCH" == "1" ]]; then
  open "$APP_DEST"
fi

echo "Keppler agent installed at: $CURRENT"
echo "Keppler app installed at:   $APP_DEST"