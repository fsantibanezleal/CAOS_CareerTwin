import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { I18nProvider } from '../i18n'
import type { Landscape, MatchRun, Opportunity } from '../types'
import { MatchWaterfall, OpportunityLandscape, OpportunityNetwork, ProfessionalNetwork } from './Visualizations'

const captureSigmaSettings = vi.hoisted(() => vi.fn())
afterEach(cleanup)

it('localizes typed graph values while preserving canonical node labels', () => {
  vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
  stubTokens()
  const data = { nodes: [{ id: 'mode', type: 'work_mode', label: 'hybrid', status: 'active', importance: ['required'] }], edges: [] }
  render(<I18nProvider initial="es"><OpportunityNetwork data={data} /></I18nProvider>)
  fireEvent.click(screen.getByRole('button', { name: 'Tabla' }))
  fireEvent.click(screen.getByRole('button', { name: 'Híbrido' }))
  const inspector = screen.getByRole('complementary')
  expect(within(inspector).getByText('Activo')).toBeInTheDocument()
  expect(within(inspector).getByText('Obligatorio')).toBeInTheDocument()
  expect(data.nodes[0]?.label).toBe('hybrid')
  expect(data.nodes[0]?.status).toBe('active')
})

vi.mock('./EChart', () => ({
  EChart: ({ ariaLabel }: { ariaLabel: string }) => <div role="img" aria-label={ariaLabel} />,
}))
vi.mock('@react-sigma/core', () => ({
  SigmaContainer: ({ children, settings }: { children: React.ReactNode; settings: Record<string, unknown> }) => {
    captureSigmaSettings(settings)
    return <>{children}</>
  },
  useLoadGraph: () => vi.fn(),
  useRegisterEvents: () => vi.fn(),
  useSetSettings: () => vi.fn(),
  useSigma: () => ({
    getGraph: () => ({ neighbors: vi.fn(() => []), extremities: vi.fn(() => []) }),
    getCamera: () => ({ animatedReset: vi.fn() }),
    refresh: vi.fn(),
  }),
}))

const THEME_TOKENS: Record<string, Record<string, string>> = {
  dark: { '--text': '#f4f0ea', '--surface': '#1e1a16', '--line': '#443b32', '--faint': '#938a7e', '--accent': '#93b4ff', '--surface-3': '#322b24' },
  light: { '--text': '#16130f', '--surface': '#ffffff', '--line': '#d6cfc4', '--faint': '#6f6962', '--accent': '#1d4ed8', '--surface-3': '#e8e3dc' },
}

/** jsdom does not load tokens.css, so the component's token reads resolve to nothing. */
function stubTokens() {
  vi.spyOn(window, 'getComputedStyle').mockImplementation((() => ({
    getPropertyValue: (name: string) =>
      THEME_TOKENS[document.documentElement.dataset.theme === 'light' ? 'light' : 'dark']?.[name] ?? '',
  })) as unknown as typeof window.getComputedStyle)
}

function renderEnglish(node: React.ReactNode) {
  return render(<I18nProvider initial="en">{node}</I18nProvider>)
}

describe('decision-grade visual fallbacks', () => {
  it('exposes the professional graph and its keyboard-selectable evidence paths', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
    stubTokens()
    renderEnglish(<ProfessionalNetwork data={{
      nodes: [{ id: 'profile', label: 'Synthetic seeker', type: 'profile', strength: 1 }, { id: 'skill', label: 'Python evidence', type: 'skill', strength: 0.8, confidence: 0.6 }],
      edges: [{ id: 'evidence-path', source: 'profile', target: 'skill', type: 'has_skill' }],
    }} />)
    expect(screen.getByRole('figure', { name: 'Interactive professional evidence network' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fit graph to view' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Table' }))
    fireEvent.click(screen.getByRole('button', { name: 'Synthetic seeker' }))
    expect(within(screen.getByRole('complementary')).queryByText('100%')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Python evidence' }))
    expect(within(screen.getByRole('complementary')).getByText('80%')).toBeInTheDocument()
    expect(within(screen.getByRole('complementary')).getByText('Strength')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Typed relationships' })).toBeInTheDocument()
    expect(within(screen.getByRole('complementary')).getByRole('button', { name: /Synthetic seeker/ })).toBeInTheDocument()
  })
  it('keeps Sigma labels, edges, and hover rendering readable across themes', async () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
    stubTokens()
    document.documentElement.dataset.theme = 'dark'
    // The opportunity graph is the Sigma view a page renders; the profile constellation it once
    // tested was replaced by the skill map (#210).
    renderEnglish(<OpportunityNetwork data={{
      nodes: [{ id: 'opportunity-1', label: 'Head of Data', type: 'opportunity' }, { id: 'requirement-1', label: 'Python', type: 'requirement' }],
      edges: [{ id: 'edge-1', source: 'opportunity-1', target: 'requirement-1', type: 'requires_required' }],
    }} />)
    expect(captureSigmaSettings).toHaveBeenLastCalledWith(expect.objectContaining({
      labelColor: { color: THEME_TOKENS.dark!['--text'] },
      defaultEdgeColor: THEME_TOKENS.dark!['--faint'],
      labelDensity: 0.05,
      labelGridCellSize: 150,
      labelRenderedSizeThreshold: 11,
      defaultDrawNodeLabel: expect.any(Function),
      defaultDrawNodeHover: expect.any(Function),
    }))
    const darkSettings = captureSigmaSettings.mock.lastCall?.[0] as { defaultDrawNodeLabel: (context: Record<string, unknown>, data: Record<string, unknown>, settings: Record<string, unknown>) => void }
    const fillText = vi.fn()
    darkSettings.defaultDrawNodeLabel({ fillText, canvas: { clientWidth: 800 } }, {
      label: 'Built interactive evidence graphs for complex research decisions.', x: 10, y: 20, size: 8,
    }, { labelWeight: '600', labelSize: 12, labelFont: 'Inter' })
    expect(fillText).toHaveBeenCalledWith('Built interactive evidence gr\u2026', 21, 24)
    const compactFillText = vi.fn()
    darkSettings.defaultDrawNodeLabel({ fillText: compactFillText, canvas: { clientWidth: 390 } }, {
      label: 'Built interactive evidence graphs for complex research decisions.', x: 10, y: 20, size: 8,
    }, { labelWeight: '600', labelSize: 12, labelFont: 'Inter' })
    expect(compactFillText).toHaveBeenCalledWith('Built interactive\u2026', 21, 24)

    document.documentElement.dataset.theme = 'light'
    await waitFor(() => expect(captureSigmaSettings).toHaveBeenLastCalledWith(expect.objectContaining({
      labelColor: { color: THEME_TOKENS.light!['--text'] },
      defaultEdgeColor: THEME_TOKENS.light!['--faint'],
      defaultDrawNodeLabel: expect.any(Function),
      defaultDrawNodeHover: expect.any(Function),
    })))
  })

  it('switches opportunity analysis between ranked skills, seniority, and industries', () => {
    const data: Landscape = {
      denominator: 4,
      skills: { Python: 4, Kubernetes: 2 },
      seniority: { Senior: 3, Lead: 1 },
      industries: { Mining: 2, Software: 2 },
      opportunities: [],
      warning: 'Counts describe only saved opportunities.',
    }
    renderEnglish(<OpportunityLandscape data={data} />)
    expect(screen.getByRole('img', { name: 'Skills across saved opportunity research' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Seniority' }))
    expect(screen.getByRole('img', { name: 'Seniority across saved opportunity research' })).toBeInTheDocument()
    fireEvent.click(screen.getByText('Read this landscape as a table'))
    expect(screen.getByRole('cell', { name: 'Senior' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Industries' }))
    expect(screen.getByRole('cell', { name: 'Mining' })).toBeInTheDocument()
  })

  it('surfaces the lowest-supported match category as the priority gap', () => {
    const run: MatchRun = {
      id: 'match-1', opportunity_id: 'opportunity-1', policy_version: 'test', input_digest: 'digest',
      lower_bound: 0.38, upper_bound: 0.71, coverage: 0.62, eligibility: 'unknown', assessments: [], created_at: '2026-08-04T00:00:00Z',
      components: { by_category: { Technical: { score: 0.76, coverage: 0.9, requirements: 5 }, Leadership: { score: 0.31, coverage: 0.4, requirements: 2 } } },
    }
    renderEnglish(<MatchWaterfall run={run} />)
    const breakdown = screen.getByLabelText('Requirement category breakdown')
    const articles = within(breakdown).getAllByRole('article')
    const priority = articles[0]
    expect(priority).toBeDefined()
    expect(within(priority!).getByText('Priority gap')).toBeInTheDocument()
    expect(within(priority!).getByText('Leadership')).toBeInTheDocument()
    expect(within(priority!).getByText('40% coverage · 2 requirements')).toBeInTheDocument()
  })

  it('keeps every table signal, filters live and links a facet to exact saved roles', () => {
    const open = vi.fn()
    const skills = Object.fromEntries(Array.from({ length: 22 }, (_, index) => [`Signal ${index}`, index < 4 ? 3 : 1]))
    const role = { id: 'role-1', title: 'Data lead', employer: 'Synthetic', requirements: [{ normalized_name: 'signal 0', label: 'Signal 0' }] } as Opportunity
    renderEnglish(<OpportunityLandscape data={{ denominator: 3, skills, seniority: {}, industries: {}, opportunities: [], warning: 'Counts describe only saved opportunities.' }} opportunities={[role]} onOpenRole={open} />)
    fireEvent.click(screen.getByRole('button', { name: 'Table' }))
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(23)
    fireEvent.change(screen.getByRole('combobox', { name: 'Minimum saved roles' }), { target: { value: '3' } })
    expect(screen.getAllByRole('row')).toHaveLength(5)
    fireEvent.change(screen.getByRole('textbox', { name: 'Find a landscape signal' }), { target: { value: 'Signal 0' } })
    expect(screen.getAllByRole('row')).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Signal 0' }))
    fireEvent.click(screen.getByRole('button', { name: /Data lead.*Synthetic/ }))
    expect(open).toHaveBeenCalledWith('role-1')
    fireEvent.change(screen.getByRole('textbox', { name: 'Find a landscape signal' }), { target: { value: 'nonexistent' } })
    expect(screen.getByText('No signals match these filters')).toBeInTheDocument()
    expect(screen.queryByLabelText('Roles behind this signal')).not.toBeInTheDocument()
  })
})
