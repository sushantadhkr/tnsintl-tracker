/*
 * Client document vault.
 *
 * PDFs and DOCX files are stored as Blobs in IndexedDB, which keeps the
 * prototype honest: upload, preview, download and delete all work offline and
 * survive a reload, without shipping client files to a server. Production would
 * swap this adapter for object storage and keep the same metadata shape.
 */

export type DocExt = 'pdf' | 'docx';

export type VaultDoc = {
  id: string;
  name: string;
  ext: DocExt;
  mime: string;
  size: number;
  clientId: number;
  clientName: string;
  uploadedBy: string;
  uploadedAt: number;
  note: string;
  tags: string[];
  blob: Blob;
  seeded?: boolean;
};

export const MAX_DOC_BYTES = 20 * 1024 * 1024;

const DB_NAME = 'tnsi-client-documents';
const STORE = 'documents';
const SEED_FLAG = 'tnsi.docs.seeded.v1';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('This browser cannot store documents')); return; }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open the document vault'));
  });
  return dbPromise;
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = run(tx.objectStore(STORE));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Vault request failed'));
  });
}

export async function listDocuments(): Promise<VaultDoc[]> {
  const rows = await withStore<VaultDoc[]>('readonly', (store) => store.getAll());
  return rows.sort((a, b) => b.uploadedAt - a.uploadedAt);
}

export async function saveDocument(doc: VaultDoc): Promise<VaultDoc> {
  await withStore<IDBValidKey>('readwrite', (store) => store.put(doc));
  return doc;
}

export async function deleteDocument(id: string): Promise<void> {
  await withStore<undefined>('readwrite', (store) => store.delete(id));
}

/* Used by "Reset demo data": drop uploaded files and the seed marker so the
 * next boot restores the five sample documents. */
export async function resetDocumentVault(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Could not clear the vault'));
    });
  } finally {
    resetDocumentSeed();
  }
}

export function documentExt(name: string): DocExt | null {
  const lower = name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'pdf';
  if (lower.endsWith('.docx')) return 'docx';
  return null;
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function downloadDocument(doc: VaultDoc) {
  const url = URL.createObjectURL(doc.blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = doc.name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function createDocument(input: {
  file: File;
  clientId: number;
  clientName: string;
  uploadedBy: string;
  note?: string;
  tags?: string[];
}): Promise<VaultDoc> {
  const ext = documentExt(input.file.name);
  if (!ext) throw new Error('Only .pdf and .docx files can be stored');
  if (input.file.size > MAX_DOC_BYTES) throw new Error('Keep each document under 20 MB');
  const doc: VaultDoc = {
    id: `doc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: input.file.name,
    ext,
    mime: ext === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    size: input.file.size,
    clientId: input.clientId,
    clientName: input.clientName,
    uploadedBy: input.uploadedBy,
    uploadedAt: Date.now(),
    note: input.note?.trim() || '',
    tags: input.tags || [],
    blob: input.file,
  };
  return saveDocument(doc);
}

/* ------------------------------------------------------------ seed files */

const pdfEscape = (value: string) => String(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

function simplePdf(title: string, lines: string[]): Blob {
  const text = [
    'BT',
    '/F1 18 Tf',
    '56 770 Td',
    `(${pdfEscape(title)}) Tj`,
    '/F1 10 Tf',
    ...lines.slice(0, 18).flatMap((line) => ['0 -22 Td', `(${pdfEscape(line)}) Tj`]),
    'ET',
  ].join('\n');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let value = n;
    for (let k = 0; k < 8; k++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[n] = value >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

const enc = new TextEncoder();

function zipStore(files: { name: string; data: Uint8Array }[]): Blob {
  const chunks: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const now = new Date();
  const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2)) & 0xffff;
  const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xffff;

  for (const file of files) {
    const name = enc.encode(file.name);
    const crc = crc32(file.data);
    const size = file.data.length;
    const local = new Uint8Array(30 + name.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, dosTime, true);
    localView.setUint16(12, dosDate, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, size, true);
    localView.setUint32(22, size, true);
    localView.setUint16(26, name.length, true);
    localView.setUint16(28, 0, true);
    local.set(name, 30);
    chunks.push(local, file.data);

    const header = new Uint8Array(46 + name.length);
    const headerView = new DataView(header.buffer);
    headerView.setUint32(0, 0x02014b50, true);
    headerView.setUint16(4, 20, true);
    headerView.setUint16(6, 20, true);
    headerView.setUint16(8, 0x0800, true);
    headerView.setUint16(10, 0, true);
    headerView.setUint16(12, dosTime, true);
    headerView.setUint16(14, dosDate, true);
    headerView.setUint32(16, crc, true);
    headerView.setUint32(20, size, true);
    headerView.setUint32(24, size, true);
    headerView.setUint16(28, name.length, true);
    headerView.setUint16(30, 0, true);
    headerView.setUint16(32, 0, true);
    headerView.setUint16(34, 0, true);
    headerView.setUint16(36, 0, true);
    headerView.setUint32(38, 0, true);
    headerView.setUint32(42, offset, true);
    header.set(name, 46);
    central.push(header);
    offset += local.length + size;
  }

  const centralOffset = offset;
  let centralSize = 0;
  for (const header of central) { centralSize += header.length; offset += header.length; }
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, centralOffset, true);
  endView.setUint16(20, 0, true);
  const parts = [...chunks, ...central, end].map(
    (bytes) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
  );
  return new Blob(parts, {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

const xmlEscape = (value: string) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function simpleDocx(title: string, lines: string[]): Blob {
  const paragraph = (text: string, bold = false, size = 22) =>
    `<w:p><w:r><w:rPr>${bold ? '<w:b/>' : ''}<w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`;
  const body = [
    paragraph(title, true, 36),
    paragraph('The Next Step International · Client document', false, 18),
    ...lines.map((line) => paragraph(line)),
  ].join('');
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body></w:document>`;
  const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
  const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  return zipStore([
    { name: '[Content_Types].xml', data: enc.encode(contentTypes) },
    { name: '_rels/.rels', data: enc.encode(rels) },
    { name: 'word/document.xml', data: enc.encode(documentXml) },
  ]);
}

function seedFiles(): { name: string; ext: DocExt; title: string; lines: string[]; note: string; tags: string[]; daysAgo: number }[] {
  return [
    {
      name: 'client-engagement-letter.pdf',
      ext: 'pdf',
      title: 'Client engagement letter',
      lines: [
        'This letter confirms the career support engagement between The Next Step International and the client named on the account.',
        'Scope: CV and cover-letter support, job search, application filing and interview preparation.',
        'Privacy: documents are retained only for the active engagement and deleted on written request.',
        'Prepared in Kathmandu, Nepal. This demo document is fictional.',
      ],
      note: 'Signed copy for the active search',
      tags: ['agreement', 'signed'],
      daysAgo: 21,
    },
    {
      name: 'cv-master.docx',
      ext: 'docx',
      title: 'CV master — editable copy',
      lines: [
        'Profile: 5+ years across operations, analytics and customer-facing roles.',
        'Core skills: SQL, Excel, stakeholder reporting, process improvement.',
        'Experience: Northline Group (2021–2026) — improved weekly reporting turnaround by 32%.',
        'Education: Bachelor of Business Administration, Tribhuvan University.',
        'References available on request. Demo content only.',
      ],
      note: 'Working copy for tailoring per application',
      tags: ['cv', 'draft'],
      daysAgo: 14,
    },
    {
      name: 'identity-and-visa-checklist.pdf',
      ext: 'pdf',
      title: 'Identity and visa checklist',
      lines: [
        'Passport bio page — verified copy on file.',
        'Academic transcripts and degree equivalence where required.',
        'Police clearance and medical examination timing depend on the destination country.',
        'Language test: IELTS / PTE score sheet to be attached before filing.',
        'This checklist is a demo template, not legal advice.',
      ],
      note: 'Pre-flight checklist for overseas applications',
      tags: ['visa', 'checklist'],
      daysAgo: 9,
    },
    {
      name: 'signed-service-agreement.pdf',
      ext: 'pdf',
      title: 'Service agreement — signed',
      lines: [
        'Parties: The Next Step International and the named client.',
        'Package: Job Search & CV Review Subscription (2 months).',
        'Fee: NPR 30,000, exclusive of applicable taxes, payable in two instalments.',
        'The engagement renews only on written confirmation from both parties.',
        'Demo document generated inside TNSI Compass.',
      ],
      note: 'Countersigned renewal copy',
      tags: ['agreement', 'finance'],
      daysAgo: 6,
    },
    {
      name: 'qa-review-notes.docx',
      ext: 'docx',
      title: 'QA review notes',
      lines: [
        'Checklist: employer name matches the posting, salary band is stated, visa status is confirmed.',
        'Cover letter references the correct role and location.',
        'No placeholder text or old phone numbers remain in the document.',
        'Approved for filing by Quality Assurance on the date shown in the document record.',
      ],
      note: 'Internal QA notes for the weekly review',
      tags: ['qa', 'internal'],
      daysAgo: 3,
    },
  ];
}

export async function seedDocuments(clients: { id: number; name: string }[]): Promise<VaultDoc[]> {
  if (!clients.length) return [];
  const existing = await listDocuments();
  if (existing.length) return existing;
  try { if (localStorage.getItem(SEED_FLAG) === '1') return []; } catch { /* storage unavailable */ }

  const files = seedFiles();
  const seeded: VaultDoc[] = files.map((file, index) => {
    const client = clients[index % clients.length];
    const blob = file.ext === 'pdf' ? simplePdf(file.title, file.lines) : simpleDocx(file.title, file.lines);
    return {
      id: `seed-${index + 1}`,
      name: file.name,
      ext: file.ext,
      mime: blob.type,
      size: blob.size,
      clientId: client.id,
      clientName: client.name,
      uploadedBy: index % 2 ? 'Sabina Thapa' : 'Rojina Maharjan',
      uploadedAt: Date.now() - file.daysAgo * 86400000,
      note: file.note,
      tags: file.tags,
      blob,
      seeded: true,
    };
  });
  for (const doc of seeded) await saveDocument(doc);
  try { localStorage.setItem(SEED_FLAG, '1'); } catch { /* storage unavailable */ }
  return seeded.sort((a, b) => b.uploadedAt - a.uploadedAt);
}

export function resetDocumentSeed() {
  try { localStorage.removeItem(SEED_FLAG); } catch { /* storage unavailable */ }
}
