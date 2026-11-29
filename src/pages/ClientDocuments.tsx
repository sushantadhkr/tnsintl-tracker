import React from 'react';
import {
  Download, Eye, FileText, FolderOpen, Search, ShieldAlert, Trash2, UploadCloud,
} from 'lucide-react';
import { api } from '../api';
import { useApp } from '../ctx';
import { can } from '../roles';
import {
  createDocument, deleteDocument, downloadDocument, formatBytes,
  MAX_DOC_BYTES, seedDocuments, documentExt, type DocExt, type VaultDoc,
} from '../docvault';
import { Empty, Modal, Spinner } from '../ui';

type ClientOption = { id: number; name: string };

const when = (ts: number) => new Date(ts).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });

export default function ClientDocuments() {
  const { tick, user } = useApp();
  const [docs, setDocs] = React.useState<VaultDoc[] | null>(null);
  const [clients, setClients] = React.useState<ClientOption[]>([]);
  const [query, setQuery] = React.useState('');
  const [clientId, setClientId] = React.useState<'all' | number>('all');
  const [ext, setExt] = React.useState<'all' | DocExt>('all');
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [preview, setPreview] = React.useState<VaultDoc | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const canUpload = can(user.role, 'uploadDocuments');
  const canDelete = can(user.role, 'deleteDocuments');

  const load = React.useCallback(() => {
    setError(null);
    api<{ clients: any[] }>('/api/clients')
      .then(async (res) => {
        const options = (res.clients || []).map((row) => ({ id: Number(row.id), name: row.name }));
        setClients(options);
        try {
          const rows = await seedDocuments(options);
          setDocs(rows);
        } catch (err: any) {
          setDocs([]);
          setError(err?.message || 'Document storage is not available in this browser.');
        }
      })
      .catch(() => { setDocs([]); setError('Could not load client records.'); });
  }, []);

  React.useEffect(load, [load, tick]);

  const filtered = React.useMemo(() => {
    const term = query.trim().toLowerCase();
    return (docs || []).filter((doc) => {
      if (clientId !== 'all' && doc.clientId !== clientId) return false;
      if (ext !== 'all' && doc.ext !== ext) return false;
      if (!term) return true;
      return `${doc.name} ${doc.clientName} ${doc.note} ${doc.tags.join(' ')}`.toLowerCase().includes(term);
    });
  }, [docs, query, clientId, ext]);

  const storage = (docs || []).reduce((sum, doc) => sum + doc.size, 0);
  const covered = new Set((docs || []).map((doc) => doc.clientId)).size;

  const remove = async (doc: VaultDoc) => {
    if (!canDelete) return;
    if (!window.confirm(`Delete ${doc.name}? This removes the stored copy from this browser.`)) return;
    try {
      await deleteDocument(doc.id);
      setDocs((current) => (current || []).filter((row) => row.id !== doc.id));
    } catch (err: any) {
      setError(err?.message || 'Could not delete that document.');
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Client documents</h1>
          <p className="muted">Signed agreements, CVs and checklists — stored as PDF or DOCX in an on-device vault.</p>
        </div>
        {canUpload && (
          <button className="btn primary" onClick={() => setUploadOpen(true)}>
            <UploadCloud size={15} /> Upload document
          </button>
        )}
      </div>

      {error && (
        <div className="banner warn"><ShieldAlert size={15} /> {error}</div>
      )}

      <div className="vault-stats">
        <div className="vault-stat">
          <span className="vault-icon"><FolderOpen size={16} /></span>
          <div><strong>{docs?.length ?? '—'}</strong><small className="muted">Documents stored</small></div>
        </div>
        <div className="vault-stat">
          <span className="vault-icon"><FileText size={16} /></span>
          <div><strong>{formatBytes(storage)}</strong><small className="muted">Local vault size</small></div>
        </div>
        <div className="vault-stat">
          <span className="vault-icon"><ShieldAlert size={16} /></span>
          <div><strong>{covered}</strong><small className="muted">Clients with files</small></div>
        </div>
        <div className="vault-note">
          <strong>PDF · DOCX</strong>
          <small className="muted">Up to 20 MB each. Files never leave this device in the prototype.</small>
        </div>
      </div>

      <section className="card vault-card">
        <div className="vault-toolbar">
          <label className="search">
            <Search size={14} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search file, client, note or tag…" />
          </label>
          <select value={clientId} onChange={(event) => setClientId(event.target.value === 'all' ? 'all' : Number(event.target.value))}>
            <option value="all">All clients</option>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </select>
          <div className="segmented vault-ext">
            {(['all', 'pdf', 'docx'] as const).map((value) => (
              <button key={value} className={ext === value ? 'on' : ''} onClick={() => setExt(value)}>
                {value === 'all' ? 'All files' : value.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {docs === null && <div className="card-body"><Spinner /></div>}
        {docs !== null && filtered.length === 0 && (
          <div className="card-body">
            <Empty>
              {docs.length === 0 ? 'No documents yet. Upload the first signed agreement or CV.' : 'No documents match these filters.'}
            </Empty>
          </div>
        )}
        {filtered.length > 0 && (
          <div className="table-wrap">
            <table className="table vault-table">
              <thead>
                <tr>
                  <th>Document</th><th>Client</th><th>Type</th><th>Size</th>
                  <th>Uploaded by</th><th>Date</th><th className="right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <div className="doc-cell">
                        <span className={`doc-type ${doc.ext}`}>{doc.ext.toUpperCase()}</span>
                        <div>
                          <strong>{doc.name}</strong>
                          {doc.note && <small className="muted block">{doc.note}</small>}
                          {doc.tags.length > 0 && (
                            <div className="doc-tags">{doc.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>{doc.clientName}</td>
                    <td><span className="pill pill-muted tiny">{doc.ext.toUpperCase()}</span></td>
                    <td className="muted">{formatBytes(doc.size)}</td>
                    <td>{doc.uploadedBy}</td>
                    <td className="muted">{when(doc.uploadedAt)}</td>
                    <td>
                      <div className="row gap4 justify-end">
                        <button className="icon-btn" title="Preview" onClick={() => setPreview(doc)}><Eye size={14} /></button>
                        <button className="icon-btn" title="Download" onClick={() => downloadDocument(doc)}><Download size={14} /></button>
                        {canDelete && (
                          <button className="icon-btn danger" title="Delete" onClick={() => remove(doc)}><Trash2 size={14} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <UploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        clients={clients}
        clientId={clientId === 'all' ? clients[0]?.id : clientId}
        uploadedBy={user.name}
        onSaved={(doc) => {
          setDocs((current) => [doc, ...(current || [])]);
          setUploadOpen(false);
          setClientId(doc.clientId);
        }}
      />

      <PreviewModal doc={preview} onClose={() => setPreview(null)} onDownload={downloadDocument} />
    </>
  );
}

function UploadModal({
  open, onClose, clients, clientId, uploadedBy, onSaved,
}: {
  open: boolean;
  onClose: () => void;
  clients: ClientOption[];
  clientId?: number;
  uploadedBy: string;
  onSaved: (doc: VaultDoc) => void;
}) {
  const [selectedClient, setSelectedClient] = React.useState<number>(clientId || 0);
  const [file, setFile] = React.useState<File | null>(null);
  const [note, setNote] = React.useState('');
  const [tags, setTags] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [dragging, setDragging] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setSelectedClient(clientId || clients[0]?.id || 0);
    setFile(null); setNote(''); setTags(''); setError(null); setSaving(false);
  }, [open, clientId, clients]);

  const pick = (candidate: File | undefined) => {
    if (!candidate) return;
    const extension = documentExt(candidate.name);
    if (!extension) { setError('Choose a .pdf or .docx file.'); return; }
    if (candidate.size > MAX_DOC_BYTES) { setError('That file is over the 20 MB limit.'); return; }
    setError(null);
    setFile(candidate);
  };

  const save = async () => {
    const client = clients.find((row) => row.id === selectedClient);
    if (!client) { setError('Pick the client this document belongs to.'); return; }
    if (!file) { setError('Choose a file to upload.'); return; }
    setSaving(true);
    try {
      const doc = await createDocument({
        file,
        clientId: client.id,
        clientName: client.name,
        uploadedBy,
        note,
        tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
      });
      onSaved(doc);
    } catch (err: any) {
      setError(err?.message || 'Could not save that document.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Upload a client document" width={560}>
      <div className="modal-body">
        <label className="field"><span>Client</span>
          <select value={selectedClient} onChange={(event) => setSelectedClient(Number(event.target.value))}>
            {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
          </select>
        </label>

        <div
          className={`dropzone ${dragging ? 'drag' : ''}`}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); pick(event.dataTransfer.files?.[0]); }}
        >
          <UploadCloud size={24} />
          <strong>{file ? file.name : 'Drop a PDF or DOCX here'}</strong>
          <small className="muted">
            {file ? `${formatBytes(file.size)} · ready to store` : 'or choose a file from this device · max 20 MB'}
          </small>
          <label className="btn small">
            {file ? 'Choose another' : 'Browse files'}
            <input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={(event) => pick(event.target.files?.[0])} />
          </label>
        </div>

        <div className="grid two">
          <label className="field"><span>Note (optional)</span>
            <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Signed copy, renewal 2026…" />
          </label>
          <label className="field"><span>Tags (comma separated)</span>
            <input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="agreement, signed" />
          </label>
        </div>

        {error && <div className="banner warn">{error}</div>}
      </div>
      <div className="modal-foot">
        <button className="btn ghost" onClick={onClose}>Cancel</button>
        <button className="btn primary" onClick={save} disabled={saving}>
          {saving ? 'Storing…' : 'Store document'}
        </button>
      </div>
    </Modal>
  );
}

function PreviewModal({
  doc, onClose, onDownload,
}: { doc: VaultDoc | null; onClose: () => void; onDownload: (doc: VaultDoc) => void }) {
  const [url, setUrl] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!doc) { setUrl(null); return; }
    const next = URL.createObjectURL(doc.blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [doc]);

  return (
    <Modal open={Boolean(doc)} onClose={onClose} title={doc?.name || 'Document'} width={760}>
      {doc && (
        <>
          <div className="modal-body">
            <div className="preview-meta">
              <span className={`doc-type ${doc.ext}`}>{doc.ext.toUpperCase()}</span>
              <div>
                <strong>{doc.clientName}</strong>
                <small className="muted">{doc.uploadedBy} · {when(doc.uploadedAt)} · {formatBytes(doc.size)}</small>
              </div>
            </div>
            {doc.ext === 'pdf' && url ? (
              <iframe className="pdf-frame" src={url} title={doc.name} />
            ) : (
              <div className="docx-placeholder">
                <FileText size={28} />
                <strong>DOCX files open in Word or Pages</strong>
                <p className="muted small">Download the editable copy to review it. PDFs preview directly in this window.</p>
              </div>
            )}
            {doc.note && <p className="preview-note">{doc.note}</p>}
          </div>
          <div className="modal-foot">
            <button className="btn ghost" onClick={onClose}>Close</button>
            <button className="btn primary" onClick={() => onDownload(doc)}><Download size={14} /> Download</button>
          </div>
        </>
      )}
    </Modal>
  );
}
