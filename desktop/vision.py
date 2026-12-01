import json, urllib.request, os

ACTION_SCHEMA = {
    "type": "object",
    "properties": {
        "action": {"type": "string", "enum": ["click", "scroll", "key", "type", "wait", "done", "blocked"]},
        "x": {"type": "integer", "minimum": 0, "maximum": 1000},
        "y": {"type": "integer", "minimum": 0, "maximum": 1000},
        "text": {"type": "string"},
        "key": {"type": "string"},
        "amount": {"type": "integer"},
        "reason": {"type": "string"}
    },
    "required": ["action", "reason"],
    "additionalProperties": False
}

def ollama_decide(task, image, history, system):
    payload = {
        "model": os.getenv("FINESSERS_OLLAMA_MODEL", "qwen2.5vl:7b"),
        "stream": False,
        "format": ACTION_SCHEMA,
        "options": {"temperature": 0, "num_predict": 256},
        "messages": [
            {"role": "system", "content": system + " Return action=click for any mouse click, never left_click. x and y are relative to the full screenshot, not the target. Do not default to the center; locate the visible target first."},
            {"role": "user", "content": json.dumps({"task": task, "recent_actions": history}), "images": [image]}
        ]
    }
    req = urllib.request.Request("http://127.0.0.1:11434/api/chat", data=json.dumps(payload).encode(), headers={"Content-Type":"application/json"})
    with urllib.request.urlopen(req, timeout=int(os.getenv("FINESSERS_VISION_TIMEOUT", "180"))) as response:
        return json.loads(json.load(response)["message"]["content"])
