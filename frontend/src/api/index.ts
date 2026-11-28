// src/api/index.ts

import './interceptors';

export { apiClient } from './axios';
export { API } from './endpoints';
export {
	requestUploadUrl,
	uploadViaFallback,
	uploadMediaFileToR2,
} from './media-upload.api';