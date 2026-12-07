/**
 * Pure JSON parsing, formatting, transformation, and inspection utilities.
 */

/**
 * Parse a JSON string and extract line/column information on syntax errors.
 * @param {string} text
 * @returns {{ ok: true, data: any } | { ok: false, error: string, line: number | null, column: number | null }}
 */
export function parseJsonWithDetails(text) {
  try {
    const data = JSON.parse(text);
    return { ok: true, data };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const { line, column } = extractErrorPosition(text, message);
    return { ok: false, error: message, line, column };
  }
}

/**
 * Extract 1-based line and column from V8/SpiderMonkey/JavaScriptCore JSON.parse error messages.
 * @param {string} text
 * @param {string} message
 * @returns {{ line: number | null, column: number | null }}
 */
function extractErrorPosition(text, message) {
  // V8 format: "... at position 42 ..." or "... (line 3 column 5)"
  const lineColMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  if (lineColMatch) {
    return {
      line: Number(lineColMatch[1]),
      column: Number(lineColMatch[2]),
    };
  }

  const posMatch = message.match(/position\s+(\d+)/i);
  if (posMatch) {
    const pos = Number(posMatch[1]);
    const sliced = text.slice(0, pos);
    const lines = sliced.split(/\r?\n/);
    return {
      line: lines.length,
      column: lines[lines.length - 1].length + 1,
    };
  }

  return { line: null, column: null };
}

/**
 * Format (prettify) a JSON string with the given indentation.
 * @param {string} text
 * @param {number} [indent=2]
 * @returns {string}
 */
export function formatJson(text, indent = 2) {
  const parsed = JSON.parse(text);
  return JSON.stringify(parsed, null, indent);
}

/**
 * Minify a JSON string by removing unnecessary whitespace.
 * @param {string} text
 * @returns {string}
 */
export function minifyJson(text) {
  const parsed = JSON.parse(text);
  return JSON.stringify(parsed);
}

/**
 * Recursively sort object keys alphabetically while preserving array order.
 * @param {any} value
 * @param {boolean} [descending=false]
 * @returns {any}
 */
export function sortJsonKeys(value, descending = false) {
  if (Array.isArray(value)) {
    return value.map((item) => sortJsonKeys(item, descending));
  }
  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value).sort((a, b) =>
      descending ? b.localeCompare(a) : a.localeCompare(b)
    );
    const sorted = {};
    for (const key of keys) {
      sorted[key] = sortJsonKeys(value[key], descending);
    }
    return sorted;
  }
  return value;
}

/**
 * Format a path segment array into a JSONPath string (e.g., $.users[0].name).
 * @param {(string|number)[]} path
 * @returns {string}
 */
export function formatJsonPath(path) {
  let result = '$';
  for (const segment of path) {
    if (typeof segment === 'number') {
      result += `[${segment}]`;
    } else if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(segment)) {
      result += `.${segment}`;
    } else {
      const escaped = segment.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
      result += `["${escaped}"]`;
    }
  }
  return result;
}

/**
 * Compute structural statistics for a parsed JSON value.
 * @param {any} data
 * @param {string} [rawText='']
 * @returns {{ bytes: number, totalNodes: number, keyCount: number, maxDepth: number }}
 */
export function getJsonStats(data, rawText = '') {
  const bytes = new TextEncoder().encode(rawText).length;
  let totalNodes = 0;
  let keyCount = 0;
  let maxDepth = 0;

  function walk(node, depth) {
    totalNodes += 1;
    if (depth > maxDepth) {
      maxDepth = depth;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
    } else if (node !== null && typeof node === 'object') {
      const keys = Object.keys(node);
      keyCount += keys.length;
      for (const key of keys) {
        walk(node[key], depth + 1);
      }
    }
  }

  walk(data, 0);
  return { bytes, totalNodes, keyCount, maxDepth };
}

/**
 * Collect all unique object key names anywhere in a parsed JSON value.
 * @param {any} data
 * @returns {string[]}
 */
export function collectAllKeys(data) {
  const keys = new Set();

  function walk(node) {
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item);
      }
    } else if (node !== null && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        keys.add(k);
        walk(v);
      }
    }
  }

  walk(data);
  return Array.from(keys).sort((a, b) => a.localeCompare(b));
}

/**
 * Parse a dot/bracket field path into segments (e.g., "$.users[0].name" -> ['users', 0, 'name']).
 * @param {string} query
 * @returns {(string|number)[]}
 */
function parseFieldPath(query) {
  let normalized = query.trim();
  if (normalized.startsWith('$.')) {
    normalized = normalized.slice(2);
  } else if (normalized.startsWith('$')) {
    normalized = normalized.slice(1);
  }

  const segments = [];
  const tokenRegex = /[^.[\]]+|\[(\d*|\*)\]/g;
  let match;
  while ((match = tokenRegex.exec(normalized)) !== null) {
    if (match[1] !== undefined) {
      if (match[1] === '' || match[1] === '*') {
        segments.push('*');
      } else {
        segments.push(Number(match[1]));
      }
    } else {
      segments.push(match[0]);
    }
  }
  return segments;
}

/**
 * Extract a list of values for a requested field name or dot/bracket path.
 * - Simple key (no '.' or '['): finds all matching keys at any depth.
 * - Path expression (e.g., 'users.name', 'users[0].name', '$.items[].id'): traverses along the path,
 *   automatically mapping over array elements when a string key segment encounters an array.
 *
 * @param {any} data
 * @param {string} query
 * @param {{ unique?: boolean, skipNull?: boolean }} [options={}]
 * @returns {{ items: Array<{ value: any, path: string }>, totalMatches: number }}
 */
export function extractFieldValues(data, query, options = {}) {
  const trimmed = (query || '').trim();
  if (!trimmed) {
    return { items: [], totalMatches: 0 };
  }

  const { unique = false, skipNull = false } = options;
  const rawMatches = [];
  const isPathQuery = trimmed.includes('.') || trimmed.includes('[') || trimmed.startsWith('$');

  if (!isPathQuery) {
    function walkByKey(node, path) {
      if (Array.isArray(node)) {
        node.forEach((item, idx) => walkByKey(item, [...path, idx]));
      } else if (node !== null && typeof node === 'object') {
        for (const [k, v] of Object.entries(node)) {
          const nextPath = [...path, k];
          if (k === trimmed) {
            rawMatches.push({ value: v, path: formatJsonPath(nextPath) });
          }
          walkByKey(v, nextPath);
        }
      }
    }
    walkByKey(data, []);
  } else {
    const segments = parseFieldPath(trimmed);

    function walkByPath(node, segIndex, path) {
      if (segIndex >= segments.length) {
        rawMatches.push({ value: node, path: formatJsonPath(path) });
        return;
      }

      const seg = segments[segIndex];
      if (Array.isArray(node)) {
        if (seg === '*') {
          node.forEach((item, idx) => walkByPath(item, segIndex + 1, [...path, idx]));
        } else if (typeof seg === 'number') {
          if (seg >= 0 && seg < node.length) {
            walkByPath(node[seg], segIndex + 1, [...path, seg]);
          }
        } else {
          // Automatically traverse array elements for object key segments
          node.forEach((item, idx) => walkByPath(item, segIndex, [...path, idx]));
        }
      } else if (node !== null && typeof node === 'object') {
        if (typeof seg === 'string' && Object.prototype.hasOwnProperty.call(node, seg)) {
          walkByPath(node[seg], segIndex + 1, [...path, seg]);
        }
      }
    }

    if (segments.length > 0) {
      walkByPath(data, 0, []);
    }
  }

  const filtered = skipNull
    ? rawMatches.filter((m) => m.value !== null && m.value !== undefined)
    : rawMatches;

  const totalMatches = filtered.length;

  if (!unique) {
    return { items: filtered, totalMatches };
  }

  const seen = new Set();
  const uniqueItems = [];
  for (const item of filtered) {
    const key = JSON.stringify(item.value);
    if (!seen.has(key)) {
      seen.add(key);
      uniqueItems.push(item);
    }
  }

  return { items: uniqueItems, totalMatches };
}
