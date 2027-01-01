/** The only file that knows Iroh: it finds another computer by its public key alone, straight or over a relay, always encrypted. */
import { setTimeout as pause } from 'node:timers/promises';
import type { BiStream, Connection } from '@number0/iroh';
import { Missing, type Begin, type Link, type Stream } from './transport.ts';

/** Two versions that do not understand each other do not even connect. */
const TALK = new Uint8Array(Buffer.from('greenlight-peers/1'));
/** questions of one link that are answered at the same time */
const AT_ONCE = 4n;
/** ms: where a computer is, others can find only some seconds after it began, so a call that found nobody is tried again for so long */
const [AGAIN, PATIENCE] = [1500, 25_000];

const quiet = (job: Promise<unknown>): void => { job.catch(() => { /* it was over already */ }); };
/** The library takes no Buffer. */
const plain = (data: Uint8Array): Uint8Array => (data.constructor === Uint8Array ? data : new Uint8Array(data));

const streamOf = ({ send, recv }: BiStream): Stream => ({
  read: (most) => recv.read(most),
  write: (data) => send.writeAll(plain(data)),
  finish: () => send.finish(),
  stop: () => { quiet(send.reset(0n)); quiet(recv.stop(0n)); },
});

function linkOf(connection: Connection): Link {
  connection.setMaxConcurrentBiStreams(AT_ONCE);
  connection.setMaxConcurrentUniStreams(0n);
  return {
    key: Buffer.from(connection.remoteId().toBytes()).toString('hex'),
    open: async () => streamOf(await connection.openBi()),
    accept: () => connection.acceptBi().then(streamOf, () => undefined),
    close: () => connection.close(0n, new Uint8Array()),
    closed: connection.closed(),
  };
}

export const begin: Begin = async (secret) => {
  const { Endpoint, EndpointAddr, EndpointId } = await import('@number0/iroh').catch(() => { throw new Missing(); });
  const endpoint = await Endpoint.bind({ secretKey: plain(secret), alpns: [TALK] });
  return {
    key: Buffer.from(endpoint.id().toBytes()).toString('hex'),
    async connect(key) {
      const end = Date.now() + PATIENCE;
      for (;;) {
        try { return linkOf(await endpoint.connect(new EndpointAddr(EndpointId.fromBytes(plain(Buffer.from(key, 'hex')))), TALK)); } catch (e) {
          if (Date.now() > end || endpoint.isClosed()) throw e;
          await pause(AGAIN);
        }
      }
    },
    listen(come) {
      void (async () => {
        for (;;) {
          const incoming = await endpoint.acceptNext().catch(() => null);
          if (!incoming) return;
          // One that is slow to shake hands keeps nobody else waiting.
          quiet(incoming.accept().then((accepting) => accepting.connect()).then((connection) => come(linkOf(connection))));
        }
      })();
    },
    close: () => quiet(endpoint.close()),
  };
};
