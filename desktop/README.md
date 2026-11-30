# FINESSERS native desktop prototype
This companion does not replace the existing browser app. On macOS with Python 3.11+ and Tk installed:
```sh
cd desktop
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python agent.py
```
Grant Screen Recording and Accessibility to the launching terminal in System Settings > Privacy & Security, then restart it if necessary. Enter an OpenAI API key with API billing. Screenshots are sent to the model; avoid sensitive windows. Use one primary display. Each action requires approval. Stop via the UI or PyAutoGUI corner failsafe. Start with a harmless task such as opening a visible browser tab. This is an untested native prototype, not a production release. Approval dialogs can affect focus; verify the target before approving. No graded assessment completion, credential entry, purchases, or irreversible actions. No persistent screenshot storage.
