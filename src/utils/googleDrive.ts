export interface DriveFolderInfo {
  id: string;
  name: string;
  webViewLink: string;
  createdTime?: string;
}

export class DriveAuthError extends Error {
  reason: 'expired' | 'missing_scope';
  constructor(
    message = 'Sesi Google Drive berakhir. Silakan masuk ulang.',
    reason: 'expired' | 'missing_scope' = 'expired'
  ) {
    super(message);
    this.name = 'DriveAuthError';
    this.reason = reason;
  }
}

export class DriveApiError extends Error {
  status: number;
  reason: string;
  constructor(message: string, status: number, reason: string) {
    super(message);
    this.name = 'DriveApiError';
    this.status = status;
    this.reason = reason;
  }
}

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

function escapeDriveQuery(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function extractDriveErrorInfo(json: unknown): { message: string; reason: string } {
  const obj = json as {
    error?: {
      message?: string;
      status?: string;
      errors?: Array<{ reason?: string; message?: string }>;
      details?: Array<{ reason?: string }>;
    };
  };
  const message =
    obj?.error?.message || obj?.error?.errors?.[0]?.message || '';
  const reason =
    obj?.error?.errors?.[0]?.reason ||
    obj?.error?.details?.[0]?.reason ||
    obj?.error?.status ||
    '';
  return { message, reason };
}

function mapDriveErrorMessage(status: number, reason: string, rawMessage: string): string {
  if (reason === 'accessNotConfigured' || rawMessage.includes('has not been used in project') || rawMessage.includes('is disabled')) {
    return 'Google Drive API belum aktif pada proyek Google Cloud ini. Aktifkan Google Drive API di Google Cloud Console lalu coba lagi.';
  }
  if (reason === 'storageQuotaExceeded') {
    return 'Penyimpanan Google Drive akun ini sudah penuh. Kosongkan ruang atau ganti ke akun Google lain.';
  }
  if (reason === 'rateLimitExceeded' || reason === 'userRateLimitExceeded') {
    return 'Terlalu banyak permintaan ke Google Drive dalam waktu singkat. Tunggu sebentar lalu coba lagi.';
  }
  if (reason === 'domainPolicy' || reason === 'sharingRateLimitExceeded') {
    return 'Kebijakan akun Google ini membatasi berbagi link publik folder.';
  }
  if (status === 403) {
    return `Akses ke Google Drive ditolak (${rawMessage || reason || 'HTTP 403'}). Coba hubungkan ulang atau ganti akun Google.`;
  }
  if (status === 404) {
    return 'Folder atau file di Google Drive tidak ditemukan (mungkin sudah dihapus).';
  }
  if (status >= 500) {
    return 'Server Google Drive sedang mengalami gangguan sementara. Silakan coba beberapa saat lagi.';
  }
  return rawMessage ? `Google Drive error: ${rawMessage}` : `Gagal terhubung ke Google Drive (HTTP ${status}).`;
}

async function handleDriveResponse(res: Response): Promise<Response> {
  if (res.ok) return res;

  let rawMessage = '';
  let reason = '';
  try {
    const json = await res.json();
    const extracted = extractDriveErrorInfo(json);
    rawMessage = extracted.message;
    reason = extracted.reason;
  } catch {
    // ignore non-json error body
  }

  if (res.status === 401 || reason === 'authError' || reason === 'invalidCredentials') {
    throw new DriveAuthError('Sesi Google Drive berakhir. Silakan masuk ulang.', 'expired');
  }

  if (
    res.status === 403 &&
    (reason === 'insufficientPermissions' ||
      reason === 'ACCESS_TOKEN_SCOPE_INSUFFICIENT' ||
      reason === 'insufficientFilePermissions' ||
      rawMessage.toLowerCase().includes('insufficient authentication scopes'))
  ) {
    throw new DriveAuthError(
      'Izin akses Google Drive belum diberikan. Klik Hubungkan Ulang lalu centang izin akses Google Drive saat masuk.',
      'missing_scope'
    );
  }

  throw new DriveApiError(
    mapDriveErrorMessage(res.status, reason, rawMessage),
    res.status,
    reason
  );
}

async function driveFetch(url: string, init: RequestInit): Promise<Response> {
  try {
    const res = await fetch(url, init);
    return await handleDriveResponse(res);
  } catch (err) {
    if (err instanceof DriveAuthError || err instanceof DriveApiError) {
      throw err;
    }
    throw new DriveApiError(
      'Tidak dapat menghubungi server Google Drive. Periksa koneksi internet Anda lalu coba lagi.',
      0,
      'network_error'
    );
  }
}

/**
 * Finds or creates the main studio folder in Google Drive.
 */
export async function getOrCreateFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<DriveFolderInfo> {
  const safeName = escapeDriveQuery(folderName.trim() || 'Zufa Studio Photos');
  const parentClause = parentId ? ` and '${escapeDriveQuery(parentId)}' in parents` : '';
  const query = `mimeType = 'application/vnd.google-apps.folder' and name = '${safeName}' and trashed = false${parentClause}`;

  const searchRes = await driveFetch(
    `${DRIVE_API}/files?q=${encodeURIComponent(query)}&spaces=drive&fields=files(id,name,webViewLink,createdTime)&pageSize=1`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const searchJson = (await searchRes.json()) as { files?: DriveFolderInfo[] };
  if (searchJson.files && searchJson.files.length > 0) {
    const existing = searchJson.files[0];
    return {
      ...existing,
      webViewLink: existing.webViewLink || `https://drive.google.com/drive/folders/${existing.id}`,
    };
  }

  return createFolder(accessToken, folderName.trim() || 'Zufa Studio Photos', parentId);
}

/**
 * Always creates a brand-new folder in Google Drive.
 */
export async function createFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<DriveFolderInfo> {
  const metadata: Record<string, unknown> = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const res = await driveFetch(`${DRIVE_API}/files?fields=id,name,webViewLink,createdTime`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(metadata),
  });
  const created = (await res.json()) as DriveFolderInfo;
  return {
    ...created,
    webViewLink: created.webViewLink || `https://drive.google.com/drive/folders/${created.id}`,
  };
}

/**
 * Grants read-only access to anyone with the folder link so customers can download via QR code.
 * Non-fatal for Workspace policies that restrict public link sharing.
 */
export async function makeFolderShareable(
  accessToken: string,
  folderId: string
): Promise<{ shared: boolean; error?: string }> {
  try {
    await driveFetch(`${DRIVE_API}/files/${folderId}/permissions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone',
      }),
    });
    return { shared: true };
  } catch (err) {
    if (err instanceof DriveAuthError) {
      throw err;
    }
    return {
      shared: false,
      error:
        err instanceof Error
          ? err.message
          : 'Folder tersimpan, tetapi tautan publik tidak dapat diaktifkan otomatis.',
    };
  }
}

/**
 * Uploads a binary Blob (PNG/JPEG) into the specified Google Drive folder using
 * spec-compliant multipart/related encoding.
 */
export async function uploadBlobToDriveFolder(
  accessToken: string,
  folderId: string,
  fileName: string,
  blob: Blob,
  mimeType: string
): Promise<{ id: string; name: string }> {
  const boundary = `-------zufa_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metadata = {
    name: fileName,
    parents: [folderId],
    mimeType,
  };

  const multipartBody = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      JSON.stringify(metadata),
      `\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
      blob,
      `\r\n--${boundary}--`,
    ],
    {
      type: `multipart/related; boundary=${boundary}`,
    }
  );

  const res = await driveFetch(`${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  return (await res.json()) as { id: string; name: string };
}

/**
 * Lists recent session subfolders stored inside the main studio folder.
 */
export async function listSessionFolders(
  accessToken: string,
  rootFolderName: string
): Promise<{ rootFolder: DriveFolderInfo | null; sessions: DriveFolderInfo[] }> {
  const safeName = escapeDriveQuery(rootFolderName.trim() || 'Zufa Studio Photos');
  const findRootQuery = `mimeType = 'application/vnd.google-apps.folder' and name = '${safeName}' and trashed = false`;
  const rootRes = await driveFetch(
    `${DRIVE_API}/files?q=${encodeURIComponent(findRootQuery)}&spaces=drive&fields=files(id,name,webViewLink,createdTime)&pageSize=1`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const rootJson = (await rootRes.json()) as { files?: DriveFolderInfo[] };
  if (!rootJson.files || rootJson.files.length === 0) {
    return { rootFolder: null, sessions: [] };
  }

  const rootFolder = {
    ...rootJson.files[0],
    webViewLink:
      rootJson.files[0].webViewLink ||
      `https://drive.google.com/drive/folders/${rootJson.files[0].id}`,
  };

  const childQuery = `mimeType = 'application/vnd.google-apps.folder' and '${escapeDriveQuery(rootFolder.id)}' in parents and trashed = false`;
  const childRes = await driveFetch(
    `${DRIVE_API}/files?q=${encodeURIComponent(childQuery)}&spaces=drive&fields=files(id,name,webViewLink,createdTime)&orderBy=createdTime desc&pageSize=30`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  const childJson = (await childRes.json()) as { files?: DriveFolderInfo[] };
  const sessions = (childJson.files ?? []).map((f) => ({
    ...f,
    webViewLink: f.webViewLink || `https://drive.google.com/drive/folders/${f.id}`,
  }));

  return { rootFolder, sessions };
}

/**
 * Deletes a file or folder created by this app from Google Drive.
 */
export async function deleteDriveFile(
  accessToken: string,
  fileId: string
): Promise<void> {
  await driveFetch(`${DRIVE_API}/files/${fileId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
}
