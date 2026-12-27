/* Udhaar Ledger — a small credit book saved in localStorage.
   Data shape: { customers: [ { id, name, phone, entries: [ { id, amount, type, note, date } ] } ] }
   type: 'gave' = udhaar given (they owe you), 'got' = payment received. */
(function () {
  'use strict';
  var $ = PBD.$;
  var KEY = 'pbd.udhaar.v1';

  var db = PBD.store.get(KEY, { customers: [] });
  if (!db || !Array.isArray(db.customers)) db = { customers: [] };

  var ui = { view: 'list', custId: null, query: '', filter: 'all', entryType: 'gave', editingId: null };

  var el = {
    listView: $('#listView'), detailView: $('#detailView'),
    sumGet: $('#sumGet'), sumPay: $('#sumPay'),
    search: $('#search'), addCustomer: $('#addCustomer'), filterSeg: $('#filterSeg'),
    customers: $('#customers'), empty: $('#empty'), emptyAdd: $('#emptyAdd'), loadSample: $('#loadSample'),
    exportJson: $('#exportJson'), exportCsv: $('#exportCsv'), importBtn: $('#importBtn'), importFile: $('#importFile'),
    back: $('#back'), dName: $('#dName'), dPhone: $('#dPhone'), dBal: $('#dBal'), dBalNote: $('#dBalNote'),
    editCust: $('#editCust'), delCust: $('#delCust'), addEntry: $('#addEntry'), wa: $('#wa'), entries: $('#entries'),
    dlgCustomer: $('#dlgCustomer'), formCustomer: $('#formCustomer'), custDlgTitle: $('#custDlgTitle'),
    fName: $('#fName'), fPhone: $('#fPhone'), custCancel: $('#custCancel'),
    dlgEntry: $('#dlgEntry'), formEntry: $('#formEntry'), entryType: $('#entryType'),
    fAmount: $('#fAmount'), fNote: $('#fNote'), fDate: $('#fDate'), entryCancel: $('#entryCancel')
  };

  function save() { PBD.store.set(KEY, db); }
  function byId(id) { return db.customers.filter(function (c) { return c.id === id; })[0] || null; }
  function balance(c) {
    return c.entries.reduce(function (s, e) { return s + (e.type === 'gave' ? e.amount : -e.amount); }, 0);
  }
  function lastDate(c) {
    if (!c.entries.length) return '';
    return c.entries.reduce(function (m, e) { return e.date > m ? e.date : m; }, '');
  }

  // ---------------------------------------------------------------- list --
  function renderList() {
    var q = ui.query.trim().toLowerCase();
    var list = db.customers.filter(function (c) {
      var b = balance(c);
      if (ui.filter === 'owe' && b <= 0) return false;
      if (ui.filter === 'clear' && b > 0) return false;
      if (!q) return true;
      return c.name.toLowerCase().indexOf(q) >= 0 || (c.phone || '').indexOf(q) >= 0;
    });
    list.sort(function (a, b) {
      var la = lastDate(a) || '', lb = lastDate(b) || '';
      if (la === lb) return a.name.localeCompare(b.name);
      return la < lb ? 1 : -1;
    });

    var get = 0, pay = 0;
    db.customers.forEach(function (c) {
      var b = balance(c);
      if (b > 0) get += b; else pay += -b;
    });
    el.sumGet.textContent = PBD.money(get);
    el.sumPay.textContent = PBD.money(pay);

    el.customers.innerHTML = '';
    el.empty.classList.toggle('hidden', db.customers.length > 0);
    if (db.customers.length && !list.length) {
      var p = document.createElement('p');
      p.className = 'muted small'; p.style.margin = '14px 2px 0';
      p.textContent = 'No customer matches "' + ui.query + '".';
      el.customers.appendChild(p);
    }

    list.forEach(function (c) {
      var b = balance(c);
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'cust';
      var cls = b > 0 ? 'owe' : (b < 0 ? 'adv' : 'settled');
      var amtText = b > 0 ? PBD.money(b) : (b < 0 ? PBD.money(-b) : '₹0');
      var amtNote = b > 0 ? 'owes you' : (b < 0 ? 'you owe' : 'settled');

      var who = document.createElement('div'); who.className = 'who';
      var nm = document.createElement('b'); nm.textContent = c.name;
      var sub = document.createElement('span');
      sub.textContent = (c.phone ? c.phone + ' · ' : '') + (lastDate(c) ? 'last ' + PBD.prettyDate(lastDate(c)) : 'no entries yet');
      who.appendChild(nm); who.appendChild(sub);

      var amt = document.createElement('div'); amt.className = 'amt ' + cls;
      amt.textContent = amtText;
      var sm = document.createElement('small'); sm.textContent = amtNote;
      amt.appendChild(sm);

      btn.appendChild(who); btn.appendChild(amt);
      btn.addEventListener('click', function () { openDetail(c.id); });
      el.customers.appendChild(btn);
    });
  }

  // -------------------------------------------------------------- detail --
  function openDetail(id) {
    ui.view = 'detail'; ui.custId = id;
    renderDetail();
    el.listView.classList.add('hidden');
    el.detailView.classList.remove('hidden');
    window.scrollTo(0, 0);
  }
  function closeDetail() {
    ui.view = 'list'; ui.custId = null;
    el.detailView.classList.add('hidden');
    el.listView.classList.remove('hidden');
    renderList();
  }

  function renderDetail() {
    var c = byId(ui.custId);
    if (!c) { closeDetail(); return; }
    var b = balance(c);

    el.dName.textContent = c.name;
    el.dPhone.textContent = c.phone || 'No phone saved';
    el.dBal.textContent = PBD.money(Math.abs(b));
    el.dBal.className = 'bigbal ' + (b > 0 ? 'owe' : (b < 0 ? 'adv' : 'settled'));
    el.dBalNote.textContent = b > 0 ? 'owes you' : (b < 0 ? 'you owe them' : 'all settled');
    el.dBalNote.className = 'small muted';

    // Create a shareable reminder without depending on any third-party service.
    var reminder = 'Namaste ' + c.name + ', aapka ' + PBD.money(b) +
      ' udhaar baaki hai. Kripya suvidha ke anusaar payment kar dein. Dhanyavaad.';
    el.wa.dataset.message = reminder;
    el.wa.classList.toggle('hidden', b <= 0);

    el.entries.innerHTML = '';
    if (!c.entries.length) {
      var p = document.createElement('p');
      p.className = 'muted small'; p.textContent = 'No entries yet. Use “Add entry” to record udhaar or a payment.';
      el.entries.appendChild(p);
      return;
    }
    var sorted = c.entries.slice().sort(function (x, y) {
      if (x.date === y.date) return 0;
      return x.date < y.date ? 1 : -1;
    });
    sorted.forEach(function (e) {
      var row = document.createElement('div'); row.className = 'entry';

      var main = document.createElement('div'); main.className = 'e-main';
      var t = document.createElement('b');
      t.textContent = e.note || (e.type === 'gave' ? 'Udhaar given' : 'Payment received');
      var d = document.createElement('span');
      d.textContent = PBD.prettyDate(e.date) + ' · ' + (e.type === 'gave' ? 'gave' : 'got');
      main.appendChild(t); main.appendChild(d);

      var amt = document.createElement('div');
      amt.className = 'e-amt ' + (e.type === 'gave' ? 'gave' : 'got');
      amt.textContent = (e.type === 'gave' ? '+' : '−') + PBD.money(e.amount);

      var x = document.createElement('button');
      x.type = 'button'; x.className = 'x'; x.textContent = '✕';
      x.title = 'Delete entry';
      x.setAttribute('aria-label', 'Delete entry');
      x.addEventListener('click', function () {
        if (!confirm('Delete this entry of ' + PBD.money(e.amount) + '?')) return;
        c.entries = c.entries.filter(function (z) { return z.id !== e.id; });
        save(); renderDetail();
      });

      row.appendChild(main); row.appendChild(amt); row.appendChild(x);
      el.entries.appendChild(row);
    });
  }

  // ------------------------------------------------------------- dialogs --
  function openCustomerDialog(id) {
    ui.editingId = id || null;
    var c = id ? byId(id) : null;
    el.custDlgTitle.textContent = c ? 'Edit customer' : 'Add customer';
    el.fName.value = c ? c.name : '';
    el.fPhone.value = c ? (c.phone || '') : '';
    el.dlgCustomer.showModal();
    setTimeout(function () { el.fName.focus(); }, 30);
  }
  el.custCancel.addEventListener('click', function () { el.dlgCustomer.close(); });
  el.formCustomer.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var name = el.fName.value.trim();
    if (!name) return;
    var phone = el.fPhone.value.replace(/[^\d+\s-]/g, '').trim();
    if (ui.editingId) {
      var c = byId(ui.editingId);
      if (c) { c.name = name; c.phone = phone; }
    } else {
      db.customers.push({ id: PBD.uid(), name: name, phone: phone, entries: [] });
    }
    save();
    el.dlgCustomer.close();
    if (ui.view === 'detail') renderDetail(); else renderList();
    PBD.toast(ui.editingId ? 'Customer updated' : 'Customer added');
  });

  el.addCustomer.addEventListener('click', function () { openCustomerDialog(null); });
  el.emptyAdd.addEventListener('click', function () { openCustomerDialog(null); });
  el.editCust.addEventListener('click', function () { openCustomerDialog(ui.custId); });

  el.delCust.addEventListener('click', function () {
    var c = byId(ui.custId);
    if (!c) return;
    if (!confirm('Delete "' + c.name + '" and all their entries? This cannot be undone.')) return;
    db.customers = db.customers.filter(function (x) { return x.id !== c.id; });
    save(); closeDetail(); PBD.toast('Customer deleted');
  });

  el.addEntry.addEventListener('click', function () {
    ui.entryType = 'gave';
    setEntryType('gave');
    el.fAmount.value = ''; el.fNote.value = ''; el.fDate.value = PBD.today();
    el.dlgEntry.showModal();
    setTimeout(function () { el.fAmount.focus(); }, 30);
  });
  el.entryCancel.addEventListener('click', function () { el.dlgEntry.close(); });

  function setEntryType(t) {
    ui.entryType = t;
    PBD.$$('#entryType button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.type === t ? 'true' : 'false');
    });
  }
  el.entryType.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-type]');
    if (b) setEntryType(b.dataset.type);
  });

  el.formEntry.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var c = byId(ui.custId);
    var amount = Math.round(+el.fAmount.value);
    if (!c || !isFinite(amount) || amount <= 0) { PBD.toast('Enter an amount greater than zero'); return; }
    c.entries.push({
      id: PBD.uid(), amount: amount, type: ui.entryType,
      note: el.fNote.value.trim(), date: el.fDate.value || PBD.today()
    });
    save();
    el.dlgEntry.close();
    renderDetail();
    PBD.toast(ui.entryType === 'gave' ? 'Udhaar recorded' : 'Payment recorded');
  });

  // ------------------------------------------------------ backup / import --
  el.exportJson.addEventListener('click', function () {
    PBD.download(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }),
      'udhaar-backup-' + PBD.today() + '.json');
    PBD.toast('Backup saved');
  });

  el.exportCsv.addEventListener('click', function () {
    var rows = [['Customer', 'Phone', 'Date', 'Type', 'Amount', 'Note']];
    db.customers.forEach(function (c) {
      c.entries.forEach(function (e) {
        rows.push([c.name, c.phone || '', e.date, e.type === 'gave' ? 'Gave udhaar' : 'Got payment', e.amount, e.note || '']);
      });
    });
    var csv = rows.map(function (r) { return r.map(PBDLedgerData.csvCell).join(','); }).join('\r\n');
    PBD.download(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }),
      'udhaar-ledger-' + PBD.today() + '.csv');
    PBD.toast('CSV saved');
  });

  function normalizeBackup(data) {
    return PBDLedgerData.normalizeBackup(data, PBD.uid, PBD.today);
  }

  el.importBtn.addEventListener('click', function () { el.importFile.click(); });
  el.importFile.addEventListener('change', function () {
    var f = el.importFile.files[0];
    el.importFile.value = '';
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { PBD.toast('Backup must be smaller than 5 MB'); return; }
    PBD.readText(f).then(function (txt) {
      var restored;
      try { restored = normalizeBackup(JSON.parse(txt)); }
      catch (e) { PBD.toast(e.message || 'That file is not a valid backup'); return; }
      if (!confirm('Replace the current ledger with ' + restored.customers.length + ' customers from this backup?')) return;
      db = restored;
      save(); closeDetail(); renderList(); PBD.toast('Backup restored');
    }).catch(function () { PBD.toast('Could not read that file'); });
  });

  el.wa.addEventListener('click', function () {
    var message = el.wa.dataset.message || '';
    if (!message) return;
    if (navigator.share) {
      navigator.share({ text: message }).then(function () { PBD.toast('Reminder shared'); })
        .catch(function (err) { if (err && err.name !== 'AbortError') PBD.toast('Could not share the reminder'); });
    } else {
      PBD.copy(message).then(function (ok) {
        PBD.toast(ok ? 'Reminder copied — paste it into your message' : 'Select and copy the reminder manually');
      });
    }
  });

  el.loadSample.addEventListener('click', function () {
    if (db.customers.length && !confirm('Replace your current ledger with sample data? Export a backup first if you need it.')) return;
    db = { customers: [
      { id: PBD.uid(), name: 'Ramesh Kirana', phone: '9876543210', entries: [
        { id: PBD.uid(), amount: 500, type: 'gave', note: '2 kg atta, 1 kg dal', date: PBD.today() },
        { id: PBD.uid(), amount: 200, type: 'got', note: 'cash', date: PBD.today() }
      ] },
      { id: PBD.uid(), name: 'Sunita Devi', phone: '', entries: [
        { id: PBD.uid(), amount: 1200, type: 'gave', note: 'monthly saman', date: PBD.today() }
      ] }
    ] };
    save(); renderList(); PBD.toast('Sample data loaded');
  });

  // --------------------------------------------------------------- search --
  el.search.addEventListener('input', function () { ui.query = el.search.value; renderList(); });

  el.filterSeg.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-filter]');
    if (!b) return;
    ui.filter = b.dataset.filter;
    PBD.$$('#filterSeg button').forEach(function (x) {
      x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
    });
    renderList();
  });

  // ---------------------------------------------------------------- start --
  renderList();
})();
