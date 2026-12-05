import {LaunchIcon} from '@sanity/icons/Launch'
import {Box, Button, Card, Flex, Stack, Text} from '@sanity/ui'
import {useEffect, useState} from 'react'
import {useClient, useReferenceInputOptions, type ObjectInputProps} from 'sanity'
import {useRouter} from 'sanity/router'
import {SANITY_API_VERSION} from '../sanity.constants'
import {PROJECT_PAGE_OPTIONS, projectPage} from '../schemaTypes/projectPage'

type LinkedProject = {
  _id: string
  title?: string
  pageStatus?: string
  template?: string
  unlisted?: boolean
}

const PROJECT_QUERY = `*[_id == $assetId][0].project->{_id, title, pageStatus, template, unlisted}`

function useLinkedProject(assetId: string | undefined): LinkedProject | null | undefined {
  const client = useClient({apiVersion: SANITY_API_VERSION})
  const [project, setProject] = useState<LinkedProject | null>()
  useEffect(() => {
    if (!assetId) {
      setProject(null)
      return undefined
    }
    let current = true
    client.fetch<LinkedProject | null>(PROJECT_QUERY, {assetId})
      .then((result) => { if (current) setProject(result) })
      .catch(() => { if (current) setProject(null) })
    return () => { current = false }
  }, [assetId, client])
  return project
}

/**
 * A Front gallery entry, with the Project it belongs to above the fields:
 * where its page stands, what the card opens, and a button that opens the
 * Project beside the gallery.
 */
export function PlacementInput(props: ObjectInputProps) {
  const value = props.value as {asset?: {_ref?: string}} | undefined
  const assetId = value?.asset?._ref?.replace(/^drafts\./u, '')
  const project = useLinkedProject(assetId)
  const {onEditReference} = useReferenceInputOptions()
  const router = useRouter()
  const pinboard = props.path.some((segment) => segment === 'behindTheScenes')

  if (!project) return props.renderDefault(props)

  const page = projectPage(project)
  const projectId = project._id.replace(/^drafts\./u, '')
  const openProject = () => {
    if (onEditReference) {
      onEditReference({parentRefPath: [...props.path, 'asset'], id: projectId, type: 'work', template: {id: 'work'}})
    } else {
      router.navigateIntent('edit', {id: projectId, type: 'work'})
    }
  }
  const opens = page === 'notYet'
    ? 'Clicking this card opens a pop-up of its photo or film. It will open the Project page once that page is set to Live.'
    : page === 'byLink'
      ? 'This Project’s page is shared by link only, so this card is not shown on the homepage.'
      : 'Clicking this card opens the Project page.'

  return (
    <Stack gap={5}>
      <Card padding={3} radius={2} border tone={page === 'byLink' ? 'caution' : 'default'}>
        <Flex gap={3} align="center">
          <Stack gap={2} flex={1}>
            <Text size={1} weight="semibold">{project.title || 'Untitled Project'}</Text>
            <Text size={1} muted>
              {PROJECT_PAGE_OPTIONS.find((option) => option.value === page)?.short}
            </Text>
            {pinboard ? null : <Text size={1} muted>{opens}</Text>}
          </Stack>
          <Box>
            <Button mode="ghost" fontSize={1} padding={2} icon={LaunchIcon} text="Open project" onClick={openProject} />
          </Box>
        </Flex>
      </Card>
      {props.renderDefault(props)}
    </Stack>
  )
}
