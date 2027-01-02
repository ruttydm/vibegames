import { dirname, extname, join, normalize } from 'node:path/posix'
import ts from 'typescript'
import { extractVueBlocks, scriptKindForExt, scriptKindForVueAttrs, type RepoFiles } from './repo-files'

export type KnownPaths = ReadonlySet<string> | RepoFiles

export interface ImportRef {
  source: string
  line: number
  isTypeOnly: boolean
}

function isTypeOnlyImport(node: ts.ImportDeclaration): boolean {
  const clause = node.importClause
  if (!clause) return false
  if (clause.isTypeOnly) return true
  if (clause.name) return false
  const bindings = clause.namedBindings
  if (!bindings || !ts.isNamedImports(bindings) || bindings.elements.length === 0) return false
  return bindings.elements.every(el => el.isTypeOnly)
}

function isTypeOnlyExport(node: ts.ExportDeclaration): boolean {
  if (node.isTypeOnly) return true
  const clause = node.exportClause
  if (!clause || !ts.isNamedExports(clause) || clause.elements.length === 0) return false
  return clause.elements.every(el => el.isTypeOnly)
}

function scanAstImports(file: string, code: string, kind: ts.ScriptKind, lineOffset: number): ImportRef[] {
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, kind)
  const refs: ImportRef[] = []

  const walk = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf))
      refs.push({ source: node.moduleSpecifier.text, line: line + 1 + lineOffset, isTypeOnly: isTypeOnlyImport(node) })
      return
    }
    if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf))
      refs.push({ source: node.moduleSpecifier.text, line: line + 1 + lineOffset, isTypeOnly: isTypeOnlyExport(node) })
      return
    }
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) && ts.isStringLiteral(node.moduleReference.expression)) {
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf))
      refs.push({ source: node.moduleReference.expression.text, line: line + 1 + lineOffset, isTypeOnly: node.isTypeOnly })
      return
    }
    if (ts.isCallExpression(node) && node.arguments.length > 0) {
      const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword
      const isRequire = ts.isIdentifier(node.expression) && node.expression.text === 'require'
      if (isDynamicImport || isRequire) {
        const first = node.arguments[0]!
        if (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first)) {
          const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf))
          refs.push({ source: first.text, line: line + 1 + lineOffset, isTypeOnly: false })
        }
      }
    }
    ts.forEachChild(node, walk)
  }

  walk(sf)
  return refs
}

export function extractImports(path: string, text: string): ImportRef[] {
  if (path.endsWith('.vue')) {
    return extractVueBlocks(text)
      .filter(block => block.tag === 'script')
      .flatMap(block => scanAstImports(path, block.body, scriptKindForVueAttrs(block.attrs), block.lineOffset))
  }
  const ext = extname(path).toLowerCase()
  if (ext === '.ts' || ext === '.tsx' || ext === '.js' || ext === '.jsx' || ext === '.mjs') {
    return scanAstImports(path, text, scriptKindForExt(ext), 0)
  }
  return []
}

export function resolveImport(files: KnownPaths, from: string, source: string): string | null {
  const cleaned = source.replace(/[?#].*$/, '')
  let base: string
  if (cleaned.startsWith('~/') || cleaned.startsWith('@/')) {
    base = normalize(`app/${cleaned.slice(2)}`)
  } else if (cleaned.startsWith('~~/') || cleaned.startsWith('@@/')) {
    base = normalize(cleaned.slice(3))
  } else if (cleaned.startsWith('.')) {
    base = normalize(join(dirname(from), cleaned))
  } else {
    return null
  }
  const trimmed = base.replace(/\/+$/, '')
  const tsMapped = trimmed.replace(/\.([cm]?)js(x?)$/, '.$1ts$2')
  const candidates = [
    trimmed,
    ...(tsMapped !== trimmed ? [tsMapped] : []),
    `${trimmed}.ts`, `${trimmed}.vue`, `${trimmed}.mjs`, `${trimmed}.js`, `${trimmed}/index.ts`
  ]
  return candidates.find(candidate => files.has(candidate)) ?? trimmed
}
