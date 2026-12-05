import {ALL_FIELDS_GROUP, type FieldGroupDefinition} from 'sanity'

export const hiddenAllFieldsGroup: FieldGroupDefinition = {
  ...ALL_FIELDS_GROUP,
  hidden: true,
}
