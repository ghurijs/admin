// Progressive-enhancement script for the admin, served at `<admin>/static/admin.js`. Every core flow works
// without it; it adds select-all for actions, the action counter, prepopulated slugs, inline "Add another"
// rows, multi-select filtering, searchable selects, the nav-sidebar toggle and autocomplete result picking.
export const ADMIN_JS = `
(function () {
  'use strict';
  function $(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // ---- changelist actions: select all / counter ----------------------------------------------
  function initActions() {
    var toggle = document.getElementById('action-toggle');
    var boxes = $('input.action-select');
    var counter = document.querySelector('.action-counter');
    var total = boxes.length;
    function update() {
      var n = boxes.filter(function (b) { return b.checked; }).length;
      boxes.forEach(function (b) { var tr = b.closest('tr'); if (tr) tr.classList.toggle('selected', b.checked); });
      if (counter) counter.textContent = n + ' of ' + total + ' selected';
      if (toggle) toggle.checked = n === total && total > 0;
      var across = document.querySelector('.actions .all');
      var question = document.querySelector('.actions .question');
      if (across && question) {
        question.classList.toggle('hidden', !(n === total && total > 0));
      }
    }
    if (toggle) toggle.addEventListener('change', function () { boxes.forEach(function (b) { b.checked = toggle.checked; }); update(); });
    boxes.forEach(function (b) { b.addEventListener('change', update); });
    var q = document.querySelector('.actions .question a');
    if (q) q.addEventListener('click', function (e) {
      e.preventDefault();
      $('input.select-across').forEach(function (i) { i.value = '1'; });
      var all = document.querySelector('.actions .all'); if (all) all.classList.remove('hidden');
      document.querySelector('.actions .question').classList.add('hidden');
      if (counter) counter.classList.add('hidden');
    });
    if (counter) update();
  }

  // ---- prepopulated fields (slugify) ------------------------------------------------------------
  function slugify(s, maxLength) {
    s = s.normalize('NFKD').replace(/[\\u0300-\\u036f]/g, '');
    s = s.toLowerCase().replace(/[^\\w\\s-]/g, '').trim().replace(/[-\\s]+/g, '-').replace(/^-+|-+$/g, '');
    return maxLength ? s.slice(0, maxLength).replace(/-+$/, '') : s;
  }
  function initPrepopulated(root) {
    $('[data-prepopulated-from]', root).forEach(function (target) {
      if (target.dataset.prepopulatedInit) return;
      target.dataset.prepopulatedInit = '1';
      var prefix = target.dataset.prepopulatedPrefix || '';
      var sources = JSON.parse(target.dataset.prepopulatedFrom).map(function (n) { return document.getElementById('id_' + prefix + n); }).filter(Boolean);
      var max = Number(target.getAttribute('maxlength')) || 50;
      if (target.value) target.dataset.changed = '1';
      target.addEventListener('change', function () { target.dataset.changed = target.value ? '1' : ''; });
      function populate() {
        if (target.dataset.changed) return;
        target.value = slugify(sources.map(function (s) { return s.value; }).filter(Boolean).join(' '), max);
      }
      sources.forEach(function (s) { s.addEventListener('keyup', populate); s.addEventListener('change', populate); s.addEventListener('focus', populate); });
    });
  }

  // ---- inline formsets: "Add another" -----------------------------------------------------------
  function initInlines() {
    $('.js-inline-admin-formset').forEach(function (group) {
      var prefix = group.dataset.prefix;
      var tpl = group.querySelector('template.empty-form-template');
      var total = document.getElementById('id_' + prefix + '-TOTAL_FORMS');
      var max = document.getElementById('id_' + prefix + '-MAX_NUM_FORMS');
      if (!tpl || !total) return;
      var container = group.querySelector('[data-inline-rows]');
      var adder = group.querySelector('.add-row');
      if (adder) adder.classList.remove('hidden');
      function refresh() {
        var n = Number(total.value);
        if (adder) adder.classList.toggle('hidden', max && max.value !== '' && n >= Number(max.value));
      }
      var link = group.querySelector('.add-row a');
      if (link) link.addEventListener('click', function (e) {
        e.preventDefault();
        var n = Number(total.value);
        var html = tpl.innerHTML.replace(/__prefix__/g, String(n));
        var holder = document.createElement(container.tagName === 'TBODY' ? 'tbody' : 'div');
        holder.innerHTML = html;
        var row = holder.firstElementChild;
        row.classList.add('dynamic-' + prefix);
        row.classList.remove('empty-form');
        row.id = prefix + '-' + n;
        var remover = row.querySelector('.inline-deletelink');
        if (remover) {
          remover.classList.remove('hidden');
          remover.addEventListener('click', function (ev) { ev.preventDefault(); row.remove(); renumber(); });
        }
        container.appendChild(row);
        total.value = String(n + 1);
        initPrepopulated(row);
        initAutocomplete(row);
        initSearchableSelects(row);
        initRelatedLinks(row);
        refresh();
      });
      function renumber() {
        var rows = $('.dynamic-' + prefix, group);
        var initial = Number(document.getElementById('id_' + prefix + '-INITIAL_FORMS').value);
        rows.forEach(function (row, i) {
          var idx = initial + i;
          var re = new RegExp('(' + prefix + '-)(\\\\d+|__prefix__)(-)');
          $('[name],[id],[for]', row).forEach(function (el) {
            ['name', 'id', 'for'].forEach(function (a) { var v = el.getAttribute(a); if (v) el.setAttribute(a, v.replace(re, '$1' + idx + '$3')); });
          });
        });
        total.value = String(initial + rows.length);
        refresh();
      }
      refresh();
    });
  }

  // ---- select multiple filter boxes ---------------------------------------------------------------
  function initSelectFilters() {
    $('input.selector-filter-input').forEach(function (input) {
      var select = document.getElementById(input.dataset.target);
      if (!select) return;
      input.classList.remove('hidden');
      input.addEventListener('input', function () {
        var q = input.value.toLowerCase();
        Array.prototype.forEach.call(select.options, function (o) { o.hidden = q !== '' && o.text.toLowerCase().indexOf(q) === -1 && !o.selected; });
      });
    });
  }

  // ---- searchable selects (single selects with many options get a filter box) -------------------
  var SEARCH_MIN_OPTIONS = 10, SEARCH_MAX_SHOWN = 200, LIST_MIN_HEIGHT = 80;
  function initSearchableSelects(root) {
    $('form select', root).forEach(function (select) {
      if (select.multiple || select.disabled || select.dataset.searchInit || select.hasAttribute('data-no-search')) return;
      if (select.options.length <= SEARCH_MIN_OPTIONS) return;
      if (select.closest('.actions, .autocomplete-widget, .select-search')) return;
      select.dataset.searchInit = '1';

      var wrap = document.createElement('span'); wrap.className = 'select-search';
      var toggle = document.createElement('button');
      toggle.type = 'button'; toggle.className = 'select-search-toggle';
      toggle.setAttribute('aria-haspopup', 'listbox'); toggle.setAttribute('aria-expanded', 'false');
      var label = document.createElement('span'); toggle.appendChild(label);
      var panel = document.createElement('div'); panel.className = 'select-search-panel hidden';
      var input = document.createElement('input');
      input.type = 'search'; input.placeholder = 'Search…'; input.autocomplete = 'off';
      input.setAttribute('aria-label', 'Search options');
      var list = document.createElement('ul'); list.className = 'select-search-list'; list.setAttribute('role', 'listbox');
      panel.appendChild(input); panel.appendChild(list);
      select.parentNode.insertBefore(wrap, select);
      wrap.appendChild(toggle); wrap.appendChild(select); wrap.appendChild(panel);
      select.tabIndex = -1;

      var items = [], active = -1;
      function sync() {
        var o = select.options[select.selectedIndex];
        label.textContent = o ? o.text : '';
        toggle.title = label.textContent;
      }
      function setActive(i) {
        if (items[active]) items[active].classList.remove('active');
        active = i;
        if (items[active]) { items[active].classList.add('active'); items[active].scrollIntoView({ block: 'nearest' }); }
      }
      function render() {
        var q = input.value.trim().toLowerCase(), shown = 0, more = 0, current = -1;
        list.innerHTML = ''; items = [];
        Array.prototype.forEach.call(select.options, function (o) {
          if (o.disabled || (q !== '' && o.text.toLowerCase().indexOf(q) === -1)) return;
          if (shown >= SEARCH_MAX_SHOWN) { more++; return; }
          var li = document.createElement('li');
          li.setAttribute('role', 'option'); li.dataset.value = o.value; li.textContent = o.text; li.title = o.text;
          if (o.selected) { li.setAttribute('aria-selected', 'true'); current = shown; }
          list.appendChild(li); items.push(li); shown++;
        });
        if (!shown || more) {
          var note = document.createElement('li'); note.className = 'select-search-note';
          note.textContent = shown ? more + ' more. Type to narrow the list.' : 'No results found.';
          list.appendChild(note);
        }
        active = -1; setActive(current >= 0 ? current : (q !== '' && shown ? 0 : -1));
      }
      // With its keyboard open, iOS measures from the visible part of the page but places fixed boxes from the whole
      // of it, so see where the panel landed and make up the difference.
      function moveTo(x, y, gap) {
        panel.style.left = x + 'px'; panel.style.top = y + 'px';
        var at = panel.getBoundingClientRect(), dx = x - at.left, dy = y + gap - at.top;
        if (Math.abs(dx) >= 1) panel.style.left = x + dx + 'px';
        if (Math.abs(dy) >= 1) panel.style.top = y + dy + 'px';
      }
      // Under the toggle, or above it when there is more room there, with the list cut to the space that is really
      // visible: the visual viewport leaves out the on-screen keyboard.
      function place() {
        var r = toggle.getBoundingClientRect(), vv = window.visualViewport, at = list.scrollTop;
        var top = vv ? vv.pageTop - window.scrollY : 0, bottom = top + (vv ? vv.height : window.innerHeight);
        list.style.maxHeight = ''; panel.style.minWidth = r.width + 'px';
        var h = panel.offsetHeight, gap = parseFloat(getComputedStyle(panel).marginTop) || 0;
        var below = bottom - r.bottom - gap, above = r.top - top - gap;
        var up = h > below && above > below, over = h - (up ? above : below);
        if (over > 0) {
          list.style.maxHeight = Math.max(LIST_MIN_HEIGHT, list.offsetHeight - over) + 'px';
          h = panel.offsetHeight;
        }
        list.scrollTop = at;
        moveTo(Math.max(4, Math.min(r.left, window.innerWidth - panel.offsetWidth - 4)), up ? r.top - h - 2 * gap : r.bottom, gap);
      }
      function isOpen() { return !panel.classList.contains('hidden'); }
      function open() {
        if (isOpen()) return;
        input.value = ''; panel.classList.remove('hidden'); toggle.setAttribute('aria-expanded', 'true');
        render(); place(); input.focus();
        document.addEventListener('mousedown', outside, true);
        watch('addEventListener');
      }
      function close() {
        if (!isOpen()) return;
        panel.classList.add('hidden'); toggle.setAttribute('aria-expanded', 'false');
        document.removeEventListener('mousedown', outside, true);
        watch('removeEventListener');
      }
      function outside(e) { if (!wrap.contains(e.target)) close(); }
      // The panel follows its toggle. It must not close on scroll or resize: on a phone, focusing the search box opens
      // the keyboard, which scrolls (iOS) or resizes (Android) the page at once.
      function follow(e) { if (!(e.target instanceof Node && panel.contains(e.target))) place(); }
      function watch(method) {
        window[method]('scroll', follow, true); window[method]('resize', follow);
        var vv = window.visualViewport;
        if (vv) { vv[method]('scroll', follow); vv[method]('resize', follow); }
      }
      function choose(li) {
        if (!li || li.dataset.value === undefined) return;
        if (select.value !== li.dataset.value) {
          select.value = li.dataset.value;
          select.dispatchEvent(new Event('input', { bubbles: true }));
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
        sync(); close(); toggle.focus();
      }
      toggle.addEventListener('click', function () { if (isOpen()) close(); else open(); });
      toggle.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); }
      });
      input.addEventListener('input', function () { render(); place(); });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown') { e.preventDefault(); if (items.length) setActive((active + 1) % items.length); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); if (items.length) setActive((active - 1 + items.length) % items.length); }
        else if (e.key === 'Enter') { e.preventDefault(); choose(items[active]); }
        else if (e.key === 'Escape') { e.preventDefault(); close(); toggle.focus(); }
        else if (e.key === 'Tab') { close(); toggle.focus(); }
      });
      list.addEventListener('mousedown', function (e) { e.preventDefault(); });
      list.addEventListener('click', function (e) { choose(e.target.closest('li')); });
      select.addEventListener('change', sync);
      select.addEventListener('focus', function () { toggle.focus(); });
      sync();
    });
  }

  // ---- autocomplete (htmx swaps results; clicking a result selects it) ---------------------------
  function initAutocomplete(root) {
    $('.autocomplete-widget', root).forEach(function (w) {
      if (w.dataset.init) return;
      w.dataset.init = '1';
      var search = w.querySelector('input[type=search]');
      if (search) search.classList.remove('hidden');
      var select = w.querySelector('select');
      w.addEventListener('click', function (e) {
        var item = e.target.closest('[data-autocomplete-id]');
        if (!item || !select) return;
        e.preventDefault();
        var id = item.dataset.autocompleteId;
        var existing = Array.prototype.find.call(select.options, function (o) { return o.value === id; });
        if (!select.multiple) Array.prototype.forEach.call(select.options, function (o) { o.selected = false; });
        if (existing) existing.selected = true;
        else { var opt = new Option(item.textContent, id, true, true); select.appendChild(opt); }
        var results = w.querySelector('.autocomplete-results'); if (results) results.innerHTML = '';
        if (search) search.value = '';
      });
    });
  }

  // ---- related-object popups (Django's RelatedObjectLookups.js) ------------------------------------
  var QUOTE_RE = /[:/_#?;@&=+$,"[\\]<>%\\n\\\\]/g;
  function quote(v) { return String(v).replace(QUOTE_RE, function (ch) { var h = ch.charCodeAt(0).toString(16).toUpperCase(); return '_' + (h.length < 2 ? '0' + h : h); }); }
  var relatedPopups = [];
  function relatedSelect(wrapper) { return wrapper.querySelector('select'); }
  function updateRelatedLinks(wrapper) {
    var select = relatedSelect(wrapper);
    var value = select && !select.multiple ? select.value : '';
    $('.related-widget-wrapper-link[data-href-template]', wrapper).forEach(function (a) {
      if (value) { a.setAttribute('href', a.dataset.hrefTemplate.replace('__fk__', quote(value))); a.removeAttribute('aria-disabled'); }
      else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); }
    });
  }
  function initRelatedLinks(root) {
    $('.related-widget-wrapper[data-popup-query]', root).forEach(function (wrapper) {
      if (wrapper.dataset.relatedInit) return;
      wrapper.dataset.relatedInit = '1';
      var select = relatedSelect(wrapper);
      if (select) select.addEventListener('change', function () { updateRelatedLinks(wrapper); });
      wrapper.addEventListener('click', function (e) {
        var a = e.target.closest('.related-widget-wrapper-link');
        if (!a || !wrapper.contains(a)) return;
        e.preventDefault();
        var href = a.getAttribute('href');
        if (!href) return;
        var url = href + (href.indexOf('?') === -1 ? '?' : '&') + wrapper.dataset.popupQuery;
        var win = window.open(url, 'related_' + (select ? select.id : 'popup') + '_' + Date.now(), 'height=600,width=1000,resizable=yes,scrollbars=yes');
        if (!win) { window.location.href = href; return; }
        win.focus();
        relatedPopups.push({ win: win, select: select, wrapper: wrapper });
      });
    });
  }
  function applyPopupResponse(select, data) {
    if (!select) return;
    var options = Array.prototype.slice.call(select.options);
    if (data.action === 'add') {
      var existing = options.filter(function (o) { return o.value === data.value; })[0];
      if (!select.multiple) options.forEach(function (o) { o.selected = false; });
      if (existing) { existing.text = data.obj; existing.selected = true; }
      else select.appendChild(new Option(data.obj, data.value, true, true));
    } else if (data.action === 'change') {
      options.forEach(function (o) {
        if (o.value !== data.value) return;
        o.text = data.obj; o.title = data.obj;
        if (data.newValue !== undefined) o.value = data.newValue;
      });
    } else if (data.action === 'delete') {
      options.forEach(function (o) { if (o.value === data.value) o.remove(); });
    }
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }
  window.addEventListener('message', function (e) {
    if (e.origin !== window.location.origin) return;
    var data = e.data;
    if (!data || data.type !== 'ghuri:admin:popup-response') return;
    for (var i = 0; i < relatedPopups.length; i++) {
      if (relatedPopups[i].win !== e.source) continue;
      var entry = relatedPopups.splice(i, 1)[0];
      applyPopupResponse(entry.select, data);
      updateRelatedLinks(entry.wrapper);
      return;
    }
  });

  // ---- single-object actions with "confirm": ask, then tell the server it was confirmed ------------
  function initConfirmButtons() {
    document.addEventListener('click', function (e) {
      var button = e.target.closest && e.target.closest('button[data-confirm]');
      if (!button) return;
      if (!window.confirm(button.getAttribute('data-confirm'))) { e.preventDefault(); return; }
      var form = button.form;
      if (!form) return;
      var flag = document.createElement('input');
      flag.type = 'hidden'; flag.name = '_confirmed'; flag.value = '1';
      form.appendChild(flag);
      setTimeout(function () { flag.remove(); }, 0);
    });
  }

  // ---- nav sidebar --------------------------------------------------------------------------------
  function initNavSidebar() {
    var toggle = document.getElementById('toggle-nav-sidebar');
    var main = document.getElementById('main');
    if (!toggle || !main) return;
    var stored = null;
    try { stored = localStorage.getItem('ghuri.admin.navSidebarIsOpen'); } catch (e) {}
    if (stored !== null) main.classList.toggle('shifted', stored === 'true');
    toggle.addEventListener('click', function () {
      var open = !main.classList.contains('shifted');
      main.classList.toggle('shifted', open);
      try { localStorage.setItem('ghuri.admin.navSidebarIsOpen', String(open)); } catch (e) {}
    });
    var filter = document.getElementById('nav-filter');
    if (filter) {
      filter.classList.remove('hidden');
      filter.addEventListener('input', function () {
        var q = filter.value.toLowerCase();
        $('#nav-sidebar tr[class^="model-"]').forEach(function (tr) { tr.hidden = q !== '' && tr.textContent.toLowerCase().indexOf(q) === -1; });
      });
    }
  }

  // ---- confirm dialogs: "No, take me back" ------------------------------------------------------
  function initCancelLinks() {
    $('.cancel-link').forEach(function (a) {
      a.addEventListener('click', function (e) { if (history.length > 1) { e.preventDefault(); history.back(); } });
    });
  }

  function init() {
    initActions(); initPrepopulated(document); initInlines(); initSelectFilters(); initAutocomplete(document);
    initSearchableSelects(document); initRelatedLinks(document); initConfirmButtons();
    initNavSidebar(); initCancelLinks();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  document.addEventListener('htmx:afterSwap', function (e) { initAutocomplete(e.target.closest('.autocomplete-widget') || document); });
})();
`
