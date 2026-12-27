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

  return { normalizeBackup: normalizeBackup, csvCell: csvCell };
});
