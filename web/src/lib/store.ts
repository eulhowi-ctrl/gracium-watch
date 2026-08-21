import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");

// 동시 쓰기로 JSON 파일이 깨지는 것만 막으면 되는 수준이라, 파일마다 순차 실행 큐 하나로 충분하다.
const writeQueues = new Map<string, Promise<unknown>>();

function filePath(name: string): string {
  return path.join(DATA_DIR, `${name}.json`);
}

function readJson<T>(name: string, fallback: T): T {
  try {
    const raw = fs.readFileSync(filePath(name), "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonNow<T>(name: string, data: T): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = filePath(name) + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1), "utf-8");
  fs.renameSync(tmp, filePath(name));
}

// 같은 파일에 대한 update는 큐에 걸어 직렬화한다(읽고-고치고-쓰기 경합 방지).
export async function updateStore<T>(
  name: string,
  fallback: T,
  mutate: (current: T) => T
): Promise<T> {
  const prev = writeQueues.get(name) ?? Promise.resolve();
  const next = prev
    .catch(() => undefined)
    .then(() => {
      const current = readJson<T>(name, fallback);
      const updated = mutate(current);
      writeJsonNow(name, updated);
      return updated;
    });
  writeQueues.set(name, next);
  return next as Promise<T>;
}

export function readStore<T>(name: string, fallback: T): T {
  return readJson<T>(name, fallback);
}
