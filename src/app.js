import {
  collectAllKeys,
  extractFieldValues,
  formatJson,
  getJsonStats,
  minifyJson,
  parseJsonWithDetails,
  sortJsonKeys,
} from './json-utils.js';
import { collectCollapsiblePaths, renderJsonTree } from './tree-view.js';

const SAMPLE_JSON = {
  project: 'jsonme',
  version: '0.2.0',
  features: [
    'Live JSON validation',
    'Format & Minify',
    'Alphabetical key sorting',
    'Interactive Tree View',
    'Extract field values',
    'Import & Export .json files',
  ],
  settings: {
    theme: 'dark',
    indent: 2,
    autoSave: true,
  },
  stats: {
    stars: 42,
    experimental: false,
    notes: null,
  },
};

const STORAGE_KEY = 'json-editor-content';
const THEME_KEY = 'json-editor-theme';

const elements = {
  input: document.getElementById('json-input'),
  lineNumbers: document.getElementById('line-numbers'),
  cursorPos: document.getElementById('cursor-pos'),
  treeOutput: document.getElementById('tree-output'),
  treeSearch: document.getElementById('tree-search'),
  validationBadge: document.getElementById('validation-badge'),
  errorMessage: document.getElementById('error-message'),
  selectedPath: document.getElementById('selected-path'),
  statsBytes: document.getElementById('stats-bytes'),
  statsKeys: document.getElementById('stats-keys'),
  statsDepth: document.getElementById('stats-depth'),
  indentSelect: document.getElementById('indent-select'),
  btnFormat: document.getElementById('btn-format'),
  btnMinify: document.getElementById('btn-minify'),
  btnSort: document.getElementById('btn-sort'),
  btnSample: document.getElementById('btn-sample'),
  fileInput: document.getElementById('file-input'),
  btnExport: document.getElementById('btn-export'),
  btnCopy: document.getElementById('btn-copy'),
  btnClear: document.getElementById('btn-clear'),
  btnTheme: document.getElementById('btn-theme'),
  btnExpandAll: document.getElementById('btn-expand-all'),
  btnCollapseAll: document.getElementById('btn-collapse-all'),
  tabTree: document.getElementById('tab-tree'),
  tabExtract: document.getElementById('tab-extract'),
  panelTree: document.getElementById('panel-tree'),
  panelExtract: document.getElementById('panel-extract'),
  treeControls: document.getElementById('tree-controls'),
  extractFieldInput: document.getElementById('extract-field-input'),
  extractFieldSuggestions: document.getElementById('extract-field-suggestions'),
  btnExtract: document.getElementById('btn-extract'),
  extractUnique: document.getElementById('extract-unique'),
  extractSkipNull: document.getElementById('extract-skip-null'),
  btnCopyExtractedJson: document.getElementById('btn-copy-extracted-json'),
  btnCopyExtractedLines: document.getElementById('btn-copy-extracted-lines'),
  extractSummary: document.getElementById('extract-summary'),
  extractResults: document.getElementById('extract-results'),
};

const state = {
  parsedData: null,
  isValid: false,
  collapsedPaths: new Set(),
  selectedPath: '$',
  searchQuery: '',
  extractedItems: [],
};

function getIndentValue() {
  const val = elements.indentSelect.value;
  return val === 'tab' ? '\t' : Number(val);
}

function updateLineNumbers() {
  const lines = elements.input.value.split('\n').length;
  const nums = [];
  for (let i = 1; i <= lines; i += 1) {
    nums.push(i);
  }
  elements.lineNumbers.textContent = nums.join('\n');
}

function updateCursorPosition() {
  const pos = elements.input.selectionStart || 0;
  const before = elements.input.value.slice(0, pos);
  const lines = before.split('\n');
  const ln = lines.length;
  const col = lines[lines.length - 1].length + 1;
  elements.cursorPos.textContent = `Ln ${ln}, Col ${col}`;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function refreshTree() {
  if (!state.isValid) {
    elements.treeOutput.innerHTML =
      '<div class="tree-empty">Fix JSON syntax errors to view the interactive tree.</div>';
    return;
  }
  renderJsonTree(elements.treeOutput, state.parsedData, {
    searchQuery: state.searchQuery,
    collapsedPaths: state.collapsedPaths,
    selectedPath: state.selectedPath,
    onSelect: (pathStr) => {
      state.selectedPath = pathStr;
      elements.selectedPath.textContent = pathStr;
      refreshTree();
    },
    onToggle: () => {
      refreshTree();
    },
  });
}

function validateAndRender() {
  const raw = elements.input.value;
  localStorage.setItem(STORAGE_KEY, raw);
  updateLineNumbers();

  if (!raw.trim()) {
    state.isValid = false;
    state.parsedData = null;
    elements.validationBadge.className = 'status-badge invalid';
    elements.validationBadge.textContent = 'Empty';
    elements.errorMessage.textContent = '';
    elements.statsBytes.textContent = '0 B';
    elements.statsKeys.textContent = '0 keys';
    elements.statsDepth.textContent = 'depth 0';
    elements.treeOutput.innerHTML =
      '<div class="tree-empty">Enter JSON on the left to inspect its tree.</div>';
    return;
  }

  const result = parseJsonWithDetails(raw);
  if (result.ok) {
    state.isValid = true;
    state.parsedData = result.data;
    elements.validationBadge.className = 'status-badge valid';
    elements.validationBadge.textContent = 'Valid JSON';
    elements.errorMessage.textContent = '';

    const stats = getJsonStats(result.data, raw);
    elements.statsBytes.textContent = formatBytes(stats.bytes);
    elements.statsKeys.textContent = `${stats.keyCount} keys`;
    elements.statsDepth.textContent = `depth ${stats.maxDepth}`;
  } else {
    state.isValid = false;
    state.parsedData = null;
    elements.validationBadge.className = 'status-badge invalid';
    elements.validationBadge.textContent = 'Invalid JSON';
    const loc =
      result.line !== null ? ` (Ln ${result.line}, Col ${result.column})` : '';
    elements.errorMessage.textContent = `${result.error}${loc}`;
  }

  refreshTree();
  updateFieldSuggestions();
  refreshExtractResults();
}

function setEditorValue(text) {
  elements.input.value = text;
  validateAndRender();
  updateCursorPosition();
}

// Event listeners
elements.input.addEventListener('input', validateAndRender);
elements.input.addEventListener('click', updateCursorPosition);
elements.input.addEventListener('keyup', updateCursorPosition);
elements.input.addEventListener('scroll', () => {
  elements.lineNumbers.scrollTop = elements.input.scrollTop;
});

elements.input.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') {
    e.preventDefault();
    const start = elements.input.selectionStart;
    const end = elements.input.selectionEnd;
    const indent = getIndentValue() === '\t' ? '\t' : ' '.repeat(getIndentValue());
    const val = elements.input.value;
    elements.input.value = val.slice(0, start) + indent + val.slice(end);
    elements.input.selectionStart = elements.input.selectionEnd = start + indent.length;
    validateAndRender();
  } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
    e.preventDefault();
    elements.btnFormat.click();
  }
});

elements.btnFormat.addEventListener('click', () => {
  if (!state.isValid) return;
  setEditorValue(formatJson(elements.input.value, getIndentValue()));
});

elements.btnMinify.addEventListener('click', () => {
  if (!state.isValid) return;
  setEditorValue(minifyJson(elements.input.value));
});

elements.btnSort.addEventListener('click', () => {
  if (!state.isValid) return;
  const sorted = sortJsonKeys(state.parsedData);
  setEditorValue(JSON.stringify(sorted, null, getIndentValue()));
});

elements.btnSample.addEventListener('click', () => {
  state.collapsedPaths.clear();
  state.selectedPath = '$';
  elements.selectedPath.textContent = '$';
  setEditorValue(JSON.stringify(SAMPLE_JSON, null, getIndentValue()));
});

elements.fileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const text = await file.text();
  state.collapsedPaths.clear();
  setEditorValue(text);
  elements.fileInput.value = '';
});

elements.btnExport.addEventListener('click', () => {
  const blob = new Blob([elements.input.value], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'data.json';
  a.click();
  URL.revokeObjectURL(url);
});

elements.btnCopy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(elements.input.value);
    const original = elements.btnCopy.textContent;
    elements.btnCopy.textContent = 'Copied!';
    setTimeout(() => {
      elements.btnCopy.textContent = original;
    }, 1200);
  } catch {
    elements.input.select();
    document.execCommand('copy');
  }
});

elements.btnClear.addEventListener('click', () => {
  state.collapsedPaths.clear();
  state.selectedPath = '$';
  elements.selectedPath.textContent = '$';
  setEditorValue('');
});

elements.btnTheme.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(THEME_KEY, next);
});

elements.treeSearch.addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  refreshTree();
});

elements.btnExpandAll.addEventListener('click', () => {
  state.collapsedPaths.clear();
  refreshTree();
});

elements.btnCollapseAll.addEventListener('click', () => {
  if (!state.isValid) return;
  state.collapsedPaths = collectCollapsiblePaths(state.parsedData);
  refreshTree();
});

function switchInspectorTab(tab) {
  const isTree = tab === 'tree';
  elements.tabTree.classList.toggle('active', isTree);
  elements.tabTree.setAttribute('aria-selected', String(isTree));
  elements.tabExtract.classList.toggle('active', !isTree);
  elements.tabExtract.setAttribute('aria-selected', String(!isTree));
  elements.panelTree.hidden = !isTree;
  elements.panelExtract.hidden = isTree;
  elements.treeControls.style.display = isTree ? 'flex' : 'none';
}

function updateFieldSuggestions() {
  elements.extractFieldSuggestions.innerHTML = '';
  if (!state.isValid) return;
  const keys = collectAllKeys(state.parsedData);
  for (const key of keys) {
    const opt = document.createElement('option');
    opt.value = key;
    elements.extractFieldSuggestions.appendChild(opt);
  }
}

function formatExtractedValue(val) {
  if (val === null) return { text: 'null', cls: 'tree-value-null' };
  if (typeof val === 'string') return { text: `"${val}"`, cls: 'tree-value-string' };
  if (typeof val === 'number') return { text: String(val), cls: 'tree-value-number' };
  if (typeof val === 'boolean') return { text: String(val), cls: 'tree-value-boolean' };
  return { text: JSON.stringify(val), cls: '' };
}

function refreshExtractResults() {
  const query = elements.extractFieldInput.value.trim();
  elements.extractResults.innerHTML = '';

  if (!state.isValid) {
    state.extractedItems = [];
    elements.extractSummary.textContent = 'Fix JSON syntax errors to extract field values.';
    return;
  }

  if (!query) {
    state.extractedItems = [];
    elements.extractSummary.textContent =
      'Enter a field name (e.g. name) or path (e.g. users.name) to list its values.';
    return;
  }

  const unique = elements.extractUnique.checked;
  const skipNull = elements.extractSkipNull.checked;
  const { items, totalMatches } = extractFieldValues(state.parsedData, query, {
    unique,
    skipNull,
  });

  state.extractedItems = items;
  if (unique) {
    elements.extractSummary.textContent = `${items.length} unique value(s) from ${totalMatches} match(es).`;
  } else {
    elements.extractSummary.textContent = `${items.length} value(s) found.`;
  }

  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'tree-empty';
    empty.textContent = `No values found for "${query}".`;
    elements.extractResults.appendChild(empty);
    return;
  }

  items.forEach((item, index) => {
    const row = document.createElement('div');
    row.className = 'extract-item';

    const idxEl = document.createElement('span');
    idxEl.className = 'extract-item-index';
    idxEl.textContent = `#${index + 1}`;

    const valEl = document.createElement('span');
    const formatted = formatExtractedValue(item.value);
    valEl.className = `extract-item-val ${formatted.cls}`.trim();
    valEl.textContent = formatted.text;

    const pathEl = document.createElement('span');
    pathEl.className = 'extract-item-path';
    pathEl.textContent = item.path;

    row.appendChild(idxEl);
    row.appendChild(valEl);
    row.appendChild(pathEl);
    elements.extractResults.appendChild(row);
  });
}

async function copyExtractedText(text, buttonEl) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    const original = buttonEl.textContent;
    buttonEl.textContent = 'Copied!';
    setTimeout(() => {
      buttonEl.textContent = original;
    }, 1200);
  } catch {
    // Fallback ignored if clipboard unavailable
  }
}

elements.tabTree.addEventListener('click', () => switchInspectorTab('tree'));
elements.tabExtract.addEventListener('click', () => switchInspectorTab('extract'));
elements.btnExtract.addEventListener('click', refreshExtractResults);
elements.extractFieldInput.addEventListener('input', refreshExtractResults);
elements.extractUnique.addEventListener('change', refreshExtractResults);
elements.extractSkipNull.addEventListener('change', refreshExtractResults);

elements.btnCopyExtractedJson.addEventListener('click', () => {
  const values = state.extractedItems.map((i) => i.value);
  copyExtractedText(JSON.stringify(values, null, 2), elements.btnCopyExtractedJson);
});

elements.btnCopyExtractedLines.addEventListener('click', () => {
  const lines = state.extractedItems.map((i) =>
    typeof i.value === 'object' && i.value !== null ? JSON.stringify(i.value) : String(i.value)
  );
  copyExtractedText(lines.join('\n'), elements.btnCopyExtractedLines);
});

// Initialize theme & content
const savedTheme = localStorage.getItem(THEME_KEY);
if (savedTheme === 'light' || savedTheme === 'dark') {
  document.documentElement.setAttribute('data-theme', savedTheme);
}

const savedContent = localStorage.getItem(STORAGE_KEY);
if (savedContent !== null && savedContent.trim() !== '') {
  setEditorValue(savedContent);
} else {
  setEditorValue(JSON.stringify(SAMPLE_JSON, null, 2));
}
