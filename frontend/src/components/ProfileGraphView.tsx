import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { useI18n } from '../i18n'
import type { ProfileGraphData } from '../types'
import { ErrorState, Loading } from './Primitives'
import { ProfessionalNetwork } from './Visualizations'

/** Load the tenant's graph only when requested, never on the overview's critical path. */
export default function ProfileGraphView() {
  const { t } = useI18n()
  const graph = useQuery({ queryKey: ['profile-graph'], queryFn: () => api<ProfileGraphData>('/api/profile/graph') })
  if (graph.isPending) return <Loading label={t('Mapping your professional twin')} />
  if (graph.error) return <ErrorState error={graph.error} retry={() => graph.refetch()} />
  return <ProfessionalNetwork data={graph.data.graph} />
}
