// 무거운 일(JSON.parse/stringify/검증)을 메인 스레드 밖에서 한다. 로직은 data-ops.ts 에 있다.
import { handleRequest, type WorkerRequest } from './data-ops';

const ctx = self as unknown as {
  addEventListener(t: 'message', f: (e: MessageEvent<WorkerRequest>) => void): void;
  postMessage(m: unknown): void;
};
ctx.addEventListener('message', (e) => { void handleRequest(e.data).then((r) => ctx.postMessage(r)); });
