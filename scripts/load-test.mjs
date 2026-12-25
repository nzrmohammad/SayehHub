#!/usr/bin/env node
/**
 * Zero-dependency concurrent HTTP load tester for SayehHub pre-launch checks.
 * Usage: node scripts/load-test.mjs http://localhost:3000/health 50 200
 */
const targetUrl = process.argv[2] ?? 'http://localhost:3000/health';
const concurrency = Math.max(1, Number(process.argv[3] ?? 25));
const totalRequests = Math.max(concurrency, Number(process.argv[4] ?? 200));

const latencies = [];
let completed = 0;
let failures = 0;
let nextIndex = 0;

async function worker() {
  for (;;) {
    const idx = nextIndex;
    if (idx >= totalRequests) return;
    nextIndex += 1;

    const start = performance.now();
    try {
      const res = await fetch(targetUrl);
      if (!res.ok) failures += 1;
      await res.arrayBuffer();
    } catch {
      failures += 1;
    } finally {
      latencies.push(performance.now() - start);
      completed += 1;
    }
  }
}

const startedAt = performance.now();
await Promise.all(Array.from({ length: concurrency }, () => worker()));
const elapsedMs = performance.now() - startedAt;

latencies.sort((a, b) => a - b);
const percentile = (p) => {
  const idx = Math.min(latencies.length - 1, Math.floor((p / 100) * latencies.length));
  return Math.round((latencies[idx] ?? 0) * 100) / 100;
};

console.log(
  JSON.stringify(
    {
      url: targetUrl,
      concurrency,
      completed,
      failures,
      rps: Math.round((completed / (elapsedMs / 1000)) * 10) / 10,
      p50Ms: percentile(50),
      p95Ms: percentile(95),
      p99Ms: percentile(99),
    },
    null,
    2,
  ),
);
