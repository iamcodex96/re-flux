export interface FluxSourceAlias {
  find: RegExp;
  replacement: string;
  specifier: string;
  sourceFile: string;
}

export function fluxSourceAliases(
  exportsMap: Record<string, string | { import?: string; default?: string }>,
): FluxSourceAlias[];
