'use client';

import React, { useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/components/ui/Toast';
import { Upload, FileText, CheckCircle2, AlertCircle, X, Loader2 } from 'lucide-react';

interface ReceiptUploadProps {
  onUploadSuccess: (url: string) => void;
  onUploadStart: () => void;
  onUploadEnd: () => void;
}

export default function ReceiptUpload({
  onUploadSuccess,
  onUploadStart,
  onUploadEnd,
}: ReceiptUploadProps) {
  const [dragActive, setDragActive] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const uploadFile = async (file: File) => {
    const fileType = file.type;
    const isImage = fileType === 'image/jpeg' || fileType === 'image/png';
    const isPDF = fileType === 'application/pdf';

    if (!isImage && !isPDF) {
      toast('Only JPG, PNG, and PDF files are supported', 'error');
      return;
    }

    // Max size 5MB
    if (file.size > 5 * 1024 * 1024) {
      toast('File size exceeds the 5MB limit', 'error');
      return;
    }

    setUploadStatus('uploading');
    setFileName(file.name);
    onUploadStart();

    try {
      const cleanFileName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '_')}`;
      const filePath = `receipts/${cleanFileName}`;

      const { data, error } = await supabase.storage
        .from('receipts')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (error) throw error;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('receipts')
        .getPublicUrl(filePath);

      setUploadStatus('success');
      onUploadSuccess(publicUrl);
      toast('Receipt uploaded successfully!', 'success');
    } catch (err: any) {
      console.error('Error uploading receipt:', err);
      setUploadStatus('error');
      setFileName(null);
      toast(err.message || 'Receipt upload failed', 'error');
    } finally {
      onUploadEnd();
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await uploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      await uploadFile(e.target.files[0]);
    }
  };

  const triggerInputClick = () => {
    fileInputRef.current?.click();
  };

  const clearFile = () => {
    setFileName(null);
    setUploadStatus('idle');
    onUploadSuccess('');
  };

  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-gray-400 mb-1.5 uppercase tracking-wide">
        Receipt Snapshot File Target
      </label>
      
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={uploadStatus === 'idle' ? triggerInputClick : undefined}
        className={`glass-input w-full flex flex-col items-center justify-center py-5 px-4 rounded-xl border-dashed border-white/20 transition-all text-center ${
          uploadStatus === 'idle' ? 'cursor-pointer hover:bg-white/5' : ''
        } ${dragActive ? 'bg-purple-950/20 border-purple-500/50 scale-[0.99]' : ''}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={handleChange}
          accept="image/jpeg,image/png,application/pdf"
        />

        {uploadStatus === 'idle' && (
          <div className="flex flex-col items-center gap-2">
            <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-gray-300">
              <Upload className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-gray-300 font-medium">Click or Drag invoice files here</p>
              <p className="text-[10px] text-gray-500 mt-0.5">Supports JPG, PNG, PDF (up to 5MB)</p>
            </div>
          </div>
        )}

        {uploadStatus === 'uploading' && (
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="w-5 h-5 text-cyan-400 animate-spin" />
            <p className="text-xs text-cyan-400 font-medium truncate max-w-[200px]">
              Uploading {fileName}...
            </p>
          </div>
        )}

        {uploadStatus === 'success' && (
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2 text-left truncate flex-1 mr-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
              <div className="truncate">
                <span className="block text-xs font-medium text-white truncate max-w-[180px]">
                  {fileName}
                </span>
                <span className="block text-[10px] text-emerald-400 font-semibold">
                  Upload finished
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                clearFile();
              }}
              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {uploadStatus === 'error' && (
          <div className="flex items-center justify-between w-full">
            <div className="flex items-center gap-2 text-left truncate flex-1 mr-2">
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
              <div className="truncate">
                <span className="block text-xs font-medium text-red-400">Upload error</span>
                <span className="block text-[10px] text-gray-500">Click to retry</span>
              </div>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                clearFile();
              }}
              className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
