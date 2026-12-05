import {BlockElementIcon} from '@sanity/icons/BlockElement'
import {ColorWheelIcon} from '@sanity/icons/ColorWheel'
import {DashboardIcon} from '@sanity/icons/Dashboard'
import {EnvelopeIcon} from '@sanity/icons/Envelope'
import {HomeIcon} from '@sanity/icons/Home'
import {ImagesIcon} from '@sanity/icons/Images'
import {ProjectsIcon} from '@sanity/icons/Projects'
import type {ComponentType} from 'react'
import type {StructureBuilder, StructureResolver} from 'sanity/structure'
import {ClientDashboard} from './components/ClientDashboard'
import {ProjectsBoard} from './components/ProjectsBoard'

const singleton = (
  S: StructureBuilder,
  typeName: string,
  title: string,
  icon: ComponentType,
) =>
  S.listItem()
    .id(typeName)
    .title(title)
    .icon(icon)
    .child(S.document().schemaType(typeName).documentId(typeName).title(title))

export const structure: StructureResolver = (S) =>
  S.list()
    .title('New Work website')
    .items([
      S.listItem()
        .id('start-here')
        .title('Overview')
        .icon(DashboardIcon)
        .child(S.component(ClientDashboard).id('client-dashboard').title('Overview')),
      S.divider(),
      singleton(S, 'workPage', 'Work page', HomeIcon),
      S.listItem()
        .id('work')
        .title('Projects')
        .icon(ProjectsIcon)
        .child(
          // A picture board of every Project, in columns by Project page;
          // a card opens its Project beside the board.
          S.component(ProjectsBoard)
            .id('projects-board')
            .title('Projects')
            .child((id) => S.document().documentId(id).schemaType('work')),
        ),
      S.listItem()
        .id('assets')
        .title('Asset library')
        .icon(ImagesIcon)
        .child(
          S.list()
            .title('Asset library')
            .items([
              S.documentTypeListItem('mediaItem').title('Everything'),
              S.listItem()
                .id('assets-loose')
                .title('Not in a Project')
                .child(S.documentList().id('assets-loose-list').title('Not in a Project').schemaType('mediaItem').filter('_type == "mediaItem" && kind in ["image", "video"] && !defined(project) && brandFile != true').defaultOrdering([{field: '_createdAt', direction: 'desc'}])),
              S.listItem()
                .id('assets-images')
                .title('Photos')
                .child(S.documentList().id('assets-images-list').title('Photos').schemaType('mediaItem').filter('_type == "mediaItem" && kind == "image" && brandFile != true').defaultOrdering([{field: 'title', direction: 'asc'}])),
              S.listItem()
                .id('assets-video')
                .title('Films')
                .child(S.documentList().id('assets-video-list').title('Films').schemaType('mediaItem').filter('_type == "mediaItem" && kind == "video" && brandFile != true').defaultOrdering([{field: 'title', direction: 'asc'}])),
              S.listItem()
                .id('assets-files')
                .title('Files')
                .child(S.documentList().id('assets-files-list').title('Files').schemaType('mediaItem').filter('_type == "mediaItem" && kind == "file" && brandFile != true').defaultOrdering([{field: 'title', direction: 'asc'}])),
              S.listItem()
                .id('assets-brand')
                .title('Brand files')
                .child(S.documentList().id('assets-brand-list').title('Brand files').schemaType('mediaItem').filter('_type == "mediaItem" && brandFile == true').defaultOrdering([{field: 'title', direction: 'asc'}])),
            ]),
        ),
      S.divider(),
      singleton(S, 'contactPage', 'Contact page', EnvelopeIcon),
      singleton(S, 'footerSettings', 'Footer', BlockElementIcon),
      singleton(S, 'siteSettings', 'Brand & navigation', ColorWheelIcon),
    ])
