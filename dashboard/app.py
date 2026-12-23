from collections import deque
import os
from pathlib import Path
import subprocess

from flask import Flask, jsonify, request
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

LOG_FILE = Path(__file__).resolve().parent.parent / 'logs' / 'server_health.log'


def get_command_output(command):
    try:
        if os.name == 'nt':
            result = subprocess.check_output(
                ['wsl.exe', '-e', 'bash', '-lc', command],
                text=True,
            )
        else:
            result = subprocess.check_output(
                ['bash', '-lc', command],
                text=True,
            )
        return result.strip()
    except (OSError, subprocess.CalledProcessError):
        return "Unavailable"


@app.route('/api/health')
def health():

    memory = get_command_output("free | awk '/Mem:/ {print $3, $2}'")
    used, total = map(int, memory.split())

    ram_usage = round((used / total) * 100, 2)

    disk = get_command_output(
        "df -P / | awk 'NR==2 {print $5}'"
    )
    disk_usage = int(disk.replace("%", ""))

    cpu_load = get_command_output(
        "awk '{print $1}' /proc/loadavg"
    )

    cpu_cores = get_command_output("nproc")

    data = {
        "hostname": get_command_output("hostname"),
        "os": "Ubuntu",
        "kernel": get_command_output("uname -r"),
        "uptime": get_command_output("uptime -p"),
        "cpu_load": cpu_load,
        "cpu_cores": int(cpu_cores),
        "ram_usage": ram_usage,
        "disk_usage": disk_usage,
        "services": {
            "nginx": get_command_output(
                "systemctl is-active nginx"
            ),
            "ssh": get_command_output(
                "systemctl is-active ssh"
            ),
            "cron": get_command_output(
                "systemctl is-active cron"
            )
        }
    }

    return jsonify(data)


@app.route('/api/logs')
def logs():
    try:
        limit = int(request.args.get('limit', 40))
    except ValueError:
        return jsonify({'error': 'limit must be an integer'}), 400

    if not 1 <= limit <= 200:
        return jsonify({'error': 'limit must be between 1 and 200'}), 400

    if not LOG_FILE.is_file():
        return jsonify({'error': 'Monitoring log is not available'}), 404

    try:
        with LOG_FILE.open(encoding='utf-8', errors='replace') as log_file:
            lines = list(deque(log_file, maxlen=limit))
    except OSError as error:
        app.logger.exception('Unable to read monitoring log')
        return jsonify({'error': f'Unable to read monitoring log: {error}'}), 500

    return jsonify({
        'logs': [line.rstrip('\r\n') for line in lines],
        'count': len(lines),
    })


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)