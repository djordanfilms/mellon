// Runs inside a page that the JS service serves over loopback HTTP. Tells the
// app whether OpenTubeX could run from there if file:// does not allow it.
async function run(): Promise<void> {
  const fetchOk = await fetch('data.json').then(r => r.ok, () => false)
  const workerOk = await new Promise<boolean>(resolve => {
    try {
      const worker = new Worker('worker.js')
      worker.onmessage = () => resolve(true)
      worker.onerror = () => resolve(false)
    } catch {
      resolve(false)
    }
  })
  parent.postMessage({ probeFrame: true, secure: isSecureContext, fetchOk, workerOk }, '*')
}
void run()

export {}
