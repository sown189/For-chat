#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v ollama >/dev/null; then
  echo "Install and launch Ollama from https://ollama.com/download first." >&2
  exit 1
fi
if ! curl --fail --silent --max-time 5 http://127.0.0.1:11434/api/tags >/dev/null; then
  echo "Start the Ollama application or run ollama serve in a separate terminal." >&2
  exit 1
fi
export FINESSERS_PROVIDER=ollama
export FINESSERS_OLLAMA_MODEL="${FINESSERS_OLLAMA_MODEL:-qwen2.5vl:3b}"
if ! ollama show "$FINESSERS_OLLAMA_MODEL" >/dev/null 2>&1; then
  echo "Model missing. Run: ollama pull $FINESSERS_OLLAMA_MODEL" >&2
  exit 1
fi
if [[ ! -x .venv/bin/python ]]; then
  python3 -m venv .venv
  .venv/bin/python -m pip install -r requirements.txt
fi
if [[ "${1:-}" == "--test" ]]; then
  exec .venv/bin/python vision_check.py
fi
exec .venv/bin/python agent.py
