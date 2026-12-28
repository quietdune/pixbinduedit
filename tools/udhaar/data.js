/* Safe ledger backup normalization and CSV cell encoding. No dependencies. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PBDLedgerData = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function normalizeBackup(data, makeId, today) {
    if (typeof makeId !== 'function' || typeof today !== 'function') {
      throw new Error('Backup helpers are required');
    }
    if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.customers) || data.customers.length > 5000) {
      throw new Error('Backup must contain no more than 5,000 customers');
    }
    var ids = Object.create(null), totalEntries = 0;
    var customers = data.customers.map(function (customer) {
      if (!customer || typeof customer !== 'object' || Array.isArray(customer)) throw new Error('A customer record is invalid');
      var name = String(customer.name == null ? '' : customer.name).trim();
      if (!name || name.length > 60) throw new Error('Customer names must contain 1–60 characters');
      var id = String(customer.id || makeId()).slice(0, 80);
      if (ids[id]) id = String(makeId()).slice(0, 80);
      ids[id] = true;
      if (customer.entries != null && !Array.isArray(customer.entries)) throw new Error('A customer has invalid entries');
      var sourceEntries = Array.isArray(customer.entries) ? customer.entries : [];
      totalEntries += sourceEntries.length;
      if (totalEntries > 50000) throw new Error('Backup contains too many entries');
      var entryIds = Object.create(null);
      var entries = sourceEntries.map(function (entry) {
        if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error('An entry record is invalid');
        var amount = Number(entry.amount);
        if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) throw new Error('Entry amounts must be greater than zero');
        if (entry.type !== 'gave' && entry.type !== 'got') throw new Error('An entry has an invalid type');
        var date = String(entry.date || today());
        var parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + 'T00:00:00Z') : null;
        if (!parsedDate || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
          throw new Error('An entry has an invalid date');
        }
        var entryId = String(entry.id || makeId()).slice(0, 80);
        if (entryIds[entryId]) entryId = String(makeId()).slice(0, 80);
        entryIds[entryId] = true;
        return {
          id: entryId,
          amount: Math.round(amount),
          type: entry.type,
          note: String(entry.note || '').slice(0, 80),
          date: date
        };
      });
      return {
        id: id,
        name: name,
        phone: String(customer.phone || '').slice(0, 20),
        entries: entries
      };
    });
    return { customers: customers };
  }

  function csvCell(value) {
    var text = String(value == null ? '' : value);
    // Spreadsheet formula injection: force formula-like text to remain text.
    if (/^[\s\u0000]*[=+\-@]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  // Read a CSV file back into rows. Handles quoted cells, doubled quotes,
  // CRLF line endings and a leading BOM (which Excel adds on export).
  function parseCsv(text) {
    var src = String(text == null ? '' : text).replace(/^\uFEFF/, '');
    var rows = [], row = [], field = '', inQuotes = false;
    for (var i = 0; i < src.length; i++) {
      var ch = src[i];
      if (inQuotes) {
        if (ch === '"') {
          if (src[i + 1] === '"') { field += '"'; i++; }
          else inQuotes = false;
        } else field += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\r') { /* line ending */ }
      else if (ch === '\n') { row.push(field); field = ''; rows.push(row); row = []; }
      else field += ch;
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (cell) { return String(cell).trim() !== ''; }); });
  }

  // Turn an exported CSV back into ledger customers. Rows that cannot be
  // validated are skipped and counted, never imported half-way.
  function normalizeCsvImport(text, makeId, today) {
    if (typeof makeId !== 'function' || typeof today !== 'function') throw new Error('Import helpers are required');
    var rows = parseCsv(text);
    if (!rows.length) throw new Error('The CSV file is empty');
    var header = rows[0].map(function (c) { return String(c).trim().toLowerCase(); });
    var hasHeader = header.some(function (c) {
      return c === 'customer' || c === 'name' || c === 'amount' || c === 'date';
    });
    var cols = { customer: 0, phone: 1, date: 2, type: 3, amount: 4, note: 5 };
    if (hasHeader) {
      function idx(names) {
        for (var i = 0; i < names.length; i++) { var at = header.indexOf(names[i]); if (at >= 0) return at; }
        return -1;
      }
      cols.customer = idx(['customer', 'name', 'नाम']);
      cols.phone = idx(['phone', 'mobile', 'फ़ोन']);
      cols.date = idx(['date', 'तारीख']);
      cols.type = idx(['type', 'प्रकार']);
      cols.amount = idx(['amount', 'रकम']);
      cols.note = idx(['note', 'remark', 'टिप्पणी']);
      if (cols.customer < 0 || cols.amount < 0) throw new Error('The CSV needs Customer and Amount columns');
    }
    var dataRows = hasHeader ? rows.slice(1) : rows;
    var byName = Object.create(null), customers = [], total = 0, skipped = 0, entries = 0;

    dataRows.forEach(function (r) {
      total++;
      var name = String(r[cols.customer] == null ? '' : r[cols.customer]).trim();
      var amountText = String(r[cols.amount] == null ? '' : r[cols.amount]).replace(/[^0-9.\-]/g, '');
      var amount = Math.round(Number(amountText));
      if (!name || name.length > 60 || !Number.isFinite(amount) || amount <= 0 || amount > 1000000000) { skipped++; return; }
      var date = String(r[cols.date] == null ? '' : r[cols.date]).trim() || today();
      var parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(date + 'T00:00:00Z') : null;
      if (!parsedDate || !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) { skipped++; return; }
      var rawType = String(r[cols.type] == null ? '' : r[cols.type]).trim().toLowerCase();
      var type;
      if (rawType === '' || rawType === 'gave' || rawType === 'gave udhaar' || rawType === 'udhaar' || rawType === 'credit') type = 'gave';
      else if (rawType === 'got' || rawType === 'got payment' || rawType === 'payment' || rawType === 'received') type = 'got';
      else { skipped++; return; }
      var key = name.toLowerCase();
      var customer = byName[key];
      if (!customer) {
        if (customers.length >= 5000) { skipped++; return; }
        customer = {
          id: String(makeId()).slice(0, 80), name: name,
          phone: String(r[cols.phone] == null ? '' : r[cols.phone]).trim().slice(0, 20),
          entries: []
        };
        byName[key] = customer; customers.push(customer);
      }
      if (++entries > 50000) { skipped++; return; }
      customer.entries.push({
        id: String(makeId()).slice(0, 80), amount: amount, type: type,
        note: String(r[cols.note] == null ? '' : r[cols.note]).trim().slice(0, 80), date: date
      });
    });

    return { customers: customers, total: total, skipped: skipped };
  }

  return {
    normalizeBackup: normalizeBackup, csvCell: csvCell,
    parseCsv: parseCsv, normalizeCsvImport: normalizeCsvImport
  };
});
