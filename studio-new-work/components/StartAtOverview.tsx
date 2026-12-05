import {useEffect} from 'react'
import type {ActiveToolLayoutProps} from 'sanity'
import {useRouter, useRouterState} from 'sanity/router'

/**
 * Opening the Studio (or Website content with nothing chosen) shows the
 * Overview instead of an empty space beside the menu. Links to a document or
 * a list are left alone.
 */
export function StartAtOverview(props: ActiveToolLayoutProps) {
  const {navigate} = useRouter()
  const state = useRouterState() as {panes?: unknown[]; intent?: unknown} | undefined
  const isStructure = props.activeTool.name === 'structure'
  const empty = !state?.intent && !(state?.panes && state.panes.length > 0)
  useEffect(() => {
    if (isStructure && empty) navigate({panes: [[{id: 'start-here'}]]}, {replace: true})
  }, [isStructure, empty, navigate])
  return props.renderDefault(props)
}
