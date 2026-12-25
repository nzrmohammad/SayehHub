import { previewAdminApi } from './preview/preview-admin-api';
import { previewAdminOpsApi } from './preview/preview-admin-ops-api';
import { previewUserApi } from './preview/preview-user-api';

export const previewApi = {
  ...previewUserApi,
  ...previewAdminApi,
  ...previewAdminOpsApi,
};
