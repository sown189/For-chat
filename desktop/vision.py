import json, urllib.request, os

def ollama_decide(task, image, history, system):
    payload = {"model": os.getenv("FINESSERS_OLLAMA_MODEL", "qwen2.5vl:7b"), "stream": False, "format": "json", "messages": [{"role":"system","content":system},{"role":"user","content":json.dumps({"task":task,"recent_actions":history}),"images":[image]}]}
    req = urllib.request.Request("http://127.0.0.1:11434/api/chat", data=json.dumps(payload).encode(), headers={"Content-Type":"application/json"})
    with urllib.request.urlopen(req, timeout=int(os.getenv("FINESSERS_VISION_TIMEOUT","180"))) as response:
        return json.loads(json.load(response)["message"]["content"])
