export class GmailAuthError extends Error {
  constructor(message = 'Your Gmail session expired. Please reconnect with Google.') {
    super(message);
    this.name = 'GmailAuthError';
  }
}

export interface GmailMessageItem {
  id: string;
  threadId: string;
  snippet: string;
  from: string;
  replyToEmail: string;
  subject: string;
  date: string;
  messageIdHeader: string;
  bodyText: string;
  isUnread: boolean;
  labelIds: string[];
}

interface GmailHeader {
  name?: string;
  value?: string;
}

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

interface GmailMessagePayload {
  headers?: GmailHeader[];
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

interface GmailMessageApiResponse {
  id: string;
  threadId: string;
  snippet?: string;
  labelIds?: string[];
  payload?: GmailMessagePayload;
}

function decodeBase64UrlUtf8(encoded: string): string {
  try {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4;
    const padded = pad ? normalized + '='.repeat(4 - pad) : normalized;
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64UrlUtf8(raw: string): string {
  const bytes = new TextEncoder().encode(raw);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function stripHtmlSafely(html: string): string {
  // Use DOMParser in browser to extract plain text without executing or injecting HTML
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return (doc.body?.textContent || '').replace(/\s+\n/g, '\n').trim();
  } catch {
    return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
}

function extractBodyText(payload?: GmailMessagePayload): string {
  if (!payload) return '';

  const findPart = (part: GmailPart, mime: string): string | null => {
    if (part.mimeType === mime && part.body?.data) {
      return decodeBase64UrlUtf8(part.body.data);
    }
    if (part.parts) {
      for (const child of part.parts) {
        const found = findPart(child, mime);
        if (found) return found;
      }
    }
    return null;
  };

  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64UrlUtf8(payload.body.data).trim();
  }

  const plainFromParts = findPart(payload, 'text/plain');
  if (plainFromParts) return plainFromParts.trim();

  if (payload.mimeType === 'text/html' && payload.body?.data) {
    return stripHtmlSafely(decodeBase64UrlUtf8(payload.body.data));
  }

  const htmlFromParts = findPart(payload, 'text/html');
  if (htmlFromParts) return stripHtmlSafely(htmlFromParts);

  return '';
}

function parseEmailAddress(fromHeader: string): string {
  const match = fromHeader.match(/<([^>]+)>/);
  if (match && match[1]) return match[1].trim();
  return fromHeader.trim();
}

function getHeader(headers: GmailHeader[] | undefined, name: string): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  const found = headers.find((h) => (h.name || '').toLowerCase() === target);
  return found?.value || '';
}

async function gmailFetch<T>(
  accessToken: string,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me${path}`, {
    ...init,
    headers,
  });

  if (res.status === 401) {
    throw new GmailAuthError();
  }

  if (!res.ok) {
    let errText = `Gmail API error (${res.status})`;
    try {
      const json = (await res.json()) as { error?: { message?: string } };
      if (json.error?.message) errText = json.error.message;
    } catch {
      // ignore non-json
    }
    throw new Error(errText);
  }

  return res.json() as Promise<T>;
}

export async function fetchGmailProfileEmail(accessToken: string): Promise<string> {
  const profile = await gmailFetch<{ emailAddress?: string }>(accessToken, '/profile');
  return profile.emailAddress || '';
}

export async function fetchGmailMessages(
  accessToken: string,
  query = '',
  maxResults = 12,
): Promise<GmailMessageItem[]> {
  const params = new URLSearchParams({
    maxResults: String(maxResults),
    labelIds: 'INBOX',
  });
  if (query.trim()) {
    params.set('q', query.trim());
  }

  const list = await gmailFetch<{ messages?: Array<{ id: string; threadId: string }> }>(
    accessToken,
    `/messages?${params.toString()}`,
  );

  const ids = list.messages || [];
  if (ids.length === 0) return [];

  const details = await Promise.all(
    ids.map((m) =>
      gmailFetch<GmailMessageApiResponse>(
        accessToken,
        `/messages/${encodeURIComponent(m.id)}?format=full`,
      ),
    ),
  );

  return details.map((msg) => {
    const headers = msg.payload?.headers;
    const from = getHeader(headers, 'From') || 'Unknown Sender';
    const replyTo = getHeader(headers, 'Reply-To');
    const subject = getHeader(headers, 'Subject') || '(No Subject)';
    const date = getHeader(headers, 'Date');
    const messageIdHeader = getHeader(headers, 'Message-ID');
    const bodyText = extractBodyText(msg.payload) || msg.snippet || '';
    const labels = msg.labelIds || [];

    return {
      id: msg.id,
      threadId: msg.threadId,
      snippet: msg.snippet || bodyText.slice(0, 140),
      from,
      replyToEmail: parseEmailAddress(replyTo || from),
      subject,
      date,
      messageIdHeader,
      bodyText,
      isUnread: labels.includes('UNREAD'),
      labelIds: labels,
    };
  });
}

function buildReplyMimeRaw(params: {
  to: string;
  subject: string;
  body: string;
  inReplyTo?: string;
}): string {
  const cleanSubject = params.subject.replace(/[\r\n]+/g, ' ').trim();
  const formattedSubject = /^re:/i.test(cleanSubject)
    ? cleanSubject
    : `Re: ${cleanSubject || 'Your inquiry'}`;

  const cleanTo = params.to.replace(/[\r\n]+/g, '').trim();
  const lines = [
    `To: ${cleanTo}`,
    `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(formattedSubject)))}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
  ];
  if (params.inReplyTo) {
    const cleanRef = params.inReplyTo.replace(/[\r\n]+/g, '').trim();
    lines.push(`In-Reply-To: ${cleanRef}`);
    lines.push(`References: ${cleanRef}`);
  }
  lines.push('', params.body);

  return encodeBase64UrlUtf8(lines.join('\r\n'));
}

export async function createGmailDraft(
  accessToken: string,
  params: {
    to: string;
    subject: string;
    body: string;
    threadId?: string;
    inReplyTo?: string;
  },
): Promise<{ id: string }> {
  const raw = buildReplyMimeRaw(params);
  return gmailFetch<{ id: string }>(accessToken, '/drafts', {
    method: 'POST',
    body: JSON.stringify({
      message: {
        raw,
        ...(params.threadId ? { threadId: params.threadId } : {}),
      },
    }),
  });
}

export async function sendGmailReply(
  accessToken: string,
  params: {
    to: string;
    subject: string;
    body: string;
    threadId?: string;
    inReplyTo?: string;
  },
): Promise<{ id: string; threadId: string }> {
  const raw = buildReplyMimeRaw(params);
  return gmailFetch<{ id: string; threadId: string }>(accessToken, '/messages/send', {
    method: 'POST',
    body: JSON.stringify({
      raw,
      ...(params.threadId ? { threadId: params.threadId } : {}),
    }),
  });
}

export async function markGmailMessageRead(
  accessToken: string,
  messageId: string,
): Promise<void> {
  await gmailFetch(accessToken, `/messages/${encodeURIComponent(messageId)}/modify`, {
    method: 'POST',
    body: JSON.stringify({ removeLabelIds: ['UNREAD'] }),
  });
}

export async function trashGmailMessage(
  accessToken: string,
  messageId: string,
): Promise<void> {
  await gmailFetch(accessToken, `/messages/${encodeURIComponent(messageId)}/trash`, {
    method: 'POST',
  });
}
