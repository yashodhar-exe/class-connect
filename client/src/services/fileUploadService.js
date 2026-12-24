import { api } from './api';

/**
 * Uploads a file directly from the user's computer strictly into their linked
 * Google Drive account ("Class Connect - CSE 21" folder), shared as
 * "Anyone with the link can view/download".
 *
 * @param {File} file - File selected from computer
 * @returns {Promise<{fileId: string, driveFileId: string, fileName: string, fileUrl: string, downloadUrl: string, driveUrl: string, fileSize: number, mimeType: string, fileType: string, driveSaved: boolean}>}
 */
export const uploadFileToDrive = async (file) => {
  if (!file) {
    throw new Error('Please select a file from your computer.');
  }

  const formData = new FormData();
  formData.append('file', file);

  const res = await api.post('/google-drive/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  if (!res.data.success || !res.data.file || !res.data.file.driveSaved) {
    throw new Error(res.data.message || 'File upload to Google Drive failed.');
  }

  const f = res.data.file;

  return {
    fileId: f.fileId || '',
    driveFileId: f.driveFileId || f.fileId || '',
    fileName: f.fileName || file.name,
    fileUrl: f.fileUrl,
    downloadUrl: f.downloadUrl || f.fileUrl,
    driveUrl: f.driveUrl || f.fileUrl,
    fileSize: f.fileSize || file.size,
    mimeType: f.mimeType || file.type,
    fileType:
      f.fileType ||
      (file.name.toLowerCase().endsWith('.ppt') || file.name.toLowerCase().endsWith('.pptx')
        ? 'ppt'
        : file.name.toLowerCase().endsWith('.pdf')
          ? 'pdf'
          : (file.type || '').toLowerCase().startsWith('image/') ||
              /\.(jpe?g|png|webp|gif)$/i.test(file.name)
            ? 'image'
            : 'drive'),
    driveSaved: true,
  };
};
