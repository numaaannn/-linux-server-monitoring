#!/bin/bash

# ==========================================
#       LINUX SERVER HEALTH MONITOR
# ==========================================

# Create log directory
PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
LOG_DIR="$PROJECT_DIR/logs"

mkdir -p "$LOG_DIR"

LOG_FILE="$LOG_DIR/server_health.log"

# Save output in log file and terminal
exec > >(tee -a "$LOG_FILE") 2>&1

WARNINGS=0

echo ""
echo "=========================================="
echo "       LINUX SERVER HEALTH MONITOR"
echo "=========================================="

echo "Date: $(date)"
echo "Hostname: $(hostname)"

# 1. SYSTEM INFORMATION

echo ""
echo "===== SYSTEM INFORMATION ====="

hostnamectl 2>/dev/null || hostname

echo "Kernel: $(uname -r)"
grep PRETTY_NAME /etc/os-release

# 2. SYSTEM UPTIME

echo ""
echo "===== SYSTEM UPTIME ====="

uptime

# 3. MEMORY MONITORING

echo ""
echo "===== MEMORY USAGE ====="

free -h

used=$(free | awk '/Mem:/ {print $3}')
total=$(free | awk '/Mem:/ {print $2}')

ram_usage=$((used * 100 / total))

echo "RAM Usage: ${ram_usage}%"

if [ "$ram_usage" -gt 80 ]; then
    echo "WARNING: High RAM Usage!"
    ((WARNINGS++))
else
    echo "HEALTHY: RAM Usage is Normal."
fi

# 4. DISK MONITORING

echo ""
echo "===== DISK USAGE ====="

df -h /

disk_usage=$(df -P / | awk 'NR==2 {gsub("%","",$5); print $5}')

echo "Disk Usage: ${disk_usage}%"

if [ "$disk_usage" -gt 80 ]; then
    echo "WARNING: High Disk Usage!"
    ((WARNINGS++))
else
    echo "HEALTHY: Disk Usage is Normal."
fi

# 5. CPU MONITORING

echo ""
echo "===== CPU INFORMATION ====="

cpu_cores=$(nproc)
cpu_load=$(awk '{print $1}' /proc/loadavg)

echo "CPU Cores: $cpu_cores"
echo "CPU Load: $cpu_load"

if awk -v cpu="$cpu_load" -v cores="$cpu_cores" 'BEGIN {exit !(cpu > cores)}'; then
    echo "WARNING: High CPU Load!"
    ((WARNINGS++))
else
    echo "HEALTHY: CPU Load is Normal."
fi

# 6. TOP PROCESSES

echo ""
echo "===== TOP 5 CPU PROCESSES ====="

ps aux --sort=-%cpu | head -n 6

# 7. SERVICE MONITORING

echo ""
echo "===== SERVICE STATUS ====="

check_service() {
    service="$1"

    if systemctl is-active --quiet "$service"; then
        echo "$service: RUNNING"
    else
        echo "$service: NOT RUNNING"
        ((WARNINGS++))
    fi
}

check_service nginx
check_service ssh
check_service cron

# 8. FAILED SYSTEM SERVICES

echo ""
echo "===== FAILED SYSTEM SERVICES ====="

systemctl --failed --no-pager

# 9. SYSTEM ERROR LOGS

echo ""
echo "===== RECENT SYSTEM ERROR LOGS ====="

journalctl -p err -n 10 --no-pager 2>/dev/null

# 10. NETWORK INFORMATION

echo ""
echo "===== NETWORK INFORMATION ====="

hostname -I
ip -br addr

# 11. DISK DIRECTORY DETAILS

echo ""
echo "===== DIRECTORY DISK USAGE ====="

du -sh /var/log /var/cache /var/tmp 2>/dev/null

# 12. FINAL HEALTH REPORT

echo ""
echo "=========================================="
echo "             FINAL REPORT"
echo "=========================================="

if [ "$WARNINGS" -gt 0 ]; then
    echo "STATUS: ATTENTION REQUIRED"
    echo "Total Warnings: $WARNINGS"
else
    echo "STATUS: HEALTHY"
    echo "No threshold or service warnings detected."
fi

echo ""
echo "Report saved at:"
echo "$LOG_FILE"

echo ""
echo "=========================================="
echo "         HEALTH CHECK COMPLETE"
echo "=========================================="
