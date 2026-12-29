# Linux Server Monitoring

A React dashboard backed by a small Flask API. The API reads metrics and service state from the Linux host where Flask runs, and serves the latest lines from `../logs/server_health.log`.

## Run locally on Windows with WSL

1. Install Node.js, Python, and WSL with an Ubuntu distribution. Install `nginx`, `openssh-server`, and `cron` in Ubuntu if you want those service checks to report a state.
2. In this directory, install dependencies and start the API:

   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   python app.py
   ```

3. In a second terminal, start the dashboard:

   ```powershell
   npm install
   npm run dev
   ```

Open the URL printed by Vite. Vite proxies `/api` to Flask on `127.0.0.1:5000`. On Linux, run the Flask commands with `python3 -m venv .venv` and `source .venv/bin/activate` instead.

Run the one-shot health report from the repository root with `bash scripts/server_health.sh`. It appends output to `logs/server_health.log`.

## Deploying the dashboard

The Vercel build hosts the static React dashboard; it does not run the Linux monitoring API. Deploy `app.py` on a Linux machine or service that can read the server metrics, then set `VITE_API_BASE_URL` in the Vercel project to that API's HTTPS origin (for example, `https://monitor-api.example.com`, without a trailing slash). Set `CORS_ORIGINS` on the API to the exact dashboard origin, such as `https://linux-server-monitoring.vercel.app`. Redeploy the dashboard after setting its variable.

Do not expose the API publicly without putting it behind an authentication or network access control layer. The API reports host details and log contents.

## API

- `GET /api/ready` — API process readiness.
- `GET /api/health` — hostname, OS, kernel, uptime, CPU load and cores, RAM, disk, and Nginx/SSH/Cron state. Unavailable metrics are returned as `null`; unavailable services are labelled `unavailable`.
- `GET /api/logs?limit=40` — latest log lines. `limit` accepts integers from 1 to 200.

For local development, `VITE_API_BASE_URL` can be left unset. Set `CORS_ORIGINS` to a comma-separated list of allowed browser origins when the API is accessed cross-origin. It defaults to `*` for local development.
