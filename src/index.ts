export { scan, confinedPath } from "./scan.js";
export { audit } from "./audit.js";
export { validateConfig, loadConfig } from "./config.js";
export { rules, option } from "./types.js";
export type { Config, Finding, Report, RuleId, Severity } from "./types.js";
export type { AuditOptions } from "./audit.js";

export { searchCatalog, getCatalogItem, libraryPath } from "./catalog.js";
export type { CatalogKind, CatalogItem } from "./catalog.js";

export {
  compareReports,
  newOnly,
  sarifReport,
  htmlReport,
  renderReport,
  readReport,
  fingerprint,
} from "./reporting.js";
export type { ReportFormat } from "./reporting.js";

export {
  palettes,
  tokenPreset,
  contrastCheck,
  composePrompt,
} from "./studio.js";
export type { Brief, PaletteName } from "./studio.js";
