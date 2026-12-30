import type { BuildEnv } from "./placeholders";

/**
 * Provider details (name, postal address, VAT or economic ID) for the legal
 * pages (#160, #220). They never go into the public repository: entries hold
 * tokens such as `{{PROVIDER_NAME}}`, and only the production build fills them
 * from secrets of the same names. Every other build shows the sample values below.
 *
 * Tokens are filled when a page renders, not in the content schema: Astro keeps
 * parsed entries on disk (`node_modules/.astro/data-store.json`) and reuses
 * them while a file is unchanged, so real values would end up cached there and
 * a later build could show stale ones.
 */
export const PROVIDER_VARIABLES = [
  "PROVIDER_NAME",
  "PROVIDER_STREET",
  "PROVIDER_CITY",
  "PROVIDER_TAX_ID",
] as const;

export type ProviderVariable = (typeof PROVIDER_VARIABLES)[number];

/** Value of each provider token, keyed by its variable name. */
export type Provider = Readonly<Record<ProviderVariable, string>>;

/** Clearly fictional values for every build except production. */
export const SAMPLE_PROVIDER: Provider = {
  PROVIDER_NAME: "Erika Mustermann",
  PROVIDER_STREET: "Musterstraße 1",
  PROVIDER_CITY: "12345 Musterstadt",
  PROVIDER_TAX_ID: "DE000000000",
};

const TOKEN = /\{\{\s*([^{}]*?)\s*\}\}/g;
const isProviderVariable = (name: string): name is ProviderVariable =>
  (PROVIDER_VARIABLES as readonly string[]).includes(name);

/**
 * The provider for this build. Production reads the variables and fails,
 * naming every missing or blank one but never a value; any other build
 * returns the sample values, even when real ones are set.
 */
export function providerFrom(
  env: Readonly<Record<string, string | undefined>>,
  buildEnv: BuildEnv,
): Provider {
  if (buildEnv !== "production") return SAMPLE_PROVIDER;
  const missing = PROVIDER_VARIABLES.filter((name) => !env[name]?.trim());
  if (missing.length > 0) {
    throw new Error(
      `Production build needs the provider secrets ${missing.join(", ")} (docs/einrichtung.md)`,
    );
  }
  return Object.fromEntries(
    PROVIDER_VARIABLES.map((name) => [name, (env[name] ?? "").trim()]),
  ) as Provider;
}

/** `text` with every known provider token replaced; other text stays as it is. */
export function fillProviderTokens(text: string, provider: Provider): string {
  return text.replace(TOKEN, (token, name: string) =>
    isProviderVariable(name) ? provider[name] : token,
  );
}

/**
 * Paths (`sections.0.paragraphs.1`) of every string with a `{{…}}` token that is
 * not known, or with a stray `{{` or `}}` (a mistyped token).
 */
export function findUnknownTokens(
  value: unknown,
  path: readonly (string | number)[] = [],
): string[] {
  if (typeof value === "string") {
    // Unknown tokens and stray braces (`{{PROVIDER_NAME}`) both remain after known tokens go.
    const rest = value.replace(TOKEN, (token, name: string) =>
      isProviderVariable(name) ? "" : token,
    );
    return /\{\{|\}\}/.test(rest) ? [path.join(".")] : [];
  }
  if (Array.isArray(value))
    return value.flatMap((item, i) => findUnknownTokens(item, [...path, i]));
  if (value !== null && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => findUnknownTokens(item, [...path, key]));
  }
  return [];
}
