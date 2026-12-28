/**
 * DHC Website Leads: adds each website request to this Google Sheet and emails the right person.
 * Setup steps are in the README under "Connect the Google Sheet".
 */
const SHEET_NAME = 'Leads';
const SEND_CONFIRMATION = false; // true also emails a short "we got it" note to the person who wrote in
const STATUSES = ['New', 'Contacted', 'Booked', 'Declined'];

function doPost(e) {
  const reply = (data) => ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
  const lock = LockService.getScriptLock();
  try {
    const data = JSON.parse(e.postData.contents);
    const secret = PropertiesService.getScriptProperties().getProperty('SECRET');
    if (!secret || data.secret !== secret) return reply({ ok: false, error: 'Wrong secret' });
    lock.waitLock(20000);
    const sheet = getSheet(data.columns);
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const idColumn = headers.indexOf('inquiry_id') + 1;
    const found = sheet.getLastRow() > 1 && sheet.getRange(2, idColumn, sheet.getLastRow() - 1, 1).createTextFinder(data.row.inquiry_id).matchEntireCell(true).findNext();
    if (!found) {
      const next = sheet.getLastRow() + 1;
      const range = sheet.getRange(next, 1, 1, headers.length);
      range.setNumberFormat('@'); // plain text, so nothing typed on the website can run as a formula
      // The leading apostrophe is Google's own mark for "this is text". It does not show in the cell.
      range.setValues([headers.map((h) => String(data.row[h] || '').replace(/^(?=[=+\-@])/, "'"))]);
      sheet.getRange(next, headers.indexOf('status') + 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSES).build());
      SpreadsheetApp.flush();
    }
    // Remember which emails went out, so a retry never sends one twice.
    const sent = PropertiesService.getScriptProperties();
    const mark = 'sent_' + data.row.inquiry_id;
    if (!sent.getProperty(mark)) {
      const lines = data.columns.filter((c) => data.row[c] && c !== 'status').map((c) => c.replace(/_/g, ' ') + ': ' + data.row[c]);
      MailApp.sendEmail({ to: data.to.join(','), replyTo: data.row.email, subject: data.subject, body: lines.join('\n') + '\n\nAll requests: ' + SpreadsheetApp.getActive().getUrl(), name: 'DHC of Kansas website' });
      sent.setProperty(mark, '1');
      if (SEND_CONFIRMATION) MailApp.sendEmail({ to: data.row.email, subject: 'We got your request (' + data.row.inquiry_id + ')', body: 'Thanks for reaching out to DHC of Kansas. We received your request and will be in touch.\n\nYour inquiry ID is ' + data.row.inquiry_id + '.', name: 'DHC of Kansas' });
    }
    return reply({ ok: true });
  } catch (error) {
    return reply({ ok: false, error: String(error) });
  } finally {
    lock.releaseLock();
  }
}

function getSheet(columns) {
  const book = SpreadsheetApp.getActive();
  const sheet = book.getSheetByName(SHEET_NAME) || book.insertSheet(SHEET_NAME);
  const headers = sheet.getLastColumn() ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0] : [];
  const missing = columns.filter((c) => headers.indexOf(c) === -1);
  if (missing.length) {
    sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** Run this once from the editor. It asks for permission and creates your secret. */
function setup() {
  const properties = PropertiesService.getScriptProperties();
  if (!properties.getProperty('SECRET')) properties.setProperty('SECRET', Utilities.getUuid() + Utilities.getUuid());
  MailApp.getRemainingDailyQuota();
  SpreadsheetApp.getActive();
  console.log('Your secret (paste it only into Cloudflare): ' + properties.getProperty('SECRET'));
}
