import { readFileSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import ts from 'typescript'
import { spanishMessages, translate } from './i18n'
import { englishDomainLabels, spanishDomainLabels } from './domain-labels'

describe('Spanish coverage', () => {
  it('translates persisted enums, graph relationships and artifact types without changing their keys', () => {
    for (const [key, label] of Object.entries(englishDomainLabels)) {
      expect(translate('en', key)).toBe(label)
      expect(spanishDomainLabels[key], key).toBeTruthy()
      expect(translate('es', key)).toBe(spanishDomainLabels[key])
    }
    expect(translate('es', 'remote')).toBe('Remoto')
    expect(translate('es', 'confirmed')).toBe('Confirmado')
    expect(translate('es', 'cover letter')).toBe('Carta de presentación')
    expect(translate('en', 'Synthetic employer 12')).toBe('Synthetic employer 12')
    expect(translate('es', 'Synthetic employer 12')).toBe('Synthetic employer 12')
  })

  it('covers every literal translation key used by the interface', () => {
    const sourceRoot = join(process.cwd(), 'src')
    const files = readdirSync(sourceRoot, { recursive: true })
      .map((entry) => join(sourceRoot, String(entry)))
      .filter((entry) => ['.ts', '.tsx'].includes(extname(entry)) && !entry.endsWith('i18n.tsx'))
    const used = new Set<string>()
    for (const file of files) {
      const source = readFileSync(file, 'utf8')
      const syntax = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
      const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false, syntax)
      const visit = (node: ts.Node): void => {
        if (
          ts.isCallExpression(node)
          && ts.isIdentifier(node.expression)
          && node.expression.text === 't'
          && node.arguments[0]
          && ts.isStringLiteralLike(node.arguments[0])
        ) used.add(node.arguments[0].text)
        ts.forEachChild(node, visit)
      }
      visit(tree)
    }
    const missing = [...used].filter((key) => !(key in spanishMessages)).sort()
    expect(missing).toEqual([])
  })

  it('translates the control-room copy that is visible immediately after login', () => {
    expect(translate('es', 'Your career control room')).toBe('Tu centro de control profesional')
    expect(translate('es', 'Profile completeness')).toBe('Completitud del perfil')
    expect(translate('es', 'Next best moves')).toBe('Próximos mejores pasos')
    expect(translate('es', 'Application flow')).toBe('Flujo de postulaciones')
  })

  // Entries written without accents shipped for weeks, and one was not merely unaccented but
  // a different, embarrassing word: "Anos" for "Años". These forms always carry an accent in
  // interface copy; placeholders such as {version} are ignored.
  it('writes Spanish with its accents', () => {
    const unaccented = /\b(anos?|todavia|aun|linea|busqueda|pretension|liquido|ningun|alfabetico|evalua|dias?|mas|tambien|segun|ultim[oa]s?|proxim[oa]s?|categorias?|\w+cion)\b/i
    const offenders = Object.entries(spanishMessages).filter(([, value]) => unaccented.test(value.replace(/\{\w+\}/g, '')))
    expect(offenders).toEqual([])
    expect(translate('es', 'Years')).toBe('Años')
    expect(translate('es', '{count} years of experience', { count: 12 })).toBe('12 años de experiencia')
  })
})
