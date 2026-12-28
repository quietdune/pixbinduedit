/* Udhaar Ledger — a small credit book saved in localStorage.
   Data shape: { customers: [ { id, name, phone, entries: [ { id, amount, type, note, date } ] } ] }
   type: 'gave' = udhaar given (they owe you), 'got' = payment received. */
(function () {
  'use strict';
  var $ = PBD.$;
  var KEY = 'pbd.udhaar.v1';

  var db = PBD.store.get(KEY, { customers: [] });
  if (!db || !Array.isArray(db.customers)) db = { customers: [] };

  var ui = { view: 'list', custId: null, query: '', filter: 'all', entryType: 'gave', editingId: null, editingEntryId: null };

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
    dlgEntry: $('#dlgEntry'), formEntry: $('#formEntry'), entryType: $('#entryType'), entryDlgTitle: $('#entryDlgTitle'), entrySave: $('#entrySave'),
    fAmount: $('#fAmount'), fNote: $('#fNote'), fDate: $('#fDate'), entryCancel: $('#entryCancel'),
    importCsvBtn: $('#importCsvBtn'), csvFile: $('#csvFile'), storageNote: $('#storageNote'),
    dlgCsv: $('#dlgCsv'), csvSummary: $('#csvSummary'), csvPreview: $('#csvPreview'), csvCancel: $('#csvCancel'), csvConfirm: $('#csvConfirm')
  };

  function save() { PBD.store.set(KEY, db); updateStorageNote(); }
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

      var actions = document.createElement('div'); actions.className = 'entry-actions';
      var edit = document.createElement('button');
      edit.type = 'button'; edit.className = 'entry-edit'; edit.textContent = 'Edit';
      edit.setAttribute('aria-label', 'Edit entry: ' + (e.note || PBD.money(e.amount)));
      edit.addEventListener('click', function () { openEntryDialog(e); });

      var x = document.createElement('button');
      x.type = 'button'; x.className = 'x'; x.textContent = '✕';
      x.title = 'Delete entry';
      x.setAttribute('aria-label', 'Delete entry');
      x.addEventListener('click', function () {
        if (!confirm('Delete this entry of ' + PBD.money(e.amount) + '?')) return;
        c.entries = c.entries.filter(function (z) { return z.id !== e.id; });
        save(); renderDetail();
      });
      actions.appendChild(edit); actions.appendChild(x);

      row.appendChild(main); row.appendChild(amt); row.appendChild(actions);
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

  function openEntryDialog(entry) {
    ui.editingEntryId = entry ? entry.id : null;
    el.entryDlgTitle.textContent = entry ? 'Edit entry' : 'Add entry';
    el.entrySave.textContent = entry ? 'Update entry' : 'Save entry';
    setEntryType(entry ? entry.type : 'gave');
    el.fAmount.value = entry ? String(entry.amount) : '';
    el.fNote.value = entry ? (entry.note || '') : '';
    el.fDate.value = entry ? entry.date : PBD.today();
    el.dlgEntry.showModal();
    setTimeout(function () { el.fAmount.focus(); }, 30);
  }

  el.addEntry.addEventListener('click', function () { openEntryDialog(null); });
  el.entryCancel.addEventListener('click', function () { ui.editingEntryId = null; el.dlgEntry.close(); });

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
    var date = el.fDate.value || PBD.today();
    var parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + 'T00:00:00Z') : null;
    var validDate = parsedDate && Number.isFinite(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === date;
    if (!c || !isFinite(amount) || amount <= 0 || amount > 1000000000) { PBD.toast('Enter an amount from ₹1 to ₹1,000,000,000'); return; }
    if (!validDate) { PBD.toast('Choose a valid date'); return; }
    var existing = ui.editingEntryId ? c.entries.filter(function (entry) { return entry.id === ui.editingEntryId; })[0] : null;
    if (ui.editingEntryId && !existing) { PBD.toast('This entry could not be found'); return; }
    if (existing) {
      existing.amount = amount;
      existing.type = ui.entryType;
      existing.note = el.fNote.value.trim();
      existing.date = date;
    } else {
      c.entries.push({
        id: PBD.uid(), amount: amount, type: ui.entryType,
        note: el.fNote.value.trim(), date: date
      });
    }
    save();
    ui.editingEntryId = null;
    el.dlgEntry.close();
    renderDetail();
    PBD.toast(existing ? 'Entry updated' : (ui.entryType === 'gave' ? 'Udhaar recorded' : 'Payment recorded'));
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

  // ------------------------------------------------------ CSV import --
  var csvPending = null;

  function updateStorageNote() {
    if (!el.storageNote) return;
    var bytes = PBD.store.usage ? PBD.store.usage() : 0;
    var kb = bytes / 1024;
    if (kb >= 4096) {
      el.storageNote.textContent = 'Browser storage is nearly full (' + kb.toFixed(0) + ' KB used). Export a backup, then clear old data.';
      el.storageNote.className = 'small warn';
    } else {
      el.storageNote.textContent = 'Local data: ' + kb.toFixed(1) + ' KB of about 5 MB this browser usually allows.';
      el.storageNote.className = 'small muted';
    }
  }

  function previewCsv(result) {
    el.csvSummary.textContent = result.total + ' rows read · ' + result.customers.length + ' customers · ' +
      result.skipped + ' skipped';
    el.csvPreview.innerHTML = '';
    var table = document.createElement('table');
    var head = document.createElement('thead');
    var hr = document.createElement('tr');
    ['Customer', 'Date', 'Type', 'Amount', 'Note'].forEach(function (h) {
      var th = document.createElement('th'); th.textContent = h; hr.appendChild(th);
    });
    head.appendChild(hr); table.appendChild(head);
    var body = document.createElement('tbody');
    var shown = 0;
    result.customers.forEach(function (c) {
      c.entries.forEach(function (e) {
        if (shown >= 40) return;
        shown++;
        var tr = document.createElement('tr');
        [c.name, PBD.prettyDate(e.date), e.type === 'gave' ? 'Gave' : 'Got', PBD.money(e.amount), e.note || '']
          .forEach(function (v) { var td = document.createElement('td'); td.textContent = v; tr.appendChild(td); });
        body.appendChild(tr);
      });
    });
    table.appendChild(body);
    el.csvPreview.appendChild(table);
    el.csvConfirm.disabled = result.customers.length === 0;
  }

  el.importCsvBtn.addEventListener('click', function () { el.csvFile.click(); });
  el.csvFile.addEventListener('change', function () {
    var f = el.csvFile.files[0];
    el.csvFile.value = '';
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) { PBD.toast('CSV file must be smaller than 5 MB'); return; }
    PBD.readText(f).then(function (txt) {
      var result;
      try { result = PBDLedgerData.normalizeCsvImport(txt, PBD.uid, PBD.today); }
      catch (e) { PBD.toast(e.message || 'That file is not a valid CSV'); return; }
      csvPending = result;
      previewCsv(result);
      el.dlgCsv.showModal();
    }).catch(function () { PBD.toast('Could not read that file'); });
  });
  el.csvCancel.addEventListener('click', function () { csvPending = null; el.dlgCsv.close(); });
  el.csvConfirm.addEventListener('click', function () {
    if (!csvPending) return;
    csvPending.customers.forEach(function (c) {
      var existing = db.customers.filter(function (x) { return x.name.toLowerCase() === c.name.toLowerCase(); })[0];
      if (existing) c.entries.forEach(function (e) { existing.entries.push(e); });
      else db.customers.push(c);
    });
    var added = csvPending.customers.reduce(function (n, c) { return n + c.entries.length; }, 0);
    csvPending = null;
    el.dlgCsv.close();
    save(); renderList();
    PBD.toast('Imported ' + added + ' entries');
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
  updateStorageNote();
})();
