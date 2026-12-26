import {EventEmitter} from 'node:events';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import type {RequestListener, Server} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {setTimeout as delay} from 'node:timers/promises';
import {gzipSync} from 'node:zlib';

import {create} from '@mapbox/mvt-fixtures';
import {afterEach, assert, beforeEach, describe, expect, it, onTestFinished, vi} from 'vitest';

const transportMocks = vi.hoisted(() => ({
  lookup: vi.fn(),
  httpRequest: vi.fn(),
  httpsRequest: vi.fn(),
}));

vi.mock('node:dns/promises', () => ({lookup: transportMocks.lookup}));
vi.mock('node:http', () => ({request: transportMocks.httpRequest}));
vi.mock('node:https', () => ({request: transportMocks.httpsRequest}));

import {
  sampleTiles,
  tileCandidates,
  type SamplerOptions,
  type SamplingResult,
  type TileFetcher,
} from '#src/sampling';
import {stableJson} from '#src/stable-json';

function options(overrides: Partial<SamplerOptions> = {}): SamplerOptions {
  const defaults: SamplerOptions = {
    template: 'https://tiles.example/{z}/{x}/{y}.pbf',
    bounds: [-180, -85, 180, 85],
    zooms: [4, 5],
    concurrency: 4,
    maxRequests: 40,
    maxNonEmpty: 30,
    stableStop: 8,
    timeoutMs: 10_000,
    retries: 2,
    maxResponseBytes: 5 * 1024 * 1024,
    maxTotalBytes: 50 * 1024 * 1024,
    allowPrivateNetwork: false,
  };
  return Object.assign(defaults, overrides);
}

function pointTile(layerName = 'places'): Uint8Array {
  return create({
    layers: [
      {
        version: 2,
        name: layerName,
        keys: ['name'],
        values: [{string_value: 'Harbor'}],
        extent: 4096,
        features: [{id: 1, tags: [0, 0], type: 1, geometry: [9, 50, 34]}],
      },
    ],
  }).buffer;
}

function unsafeIntegerTile(): Uint8Array {
  return create({
    layers: [
      {
        version: 2,
        name: 'unsafe',
        keys: ['value'],
        values: [{uint_value: Number.MAX_SAFE_INTEGER + 1}],
        extent: 4096,
        features: [{tags: [0, 0], type: 1, geometry: [9, 50, 34]}],
      },
    ],
  }).buffer;
}

class FakeStream extends Readable {
  public statusCode = 0;
  public headers: Record<string, string> = {};
}

class FakeRequest extends EventEmitter {
  public declare end: () => void;
  public declare destroy: (error?: Error) => void;
}

interface FakeResponse {
  stream: FakeStream;
  destroySpy: ReturnType<typeof vi.fn>;
}

function fakeResponse(
  statusCode: number,
  headers: Record<string, string> = {},
  body: Uint8Array = new Uint8Array(),
): FakeResponse {
  let sent = false;
  const stream = new FakeStream({
    read(): void {
      if (sent) return;
      sent = true;
      if (body.byteLength > 0) this.push(body);
      this.push(null);
    },
  });
  stream.statusCode = statusCode;
  stream.headers = headers;
  const originalDestroy = stream.destroy.bind(stream);
  const destroySpy = vi.fn((error?: Error) => originalDestroy(error));
  stream.destroy = destroySpy as typeof stream.destroy;
  return {stream, destroySpy};
}

function installHttpResponses(responses: FakeResponse[], lookupAll = false): {
  pinnedAddresses: string[];
  requestedHosts: string[];
  servernames: Array<string | undefined>;
  agents: unknown[];
} {
  const queue = [...responses];
  const pinnedAddresses: string[] = [];
  const requestedHosts: string[] = [];
  const servernames: Array<string | undefined> = [];
  const agents: unknown[] = [];
  const request = vi.fn(
    (
      input: URL,
      requestOptions: Record<string, unknown>,
      callback: (response: FakeResponse['stream']) => void,
    ) => {
      const response = queue.shift();
      if (!response) throw new Error('Unexpected outbound request.');
      requestedHosts.push(input.hostname);
      const {servername} = requestOptions;
      if (typeof servername === 'string' || typeof servername === 'undefined') {
        servernames.push(servername);
      } else {
        throw new TypeError('Expected a string servername when specified.');
      }
      agents.push(requestOptions.agent);
      const requestEmitter = new FakeRequest();
      requestEmitter.destroy = (error?: Error): void => {
        if (error) requestEmitter.emit('error', error);
      };
      requestEmitter.end = (): void => {
        const pinnedLookup = requestOptions.lookup as
          | ((
              hostname: string,
              options: Record<string, unknown>,
              callback: (
                error: Error | null,
                address: string | Array<{address: string; family: number}>,
                family?: number,
              ) => void,
            ) => void)
          | undefined;
        if (!pinnedLookup) {
          queueMicrotask(() => callback(response.stream));
          return;
        }
        pinnedLookup(input.hostname, {all: lookupAll}, (error, address) => {
          if (error) {
            requestEmitter.emit('error', error);
            return;
          }
          if (lookupAll) {
            if (!Array.isArray(address) || address.length !== 1 || !address[0]) {
              requestEmitter.emit('error', new TypeError('ERR_INVALID_IP_ADDRESS'));
              return;
            }
            pinnedAddresses.push(address[0].address);
          } else {
            if (typeof address !== 'string') {
              requestEmitter.emit('error', new TypeError('ERR_INVALID_IP_ADDRESS'));
              return;
            }
            pinnedAddresses.push(address);
          }
          callback(response.stream);
        });
      };
      return requestEmitter;
    },
  );
  transportMocks.httpRequest.mockImplementation(request);
  transportMocks.httpsRequest.mockImplementation(request);
  return {pinnedAddresses, requestedHosts, servernames, agents};
}

beforeEach(() => {
  transportMocks.lookup.mockReset();
  transportMocks.httpRequest.mockReset();
  transportMocks.httpsRequest.mockReset();
  transportMocks.lookup.mockResolvedValue([{address: '93.184.216.34', family: 4}]);
  vi.stubGlobal(
    'fetch',
    vi.fn().mockRejectedValue(new Error('Global fetch must not perform the verified connection.')),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function withHttpServer(
  listener: RequestListener,
  run: (port: number, server: Server) => Promise<void>,
  dnsLookup?: () => Promise<Array<{address: string; family: number}>>,
): Promise<void> {
  return vi.importActual<typeof import('node:http')>('node:http').then(({createServer}) => {
    const server = createServer(listener);
    onTestFinished(() => {
      return new Promise<void>((resolveClose) => {
        server.close(() => {
          vi.doUnmock('node:dns/promises');
          vi.resetModules();
          resolveClose();
        });
        server.closeAllConnections();
      });
    });

    return new Promise<void>((resolveListen, rejectListen) => {
      server.once('error', rejectListen);
      server.listen(0, '127.0.0.1', resolveListen);
    }).then(() => {
      const address = server.address();
      if (!address || typeof address === 'string') throw new Error('Expected an HTTP port.');
      vi.resetModules();
      if (dnsLookup) vi.doMock('node:dns/promises', () => ({lookup: dnsLookup}));
      else vi.doUnmock('node:dns/promises');
      vi.doUnmock('node:http');
      vi.doUnmock('node:https');
      return run(address.port, server);
    });
  });
}

describe('tileCandidates', () => {
  it('sorts zooms and coordinates while removing duplicate center, corner, and quarter tiles', () => {
    expect(tileCandidates([-180, -85, 180, 85], [1, 0, 1])).toEqual([
      {z: 0, x: 0, y: 0},
      {z: 1, x: 0, y: 0},
      {z: 1, x: 0, y: 1},
      {z: 1, x: 1, y: 0},
      {z: 1, x: 1, y: 1},
    ]);
  });

  it('keeps center, four corners, and four quarter points distinct at high zoom', () => {
    expect(tileCandidates([-10, 40, 10, 50], [14])).toEqual([
      {z: 14, x: 7736, y: 5556},
      {z: 14, x: 7736, y: 6202},
      {z: 14, x: 7964, y: 5729},
      {z: 14, x: 7964, y: 6051},
      {z: 14, x: 8192, y: 5893},
      {z: 14, x: 8419, y: 5729},
      {z: 14, x: 8419, y: 6051},
      {z: 14, x: 8647, y: 5556},
      {z: 14, x: 8647, y: 6202},
    ]);
  });
});

describe('sampleTiles', () => {
  it.each([1, 4])('samples both zooms before stability at concurrency %i', (concurrency) => {
    return sampleTiles(
      options({zooms: [12, 4, 12], concurrency, maxRequests: 24}),
      ({z}) => Promise.resolve(pointTile(z === 4 ? 'land' : 'poi')),
    ).then((result) => {
      expect(result.summary.coordinates.slice(0, 2).map(({z}) => z)).toEqual([4, 12]);
      expect(result.summary).toMatchObject({requested: 10, decoded: 10, stopReason: 'structure-stable'});
      expect(result.observations.flatMap(({observation}) => Object.keys(observation.layers)))
        .toContain('poi');
      return expect(result.unresolved).toEqual([]);
    });
  });

  it('reports zooms skipped under a tight request budget', () => {
    return sampleTiles(
      options({zooms: [4, 8, 12], maxRequests: 2}),
      () => Promise.resolve(pointTile()),
    ).then((result) => {
      expect(result.summary.coordinates.map(({z}) => z)).toEqual([4, 8]);
      return expect(result.unresolved).toContainEqual(expect.objectContaining({
        code: 'zoom-unobserved', location: '#/tiles/12',
      }));
    });
  });

  it('keeps sampling when a zoom fails and identifies its coverage gap', () => {
    return sampleTiles(
      options({zooms: [4, 12], retries: 0, stableStop: 1}),
      ({z}) => {
        if (z === 12) return Promise.reject(new Error('unavailable'));
        return Promise.resolve(pointTile());
      },
    ).then((result) => {
      expect(result.summary).toMatchObject({
        requested: 18, decoded: 9, failed: 9, stopReason: 'candidates-exhausted',
      });
      return expect(result.unresolved).toContainEqual(expect.objectContaining({
        code: 'zoom-unobserved', location: '#/tiles/12',
      }));
    });
  });

  it('respects the non-empty limit even before zoom coverage is complete', () => {
    return sampleTiles(options({maxNonEmpty: 1}), () => Promise.resolve(pointTile())).then((result) => {
      expect(result.summary).toMatchObject({requested: 1, decoded: 1, stopReason: 'non-empty-limit'});
      return expect(result.unresolved).toContainEqual(expect.objectContaining({
        code: 'zoom-unobserved', location: '#/tiles/5',
      }));
    });
  });

  it('waits for feature evidence after an empty tile at another zoom', () => {
    let high = 0;
    return sampleTiles(
      options({zooms: [4, 12], concurrency: 1, stableStop: 1}),
      ({z}) => {
        if (z === 12) high += 1;
        return Promise.resolve(z === 12 && high === 1 ? new Uint8Array() : pointTile());
      },
    ).then((result) => {
      expect(high).toBe(2);
      expect(result.summary).toMatchObject({requested: 4, decoded: 4, empty: 1});
      return expect(result.unresolved).toEqual([]);
    });
  });

  it('never exceeds the configured fetch concurrency', () => {
    let active = 0;
    let peak = 0;
    const fetcher: TileFetcher = () => {
      active += 1;
      peak = Math.max(peak, active);
      return delay(2, new Uint8Array()).finally(() => {
        active -= 1;
      });
    };

    return sampleTiles(options({maxRequests: 12, retries: 0}), fetcher).then((result) => {
      expect(peak).toBe(4);
      expect(result.summary.requested).toBe(12);
      return expect(result.summary.stopReason).toBe('budget-exhausted');
    });
  });

  it('performs only the initial attempt plus two configured retries', () => {
    let attempts = 0;
    const fetcher: TileFetcher = () => {
      attempts += 1;
      return Promise.reject(new Error('temporary failure'));
    };

    return sampleTiles(
      options({bounds: [0, 0, 0, 0], zooms: [0], maxRequests: 20}),
      fetcher,
    ).then((result) => {
      expect(attempts).toBe(3);
      expect(result.summary).toMatchObject({requested: 3, failed: 1});
      expect(result.unresolved.map((item) => item.code)).toEqual(['tile-fetch-failed']);
      return expect(result.summary.stopReason).toBe('candidates-exhausted');
    });
  });

  it('counts retry attempts against maxRequests and never retries forever', () => {
    let attempts = 0;
    const fetcher: TileFetcher = () => {
      attempts += 1;
      return Promise.reject(new Error('still unavailable'));
    };

    return sampleTiles(options({maxRequests: 5, retries: 20}), fetcher).then((result) => {
      expect(attempts).toBe(5);
      expect(result.summary.requested).toBe(5);
      return expect(result.summary.stopReason).toBe('budget-exhausted');
    });
  });

  it('reports candidates exhausted when the final successful candidate exactly meets the budget', () => {
    return sampleTiles(
      options({
        bounds: [0, 0, 0, 0],
        zooms: [0],
        maxRequests: 1,
        retries: 2,
      }),
      () => Promise.resolve(pointTile()),
    ).then((result) => {
      expect(result.summary.requested).toBe(1);
      expect(result.summary.stopReason).toBe('candidates-exhausted');
      return expect(result.unresolved.map((item) => item.code)).not.toContain(
        'sampling-budget-exhausted',
      );
    });
  });

  it('stops after eight consecutive non-empty observations add no structure', () => {
    const tile = pointTile();
    const fetcher: TileFetcher = () => Promise.resolve(tile);

    return sampleTiles(options({concurrency: 1, retries: 0}), fetcher).then((result) => {
      expect(result.observations).toHaveLength(9);
      expect(result.summary).toMatchObject({requested: 9, decoded: 9, empty: 0, failed: 0});
      return expect(result.summary.stopReason).toBe('structure-stable');
    });
  });

  it('samples explicit local file templates without network access', () => {
    const directory = mkdtempSync(join(tmpdir(), 'cartography-sampling-'));
    onTestFinished(() => rmSync(directory, {recursive: true}));
    writeFileSync(join(directory, '0-0-0.pbf'), pointTile('local'));

    return sampleTiles(
      options({
        template: join(directory, '{z}-{x}-{y}.pbf'),
        bounds: [0, 0, 0, 0],
        zooms: [0],
        retries: 0,
      }),
    ).then((result) => {
      expect(result.summary).toMatchObject({requested: 1, decoded: 1, failed: 0});
      return expect(result.observations[0]).toMatchObject({
        observation: {layers: {local: {featureCount: 1}}},
      });
    });
  });

  it('returns unsupported protocols as unresolved without retaining URL credentials', () => {
    return sampleTiles(
      options({
        template:
          'ftp://user:password@tiles.example/{z}/{x}/{y}.pbf?token=top-secret#private',
      }),
    ).then((result) => {
      const serialized = JSON.stringify(result);

      expect(result.summary.requested).toBe(0);
      expect(result.unresolved.map((item) => item.code)).toEqual([
        'tile-template-not-inspectable',
      ]);
      expect(serialized).not.toContain('user');
      expect(serialized).not.toContain('password');
      expect(serialized).not.toContain('token');
      expect(serialized).not.toContain('top-secret');
      return expect(serialized).not.toContain('private');
    });
  });

  it('blocks loopback HTTP targets by default before issuing a fetch', () => {
    return sampleTiles(
      options({
        template: 'http://127.0.0.1/{z}/{x}/{y}.pbf',
        bounds: [0, 0, 0, 0],
        zooms: [0],
        retries: 0,
      }),
    ).then((result) => {
      expect(result.summary).toMatchObject({requested: 0, decoded: 0, failed: 1});
      return expect(result.unresolved.map((item) => item.code)).toEqual([
        'tile-private-network-blocked',
      ]);
    });
  });

  it.each(['[::1]', '[fc00::1]', '[fe80::1]'])(
    'blocks loopback, private, and link-local IPv6 target %s',
    (host) => {
      return sampleTiles(
        options({
          template: `http://${host}/{z}/{x}/{y}.pbf`,
          bounds: [0, 0, 0, 0],
          zooms: [0],
          retries: 0,
        }),
      ).then((result) => {
        return expect(result.unresolved.map((item) => item.code)).toEqual([
          'tile-private-network-blocked',
        ]);
      });
    },
  );

  it('connects through the exact address returned by policy-checked DNS', () => {
    const response = fakeResponse(
      200,
      {'content-length': String(pointTile().byteLength)},
      pointTile(),
    );
    const transport = installHttpResponses([response]);

    return sampleTiles(
      options({
        bounds: [0, 0, 0, 0],
        zooms: [0],
        retries: 0,
      }),
    ).then((result) => {
      expect(transportMocks.lookup).toHaveBeenCalledTimes(1);
      expect(transport.pinnedAddresses).toEqual(['93.184.216.34']);
      expect(transport.requestedHosts).toEqual(['tiles.example']);
      expect(transport.servernames).toEqual(['tiles.example']);
      expect(transport.agents).toEqual([false]);
      return expect(result.summary).toMatchObject({requested: 1, decoded: 1, failed: 0});
    });
  });

  it('returns a pinned address array when Node requests lookup all mode', () => {
    const tile = pointTile();
    const transport = installHttpResponses(
      [fakeResponse(200, {'content-length': String(tile.byteLength)}, tile)],
      true,
    );

    return sampleTiles(
      options({bounds: [0, 0, 0, 0], zooms: [0], retries: 0}),
    ).then((result) => {
      expect(transport.pinnedAddresses).toEqual(['93.184.216.34']);
      return expect(result.summary).toMatchObject({requested: 1, decoded: 1, failed: 0});
    });
  });

  it('uses a fresh pinned connection for every same-host request in a real redirect chain', () => {
    const tile = pointTile('real');
    const dnsLookup = vi.fn().mockResolvedValue([{address: '127.0.0.1', family: 4}]);
    let connections = 0;
    return withHttpServer((request, response) => {
      if (request.url === '/start') {
        response.writeHead(302, {location: '/tile'});
        response.end();
        return;
      }
      response.writeHead(200, {'content-length': String(tile.byteLength)});
      response.end(tile);
    }, (port, server) => {
      server.on('connection', () => {
        connections += 1;
      });
      return import('#src/sampling').then((realSampling) => realSampling.sampleTiles(
        options({
          template: `http://pinned.invalid:${port}/start`,
          bounds: [0, 0, 0, 0],
          zooms: [0],
          maxRequests: 2,
          retries: 0,
          allowPrivateNetwork: true,
        }),
      )).then((result) => {
        expect(result.summary).toMatchObject({requested: 2, decoded: 1, failed: 0});
        expect(dnsLookup).toHaveBeenCalledTimes(2);
        return expect(connections).toBe(2);
      });
    }, dnsLookup);
  });

  it('arbitrates real HTTP total bytes by candidate order regardless of response delays', () => {
    const firstTile = pointTile('alpha');
    const secondTile = pointTile('bravo');
    expect(firstTile.byteLength).toBe(secondTile.byteLength);
    let firstIsSlow = true;
    return withHttpServer((request, response) => {
      const first = (request.url ?? '').endsWith('/1/0/0.pbf');
      const body = first ? firstTile : secondTile;
      setTimeout(() => {
        response.writeHead(200, {'content-length': String(body.byteLength)});
        response.end(body);
      }, first === firstIsSlow ? 30 : 0);
    }, (port) => {
      const run = (): Promise<SamplingResult> => import('#src/sampling').then((realSampling) =>
        realSampling.sampleTiles(options({
          template: `http://127.0.0.1:${port}/{z}/{x}/{y}.pbf`,
          bounds: [-180, -85, 180, 85],
          zooms: [1],
          concurrency: 2,
          maxRequests: 2,
          retries: 0,
          maxResponseBytes: firstTile.byteLength,
          maxTotalBytes: firstTile.byteLength,
          allowPrivateNetwork: true,
        })),
      );

      return run().then((first) => {
        firstIsSlow = false;
        return run().then((second) => {
          expect(stableJson(first)).toBe(stableJson(second));
          expect(first.observations.map(({coordinate}) => coordinate)).toEqual([
            {z: 1, x: 0, y: 0},
          ]);
          const [observation] = first.observations;
          assert.isDefined(observation);
          expect(Object.keys(observation.observation.layers)).toEqual(['alpha']);
          expect(first.summary.bytes).toBe(firstTile.byteLength + secondTile.byteLength);
          return expect(first.unresolved.map((item) => item.code)).toContain('tile-total-bytes-exceeded');
        });
      });
    });
  });

  it.each([
    ['invalid length', fakeResponse(200, {'content-length': 'invalid'}, pointTile())],
    ['oversized length', fakeResponse(200, {'content-length': '999'}, pointTile())],
    ['non-OK status', fakeResponse(400, {}, pointTile())],
  ] as const)('cancels the body before rejecting %s', (_reason, response) => {
    transportMocks.httpRequest.mockClear();
    installHttpResponses([response]);
    return sampleTiles(
      options({
        bounds: [0, 0, 0, 0],
        zooms: [0],
        retries: 0,
        maxResponseBytes: 100,
        allowPrivateNetwork: true,
      }),
    ).then(() => {
      return expect(response.destroySpy).toHaveBeenCalledTimes(1);
    });
  });

  it('permits at most three manual redirects', () => {
    const responses = Array.from({length: 4}, () => fakeResponse(302, {location: '/next'}));
    installHttpResponses(responses);
    return sampleTiles(
      options({
        template: 'http://127.0.0.1/{z}/{x}/{y}.pbf',
        bounds: [0, 0, 0, 0],
        zooms: [0],
        retries: 0,
        allowPrivateNetwork: true,
      }),
    ).then((result) => {
      expect(transportMocks.httpRequest).toHaveBeenCalledTimes(4);
      expect(responses.every((response) => response.destroySpy.mock.calls.length === 1)).toBe(true);
      return expect(result.unresolved.map((item) => item.code)).toEqual(['tile-redirect-limit']);
    });
  });

  it('revalidates the protocol of every manual redirect target', () => {
    const response = fakeResponse(302, {location: 'file:///private/tile.pbf'});
    installHttpResponses([response]);
    return sampleTiles(
      options({
        template: 'http://127.0.0.1/{z}/{x}/{y}.pbf',
        bounds: [0, 0, 0, 0],
        zooms: [0],
        retries: 0,
        allowPrivateNetwork: true,
      }),
    ).then((result) => {
      expect(transportMocks.httpRequest).toHaveBeenCalledTimes(1);
      expect(response.destroySpy).toHaveBeenCalledTimes(1);
      return expect(result.unresolved.map((item) => item.code)).toEqual([
        'tile-template-not-inspectable',
      ]);
    });
  });

  it('shares the 40-request budget across candidate attempts and redirect hops', () => {
    const responses = Array.from({length: 40}, () =>
      fakeResponse(302, {location: '/next'}),
    );
    installHttpResponses(responses);

    return sampleTiles(
      options({
        template: 'http://tiles.example/{z}/{x}/{y}.pbf',
        maxRequests: 40,
        retries: 0,
        allowPrivateNetwork: true,
      }),
    ).then((result) => {
      expect(transportMocks.httpRequest).toHaveBeenCalledTimes(40);
      expect(result.summary.requested).toBe(40);
      return expect(result.summary.stopReason).toBe('budget-exhausted');
    });
  });

  it('enforces response and total-byte caps for injected fetchers', () => {
    const oversized = sampleTiles(
      options({
        bounds: [0, 0, 0, 0],
        zooms: [0],
        retries: 20,
        maxResponseBytes: 2,
      }),
      () => Promise.resolve(new Uint8Array(3)),
    );
    const totalLimited = sampleTiles(
      options({maxRequests: 10, retries: 0, maxResponseBytes: 10, maxTotalBytes: 4}),
      () => Promise.resolve(new Uint8Array(3)),
    );

    return Promise.all([oversized, totalLimited]).then(([response, total]) => {
      expect(response.summary).toMatchObject({requested: 1, bytes: 0, failed: 1});
      expect(response.unresolved.map((item) => item.code)).toEqual([
        'tile-response-too-large',
      ]);
      expect(total.summary.bytes).toBeLessThanOrEqual(4);
      expect(total.summary.stopReason).toBe('budget-exhausted');
      return expect(total.unresolved.map((item) => item.code)).toContain(
        'tile-total-bytes-exceeded',
      );
    });
  });

  it('classifies gzip decoded-output overflow against the response budget', () => {
    const compressed = gzipSync(new Uint8Array(2 * 1024));
    expect(compressed.byteLength).toBeLessThan(1024);

    return sampleTiles(
      options({
        bounds: [0, 0, 0, 0],
        zooms: [0],
        maxRequests: 1,
        retries: 0,
        maxResponseBytes: 1024,
        maxTotalBytes: 1024,
      }),
      () => Promise.resolve(compressed),
    ).then((result) => {
      expect(result.summary).toMatchObject({requested: 1, decoded: 0, failed: 1});
      return expect(result.unresolved.map((item) => item.code)).toEqual(['tile-decoded-too-large']);
    });
  });

  it('reports an evidence-bearing unresolved item for unsafe 64-bit tile values', () => {
    return sampleTiles(
      options({bounds: [0, 0, 0, 0], zooms: [0], maxRequests: 1, retries: 0}),
      () => Promise.resolve(unsafeIntegerTile()),
    ).then((result) => {
      expect(result.observations).toEqual([]);
      expect(result.unresolved).toContainEqual(expect.objectContaining({
        code: 'tile-unsafe-64-bit-value',
        location: '#/tiles/0/0/0',
        evidence: [expect.objectContaining({location: '#/tiles/0/0/0'})],
      }));
      return expect(JSON.stringify(result)).not.toContain(String(Number.MAX_SAFE_INTEGER + 1));
    });
  });

  it('applies injected-fetch byte budgets in candidate order, not completion order', () => {
    const firstTile = pointTile('alpha');
    const secondTile = pointTile('bravo');
    expect(firstTile.byteLength).toBe(secondTile.byteLength);

    return sampleTiles(
      options({
        bounds: [-180, -85, 180, 85],
        zooms: [1],
        concurrency: 2,
        maxRequests: 2,
        retries: 0,
        maxResponseBytes: firstTile.byteLength,
        maxTotalBytes: firstTile.byteLength,
      }),
      (coordinate) => {
        return coordinate.y === 0 ? delay(5, firstTile) : Promise.resolve(secondTile);
      },
    ).then((result) => {

      expect(result.observations.map(({coordinate}) => coordinate)).toEqual([{z: 1, x: 0, y: 0}]);
      const [firstObservation] = result.observations;
      assert.isDefined(firstObservation);
      expect(Object.keys(firstObservation.observation.layers)).toEqual(['alpha']);
      return expect(result.summary.stopReason).toBe('budget-exhausted');
    });
  });

  it('reports synchronous local file errors once without retrying', () => {
    return sampleTiles(
      options({template: './missing\0/{z}/{x}/{y}.pbf', bounds: [0, 0, 0, 0], zooms: [0], retries: 1}),
    ).then((result) => {
      expect(result.summary).toMatchObject({requested: 1, decoded: 0, failed: 1});
      return expect(result.unresolved.map((item) => item.code)).toEqual(['tile-file-read-failed']);
    });
  });

  it('times out an injected fetcher even when it ignores the abort signal', () => {
    return sampleTiles(
      options({
        bounds: [0, 0, 0, 0],
        zooms: [0],
        retries: 0,
        timeoutMs: 5,
      }),
      () => new Promise<Uint8Array>(() => {
        // Simulate a fetcher that never resolves, even after abort.
      }),
    ).then((result) => {
      expect(result.summary).toMatchObject({requested: 1, failed: 1});
      return expect(result.unresolved.map((item) => item.code)).toEqual(['tile-fetch-timeout']);
    });
  });
});
