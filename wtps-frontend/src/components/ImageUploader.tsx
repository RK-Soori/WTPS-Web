"use client";

import React, { useState, useEffect, useRef } from "react";
import { Camera, Upload, X, Check, RefreshCw, CloudUpload, Image as ImageIcon } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

interface ImageUploaderProps {
  onImageSelected?: (url: string) => void;
  onImageCapture?: (url: string | null) => void;
  initialUrl?: string;
  currentImage?: string | null;
  label?: string;
  required?: boolean;
  folder?: string;
  bucket?: string;
}

// Convert base64 data URL to Blob for Supabase Storage upload
function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(";base64,");
  const contentType = parts[0].split(":")[1] || "image/jpeg";
  const raw = window.atob(parts[1]);
  const rawLength = raw.length;
  const uInt8Array = new Uint8Array(rawLength);

  for (let i = 0; i < rawLength; ++i) {
    uInt8Array[i] = raw.charCodeAt(i);
  }

  return new Blob([uInt8Array], { type: contentType });
}

export default function ImageUploader({
  onImageSelected,
  onImageCapture,
  initialUrl = "",
  currentImage,
  label = "Inspection & Inventory Photo Proof",
  required,
  folder = "WTPS-Photos",
  bucket = "wtps-storage",
}: ImageUploaderProps) {
  const [previewUrl, setPreviewUrl] = useState<string>(currentImage || initialUrl || "");
  const [isCapturing, setIsCapturing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    setPreviewUrl(currentImage || initialUrl || "");
  }, [currentImage, initialUrl]);

  const notifyChange = (url: string | null) => {
    if (url && onImageSelected) onImageSelected(url);
    if (onImageCapture) onImageCapture(url);
  };

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Upload a Blob or File to Supabase Storage
  const uploadToSupabase = async (fileOrBlob: File | Blob, extension: string = "jpg") => {
    setUploading(true);
    setUploadStatus("Uploading to Supabase Storage...");

    try {
      const supabase = createClient();
      const randomId = Math.random().toString(36).substring(2, 9);
      const fileName = `${Date.now()}-${randomId}.${extension}`;
      const filePath = `${folder}/${fileName}`;

      // Upload file to Supabase Storage
      const { data, error } = await supabase.storage
        .from(bucket)
        .upload(filePath, fileOrBlob, {
          cacheControl: "3600",
          upsert: true,
          contentType: fileOrBlob.type || "image/jpeg",
        });

      if (error) {
        console.warn("Supabase Storage upload notice:", error.message);
        // If specific bucket not created yet, fallback to reading data URL locally
        throw error;
      }

      // Retrieve public URL from Supabase Storage
      const { data: publicData } = supabase.storage
        .from(bucket)
        .getPublicUrl(filePath);

      const publicUrl = publicData.publicUrl;
      setPreviewUrl(publicUrl);
      notifyChange(publicUrl);
      setUploadStatus("Uploaded to Supabase Storage");
    } catch (err: any) {
      console.warn("Using fallback local data URL preview:", err?.message || err);
      // Local fallback in case storage bucket is restricted or unconfigured
      const reader = new FileReader();
      reader.onload = (e) => {
        const localData = e.target?.result as string;
        setPreviewUrl(localData);
        notifyChange(localData);
      };
      reader.readAsDataURL(fileOrBlob);
      setUploadStatus("Saved locally");
    } finally {
      setUploading(false);
    }
  };

  // 1. Handle File Upload (Drag & Drop or File Picker)
  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file (PNG, JPG, WEBP).");
      return;
    }

    const ext = file.name.split(".").pop() || "jpg";
    await uploadToSupabase(file, ext);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  // 2. Handle Live Camera Capture
  const startCamera = async () => {
    setIsCapturing(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.warn("Camera access failed or unavailable:", err);
      alert("Camera access denied or unavailable on this device. Using File Upload mode instead.");
      setIsCapturing(false);
    }
  };

  const capturePhoto = async () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const maxDim = 1024;
      let width = video.videoWidth || 640;
      let height = video.videoHeight || 480;

      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        stopCamera();
        const blob = dataUrlToBlob(dataUrl);
        await uploadToSupabase(blob, "jpg");
      }
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCapturing(false);
  };

  const clearImage = () => {
    setPreviewUrl("");
    notifyChange(null);
    setUploadStatus(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className="w-full">
      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase mb-1.5 flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5 text-blue-600 dark:text-cyan-400" />
          <span>{label}</span>
        </span>
        {previewUrl && (
          <button
            type="button"
            onClick={clearImage}
            className="text-xs text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300 flex items-center gap-1 font-normal cursor-pointer"
          >
            <X className="w-3 h-3" /> Clear Photo
          </button>
        )}
      </label>

      {/* Hidden inputs & canvas */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        className="hidden"
      />
      <canvas ref={canvasRef} className="hidden" />

      {/* Live Camera View Overlay */}
      {isCapturing ? (
        <div className="relative rounded-2xl overflow-hidden bg-black border-2 border-cyan-500/50 shadow-xl">
          <video ref={videoRef} autoPlay playsInline className="w-full h-52 object-cover" />
          <div className="absolute bottom-3 left-0 right-0 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={capturePhoto}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs rounded-full shadow-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-4 h-4" /> Snap Photo
            </button>
            <button
              type="button"
              onClick={stopCamera}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs rounded-full shadow-lg cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : previewUrl ? (
        /* Image Preview Box */
        <div className="relative rounded-2xl border-2 border-emerald-500/30 overflow-hidden bg-slate-100 dark:bg-slate-900 group shadow-md">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Inspection Proof" className="w-full h-44 object-cover" />
          <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-3 backdrop-blur-xs">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="p-2.5 rounded-full bg-blue-600 text-white hover:bg-blue-700 transition-all cursor-pointer shadow-lg"
              title="Change Image"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={clearImage}
              className="p-2.5 rounded-full bg-rose-600 text-white hover:bg-rose-700 transition-all cursor-pointer shadow-lg"
              title="Remove Image"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          
          <div className="absolute top-2 right-2 px-2.5 py-1 bg-emerald-500 text-white text-[10px] font-bold rounded-full flex items-center gap-1 shadow-md">
            <Check className="w-3 h-3" /> Photo Attached
          </div>

          <div className="absolute bottom-2 left-2 px-2 py-0.5 bg-slate-900/80 backdrop-blur-sm border border-slate-700 text-cyan-300 text-[10px] font-medium rounded-md flex items-center gap-1">
            <CloudUpload className="w-3 h-3 text-cyan-400" />
            <span>{previewUrl.includes("supabase.co") ? "Supabase Storage CDN" : "Photo Attached"}</span>
          </div>
        </div>
      ) : (
        /* Drag & Drop Upload Zone */
        <div
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all ${
            dragActive
              ? "border-cyan-500 bg-cyan-500/10 text-cyan-700 dark:text-cyan-400"
              : "border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 hover:border-blue-500 dark:hover:border-cyan-500/50 hover:bg-slate-100 dark:hover:bg-slate-900"
          }`}
        >
          {uploading ? (
            <div className="py-4 flex flex-col items-center gap-2">
              <RefreshCw className="w-6 h-6 text-cyan-500 animate-spin" />
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">{uploadStatus || "Uploading to Supabase Storage..."}</span>
            </div>
          ) : (
            <div className="py-2 flex flex-col items-center gap-2">
              <div className="flex items-center justify-center gap-2">
                <div className="p-2 rounded-xl bg-blue-50 dark:bg-slate-800 text-blue-600 dark:text-cyan-400">
                  <Upload className="w-5 h-5" />
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    startCamera();
                  }}
                  className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-all"
                  title="Take Live Camera Snap"
                >
                  <Camera className="w-5 h-5" />
                </button>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Drag & Drop photo here, or <span className="text-blue-600 dark:text-cyan-400 underline">Browse</span>
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center justify-center gap-1">
                  <span>Direct Supabase Storage CDN upload • Click{" "}</span>
                  <Camera className="w-3 h-3 inline text-emerald-500" />
                  <span>{" "}for Live Camera</span>
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
