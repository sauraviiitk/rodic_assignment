import api from '@/config/api';
import { API_ENDPOINTS } from '@/config/constants';
import type {
  ApiSuccessResponse,
  AuditLogEntry,
  CreateRFIPayload,
  RFI,
  RFIDetailResponse,
  RFIFilters,
  RFIListResponse,
  RFIPhoto,
  SyncRFIPayload,
  UpdateRFIPayload,
} from '@/types';

export async function getRFIs(filters: RFIFilters = {}): Promise<RFI[]> {
  const params: Record<string, string> = {};
  if (filters.status) params.status = filters.status;
  if (filters.package) params.package = filters.package;
  if (filters.layer) params.layer = filters.layer;
  if (filters.engineer) params.engineer = filters.engineer;

  const response = await api.get<ApiSuccessResponse<RFIListResponse>>(API_ENDPOINTS.RFIS, {
    params,
  });
  return response.data.data.rfis;
}

export async function getRFI(id: string): Promise<{ rfi: RFI; audit: AuditLogEntry[] }> {
  const response = await api.get<ApiSuccessResponse<RFIDetailResponse>>(
    API_ENDPOINTS.RFI_DETAIL(id)
  );
  return response.data.data;
}

export async function createRFI(payload: CreateRFIPayload): Promise<RFI> {
  const response = await api.post<ApiSuccessResponse<{ rfi: RFI }>>(
    API_ENDPOINTS.RFIS,
    payload
  );
  return response.data.data.rfi;
}

export async function uploadRFIPhoto(rfiId: string, photo: RFIPhoto): Promise<RFIPhoto> {
  if (!photo.url) throw new Error(`Photo ${photo.fileName || photo.id} has no image data`);
  const image = await fetch(photo.url);
  if (!image.ok) throw new Error(`Unable to read photo ${photo.fileName || photo.id}`);
  const blob = await image.blob();
  if (!['image/jpeg', 'image/png'].includes(blob.type)) {
    throw new Error(`Photo ${photo.fileName || photo.id} must be a JPEG or PNG`);
  }

  const formData = new FormData();
  const extension = blob.type === 'image/png' ? 'png' : 'jpg';
  formData.append('photoId', photo.id);
  formData.append('photo', blob, `${photo.id}.${extension}`);
  const response = await api.post<ApiSuccessResponse<{ photo: RFIPhoto }>>(
    API_ENDPOINTS.RFI_PHOTOS(rfiId),
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return response.data.data.photo;
}

export async function updateRFI(id: string, updates: UpdateRFIPayload): Promise<RFI> {
  const response = await api.patch<ApiSuccessResponse<{ rfi: RFI }>>(
    API_ENDPOINTS.RFI_DETAIL(id),
    updates
  );
  return response.data.data.rfi;
}

export async function submitRFI(id: string): Promise<RFI> {
  const response = await api.post<ApiSuccessResponse<{ rfi: RFI }>>(
    API_ENDPOINTS.RFI_SUBMIT(id)
  );
  return response.data.data.rfi;
}

export async function resubmitRFI(id: string): Promise<RFI> {
  const response = await api.post<ApiSuccessResponse<{ rfi: RFI }>>(
    API_ENDPOINTS.RFI_RESUBMIT(id)
  );
  return response.data.data.rfi;
}

export async function syncRFI(id: string, payload: SyncRFIPayload): Promise<RFI> {
  const response = await api.post<ApiSuccessResponse<{ rfi: RFI }>>(
    API_ENDPOINTS.RFI_SYNC(id),
    payload
  );
  return response.data.data.rfi;
}
