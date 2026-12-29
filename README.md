# Linux Server Monitoring

React + Flask dashboard for live Linux host metrics, service status, and recent health-check logs.

See [dashboard/README.md](dashboard/README.md) for local setup, API details, and Vercel deployment configuration.

The monitoring log is machine-specific and is ignored by Git. Run `bash scripts/server_health.sh` on the Linux host to create or append to it.
