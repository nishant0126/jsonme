import { formatJsonPath } from './json-utils.js';

/**
 * Check whether a node or any of its descendants match a lowercase search query.
 * @param {string|number|null} key
 * @param {any} value
 * @param {string} query
 * @returns {boolean}
 */
function matchesQuery(key, value, query) {
  if (!query) return true;
  if (key !== null && String(key).toLowerCase().includes(query)) {
    return true;
  }
  if (value === null || typeof value !== 'object') {
    return String(value).toLowerCase().includes(query);
  }
  if (Array.isArray(value)) {
    return value.some((item, idx) => matchesQuery(idx, item, query));
  }
  return Object.entries(value).some(([k, v]) => matchesQuery(k, v, query));
}

/**
 * Render an interactive collapsible JSON tree into a container element.
 * @param {HTMLElement} container
 * @param {any} data
 * @param {{
 *   searchQuery?: string,
 *   collapsedPaths?: Set<string>,
 *   selectedPath?: string,
 *   onSelect?: (pathStr: string) => void,
 *   onToggle?: () => void
 * }} options
 */
export function renderJsonTree(container, data, options = {}) {
  const {
    searchQuery = '',
    collapsedPaths = new Set(),
    selectedPath = '$',
    onSelect = () => {},
    onToggle = () => {},
  } = options;

  const query = searchQuery.trim().toLowerCase();
  container.innerHTML = '';

  const rootWrapper = document.createElement('div');
  rootWrapper.className = 'tree-root';

  function buildNode(key, value, path) {
    if (query && !matchesQuery(key, value, query)) {
      return null;
    }

    const pathStr = formatJsonPath(path);
    const nodeEl = document.createElement('div');
    nodeEl.className = 'tree-node';

    const rowEl = document.createElement('div');
    rowEl.className = 'tree-row';
    if (pathStr === selectedPath) {
      rowEl.classList.add('selected');
    }

    const isObject = value !== null && typeof value === 'object';
    const isArray = Array.isArray(value);
    const isCollapsed = !query && collapsedPaths.has(pathStr);

    const toggleEl = document.createElement('span');
    toggleEl.className = 'tree-toggle';
    toggleEl.textContent = isObject ? (isCollapsed ? '▸' : '▾') : '';
    rowEl.appendChild(toggleEl);

    if (key !== null) {
      const keyEl = document.createElement('span');
      keyEl.className = 'tree-key';
      keyEl.textContent = typeof key === 'number' ? `[${key}]` : `"${key}"`;
      rowEl.appendChild(keyEl);

      const colonEl = document.createElement('span');
      colonEl.className = 'tree-colon';
      colonEl.textContent = ':';
      rowEl.appendChild(colonEl);
    }

    if (isObject) {
      const count = isArray ? value.length : Object.keys(value).length;
      const metaEl = document.createElement('span');
      metaEl.className = 'tree-meta';
      metaEl.textContent = isArray ? `Array(${count})` : `Object{${count}}`;
      rowEl.appendChild(metaEl);
    } else {
      const valEl = document.createElement('span');
      if (typeof value === 'string') {
        valEl.className = 'tree-value-string';
        valEl.textContent = `"${value}"`;
      } else if (typeof value === 'number') {
        valEl.className = 'tree-value-number';
        valEl.textContent = String(value);
      } else if (typeof value === 'boolean') {
        valEl.className = 'tree-value-boolean';
        valEl.textContent = String(value);
      } else {
        valEl.className = 'tree-value-null';
        valEl.textContent = 'null';
      }
      rowEl.appendChild(valEl);
    }

    rowEl.addEventListener('click', (e) => {
      e.stopPropagation();
      onSelect(pathStr);
      if (isObject && !query) {
        if (collapsedPaths.has(pathStr)) {
          collapsedPaths.delete(pathStr);
        } else {
          collapsedPaths.add(pathStr);
        }
        onToggle();
      }
    });

    nodeEl.appendChild(rowEl);

    if (isObject && !isCollapsed) {
      const entries = isArray
        ? value.map((v, i) => [i, v])
        : Object.entries(value);
      for (const [childKey, childVal] of entries) {
        const childNode = buildNode(childKey, childVal, [...path, childKey]);
        if (childNode) {
          nodeEl.appendChild(childNode);
        }
      }
    }

    return nodeEl;
  }

  const rootNode = buildNode(null, data, []);
  if (rootNode) {
    rootWrapper.appendChild(rootNode);
    container.appendChild(rootWrapper);
  } else {
    const emptyEl = document.createElement('div');
    emptyEl.className = 'tree-empty';
    emptyEl.textContent = 'No matching keys or values.';
    container.appendChild(emptyEl);
  }
}

/**
 * Collect all collapsible object/array JSONPath strings in a JSON value.
 * @param {any} data
 * @param {(string|number)[]} [path=[]]
 * @param {Set<string>} [acc=new Set()]
 * @returns {Set<string>}
 */
export function collectCollapsiblePaths(data, path = [], acc = new Set()) {
  if (data !== null && typeof data === 'object') {
    if (path.length > 0) {
      acc.add(formatJsonPath(path));
    }
    const entries = Array.isArray(data)
      ? data.map((v, i) => [i, v])
      : Object.entries(data);
    for (const [k, v] of entries) {
      collectCollapsiblePaths(v, [...path, k], acc);
    }
  }
  return acc;
}
