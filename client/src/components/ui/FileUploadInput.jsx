import React, { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload, FileText, X, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export const FileUploadInput = ({
  label = 'Select file',
  selectedFile,
  onFileSelect,
  multiple = false,
  selectedFiles = [],
  onFilesSelect,
  accept = '.pdf,.ppt,.pptx,.doc,.docx,.zip,.txt,.c,.cpp,.java,.py',
  formatsText = 'PDF, PPT, DOC, ZIP, or code (up to 25 MB)',
  helperText,
  required = false,
}) => {
  const { user } = useAuth();
  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const isDriveConnected = Boolean(user?.googleDriveConnected);
  const files = multiple ? selectedFiles : selectedFile ? [selectedFile] : [];

  const mergeFiles = (incomingList) => {
    const incoming = Array.from(incomingList || []);
    if (incoming.length === 0) return;

    if (!multiple) {
      onFileSelect?.(incoming[0]);
      return;
    }

    const existingKeys = new Set(
      selectedFiles.map((f) => `${f.name}-${f.size}-${f.lastModified}`)
    );
    const merged = [...selectedFiles];
    for (const file of incoming) {
      const key = `${file.name}-${file.size}-${file.lastModified}`;
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        merged.push(file);
      }
    }
    onFilesSelect?.(merged);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      mergeFiles(e.dataTransfer.files);
    }
  };

  const handleChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      mergeFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleRemoveAt = (index) => {
    if (!multiple) {
      onFileSelect?.(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    const next = selectedFiles.filter((_, i) => i !== index);
    onFilesSelect?.(next);
    if (next.length === 0 && fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const formatSize = (bytes) => {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-xs font-medium text-[#6E6E73] px-0.5">
          {label} {required && <span className="text-[#FF3B30]">*</span>}
        </label>
      )}

      {!isDriveConnected && (
        <div className="p-3 bg-[#FFF4E5] rounded-[16px] flex items-start gap-2.5 text-xs text-[#9C5700]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#FF9500]" />
          <span>
            Connect Google Drive in{' '}
            <Link to="/profile" className="font-semibold underline text-accent">
              Settings
            </Link>{' '}
            before uploading files.
          </span>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        multiple={multiple}
        accept={accept}
        onChange={handleChange}
        className="hidden"
      />

      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-[20px] p-5 text-center cursor-pointer transition-all duration-150 border border-dashed ${
          isDragging
            ? 'border-accent bg-accent-tint/60'
            : files.length > 0
            ? 'border-accent/40 bg-[#F5F5F7]'
            : 'border-[#D1D1D6] bg-[#F5F5F7] hover:border-accent/60 hover:bg-[#EFEFF4]'
        }`}
      >
        {files.length > 0 && !multiple ? (
          <div className="flex items-center justify-between gap-3 text-left">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-accent-tint text-accent flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                  {files[0].name}
                </p>
                <p className="text-[11px] text-[#86868B]">
                  {formatSize(files[0].size)} · Click to change
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleRemoveAt(0);
              }}
              className="w-7 h-7 rounded-full hover:bg-[#E5E5EA] flex items-center justify-center text-[#86868B] hover:text-[#1D1D1F] transition-colors"
              aria-label="Remove selected file"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-2 py-1">
            <div className="w-10 h-10 rounded-full bg-[#FFFFFF] shadow-apple-xs text-accent mx-auto flex items-center justify-center">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[13px] font-semibold text-[#1D1D1F]">
                {multiple && files.length > 0
                  ? `Add more files (${files.length} selected)`
                  : multiple
                  ? 'Choose files or drag and drop'
                  : 'Choose a file or drag and drop'}
              </p>
              <p className="text-[11px] text-[#86868B] mt-0.5">
                {formatsText}
              </p>
            </div>
          </div>
        )}
      </div>

      {multiple && files.length > 0 && (
        <div className="space-y-1.5 pt-1">
          {files.map((file, idx) => (
            <div
              key={`${file.name}-${file.size}-${file.lastModified}`}
              className="flex items-center justify-between gap-2.5 px-3 py-2 bg-[#F5F5F7] rounded-[14px]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-full bg-accent-tint text-accent flex items-center justify-center shrink-0">
                  <FileText className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-medium text-[#1D1D1F] truncate">
                    {file.name}
                  </p>
                  <p className="text-[11px] text-[#86868B]">
                    {formatSize(file.size)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRemoveAt(idx)}
                className="w-6 h-6 rounded-full hover:bg-[#E5E5EA] flex items-center justify-center text-[#86868B] hover:text-[#1D1D1F] transition-colors shrink-0"
                aria-label={`Remove ${file.name}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {helperText && <p className="text-xs text-[#86868B] px-0.5">{helperText}</p>}
    </div>
  );
};
