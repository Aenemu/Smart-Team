import { createControlDaemon } from './openteam-daemon.mjs'

process.stdin.on('end', () => process.exit(0))
process.stdin.resume()
try {
  const daemon = await createControlDaemon({port:19305, logToConsole:false})
  let last
  function report() {
    const state = daemon.status().extensionConnected ? 'ready' : 'waiting'
    if (state !== last) console.log(state)
    last = state
  }
  report()
  setInterval(report, 1500).unref()
  process.stdin.unref()
} catch (error) {
  process.exit(error.code === 'EADDRINUSE' ? 23 : 1)
}
