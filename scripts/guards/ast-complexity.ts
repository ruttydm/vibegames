import { extname } from 'node:path'
import ts from 'typescript'

export interface ComplexityFinding {
  file: string
  name: string
  line: number
  cc: number
}

const LOGICAL_OPERATORS = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken
])

const VUE_SCRIPT_BLOCK_RE = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi

type FunctionLikeWithBody = ts.FunctionLikeDeclarationBase & { body: ts.ConciseBody }

function isFunctionLikeWithBody(node: ts.Node): node is FunctionLikeWithBody {
  return (
    (ts.isFunctionDeclaration(node)
      || ts.isMethodDeclaration(node)
      || ts.isArrowFunction(node)
      || ts.isFunctionExpression(node)
      || ts.isGetAccessorDeclaration(node)
      || ts.isSetAccessorDeclaration(node)
      || ts.isConstructorDeclaration(node))
    && node.body !== undefined
  )
}

function isDecisionNode(node: ts.Node): boolean {
  if (
    ts.isIfStatement(node)
    || ts.isForStatement(node)
    || ts.isForInStatement(node)
    || ts.isForOfStatement(node)
    || ts.isWhileStatement(node)
    || ts.isDoStatement(node)
    || ts.isCatchClause(node)
    || ts.isConditionalExpression(node)
  ) {
    return true
  }
  if (ts.isCaseClause(node)) return node.statements.length > 0
  if (ts.isBinaryExpression(node)) return LOGICAL_OPERATORS.has(node.operatorToken.kind)
  return false
}

function computeFunctionCC(fn: FunctionLikeWithBody): number {
  let cc = 1
  const visit = (node: ts.Node): void => {
    if (isFunctionLikeWithBody(node)) return
    if (isDecisionNode(node)) cc++
    ts.forEachChild(node, visit)
  }
  ts.forEachChild(fn.body, visit)
  return cc
}

function resolveFunctionName(node: FunctionLikeWithBody, sf: ts.SourceFile): string {
  const parent = node.parent
  const className
    = parent && (ts.isClassDeclaration(parent) || ts.isClassExpression(parent)) && parent.name
      ? parent.name.text
      : undefined

  if (ts.isConstructorDeclaration(node)) {
    return className ? `${className}.constructor` : 'constructor'
  }
  if (node.name) {
    const raw = node.name.getText(sf)
    return className ? `${className}.${raw}` : raw
  }
  if (parent && ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
    return parent.name.text
  }
  if (parent && ts.isPropertyAssignment(parent)) {
    return parent.name.getText(sf)
  }
  if (parent && ts.isBinaryExpression(parent) && (parent.right as ts.Node) === node) {
    return parent.left.getText(sf).slice(0, 48)
  }
  if (parent && ts.isCallExpression(parent)) {
    return `<callback:${parent.expression.getText(sf).slice(0, 36)}>`
  }
  return '<anonymous>'
}

function scriptKindForExtension(ext: string): ts.ScriptKind {
  if (ext === '.tsx') return ts.ScriptKind.TSX
  if (ext === '.jsx') return ts.ScriptKind.JSX
  if (ext === '.js' || ext === '.mjs') return ts.ScriptKind.JS
  return ts.ScriptKind.TS
}

function scriptKindForVueAttrs(attrs: string): ts.ScriptKind {
  const match = /\blang\s*=\s*['"]?([a-zA-Z]+)['"]?/i.exec(attrs)
  const lang = match?.[1]?.toLowerCase() ?? 'js'
  if (lang === 'tsx') return ts.ScriptKind.TSX
  if (lang === 'ts') return ts.ScriptKind.TS
  if (lang === 'jsx') return ts.ScriptKind.JSX
  return ts.ScriptKind.JS
}

function countNewlines(text: string): number {
  let count = 0
  for (let i = 0; i < text.length; i++) {
    if (text.charCodeAt(i) === 10) count++
  }
  return count
}

function analyzeTsSource(
  file: string,
  code: string,
  scriptKind: ts.ScriptKind,
  threshold: number,
  lineOffset: number
): ComplexityFinding[] {
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, scriptKind)
  const findings: ComplexityFinding[] = []

  const walk = (node: ts.Node): void => {
    if (isFunctionLikeWithBody(node)) {
      const cc = computeFunctionCC(node)
      if (cc > threshold) {
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf))
        findings.push({
          file,
          name: resolveFunctionName(node, sf),
          line: line + 1 + lineOffset,
          cc
        })
      }
    }
    ts.forEachChild(node, walk)
  }

  walk(sf)
  return findings
}

export function findComplexFunctions(file: string, content: string, threshold = 20): ComplexityFinding[] {
  const ext = extname(file).toLowerCase()
  if (ext === '.vue') {
    const findings: ComplexityFinding[] = []
    VUE_SCRIPT_BLOCK_RE.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = VUE_SCRIPT_BLOCK_RE.exec(content)) !== null) {
      const attrs = match[1] ?? ''
      const body = match[2] ?? ''
      const tagEnd = content.indexOf('>', match.index) + 1
      const lineOffset = countNewlines(content.slice(0, tagEnd))
      findings.push(...analyzeTsSource(file, body, scriptKindForVueAttrs(attrs), threshold, lineOffset))
    }
    return findings
  }
  if (ext === '.ts' || ext === '.tsx' || ext === '.js' || ext === '.jsx' || ext === '.mjs') {
    return analyzeTsSource(file, content, scriptKindForExtension(ext), threshold, 0)
  }
  return []
}
