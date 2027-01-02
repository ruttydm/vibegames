import { extname } from 'node:path'
import ts from 'typescript'
import { extractVueBlocks, scriptKindForExt, scriptKindForVueAttrs } from './repo-files'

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
  if (isFunctionLikeWithBody(fn.body)) return 1
  let cc = 1
  if (isDecisionNode(fn.body)) cc++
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
    return extractVueBlocks(content)
      .filter(block => block.tag === 'script')
      .flatMap(block => analyzeTsSource(file, block.body, scriptKindForVueAttrs(block.attrs), threshold, block.lineOffset))
  }
  if (ext === '.ts' || ext === '.tsx' || ext === '.js' || ext === '.jsx' || ext === '.mjs') {
    return analyzeTsSource(file, content, scriptKindForExt(ext), threshold, 0)
  }
  return []
}
