/**
 * Configuration helpers shared by the local and cloud provider sets.
 * Fields declared `.volatile()` in the Config schema are Cordis `Volatile` references read with
 * `.get()`; ordinary fields are plain values. Both forms are accepted here so tests can pass a
 * plain object while the running plugin passes its parsed config.
 */

/**
 * Read a configuration value whether it is plain or a volatile reference.
 * @template T
 * @param {T | {get: () => T}} value - plain value or Cordis Volatile reference.
 * @returns {T}
 */
export function readConfig(value) {
	return value !== null && typeof value === "object" && typeof value.get === "function" ? value.get() : value;
}
