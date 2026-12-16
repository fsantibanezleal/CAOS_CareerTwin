import { SigmaContainer, useLoadGraph, useRegisterEvents, useSetSettings, useSigma } from '@react-sigma/core'
import Graph from 'graphology'
import forceAtlas2 from 'graphology-layout-forceatlas2'
import { Focus, RotateCcw, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { NodeHoverDrawingFunction, NodeLabelDrawingFunction } from 'sigma/rendering'
import { useI18n } from '../i18n'
import type { Landscape, MatchRun, Opportunity, OpportunityGraphData, ProfileGraphData } from '../types'
import { EChart, type ChartTokens } from './EChart'
import { EmptyState } from './Primitives'

/** Resolve a design token to the string a canvas renderer can use. */
function token(name: string, fallback = '#808080'): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

/** Node-type hues, drawn from the categorical scale in tokens.css so they follow the theme. */
function nodePalette(): Record<string, string> {
  const indigo = token('--viz-1')
  const teal = token('--viz-2')
  const orange = token('--viz-3')
  const magenta = token('--viz-4')
  const yellow = token('--viz-5')
  const green = token('--viz-6')
  const blue = token('--viz-7')
  const red = token('--viz-8')
  return {
    profile: indigo, skill: teal, experience: orange, education: magenta,
    accomplishment: yellow, evidence: green, source: blue, requirement: red,
    opportunity: indigo, employer: blue, industry: magenta, seniority: orange,
    location: green, work_mode: teal, target_set: yellow, unknown: token('--faint'),
  }
}

type GraphThemeTokens = {
  label: string
  surface: string
  line: string
  edge: string
  focusedEdge: string
  dimmedNode: string
}

// Canvas renderers cannot consume CSS custom properties directly, so the tokens are
// resolved to strings here. They are READ rather than duplicated: the previous literals
// carried an instruction to keep them aligned with the stylesheet by hand, which is a
// sync that was never performed and left every graph on a navy canvas in the old hues.
function currentGraphTheme(): GraphThemeTokens {
  return {
    label: token('--text'),
    surface: token('--surface'),
    line: token('--line'),
    edge: token('--faint'),
    focusedEdge: token('--accent'),
    dimmedNode: token('--surface-3'),
  }
}

function useGraphTheme(): GraphThemeTokens {
  const [tokens, setTokens] = useState(currentGraphTheme)
  useEffect(() => {
    const observer = new MutationObserver(() => setTokens(currentGraphTheme()))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])
  return tokens
}

function graphNodeLabel(tokens: GraphThemeTokens): NodeLabelDrawingFunction {
  return (context, data, settings) => {
    if (typeof data.label !== 'string' || !data.label) return
    const limit = context.canvas.clientWidth <= 480 ? 18 : 30
    const label = data.label.length > limit ? `${data.label.slice(0, limit - 1).trimEnd()}\u2026` : data.label
    context.fillStyle = tokens.label
    context.font = `${settings.labelWeight} ${settings.labelSize}px ${settings.labelFont}`
    context.fillText(label, data.x + data.size + 3, data.y + settings.labelSize / 3)
  }
}

function graphNodeHover(tokens: GraphThemeTokens): NodeHoverDrawingFunction {
  return (context, data, settings) => {
    if (typeof data.label !== 'string' || !data.label) return
    context.save()
    context.font = `${settings.labelWeight} ${settings.labelSize}px ${settings.labelFont}`
    const left = data.x + data.size
    const top = data.y - settings.labelSize / 2 - 4
    const width = context.measureText(data.label).width + 10
    const height = settings.labelSize + 8
    context.beginPath()
    context.roundRect(left, top, width, height, 6)
    context.fillStyle = tokens.surface
    context.fill()
    context.strokeStyle = tokens.line
    context.lineWidth = 1
    context.stroke()
    context.fillStyle = tokens.label
    context.fillText(data.label, data.x + data.size + 3, data.y + settings.labelSize / 3)
    context.restore()
  }
}

type GraphNode = ProfileGraphData['graph']['nodes'][number]
type GraphEdge = ProfileGraphData['graph']['edges'][number]

function stablePosition(id: string) {
  let hash = 2166136261
  for (const character of id) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
  const normalized = hash >>> 0
  const angle = (normalized % 3600) / 3600 * Math.PI * 2
  const radius = 0.65 + ((normalized >>> 8) % 1000) / 1000
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
}

function RelationshipGraphLoader({ data, edgeColor }: { data: ProfileGraphData['graph']; edgeColor: string }) {
  const loadGraph = useLoadGraph()
  useEffect(() => {
    const graph = new Graph({ multi: true, type: 'undirected' })
    data.nodes.forEach((node) => {
      const position = node.type === 'profile' ? { x: 0, y: 0 } : stablePosition(node.id)
      graph.addNode(node.id, {
        label: node.label,
        nodeType: node.type,
        record: node,
        x: position.x,
        y: position.y,
        fixed: node.type === 'profile',
        size: node.type === 'profile' ? 18 : node.type === 'opportunity' || node.type === 'target_set' ? 11 : 7 + Number(node['strength'] ?? 0) * 7,
        color: nodePalette()[node.type] ?? nodePalette().unknown,
      })
    })
    data.edges.forEach((edge, index) => {
      if (graph.hasNode(edge.source) && graph.hasNode(edge.target)) {
        graph.addEdgeWithKey(edge.id || `edge-${index}`, edge.source, edge.target, {
          color: edgeColor, size: Math.max(0.8, Number(edge['weight'] ?? 1) * 1.5), relation: String(edge['type'] ?? 'related'), record: edge,
        })
      }
    })
    if (graph.order > 2 && graph.size > 0 && graph.order <= 350) {
      const inferred = forceAtlas2.inferSettings(graph)
      forceAtlas2.assign(graph, {
        iterations: Math.min(180, 50 + graph.order),
        settings: {
          ...inferred,
          barnesHutOptimize: graph.order > 80,
          gravity: 1.35,
          scalingRatio: Math.max(3, Math.sqrt(graph.order) * 1.4),
          slowDown: 4,
          strongGravityMode: true,
        },
      })
    }
    graph.forEachNode((id, attributes) => {
      const degree = graph.degree(id)
      graph.setNodeAttribute(id, 'degree', degree)
      graph.setNodeAttribute(id, 'size', attributes.nodeType === 'profile' ? 19 : attributes.nodeType === 'opportunity' || attributes.nodeType === 'target_set' ? 10 + Math.sqrt(Math.max(1, degree)) * 3 : 6 + Math.sqrt(Math.max(1, degree)) * 3 + Number(attributes.record?.strength ?? 0) * 4)
    })
    loadGraph(graph)
  }, [data, edgeColor, loadGraph])
  return null
}

function RelationshipGraphController({ query, type, selected, focusSelection, resetSignal, theme, onSelect }: { query: string; type: string; selected?: string; focusSelection: boolean; resetSignal: number; theme: GraphThemeTokens; onSelect: (id?: string) => void }) {
  const sigma = useSigma()
  const registerEvents = useRegisterEvents()
  const setSettings = useSetSettings()
  const [hovered, setHovered] = useState<string>()
  useEffect(() => registerEvents({
    enterNode: ({ node }) => setHovered(node),
    leaveNode: () => setHovered(undefined),
    clickNode: ({ node }) => onSelect(node),
    clickStage: () => onSelect(undefined),
  }), [onSelect, registerEvents])
  useEffect(() => {
    const graph = sigma.getGraph()
    const contextNode = hovered ?? (focusSelection ? selected : undefined)
    const neighbors = contextNode ? new Set([contextNode, ...graph.neighbors(contextNode)]) : undefined
    const normalized = query.trim().toLocaleLowerCase()
    setSettings({
      nodeReducer: (node, attributes) => {
        const result = { ...attributes }
        const matchesType = !type || attributes.nodeType === type
        const matchesQuery = !normalized || String(attributes.label ?? '').toLocaleLowerCase().includes(normalized)
        if (!matchesType || !matchesQuery || (neighbors && !neighbors.has(node))) {
          result.color = theme.dimmedNode
          result.label = ''
        }
        if (node === hovered || node === selected) {
          result.highlighted = true
          result.size = Number(attributes.size ?? 8) * 1.35
          result.zIndex = 2
        }
        return result
      },
      edgeReducer: (edge, attributes) => {
        const result = { ...attributes }
        if (contextNode && !graph.extremities(edge).includes(contextNode)) {
          result.hidden = true
        } else if (contextNode) {
          result.color = theme.focusedEdge
          result.size = Number(attributes.size ?? 1) * 1.8
        }
        return result
      },
    })
    sigma.refresh()
  }, [focusSelection, hovered, query, selected, setSettings, sigma, theme, type])
  useEffect(() => {
    void sigma.getCamera().animatedReset({ duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 350 })
  }, [resetSignal, sigma])
  return null
}

function GraphMatrix({ nodes, edges, onSelect }: { nodes: GraphNode[]; edges: GraphEdge[]; onSelect: (id: string) => void }) {
  const { t } = useI18n()
  const ranked = useMemo(() => [...nodes].sort((left, right) => {
    const degree = (id: string) => edges.filter((edge) => edge.source === id || edge.target === id).length
    return degree(right.id) - degree(left.id) || left.label.localeCompare(right.label)
  }).slice(0, 28), [edges, nodes])
  const edgeMap = useMemo(() => new Map(edges.flatMap((edge) => [[`${edge.source}|${edge.target}`, edge], [`${edge.target}|${edge.source}`, edge]])), [edges])
  return <div className="graph-matrix-shell" role="region" aria-label={t('Degree-ranked adjacency matrix')}><p>{t('Showing the {count} most connected visible entities. Select a row or cell to inspect it.', { count: ranked.length })}</p><div className="graph-matrix" style={{ gridTemplateColumns: `minmax(170px, 1fr) repeat(${ranked.length}, 26px)` }}><span />{ranked.map((node) => <button key={`head-${node.id}`} className="matrix-node-head" title={node.label} aria-label={t('Inspect {label}', { label: node.label })} onClick={() => onSelect(node.id)}><i style={{ background: nodePalette()[node.type] ?? nodePalette().unknown }} /></button>)}{ranked.map((row) => <div className="matrix-line" key={row.id} style={{ gridColumn: `1 / span ${ranked.length + 1}`, gridTemplateColumns: `minmax(170px, 1fr) repeat(${ranked.length}, 26px)` }}><button className="matrix-label" onClick={() => onSelect(row.id)}>{row.label}</button>{ranked.map((column) => { const edge = edgeMap.get(`${row.id}|${column.id}`); const label = edge ? `${row.label} · ${String(edge['type'] ?? 'related')} · ${column.label}` : `${row.label} / ${column.label}`; return <button key={column.id} className={`matrix-cell ${edge ? 'linked' : ''}`} style={edge ? { background: nodePalette()[row.type] ?? nodePalette().unknown, opacity: 0.35 + Number(edge['weight'] ?? 0.5) * 0.5 } : undefined} title={label} aria-label={label} onClick={() => onSelect(edge ? row.id : column.id)} /> })}</div>)}</div></div>
}

function GraphInspector({ data, selectedId, variant, onSelect, onClose }: { data: ProfileGraphData['graph']; selectedId?: string; variant: 'profile' | 'opportunity'; onSelect: (id: string) => void; onClose: () => void }) {
  const { t } = useI18n()
  useEffect(() => {
    if (selectedId && window.matchMedia('(max-width: 1100px)').matches) document.querySelector('.graph-inspector.open')?.scrollIntoView({ block: 'nearest' })
  }, [selectedId])
  const record = data.nodes.find((node) => node.id === selectedId)
  // Structural strength values arrange the drawing; they are not measurements.
  // Only a skill level is shown as strength, and evidence carries its supplied confidence.
  const selected = record && {
    ...record,
    strength: record.type === 'skill' ? record['strength'] : undefined,
    confidence: record.type === 'evidence' ? record['confidence'] ?? record['strength'] : record['confidence'],
  }
  const selectedEdges = selected ? data.edges.filter((edge) => edge.source === selected.id || edge.target === selected.id) : []
  const metadata = (key: string, value: unknown) => {
    if (['status', 'source_kind', 'claim_type', 'category', 'importance'].includes(key)) {
      if (typeof value === 'string') return t(value)
      if (Array.isArray(value)) return value.map((item) => t(String(item))).join(', ')
    }
    return typeof value === 'object' ? JSON.stringify(value) : String(value)
  }
  const other = (edge: GraphEdge) => data.nodes.find((node) => node.id === (edge.source === selectedId ? edge.target : edge.source))
  return <aside className={`graph-inspector ${selected ? 'open' : ''}`} aria-live="polite">{selected ? <><header><div><span><i style={{ background: nodePalette()[selected.type] ?? nodePalette().unknown }} />{t(selected.type)}</span><h3>{selected.label}</h3></div><button className="icon-button" onClick={onClose} aria-label={t('Close graph inspector')}><X /></button></header><div className="inspector-metrics">{selected['strength'] !== undefined && <span><b>{Math.round(Number(selected['strength']) * 100)}%</b>{t('Strength')}</span>}{selected['confidence'] !== undefined && <span><b>{Math.round(Number(selected['confidence']) * 100)}%</b>{t('Confidence')}</span>}<span><b>{selectedEdges.length}</b>{t('Connections')}</span></div><dl>{Object.entries(selected).filter(([key, value]) => !['id', 'label', 'type', 'strength', 'confidence'].includes(key) && value !== undefined && value !== null && value !== '').map(([key, value]) => <div key={key}><dt>{t(key.replaceAll('_', ' '))}</dt><dd>{metadata(key, value)}</dd></div>)}</dl><section><h4>{t('Typed relationships')}</h4>{selectedEdges.length ? selectedEdges.map((edge) => { const neighbor = other(edge); return <button key={edge.id} onClick={() => neighbor && onSelect(neighbor.id)}><span>{t(String(edge['type'] ?? 'related'))}</span><b>{neighbor?.label}</b></button> }) : <p>{t('No typed relationships for this entity.')}</p>}</section></> : <div className="inspector-empty"><h3>{t(variant === 'profile' ? 'Inspect an evidence path' : 'Inspect a search relationship')}</h3><p>{t(variant === 'profile' ? 'Select a node to see its exact metadata and typed relationships. Hover to isolate its neighborhood.' : 'Select a node to inspect how roles, requirements, employers, and search scenarios connect.')}</p></div>}</aside>
}

function RelationshipAtlas({ data: canonicalData, variant }: { data: ProfileGraphData['graph']; variant: 'profile' | 'opportunity' }) {
  const { t } = useI18n()
  const data = useMemo(() => ({ ...canonicalData, nodes: canonicalData.nodes.map((node) => node.type === 'work_mode' ? { ...node, label: t(node.label) } : node) }), [canonicalData, t])
  const graphTheme = useGraphTheme()
  const [lens, setLens] = useState<'network' | 'matrix' | 'table'>('network')
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [selectedId, setSelectedId] = useState<string>()
  const [focusSelection, setFocusSelection] = useState(false)
  const [resetSignal, setResetSignal] = useState(0)
  const types = useMemo(() => [...new Set(data.nodes.map((node) => node.type))].sort(), [data.nodes])
  const visibleNodes = useMemo(() => data.nodes.filter((node) => (!type || node.type === type) && (!query.trim() || node.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))), [data.nodes, query, type])
  const sigmaSettings = useMemo(() => ({ renderEdgeLabels: false, labelDensity: 0.05, labelGridCellSize: 150, labelRenderedSizeThreshold: 11, labelSize: 12, labelWeight: '600', labelColor: { color: graphTheme.label }, defaultEdgeColor: graphTheme.edge, defaultDrawNodeLabel: graphNodeLabel(graphTheme), defaultDrawNodeHover: graphNodeHover(graphTheme), allowInvalidContainer: true, enableEdgeEvents: true, zIndex: true }), [graphTheme])
  const activeSelectedId = selectedId && data.nodes.some((node) => node.id === selectedId) ? selectedId : undefined
  const inspector = <GraphInspector data={data} selectedId={activeSelectedId} variant={variant} onSelect={setSelectedId} onClose={() => { setSelectedId(undefined); setFocusSelection(false) }} />
  if (!data.nodes.length) return <EmptyState title={t(variant === 'profile' ? 'Your constellation is waiting' : 'Your opportunity network is waiting')} description={t(variant === 'profile' ? 'Confirm evidence and add skills to connect your professional story.' : 'Capture opportunities and review their requirements to reveal your search network.')} />
  return (
    <div className="visual-stack">
      <div className="visual-toolbar graph-tools"><label className="graph-search"><Search /><input value={query} onChange={(event) => setQuery(event.target.value)} aria-label={t('Search graph entities')} placeholder={t(variant === 'profile' ? 'Find an entity or evidence claim…' : 'Find a role, employer, or requirement…')} /></label><select value={type} onChange={(event) => setType(event.target.value)} aria-label={t('Filter graph by entity type')}><option value="">{t('All entity types')}</option>{types.map((item) => <option key={item} value={item}>{t(item)}</option>)}</select><div className="segmented"><button className={lens === 'network' ? 'active' : ''} aria-pressed={lens === 'network'} onClick={() => setLens('network')}>{t('Network')}</button><button className={lens === 'matrix' ? 'active' : ''} aria-pressed={lens === 'matrix'} onClick={() => setLens('matrix')}>{t('Matrix')}</button><button className={lens === 'table' ? 'active' : ''} aria-pressed={lens === 'table'} onClick={() => setLens('table')}>{t('Table')}</button></div><span aria-live="polite">{t('{visible} of {nodes} nodes · {edges} typed links', { visible: visibleNodes.length, nodes: data.nodes.length, edges: data.edges.length })}</span></div>
      {lens === 'table' ? (
        <div className="graph-alt-layout"><div className="table-scroll"><table><thead><tr><th>{t('Entity')}</th><th>{t('Type')}</th><th>{t('Connections')}</th></tr></thead><tbody>{visibleNodes.map((node) => <tr key={node.id}><td><button className="graph-table-entity" onClick={() => setSelectedId(node.id)}>{node.label}</button></td><td><span className={`entity-dot type-${node.type}`} />{t(node.type)}</td><td>{data.edges.filter((edge) => edge.source === node.id || edge.target === node.id).length}</td></tr>)}</tbody></table>{!visibleNodes.length && <EmptyState title={t('No entities match these filters')} description={t('Clear the search or entity-type filter to restore the graph universe.')} />}</div>{inspector}</div>
      ) : lens === 'matrix' ? <div className="graph-alt-layout"><GraphMatrix nodes={visibleNodes} edges={data.edges} onSelect={setSelectedId} />{inspector}</div> : (
        <div className="graph-workbench">
        <div className="sigma-stage" role="figure" aria-label={t(variant === 'profile' ? 'Interactive professional evidence network' : 'Interactive opportunity knowledge network')}>
          <SigmaContainer settings={sigmaSettings}><RelationshipGraphLoader data={data} edgeColor={graphTheme.edge} /><RelationshipGraphController query={query} type={type} selected={activeSelectedId} focusSelection={focusSelection} resetSignal={resetSignal} theme={graphTheme} onSelect={setSelectedId} /></SigmaContainer>
          <div className="graph-camera-controls"><button className="icon-button" onClick={() => setResetSignal((value) => value + 1)} aria-label={t('Fit graph to view')} title={t('Fit graph to view')}><RotateCcw /></button><button className={`icon-button ${focusSelection ? 'active' : ''}`} disabled={!activeSelectedId} aria-pressed={focusSelection} onClick={() => setFocusSelection((value) => !value)} aria-label={t('Focus selected neighborhood')} title={t('Focus selected neighborhood')}><Focus /></button></div>
          <div className="graph-legend">{types.map((item) => <button key={item} className={type === item ? 'active' : ''} aria-pressed={type === item} onClick={() => setType(type === item ? '' : item)}><i style={{ background: nodePalette()[item] ?? nodePalette().unknown }} />{t(item)}</button>)}</div>
        </div>
        {inspector}
        </div>
      )}
    </div>
  )
}

export function OpportunityNetwork({ data }: { data: OpportunityGraphData['graph'] }) {
  return <RelationshipAtlas data={data} variant="opportunity" />
}

/** Inspect the seeker's evidence paths without treating an interactive graph as an image. */
export function ProfessionalNetwork({ data }: { data: ProfileGraphData['graph'] }) {
  return <RelationshipAtlas data={data} variant="profile" />
}

/** Explore saved-role signals, then inspect the exact roles behind a selected facet. */
export function OpportunityLandscape({ data, opportunities = [], onOpenRole }: { data: Landscape; opportunities?: Opportunity[]; onOpenRole?: (id: string) => void }) {
  const { plural, t } = useI18n()
  const [lens, setLens] = useState<'skills' | 'seniority' | 'industries'>('skills')
  const [query, setQuery] = useState('')
  const [minimum, setMinimum] = useState(1)
  const [tableOnly, setTableOnly] = useState(false)
  const [selected, setSelected] = useState<string>()
  const selectionRef = useRef<HTMLElement>(null)
  useEffect(() => { if (selected) selectionRef.current?.scrollIntoView({ block: 'nearest' }) }, [selected])
  const ranked = (values: Record<string, number>) => Object.entries(values).sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
  const skillEntries = ranked(data.skills)
  const seniorityEntries = ranked(data.seniority)
  const industryEntries = ranked(data.industries)
  if (!data.denominator) return <EmptyState title={t('Your opportunity landscape is empty')} description={t('Capture jobs from a URL, file, or manual entry to see patterns across your own search.')} />
  const entries = lens === 'skills' ? skillEntries : lens === 'seniority' ? seniorityEntries : industryEntries
  const activeEntries = entries.filter(([name, count]) => count >= minimum && name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  // A chart is ranked and bounded; the table retains the complete filtered set.
  const chartEntries = activeEntries.slice(0, 18)
  const selectedFacet = activeEntries.some(([name]) => name === selected) ? selected : undefined
  const relatedRoles = selectedFacet ? opportunities.filter((role) => lens === 'skills'
    ? role.requirements.some((requirement) => (requirement.normalized_name || requirement.label).toLocaleLowerCase() === selectedFacet.toLocaleLowerCase())
    : (lens === 'seniority' ? role.seniority : role.industry) === selectedFacet) : []
  const chooseLens = (value: typeof lens) => { setLens(value); setSelected(undefined); setQuery('') }
  const chooseFacet = (name: string) => setSelected((current) => current === name ? undefined : name)
  const option = (tokens: ChartTokens) => ({
    tooltip: { trigger: 'axis', backgroundColor: tokens.surface, borderColor: tokens.line, textStyle: { color: tokens.text }, valueFormatter: (value: number) => `${value} · ${Math.round(value / data.denominator * 100)}%` },
    grid: { left: 8, right: 38, top: 20, bottom: 32, containLabel: true },
    xAxis: { type: 'value', minInterval: 1, axisLabel: { color: tokens.muted }, axisLine: { lineStyle: { color: tokens.line } }, splitLine: { lineStyle: { color: tokens.line } } },
    yAxis: { type: 'category', data: chartEntries.map(([name]) => name).reverse(), axisLabel: { color: tokens.text, width: 115, overflow: 'truncate' } },
    series: [{ name: t(lens === 'skills' ? 'Recurring requirements' : lens === 'seniority' ? 'Seniority signals' : 'Industry signals'), type: 'bar', data: chartEntries.map(([name, count]) => ({ value: count, name, itemStyle: { opacity: !selectedFacet || selectedFacet === name ? 1 : 0.4 } })).reverse(), itemStyle: { color: lens === 'skills' ? tokens.cyan : lens === 'seniority' ? tokens.violet : tokens.amber, borderRadius: [0, 7, 7, 0] }, label: { show: true, position: 'right', color: tokens.text } }],
  })
  return (
    <div className="visual-stack">
      <div className="visual-toolbar"><div className="segmented chart-lens-switcher" aria-label={t('Opportunity landscape lens')}>{(['skills', 'seniority', 'industries'] as const).map((value) => <button key={value} className={lens === value ? 'active' : ''} aria-pressed={lens === value} onClick={() => chooseLens(value)}>{t(value === 'skills' ? 'Skills' : value === 'seniority' ? 'Seniority' : 'Industries')}</button>)}</div><span>{t('Counts and share of {count} saved roles', { count: data.denominator })}</span></div>
      <div className="landscape-controls">
        <label className="search-field"><Search aria-hidden /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t('Find a landscape signal')} aria-label={t('Find a landscape signal')} /></label>
        <label>{t('Minimum saved roles')}<select value={minimum} onChange={(event) => setMinimum(Number(event.target.value))}>{[...new Set([1, 2, 3, 5, 10, data.denominator])].filter((count) => count <= data.denominator).sort((a, b) => a - b).map((count) => <option key={count} value={count}>{count}</option>)}</select></label>
        <div className="segmented" aria-label={t('Landscape display')}><button aria-pressed={!tableOnly} className={!tableOnly ? 'active' : ''} onClick={() => setTableOnly(false)}>{t('Chart')}</button><button aria-pressed={tableOnly} className={tableOnly ? 'active' : ''} onClick={() => setTableOnly(true)}>{t('Table')}</button></div>
      </div>
      {!tableOnly && !!chartEntries.length && <EChart className="echart landscape-chart" ariaLabel={t('{lens} across saved opportunity research', { lens: t(lens) })} option={option} onSelect={(selection) => { const item = [...chartEntries].reverse()[selection.dataIndex]; if (item) chooseFacet(item[0]) }} description={t('Select a bar or table signal to inspect the saved roles behind it.')} />}
      {!activeEntries.length && <EmptyState title={t('No signals match these filters')} description={t('Lower the minimum or clear the search to restore the saved-role signals.')} />}
      <div className="insight-strip"><b>{plural(data.denominator, '{count} saved opportunity', '{count} saved opportunities')}</b><span>{plural(industryEntries.length, '{count} industry', '{count} industries')}</span><span>{plural(skillEntries.length, '{count} recurring skill signal shown', '{count} recurring skill signals shown')}</span></div>
      <details className="chart-data" open={tableOnly || undefined}><summary>{t('Read this landscape as a table')}</summary><div className="table-scroll"><table><thead><tr><th>{t(lens === 'skills' ? 'Skill' : lens === 'seniority' ? 'Seniority' : 'Industry')}</th><th>{t('Saved roles')}</th><th>{t('Share of saved set')}</th></tr></thead><tbody>{activeEntries.map(([name, count]) => <tr key={name}><td>{onOpenRole ? <button className="landscape-facet" aria-pressed={selectedFacet === name} onClick={() => chooseFacet(name)}>{name}</button> : name}</td><td>{count}</td><td>{Math.round(count / data.denominator * 100)}%</td></tr>)}</tbody></table></div></details>
      {selectedFacet && onOpenRole && <section ref={selectionRef} className="landscape-selection" aria-label={t('Roles behind this signal')}><header><h3>{selectedFacet}</h3><button className="icon-button" aria-label={t('Clear signal selection')} onClick={() => setSelected(undefined)}><X /></button></header><p role="status">{t('{count} saved roles with this signal. Select a role to review its requirements.', { count: relatedRoles.length })}</p><div className="landscape-role-list">{relatedRoles.map((role) => <button key={role.id} onClick={() => onOpenRole(role.id)}><b>{role.title}</b><small>{role.employer || t('Employer unknown')}</small></button>)}</div></section>}
      <p className="chart-warning">{t('Chart shows the top {count} filtered signals; the table contains all {total}.', { count: chartEntries.length, total: activeEntries.length })}</p>
      <p className="chart-warning">{t(data.warning)}</p>
    </div>
  )
}

export function MatchWaterfall({ run }: { run: MatchRun }) {
  const { t } = useI18n()
  const categories = Object.entries(run.components.by_category ?? {})
  const values = categories.map(([, value]) => Math.round(value.score * 100))
  const rankedGaps = [...categories].sort((left, right) => left[1].score - right[1].score || left[0].localeCompare(right[0]))
  return (
    <div className="visual-stack">
      {categories.length ? <EChart className="echart match-chart" ariaLabel={t('Evidence alignment by requirement category chart')} option={(tokens) => ({
        tooltip: { trigger: 'axis', backgroundColor: tokens.surface, borderColor: tokens.line, textStyle: { color: tokens.text }, valueFormatter: (value: number) => `${value}%` },
        radar: { indicator: categories.map(([name]) => ({ name, max: 100 })), axisName: { color: tokens.text }, axisLine: { lineStyle: { color: tokens.line } }, splitLine: { lineStyle: { color: tokens.line } }, splitArea: { areaStyle: { color: [`${tokens.cyan}08`, `${tokens.violet}10`] } } },
        series: [{ type: 'radar', data: [{ value: values, name: t('Evidence alignment'), areaStyle: { color: `${tokens.cyan}38` }, lineStyle: { color: tokens.cyan, width: 2 }, itemStyle: { color: tokens.violet } }] }],
      })} /> : <EmptyState title={t('No category shape yet')} description={t('Run a match with reviewed requirements to compare alignment by category.')} />}
      {!!rankedGaps.length && <div className="category-breakdown" aria-label={t('Requirement category breakdown')}>{rankedGaps.map(([name, value], index) => <article key={name}><span>{index === 0 ? t('Priority gap') : t('Category')}</span><b>{name}</b><strong>{Math.round(value.score * 100)}%</strong><small>{t('{coverage}% coverage · {requirements} requirements', { coverage: Math.round(value.coverage * 100), requirements: value.requirements })}</small><i style={{ width: `${value.score * 100}%` }} /></article>)}</div>}
      <div className="uncertainty-band" aria-label={t('Alignment interval {lower} to {upper} percent', { lower: Math.round(run.lower_bound * 100), upper: Math.round(run.upper_bound * 100) })}><span style={{ left: `${run.lower_bound * 100}%`, width: `${(run.upper_bound - run.lower_bound) * 100}%` }} /><i style={{ left: `${run.coverage * 100}%` }} /><small>{t('Known evidence coverage {coverage}% · plausible interval {lower}–{upper}%', { coverage: Math.round(run.coverage * 100), lower: Math.round(run.lower_bound * 100), upper: Math.round(run.upper_bound * 100) })}</small></div>
    </div>
  )
}
