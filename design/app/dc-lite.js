/*
 * dc-lite.js — renders the Design canvas files (*.dc.html) outside claude.ai.
 *
 * It supports the subset of the .dc.html format used in design/app:
 *   - <helmet> (fonts and page styles, injected into the document head)
 *   - {{path}} holes in text and attributes (dotted lookups, true/false/numbers)
 *   - <sc-for list="{{x}}" as="y"> and <sc-if value="{{x}}">
 *   - the <script type="text/x-dc"> logic class (renderVals() is called once, props = data-props defaults)
 * Event handlers (onClick…) are ignored and <dc-import> is drawn as a grey placeholder.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var HOLE = /\{\{\s*([^}]+?)\s*\}\}/g;
  var WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;

  function DCLogic(props) {
    this.props = props || {};
    this.state = {};
  }
  DCLogic.prototype.setState = function (patch) {
    Object.assign(this.state, typeof patch === 'function' ? patch(this.state) : patch);
  };
  DCLogic.prototype.forceUpdate = function () {};

  function lookup(expr, scope) {
    expr = expr.trim();
    if (expr === 'true') return true;
    if (expr === 'false') return false;
    if (expr === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(expr)) return Number(expr);
    if (/^'.*'$/.test(expr) || /^".*"$/.test(expr)) return expr.slice(1, -1);
    var parts = expr.split('.');
    var cur = scope;
    for (var i = 0; i < parts.length; i++) {
      if (cur === null || cur === undefined) return undefined;
      cur = cur[parts[i]];
    }
    return cur;
  }

  function interpolate(str, scope) {
    return str.replace(HOLE, function (_, expr) {
      var v = lookup(expr, scope);
      return v === null || v === undefined ? '' : String(v);
    });
  }

  function child(scope, name, value, index) {
    var s = Object.create(scope);
    s[name] = value;
    s.$index = index;
    return s;
  }

  function renderChildren(node, scope, out) {
    Array.prototype.forEach.call(node.childNodes, function (n) { renderNode(n, scope, out); });
  }

  function renderNode(node, scope, out) {
    if (node.nodeType === 3) {
      out.push(document.createTextNode(interpolate(node.nodeValue, scope)));
      return;
    }
    if (node.nodeType !== 1) return;
    var tag = node.localName;

    if (tag === 'sc-for') {
      var m = WHOLE.exec(node.getAttribute('list') || '');
      var list = (m && lookup(m[1], scope)) || [];
      var as = node.getAttribute('as') || 'item';
      list.forEach(function (item, i) { renderChildren(node, child(scope, as, item, i), out); });
      return;
    }
    if (tag === 'sc-if') {
      var c = WHOLE.exec(node.getAttribute('value') || '');
      if (c && lookup(c[1], scope)) renderChildren(node, scope, out);
      return;
    }
    if (tag === 'dc-import') {
      var size = (node.getAttribute('hint-size') || '100%,120px').split(',');
      var ph = document.createElement('div');
      ph.style.cssText = 'width:' + size[0] + ';height:' + size[1] + ';background:#ddd;border-radius:6px;';
      ph.title = 'dc-import ' + node.getAttribute('name');
      out.push(ph);
      return;
    }

    var el = node.namespaceURI === SVG_NS
      ? document.createElementNS(SVG_NS, node.localName)
      : document.createElement(tag);

    Array.prototype.forEach.call(node.attributes, function (a) {
      var name = a.name;
      if (name.indexOf('hint-') === 0 || name.indexOf('on') === 0) return;
      var whole = WHOLE.exec(a.value);
      if (whole) {
        var v = lookup(whole[1], scope);
        var isAria = name.indexOf('aria-') === 0;
        if (v === false || v === null || v === undefined) {
          if (isAria) el.setAttribute(name, 'false');
          return;
        }
        el.setAttribute(name, v === true ? (isAria ? 'true' : '') : String(v));
        return;
      }
      el.setAttribute(name, interpolate(a.value, scope));
    });

    var kids = [];
    renderChildren(node, scope, kids);
    kids.forEach(function (k) { el.appendChild(k); });
    out.push(el);
  }

  function readProps(script) {
    var props = {};
    var preview = null;
    try {
      var defs = JSON.parse(script.getAttribute('data-props') || '{}');
      Object.keys(defs).forEach(function (k) {
        if (k === '$preview') { preview = defs[k]; return; }
        if (defs[k] && Object.prototype.hasOwnProperty.call(defs[k], 'default')) props[k] = defs[k].default;
      });
    } catch (e) { /* keep defaults empty */ }
    return { props: props, preview: preview };
  }

  /* Renders one .dc.html file into `mount`. Returns {width, height} from its $preview. */
  async function render(url, mount) {
    var res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(url + ': HTTP ' + res.status);
    var doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    var root = doc.querySelector('x-dc');
    var script = doc.querySelector('script[type="text/x-dc"]');
    if (!root || !script) throw new Error(url + ': not a .dc.html file');

    var meta = readProps(script);
    var Component = new Function('DCLogic', script.textContent + '\nreturn Component;')(DCLogic);
    var inst = new Component(meta.props);
    var vals = typeof inst.renderVals === 'function' ? inst.renderVals() : {};

    document.querySelectorAll('[data-dc-lite]').forEach(function (n) { n.remove(); });
    var helmet = root.querySelector('helmet');
    if (helmet) {
      Array.prototype.forEach.call(helmet.children, function (h) {
        var copy = document.createElement(h.localName);
        Array.prototype.forEach.call(h.attributes, function (a) { copy.setAttribute(a.name, a.value); });
        copy.textContent = h.textContent;
        copy.setAttribute('data-dc-lite', '');
        document.head.appendChild(copy);
      });
      helmet.remove();
    }

    var out = [];
    renderChildren(root, vals, out);
    mount.replaceChildren.apply(mount, out);
    return meta.preview || { width: 390, height: 844 };
  }

  global.DCLite = { render: render };
})(window);
