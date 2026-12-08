let nativeBuildVersion: string | null = null;
let nativeApplicationVersion: string | null = null;

export function __setNativeBuildVersion(v: string | null): void {
  nativeBuildVersion = v;
}

export function __reset(): void {
  nativeBuildVersion = null;
  nativeApplicationVersion = null;
}

export { nativeBuildVersion, nativeApplicationVersion };
export default {
  get nativeBuildVersion() {
    return nativeBuildVersion;
  },
  get nativeApplicationVersion() {
    return nativeApplicationVersion;
  },
  __setNativeBuildVersion,
  __reset,
};
