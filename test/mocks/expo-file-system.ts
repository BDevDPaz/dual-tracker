/** Doble de expo-file-system (API File/Directory/Paths de SDK 54): lectura/escritura sobre un Map. */
export const cacheDirectory = "file:///tmp/dt/cache/";
export const documentDirectory = "file:///tmp/dt/document/";
export const __files = new Map<string, string>();
/** Resultado del próximo File.pickFileAsync: un File, o un Error (cancelado). Vacío = cancelado. */
export const __pickQueue: (File | Error)[] = [];
export const __dirs = new Set<string>();

type PathLike = string | { uri: string };
const join = (parts: PathLike[]): string =>
  parts
    .map((p) => (typeof p === "string" ? p : p.uri))
    .reduce((acc, p) => (acc ? `${acc.replace(/\/+$/, "")}/${p.replace(/^\/+/, "")}` : p), "");

export class Directory {
  readonly uri: string;
  constructor(...parts: PathLike[]) {
    this.uri = join(parts).replace(/\/?$/, "/");
  }
  get exists(): boolean {
    return __dirs.has(this.uri);
  }
  create(): void {
    __dirs.add(this.uri);
  }
  list(): File[] {
    const prefix = this.uri.endsWith("/") ? this.uri : `${this.uri}/`;
    return [...__files.keys()]
      .filter((k) => k.startsWith(prefix) && !k.slice(prefix.length).includes("/"))
      .map((k) => new File(k));
  }
  delete(): void {
    const prefix = this.uri.endsWith("/") ? this.uri : `${this.uri}/`;
    for (const key of [...__files.keys()]) {
      if (key === this.uri || key.startsWith(prefix)) __files.delete(key);
    }
    for (const key of [...__dirs]) {
      if (key === this.uri || key.startsWith(prefix)) __dirs.delete(key);
    }
  }
}

export class File {
  uri: string;
  constructor(...parts: PathLike[]) {
    this.uri = join(parts);
  }
  get exists(): boolean {
    return __files.has(this.uri);
  }
  /** Selector del sistema (SAF en Android). Cerrar sin elegir lanza. */
  static async pickFileAsync(): Promise<File> {
    const next = __pickQueue.shift();
    if (!next || next instanceof Error) throw next ?? new Error("The file picker was cancelled by the user");
    return next;
  }
  get name(): string {
    return this.uri.split("/").pop() ?? "";
  }
  create(): void {
    if (!__files.has(this.uri)) __files.set(this.uri, "");
  }
  write(content: string): void {
    __files.set(this.uri, content);
  }
  text(): string {
    return __files.get(this.uri) ?? "";
  }
  delete(): void {
    __files.delete(this.uri);
  }
  move(target: File | Directory): void {
    const dest = target instanceof Directory ? `${target.uri}${this.name}` : target.uri;
    __files.set(dest, __files.get(this.uri) ?? "");
    __files.delete(this.uri);
    this.uri = dest;
  }
}

export const Paths = {
  document: new Directory(documentDirectory),
  cache: new Directory(cacheDirectory),
};

export async function writeAsStringAsync(uri: string, content: string): Promise<void> {
  __files.set(uri, content);
}
export async function readAsStringAsync(uri: string): Promise<string> {
  const v = __files.get(uri);
  if (v === undefined) throw new Error(`ENOENT ${uri}`);
  return v;
}
export function __reset(): void {
  __pickQueue.length = 0;
  __files.clear();
  __dirs.clear();
}
