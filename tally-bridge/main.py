"""
DIYA Tally Bridge
Runs on the wholesaler's Windows PC. Polls the DIYA backend for pending
Tally sync jobs, executes them locally against Tally (localhost:9000),
and posts the results back.
"""

import json
import logging
import os
import sys
import time
import threading

import requests

VERSION = "1.0.0"
CONFIG_FILE = "diya_bridge.json"
DEFAULT_POLL_INTERVAL = 10  # seconds

FETCH_STOCK_XML = """<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>EXPORT</TALLYREQUEST>
    <TYPE>COLLECTION</TYPE>
    <ID>DIYA_StockItems</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
      <TDL>
        <TDLMESSAGE>
          <COLLECTION NAME="DIYA_StockItems">
            <TYPE>Stock Item</TYPE>
            <FETCH>Name, Parent, BaseUnits, ClosingBalance, ClosingRate, GSTDetails, HSNDetails</FETCH>
          </COLLECTION>
        </TDLMESSAGE>
      </TDL>
    </DESC>
  </BODY>
</ENVELOPE>"""

LIST_COMPANIES_XML = """<ENVELOPE>
  <HEADER>
    <VERSION>1</VERSION>
    <TALLYREQUEST>EXPORT</TALLYREQUEST>
    <TYPE>COLLECTION</TYPE>
    <ID>List of Companies</ID>
  </HEADER>
  <BODY>
    <DESC>
      <STATICVARIABLES>
        <SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT>
      </STATICVARIABLES>
    </DESC>
  </BODY>
</ENVELOPE>"""

# Shared status updated by the poll thread, read by the tray icon
_status = {"ok": True, "text": "Starting..."}


def base_dir():
    """Return the directory where the exe (or script) lives."""
    if getattr(sys, "frozen", False):
        return os.path.dirname(sys.executable)
    return os.path.dirname(os.path.abspath(__file__))


def setup_logging():
    log_path = os.path.join(base_dir(), "diya_bridge.log")
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
        handlers=[
            logging.FileHandler(log_path, encoding="utf-8"),
        ],
    )


def show_error_dialog(title, message):
    """Show a native Windows error dialog (works even without console)."""
    try:
        import ctypes
        ctypes.windll.user32.MessageBoxW(0, message, title, 0x10)  # MB_ICONERROR
    except Exception:
        print(f"ERROR: {title}\n{message}")


def load_config():
    path = os.path.join(base_dir(), CONFIG_FILE)
    if not os.path.exists(path):
        show_error_dialog(
            "DIYA Tally Bridge — Setup Required",
            "Config file not found.\n\n"
            "To fix:\n"
            "1. Open DIYA in your browser\n"
            "2. Go to Settings → Tally\n"
            "3. Click 'Download Bridge Setup'\n"
            "4. Extract the zip — put diya_bridge.json in the same folder as this program\n"
            "5. Double-click DIYATallyBridge.exe again"
        )
        sys.exit(1)
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def register_startup():
    """Register this exe to auto-start on Windows boot (runs once per install)."""
    if not getattr(sys, "frozen", False):
        return  # only when compiled as .exe
    if sys.platform != "win32":
        return
    try:
        import winreg
        exe_path = sys.executable
        key = winreg.OpenKey(
            winreg.HKEY_CURRENT_USER,
            r"Software\Microsoft\Windows\CurrentVersion\Run",
            0, winreg.KEY_SET_VALUE,
        )
        winreg.SetValueEx(key, "DIYATallyBridge", 0, winreg.REG_SZ, f'"{exe_path}"')
        winreg.CloseKey(key)
        logging.getLogger(__name__).info("Registered for Windows startup.")
    except Exception as e:
        logging.getLogger(__name__).warning(f"Could not register startup: {e}")


def fetch_tally_stock_xml(tally_url):
    resp = requests.post(
        tally_url,
        data=FETCH_STOCK_XML.encode("utf-8"),
        headers={"Content-Type": "text/xml"},
        timeout=25,
    )
    resp.raise_for_status()
    return resp.text


def fetch_tally_ping_xml(tally_url):
    """Ping Tally by requesting list of companies."""
    resp = requests.post(
        tally_url,
        data=LIST_COMPANIES_XML.encode("utf-8"),
        headers={"Content-Type": "text/xml"},
        timeout=5,
    )
    resp.raise_for_status()
    return resp.text


def poll_once(config, log):
    global _status
    api_url = config["api_url"].rstrip("/")
    token = config["bridge_token"]
    tally_url = config.get("tally_url", "http://localhost:9000")
    hdrs = {"X-Bridge-Token": token, "Content-Type": "application/json"}

    try:
        resp = requests.get(f"{api_url}/api/bridge/jobs/next", headers=hdrs, timeout=10)
    except requests.exceptions.ConnectionError:
        _status = {"ok": False, "text": "Cannot reach DIYA server"}
        log.warning("Cannot reach DIYA server — check internet connection.")
        return

    if resp.status_code == 204:
        _status = {"ok": True, "text": "Connected — waiting for jobs"}
        return
    if resp.status_code == 401:
        _status = {"ok": False, "text": "Invalid bridge token — re-download setup"}
        log.error("Bridge token rejected. Re-download diya_bridge.json from DIYA Settings.")
        return
    if not resp.ok:
        _status = {"ok": False, "text": f"Server error ({resp.status_code})"}
        log.warning(f"Unexpected server response: {resp.status_code}")
        return

    _status = {"ok": True, "text": "Connected — waiting for jobs"}
    job = resp.json()
    job_id = job["id"]
    job_type = job["jobType"]
    log.info(f"Job received: {job_id} ({job_type})")

    requests.put(f"{api_url}/api/bridge/jobs/{job_id}/start", headers=hdrs, timeout=10)

    try:
        if job_type == "TALLY_PING":
            log.info(f"Pinging Tally at {tally_url}…")
            xml_data = fetch_tally_ping_xml(tally_url)
            log.info(f"Tally ping successful. Sending response to DIYA…")
            requests.put(
                f"{api_url}/api/bridge/jobs/{job_id}/complete",
                headers=hdrs,
                json={"xmlData": xml_data},
                timeout=10,
            ).raise_for_status()
            _status = {"ok": True, "text": "Connected — Tally is running"}
            log.info(f"Ping job {job_id} completed.")
        elif job_type in ("TALLY_PREVIEW", "TALLY_IMPORT"):
            log.info(f"Fetching stock from Tally at {tally_url}…")
            xml_data = fetch_tally_stock_xml(tally_url)
            log.info(f"Tally responded ({len(xml_data)} chars). Sending to DIYA…")
            requests.put(
                f"{api_url}/api/bridge/jobs/{job_id}/complete",
                headers=hdrs,
                json={"xmlData": xml_data},
                timeout=30,
            ).raise_for_status()
            _status = {"ok": True, "text": "Last sync completed successfully"}
            log.info(f"Job {job_id} completed.")
        else:
            raise ValueError(f"Unknown job type: {job_type}")

    except requests.exceptions.ConnectionError:
        err = f"Tally not reachable at {tally_url} — open Tally and try again"
        _status = {"ok": False, "text": err}
        log.error(err)
        requests.put(f"{api_url}/api/bridge/jobs/{job_id}/fail", headers=hdrs,
                     json={"error": err}, timeout=10)
    except Exception as e:
        _status = {"ok": False, "text": str(e)[:80]}
        log.error(f"Job {job_id} failed: {e}")
        try:
            requests.put(f"{api_url}/api/bridge/jobs/{job_id}/fail", headers=hdrs,
                         json={"error": str(e)}, timeout=10)
        except Exception:
            pass


def run_poll_loop(config, log, stop_event):
    poll_interval = int(config.get("poll_interval", DEFAULT_POLL_INTERVAL))
    while not stop_event.is_set():
        try:
            poll_once(config, log)
        except Exception as e:
            log.error(f"Unexpected poll error: {e}")
        stop_event.wait(poll_interval)


def _make_icon_image(color):
    from PIL import Image, ImageDraw
    img = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.ellipse([6, 6, 58, 58], fill=color)
    return img


def run_tray(config, log, stop_event):
    """Run the system tray icon on the main thread (required on Windows)."""
    try:
        import pystray

        GREEN = (40, 167, 69, 255)
        RED   = (220, 53, 69, 255)

        icon_ref = [None]

        def current_image():
            return _make_icon_image(GREEN if _status["ok"] else RED)

        def open_log(icon, item):
            os.startfile(os.path.join(base_dir(), "diya_bridge.log"))

        def on_exit(icon, item):
            stop_event.set()
            icon.stop()

        def refresh_loop():
            while not stop_event.is_set():
                if icon_ref[0]:
                    icon_ref[0].icon = current_image()
                    icon_ref[0].title = f"DIYA Tally Bridge — {_status['text']}"
                time.sleep(5)

        threading.Thread(target=refresh_loop, daemon=True).start()

        icon = pystray.Icon(
            "DIYATallyBridge",
            current_image(),
            f"DIYA Tally Bridge — {_status['text']}",
            menu=pystray.Menu(
                pystray.MenuItem("DIYA Tally Bridge", None, enabled=False),
                pystray.MenuItem(lambda item: _status["text"], None, enabled=False),
                pystray.Menu.SEPARATOR,
                pystray.MenuItem("Open Log File", open_log),
                pystray.MenuItem("Exit", on_exit),
            ),
        )
        icon_ref[0] = icon
        log.info("Tray icon started. Right-click the DIYA icon in the system tray to manage.")
        icon.run()

    except ImportError:
        # pystray not available (running as raw script without deps)
        log.info("Running without tray icon. Press Ctrl+C to stop.")
        try:
            while not stop_event.is_set():
                time.sleep(1)
        except KeyboardInterrupt:
            stop_event.set()


def main():
    setup_logging()
    log = logging.getLogger(__name__)
    log.info(f"DIYA Tally Bridge v{VERSION} starting…")

    config = load_config()
    register_startup()

    poll_interval = int(config.get("poll_interval", DEFAULT_POLL_INTERVAL))
    log.info(f"Server  : {config['api_url']}")
    log.info(f"Tally   : {config.get('tally_url', 'http://localhost:9000')}")
    log.info(f"Polling : every {poll_interval}s")
    log.info("Bridge is running. Tally sync happens automatically when you use DIYA.")

    stop_event = threading.Event()

    poll_thread = threading.Thread(
        target=run_poll_loop, args=(config, log, stop_event), daemon=True
    )
    poll_thread.start()

    # Tray icon MUST run on the main thread on Windows
    run_tray(config, log, stop_event)

    log.info("DIYA Tally Bridge stopped.")


if __name__ == "__main__":
    main()
