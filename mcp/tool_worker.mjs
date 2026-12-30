// Worker-thread entry: runs one tool call off the server thread so timeouts can terminate it.
import { parentPort, workerData } from "node:worker_threads";
import { runToolDirect } from "./tools.mjs";

try {
  const result = await runToolDirect(workerData.name, workerData.args, { outDir: workerData.outDir, project: workerData.project, counter: workerData.counter || 1 });
  parentPort.postMessage({ ok: true, result });
} catch (err) {
  parentPort.postMessage({ ok: false, message: err?.message || String(err) });
}
