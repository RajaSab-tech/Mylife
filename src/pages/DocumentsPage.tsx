import React, { useMemo, useRef, useState } from 'react';
import {
  FolderLock,
  Upload,
  Download,
  Trash2,
  Search,
  ShieldCheck,
  FileText,
  Image as ImageIcon,
  Star,
} from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  Textarea,
} from '@/components/ui';
import {
  ALLOWED_DOCUMENT_TYPES,
  MAX_DOCUMENT_BYTES,
  formatFileSize,
  validateFileUpload,
} from '@/lib/security';
import type { DocumentCategory, VaultDocument } from '@/types';

const CATEGORIES: DocumentCategory[] = [
  'Certificates',
  'Offer Letters',
  'Resumes',
  'College Documents',
  'IDs & Records',
  'Other',
];

export const DocumentsPage: React.FC = () => {
  const { data, isCloudMode, uploadDocument, updateDocument, deleteDocument, getDocumentDownloadUrl, notify } = useApp();
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('All');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VaultDocument | null>(null);
  const [uploading, setUploading] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('Certificates');
  const [description, setDescription] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    return data.documents
      .filter((d) => (catFilter === 'All' ? true : d.category === catFilter))
      .filter((d) => {
        if (!search.trim()) return true;
        const q = search.toLowerCase();
        return (
          d.name.toLowerCase().includes(q) ||
          d.description.toLowerCase().includes(q) ||
          d.safe_filename.toLowerCase().includes(q) ||
          d.tags.some((t) => t.toLowerCase().includes(q))
        );
      });
  }, [data.documents, catFilter, search]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateFileUpload(file, ALLOWED_DOCUMENT_TYPES, MAX_DOCUMENT_BYTES);
    if (!check.ok) {
      notify(check.error, 'error');
      e.target.value = '';
      return;
    }
    setSelectedFile(file);
    if (!name) setName(file.name.replace(/\.[^.]+$/, ''));
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      notify('Please select a file to upload.', 'error');
      return;
    }
    setUploading(true);
    try {
      await uploadDocument(selectedFile, {
        name: name.trim() || selectedFile.name,
        category,
        description: description.trim(),
        tags: tagsRaw.split(',').map((t) => t.trim()).filter(Boolean),
      });
      setSelectedFile(null);
      setName('');
      setDescription('');
      setTagsRaw('');
      setUploadOpen(false);
      notify('Document stored privately.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc: VaultDocument) => {
    const url = await getDocumentDownloadUrl(doc);
    if (!url) {
      notify('File could not be retrieved securely.', 'error');
      return;
    }
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.safe_filename;
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Private Documents"
        subtitle="Store resumes, offer letters, certificates, and college records securely."
        actions={
          <Button onClick={() => setUploadOpen(true)}>
            <Upload className="w-4 h-4" /> Upload Document
          </Button>
        }
      />

      {/* Security Guarantee Banner */}
      <Card className="px-4 py-3 bg-success-soft/60 border-success/30 flex items-center gap-2.5 text-xs text-success-text">
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span>
          {isCloudMode
            ? 'Files are stored in a private Supabase Storage bucket and accessed strictly via 60-second signed URLs.'
            : 'Files are stored privately inside your browser IndexedDB vault — never uploaded publicly. Type & size validated (max 10 MB).'}
        </span>
      </Card>

      {/* Search & Category */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-tertiary absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search documents, filenames, tags..."
            className="w-full h-10 pl-9 pr-3 rounded-xl bg-surface border border-line text-sm text-ink outline-none focus:border-primary"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="h-10 px-3 rounded-xl bg-surface border border-line text-xs text-ink"
        >
          <option value="All">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Documents List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<FolderLock className="w-6 h-6" />}
          title="No private documents yet"
          description="Upload PDFs, images, resumes, or offer letters. Supported types are validated and filenames sanitized."
          action={<Button onClick={() => setUploadOpen(true)}>Upload First Document</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((doc) => {
            const isImg = doc.mime_type.startsWith('image/');
            return (
              <Card key={doc.id} className="p-4 flex flex-col justify-between space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary-text flex items-center justify-center shrink-0">
                    {isImg ? <ImageIcon className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-ink truncate">{doc.name}</h3>
                    <p className="text-[11px] text-ink-tertiary truncate">{doc.safe_filename}</p>
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                      <Badge tone="primary">{doc.category}</Badge>
                      <span className="text-[10px] text-ink-tertiary">{formatFileSize(doc.file_size_bytes)}</span>
                    </div>
                  </div>
                </div>

                {doc.description && <p className="text-xs text-ink-secondary line-clamp-2">{doc.description}</p>}

                <div className="flex items-center justify-between pt-2 border-t border-line">
                  <span className="text-[10px] text-ink-tertiary">{doc.created_at.slice(0, 10)}</span>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => updateDocument(doc.id, { is_favorite: !doc.is_favorite })}
                      aria-label="Favorite"
                    >
                      <Star className={`w-4 h-4 ${doc.is_favorite ? 'fill-warning text-warning' : ''}`} />
                    </Button>
                    <Button variant="soft" size="sm" onClick={() => handleDownload(doc)}>
                      <Download className="w-3.5 h-3.5" /> Download
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(doc)}>
                      <Trash2 className="w-4 h-4 text-danger-text" />
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Upload Modal */}
      <Modal open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Private Document">
        <form onSubmit={handleUpload} className="space-y-3.5">
          <div
            onClick={() => inputRef.current?.click()}
            className="p-6 rounded-xl border-2 border-dashed border-line-strong bg-bg-subtle text-center cursor-pointer hover:border-primary transition-colors"
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.doc,.docx"
              className="hidden"
              onChange={handleFileChange}
            />
            <Upload className="w-6 h-6 text-primary-text mx-auto mb-2" />
            <p className="text-xs font-medium text-ink">
              {selectedFile ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})` : 'Click to select PDF, Image, DOC, DOCX, or TXT'}
            </p>
            <p className="text-[10px] text-ink-tertiary mt-1">Maximum file size: 10 MB</p>
          </div>
          <Input label="Document Title" value={name} onChange={(e) => setName(e.target.value)} required />
          <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
          <Textarea label="Description (optional)" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          <Input label="Tags (comma separated)" value={tagsRaw} onChange={(e) => setTagsRaw(e.target.value)} placeholder="resume, 2026" />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setUploadOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={uploading || !selectedFile}>
              {uploading ? 'Encrypting & saving...' : 'Store Privately'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Document"
        message={`Permanently delete "${deleteTarget?.name}" from your private vault?`}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteDocument(deleteTarget.id);
            notify('Document deleted permanently.', 'info');
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
