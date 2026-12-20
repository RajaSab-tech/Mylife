import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Image as ImageIcon, CheckCircle2, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Button, Input, Modal, Select, Textarea } from '@/components/ui';
import { ALLOWED_IMAGE_TYPES, readImageAsDataUrl, validateFileUpload } from '@/lib/security';

const CATEGORIES = [
  'Bug Report',
  'Feature Request',
  'UI/Design Suggestion',
  'Performance Issue',
  'General Feedback',
] as const;

export const FeedbackWidget: React.FC = () => {
  const [enabled, setEnabled] = useState<boolean>(false);
  const [checked, setChecked] = useState(false);
  const [open, setOpen] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('General Feedback');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot anti-spam field
  const [attachmentData, setAttachmentData] = useState<string | null>(null);
  const [attachmentMime, setAttachmentMime] = useState<string | null>(null);
  const [attachmentName, setAttachmentName] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  // Live check of Admin-controlled ON/OFF feedback toggle in database
  useEffect(() => {
    let active = true;
    (async () => {
      if (!supabase) {
        if (active) {
          setEnabled(false);
          setChecked(true);
        }
        return;
      }
      const { data } = await supabase
        .from('app_settings')
        .select('feedback_enabled')
        .eq('id', 1)
        .maybeSingle();
      if (active) {
        setEnabled(Boolean(data?.feedback_enabled));
        setChecked(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!checked || !enabled) return null;

  const resetForm = () => {
    setName('');
    setEmail('');
    setCategory('General Feedback');
    setMessage('');
    setWebsite('');
    setAttachmentData(null);
    setAttachmentMime(null);
    setAttachmentName('');
    setError('');
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateFileUpload(file, ALLOWED_IMAGE_TYPES, 3 * 1024 * 1024);
    if (!check.ok) {
      setError(check.error);
      e.target.value = '';
      return;
    }
    try {
      const dataUrl = await readImageAsDataUrl(file, 1280, 0.8);
      setAttachmentData(dataUrl);
      setAttachmentMime('image/jpeg');
      setAttachmentName(file.name);
      setError('');
    } catch {
      setError('Could not process screenshot image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !supabase) return;
    setError('');
    setSuccess('');

    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!message.trim() || message.trim().length < 3) {
      setError('Please enter your feedback message.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('submit-feedback', {
        body: {
          name: name.trim(),
          email: email.trim(),
          category,
          message: message.trim(),
          website, // Must remain empty for humans
          attachment_base64: attachmentData,
          attachment_mime: attachmentMime,
        },
      });
      if (fnErr || data?.error) {
        setError(data?.error || fnErr?.message || 'Could not submit feedback right now.');
        return;
      }
      resetForm();
      setSuccess(data?.message || 'Thank you for your feedback! Your response has been submitted successfully.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Unobtrusive bottom-left feedback button */}
      <button
        type="button"
        onClick={() => {
          setSuccess('');
          setError('');
          setOpen(true);
        }}
        title="Send Feedback"
        aria-label="Send Feedback"
        className="fixed bottom-4 left-4 sm:bottom-5 sm:left-5 z-40 h-11 px-3.5 rounded-full bg-surface border border-line shadow-soft hover:shadow-float hover:border-primary/40 text-ink-secondary hover:text-primary-text transition-all flex items-center gap-2 text-xs font-medium"
      >
        <MessageSquare className="w-4 h-4 text-primary-text" />
        <span className="hidden sm:inline">Feedback</span>
      </button>

      <Modal
        open={open}
        onClose={() => {
          setOpen(false);
          setError('');
        }}
        title="Send Feedback"
        subtitle="Help improve MyLife OS — reports are reviewed privately by the Admin."
        maxWidthClass="max-w-md"
      >
        {success ? (
          <div className="py-6 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-success-soft text-success-text flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-ink">{success}</p>
            <Button
              variant="secondary"
              onClick={() => {
                setSuccess('');
                setOpen(false);
              }}
            >
              Close
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Hidden anti-spam honeypot */}
            <input
              type="text"
              name="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Name (optional)" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
              <Input label="Email (optional)" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </div>

            <Select label="Feedback Category" value={category} onChange={(e) => setCategory(e.target.value as (typeof CATEGORIES)[number])}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>

            <Textarea
              label="Feedback Message"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Share a bug report, suggestion, or idea..."
              required
            />

            {/* Optional Screenshot */}
            <div className="flex items-center justify-between gap-2">
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleFile} />
              <Button type="button" variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <ImageIcon className="w-3.5 h-3.5" />
                {attachmentName ? 'Change Screenshot' : 'Attach Screenshot'}
              </Button>
              {attachmentName && (
                <span className="text-[11px] text-ink-secondary flex items-center gap-1 truncate max-w-[180px]">
                  <span className="truncate">{attachmentName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachmentData(null);
                      setAttachmentMime(null);
                      setAttachmentName('');
                    }}
                    className="text-danger-text"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
            </div>

            {error && <p className="text-xs text-danger-text bg-danger-soft px-3 py-2 rounded-xl">{error}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Submitting...' : 'Submit Feedback'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
};
