const TOKEN = "[REDACTED]";

// Deterministic backstop around Rampart. Spaces and line breaks are accepted because PDF
// extraction and OCR often insert them inside a personal value.
const PATTERNS: RegExp[] = [
  /[A-Za-z0-9_%+-]+(?:\s*\.\s*[A-Za-z0-9_%+-]+)*\s*@\s*[A-Za-z0-9-]+(?:\s*\.\s*[A-Za-z0-9-]+)+/gi,
  /\b\d\s*[-.]?\s*\d\s*[-.]?\s*\d\s*[-.]?\s*[- ]\s*\d\s*[-.]?\s*\d\s*[-.]?\s*[- ]\s*\d\s*[-.]?\s*\d\s*[-.]?\s*\d\s*[-.]?\s*\d\b/g,
  /(?:\+\s*1[\s().-]*)?\(?\s*\d\s*\d\s*\d\s*\)?[\s().-]+\d\s*\d\s*\d[\s.-]+\d\s*\d\s*\d\s*\d\b/g,
  /\b\d\s*\d\s*[A-Za-z]\s*\d\s*\d\s*[-–—\s]+\d\s*\d\s*\d\s*\d\s*[-–—\s]+[A-Za-z]\s*[A-Za-z]\s*[-–—\s]+(?:\d\s*){1,6}\b/gi,
  /\b(?:case|cause|docket)\s*(?:number|no\.?|#)?\s*[:#-]?\s*(?:[A-Za-z0-9][\s./-]*){6,24}\b/gi,
  /\b(?:date\s+of\s+birth|d\s*\.?\s*o\s*\.?\s*b\s*\.?|birth\s*date|born)\s*[:#-]?\s*(?:\d{1,2}\s*[/-]\s*\d{1,2}\s*[/-]\s*\d{2,4}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\s*,?\s*\d{2,4})\b/gi,
  /\bP\s*\.?\s*O\s*\.?\s+Box\s+\d+\b/gi,
  /\b\d{1,6}(?:\s|\r?\n)+(?:[NSEW]\.?\s+)?(?:[A-Za-z0-9.'-]+(?:\s|\r?\n)+){1,5}(?:St(?:reet)?|Ave(?:nue)?|Rd|Road|Dr(?:ive)?|Ln|Lane|Blvd|Boulevard|Ct|Court|Way|Pl(?:ace)?|Pkwy|Parkway|Cir(?:cle)?|Ter(?:race))\b\.?/gi,
  /\b(?:my|his|her|their)\s+(?:full\s+)?name(?:\s+is|'s)?\s*[:#-]?\s*[A-Z][A-Za-z'’-]+(?:\s+[A-Z][A-Za-z'’-]+){0,3}\b/gi,
  /\b(?:I\s+am\s+called|I'm\s+called|named|called)\s+[A-Z][A-Za-z'’-]+(?:\s+[A-Z][A-Za-z'’-]+){0,3}\b/gi,
];

export function scrubPersonalDetails(text: string): string {
  return PATTERNS.reduce((value, pattern) => value.replace(pattern, TOKEN), text);
}

export function containsPersonalDetails(text: string): boolean {
  return scrubPersonalDetails(text) !== text;
}
