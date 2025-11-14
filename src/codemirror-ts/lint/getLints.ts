import type { VirtualTypeScriptEnvironment } from "@typescript/vfs";
import type { DiagnosticWithLocation } from "typescript";
import { convertTSDiagnosticToCM, isDiagnosticWithLocation } from "./utils.js";

/**
 * Lower-level interface to get semantic and syntactic
 * diagnostics from the TypeScript environment.
 *
 * This is used by tsLinter and tsLinterWorker,
 * but you can use it directly to power other UI.
 */
export function getLints({
  env,
  path,
}: {
  env: VirtualTypeScriptEnvironment;
  path: string;
}) {
  // Don't crash if the relevant file isn't created yet.
  const exists = env.getSourceFile(path);
  if (!exists) {
    console.log('[getLints] File not found in TS environment:', path);
    return [];
  }

  // Check program diagnostics
  const program = env.languageService.getProgram();
  if (program) {
    const programDiagnostics = program.getSemanticDiagnostics();
    console.log('[getLints] Program diagnostics:', programDiagnostics.length);
    const allSourceFiles = program.getSourceFiles();
    console.log('[getLints] Source files in program:', allSourceFiles.map(sf => sf.fileName));
  }

  const syntaticDiagnostics = env.languageService.getSyntacticDiagnostics(path);
  const semanticDiagnostics = env.languageService.getSemanticDiagnostics(path);

  console.log('[getLints]', path, {
    syntactic: syntaticDiagnostics.length,
    semantic: semanticDiagnostics.length,
    exists: exists.fileName,
    text: exists.getFullText().substring(0, 50) + '...'
  });

  const diagnostics = [...syntaticDiagnostics, ...semanticDiagnostics].filter(
    (diagnostic): diagnostic is DiagnosticWithLocation =>
      isDiagnosticWithLocation(diagnostic),
  );

  return diagnostics.map(convertTSDiagnosticToCM);
}
