'use strict';

const common = require('../common.js');
const dns = require('node:dns');

// IP literals bypass getaddrinfo. Use localhost to exercise the system
// resolver and issue identical lookups in batches to measure coalescing.
const bench = common.createBenchmark(main, {
  api: ['callback', 'promises'],
  all: ['true', 'false'],
  concurrency: [1, 128],
  n: [5e3],
});

async function main({ api, all, concurrency, n }) {
  const options = { all: all === 'true' };
  if (api === 'promises') {
    const { lookup } = dns.promises;
    const pending = new Array(concurrency);
    bench.start();
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < concurrency; j++) {
        pending[j] = lookup('localhost', options);
      }
      await (concurrency === 1 ? pending[0] : Promise.all(pending));
    }
    bench.end(n * concurrency);
    return;
  }

  let remaining = 1;
  let batches = 0;
  function next(err) {
    if (err) throw err;
    if (--remaining !== 0) return;
    if (batches++ === n) {
      bench.end(n * concurrency);
      return;
    }
    remaining = concurrency;
    for (let i = 0; i < concurrency; i++) {
      dns.lookup('localhost', options, next);
    }
  }

  bench.start();
  next();
}
