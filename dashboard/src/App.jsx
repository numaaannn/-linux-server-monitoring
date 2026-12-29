import { useEffect, useState } from 'react'
import './App.css'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

function App() {
  const [health, setHealth] = useState(null)
  const [error, setError] = useState(null)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [logs, setLogs] = useState([])
  const [logsError, setLogsError] = useState(null)

  useEffect(() => {
    const controller = new AbortController()

    const fetchHealth = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/health`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })

        if (!response.ok) {
          throw new Error(`Server returned ${response.status}`)
        }

        const data = await response.json()
        setHealth(data)
        setError(null)
        setLastUpdated(new Date())
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Unable to reach the server API',
          )
        }
      }
    }

    const fetchLogs = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/logs?limit=40`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        })

        if (!response.ok) {
          throw new Error(`Server returned ${response.status}`)
        }

        const data = await response.json()
        setLogs(data.logs)
        setLogsError(null)
      } catch (requestError) {
        if (requestError.name !== 'AbortError') {
          setLogsError(
            requestError instanceof Error
              ? requestError.message
              : 'Unable to load system logs',
          )
        }
      }
    }

    fetchHealth()
    fetchLogs()
    const refreshTimer = window.setInterval(() => {
      fetchHealth()
      fetchLogs()
    }, 5000)

    return () => {
      controller.abort()
      window.clearInterval(refreshTimer)
    }
  }, [])

  const services = [
    { name: 'Nginx', key: 'nginx' },
    { name: 'SSH', key: 'ssh' },
    { name: 'Cron', key: 'cron' },
  ]

  const formatMetric = (value, suffix = '') =>
    value === undefined || value === null ? '--' : `${value}${suffix}`

  const serviceStatus = (key) => health?.services?.[key] ?? 'checking'
  const isHealthy = !error && health !== null
  const healthLabel = error
    ? 'API unavailable'
    : health
      ? 'Live data'
      : 'Connecting...'

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">⌘</span>
          <h2>Server<span>Monitor</span></h2>
        </div>

        <nav>
          <p className="nav-heading">MAIN MENU</p>
          <a className="nav-link active" href="#overview">▦ Dashboard</a>
          <a className="nav-link" href="#system">◉ System Health</a>
          <a className="nav-link" href="#services">⚙ Services</a>
          <a className="nav-link" href="#logs">▤ System Logs</a>
        </nav>

        <div className="sidebar-footer">
          <div className={`status-dot ${isHealthy ? 'online' : ''}`}></div>
          <span>Linux Server</span>
          <small>{health?.os ?? 'Linux host'}</small>
        </div>
      </aside>

      <main className="main-content">

        <header className="topbar">
          <div>
            <h1>Dashboard</h1>
            <p>Monitor your Linux server performance</p>
          </div>

          <div className="topbar-right">
            <span className={`live-badge ${isHealthy ? 'online' : ''}`}>
              {healthLabel}
            </span>
            <span className="admin">Admin</span>
          </div>
        </header>

        <section id="overview" className="welcome-section">
          <div>
            <h2>Server Overview</h2>
            <p>Welcome to your Linux server monitoring panel.</p>
          </div>

          <div className={`health-badge ${isHealthy ? 'healthy' : 'unavailable'}`}>
            <span className="status-dot"></span>
            {healthLabel}
          </div>
        </section>

        {error && (
          <div className="api-error" role="alert">
            <strong>Unable to load live metrics.</strong>
            <span>{error}. Verify that Flask is running on port 5000.</span>
          </div>
        )}

        <section id="system" className="metrics-grid">
          <div className="metric-card">
            <div className="metric-top">
              <span>CPU LOAD</span>
              <span className="metric-icon">⌁</span>
            </div>
            <h2>{formatMetric(health?.cpu_load)}</h2>
            <p>Load average (1 min)</p>
            <div className="metric-footer">
              {lastUpdated
                ? `Updated ${lastUpdated.toLocaleTimeString()}`
                : 'Waiting for server API'}
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-top">
              <span>MEMORY USAGE</span>
              <span className="metric-icon">▤</span>
            </div>
            <h2>{formatMetric(health?.ram_usage, '%')}</h2>
            <p>RAM utilization</p>
            <div className="progress-bar">
              <div
                style={{ width: `${Math.min(health?.ram_usage ?? 0, 100)}%` }}
              ></div>
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-top">
              <span>DISK USAGE</span>
              <span className="metric-icon">▣</span>
            </div>
            <h2>{formatMetric(health?.disk_usage, '%')}</h2>
            <p>Root filesystem</p>
            <div className="progress-bar">
              <div
                style={{ width: `${Math.min(health?.disk_usage ?? 0, 100)}%` }}
              ></div>
            </div>
          </div>

          <div className="metric-card">
            <div className="metric-top">
              <span>CPU CORES</span>
              <span className="metric-icon">◈</span>
            </div>
            <h2>{formatMetric(health?.cpu_cores)}</h2>
            <p>Available CPU cores</p>
            <div className="metric-footer">Detected by Linux</div>
          </div>
        </section>

        <section className="content-grid">
          <div id="services" className="panel">
            <div className="panel-header">
              <div>
                <h3>Service Monitoring</h3>
                <p>Linux background services</p>
              </div>
              <span className="panel-icon">⚙</span>
            </div>

            {services.map((service) => (
              <div className="service-row" key={service.name}>
                <div>
                  <span
                    className={`service-dot ${
                      serviceStatus(service.key) === 'active' ? 'online' : ''
                    }`}
                  ></span>
                  <strong>{service.name}</strong>
                </div>
                <span
                  className={`service-status ${serviceStatus(service.key) === 'active' ? 'running' : ''}`}
                >
                  {serviceStatus(service.key)}
                </span>
              </div>
            ))}
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <h3>System Information</h3>
                <p>Server details</p>
              </div>
              <span className="panel-icon">▤</span>
            </div>

            <div className="info-row">
              <span>Operating System</span>
              <strong>{formatMetric(health?.os)}</strong>
            </div>
            <div className="info-row">
              <span>Hostname</span>
              <strong>{formatMetric(health?.hostname)}</strong>
            </div>
            <div className="info-row">
              <span>Kernel Version</span>
              <strong>{formatMetric(health?.kernel)}</strong>
            </div>
            <div className="info-row">
              <span>Server Uptime</span>
              <strong>{formatMetric(health?.uptime)}</strong>
            </div>
          </div>
        </section>

        <section id="logs" className="panel logs-panel">
          <div className="panel-header">
            <div>
              <h3>Recent System Logs</h3>
              <p>Latest server activity</p>
            </div>
            <span className="logs-label">SYSTEM LOGS</span>
          </div>

          {logsError ? (
            <div className="logs-message error" role="alert">
              Unable to load system logs: {logsError}
            </div>
          ) : logs.length === 0 ? (
            <div className="logs-message">
              <span>▤</span>
              <p>No monitoring log entries are available yet.</p>
            </div>
          ) : (
            <div className="log-output" aria-live="polite">
              {logs.map((line, index) => (
                <div className="log-line" key={`${index}-${line}`}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <code>{line || ' '}</code>
                </div>
              ))}
            </div>
          )}
        </section>

        <footer>
          Linux Server Monitoring & Administration
          <span>Built with React + Linux</span>
        </footer>

      </main>
    </div>
  )
}

export default App
