from collections import deque
import os
from pathlib import Path
import subprocess

from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)

origins = [origin.strip() for origin in os.getenv("CORS_ORIGINS", "*").split(",") if origin.strip()]
CORS(app, resources={r"/api/*": {"origins": origins}})

LOG_FILE = Path(__file__).resolve().parent.parent / "logs" / "server_health.log"
COMMAND_TIMEOUT = 4


def get_command_output(command):
    """Run a fixed, read-only Linux command and return None when unavailable."""
    if os.name == "nt":
        argv = ["wsl.exe", "-e", "bash", "-lc", command]
    else:
        argv = ["bash", "-lc", command]

    try:
        result = subprocess.run(
            argv,
            # Some useful status commands (for example, `systemctl is-active`)
            # return a nonzero code when the service is inactive, while still
            # writing the state to stdout.
            check=False,
            capture_output=True,
            text=True,
            timeout=COMMAND_TIMEOUT,
        )
        value = result.stdout.strip()
        return value or None
    except (OSError, subprocess.SubprocessError):
        app.logger.debug("Linux command unavailable: %s", command)
        return None


def number_or_none(value, cast=float):
    try:
        return cast(value) if value is not None else None
    except (TypeError, ValueError):
        return None


@app.get("/api/health")
def health():
    memory = get_command_output("free | awk '/Mem:/ {print $3, $2}'")
    ram_usage = None
    if memory:
        fields = memory.split()
        if len(fields) == 2:
            used, total = (number_or_none(field, int) for field in fields)
            if used is not None and total:
                ram_usage = round(used / total * 100, 2)

    disk = get_command_output("df -P / | awk 'NR==2 {print $5}'")
    disk_usage = number_or_none(disk.rstrip("%") if disk else None, int)
    cpu_load = number_or_none(get_command_output("awk '{print $1}' /proc/loadavg"))
    cpu_cores = number_or_none(get_command_output("nproc"), int)
    os_name = get_command_output(". /etc/os-release 2>/dev/null; printf '%s' \"${PRETTY_NAME:-Linux}\"")

    data = {
        "hostname": get_command_output("hostname"),
        "os": os_name or "Linux",
        "kernel": get_command_output("uname -r"),
        "uptime": get_command_output("uptime -p"),
        "cpu_load": cpu_load,
        "cpu_cores": cpu_cores,
        "ram_usage": ram_usage,
        "disk_usage": disk_usage,
        "services": {
            service: get_command_output(f"systemctl is-active {service}") or "unavailable"
            for service in ("nginx", "ssh", "cron")
        },
    }
    return jsonify(data)


@app.get("/api/logs")
def logs():
    try:
        limit = int(request.args.get("limit", 40))
    except ValueError:
        return jsonify({"error": "limit must be an integer"}), 400

    if not 1 <= limit <= 200:
        return jsonify({"error": "limit must be between 1 and 200"}), 400
    if not LOG_FILE.is_file():
        return jsonify({"logs": [], "count": 0})

    try:
        with LOG_FILE.open(encoding="utf-8", errors="replace") as log_file:
            lines = list(deque(log_file, maxlen=limit))
    except OSError:
        app.logger.exception("Unable to read monitoring log")
        return jsonify({"error": "Unable to read monitoring log"}), 500

    result = [line.rstrip("\r\n") for line in lines]
    return jsonify({"logs": result, "count": len(result)})


@app.get("/api/ready")
def ready():
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.getenv("PORT", "5000")), debug=False)
