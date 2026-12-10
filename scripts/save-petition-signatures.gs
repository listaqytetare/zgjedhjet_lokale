const signatureTab = 'Website signatures';
const signatureHeaders = ['Timestamp', 'First name', 'Last name', 'Email address', 'Submission ID', 'Show on website'];
const signatureSheetProperty = 'PETITION_WEBSITE_SPREADSHEET_ID';

function configurePetitionSignatureWebApp() {
  const spreadsheetId = PropertiesService.getUserProperties().getProperty('PETITION_SPREADSHEET_ID');
  if (!spreadsheetId) {
    throw new Error('Run this function in the Apps Script project that created the petition response spreadsheet, using the same Google account.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    const sheet = spreadsheet.getSheetByName(signatureTab) || spreadsheet.insertSheet(signatureTab);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(signatureHeaders);
      sheet.setFrozenRows(1);
    }
    // Older rows keep a blank consent cell and stay private.
    const [headers] = sheet.getRange(1, 1, 1, signatureHeaders.length).getValues();
    const previousHeaders = signatureHeaders.slice(0, -1);
    if (sheet.getLastColumn() === previousHeaders.length &&
        previousHeaders.every((header, index) => headers[index] === header)) {
      sheet.getRange(1, signatureHeaders.length).setValue(signatureHeaders[signatureHeaders.length - 1]);
    }
    verifySignatureHeaders(sheet);
    SpreadsheetApp.flush();
    PropertiesService.getScriptProperties().setProperty(signatureSheetProperty, spreadsheetId);
    console.log('Website signatures: ' + spreadsheet.getUrl() + '#gid=' + sheet.getSheetId());
  } finally {
    lock.releaseLock();
  }
}

function doGet(event) {
  const language = event?.parameter?.language === 'en' ? 'en' : 'sq';
  return event?.parameter?.view === 'signers' ? showPublicSigners(language) : signatureResult(language, 'open');
}

function doPost(event) {
  const fields = event?.parameter || {};
  const language = fields.language === 'en' ? 'en' : 'sq';
  const firstName = (fields.first_name || '').trim();
  const lastName = (fields.last_name || '').trim();
  const email = (fields.email || '').trim();
  const submissionId = fields.submission_id || '';
  const publicationConsent = fields.publish_name === 'yes';
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const validId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
  if (!firstName || firstName.length > 100 || !lastName || lastName.length > 100 ||
      (email && (email.length > 254 || !validEmail.test(email))) || !validId.test(submissionId)) {
    return signatureResult(language, 'invalid');
  }

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const sheet = getSignatureSheet();

    const rowCount = sheet.getLastRow() - 1;
    const idColumn = signatureHeaders.indexOf('Submission ID') + 1;
    const previous = rowCount > 0 && sheet.getRange(2, idColumn, rowCount, 1)
      .createTextFinder(submissionId).matchEntireCell(true).findNext();

    if (!previous) {
      // Keep user-entered values beginning with formula characters as text.
      const inputs = [firstName, lastName, email].map(value => /^[=+\-@]/.test(value) ? "'" + value : value);
      sheet.appendRow([new Date(), ...inputs, submissionId, publicationConsent]);
      SpreadsheetApp.flush();
    }
    return signatureResult(language, 'saved');
  } catch {
    console.error('The website signature could not be saved.');
    return signatureResult(language, 'error');
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function getSignatureSheet() {
  const spreadsheetId = PropertiesService.getScriptProperties().getProperty(signatureSheetProperty);
  const sheet = SpreadsheetApp.openById(spreadsheetId).getSheetByName(signatureTab);
  verifySignatureHeaders(sheet);
  return sheet;
}

function verifySignatureHeaders(sheet) {
  const [headers] = sheet.getRange(1, 1, 1, signatureHeaders.length).getValues();
  if (!signatureHeaders.every((header, index) => headers[index] === header)) {
    throw new Error('The Website signatures tab has unexpected column headers.');
  }
}

function showPublicSigners(language) {
  const messages = language === 'sq' ? {
    title: 'Nenshkruan',
    empty: 'Këtu do të shfaqen nënshkruesit që zgjedhin të renditen publikisht.',
    error: 'Lista e nënshkruesve është përkohësisht e padisponueshme.',
    dateFormat: 'dd.MM.yyyy',
  } : {
    title: 'Signed',
    empty: 'Signers who choose to be listed publicly will appear here.',
    error: 'The signer list is temporarily unavailable.',
    dateFormat: 'dd MMM yyyy',
  };
  let content = `<p>${messages.empty}</p>`;
  try {
    const sheet = getSignatureSheet();
    const rowCount = sheet.getLastRow() - 1;
    const rows = rowCount > 0 ? sheet.getRange(2, 1, rowCount, signatureHeaders.length).getValues() : [];
    const containsEmail = /[^\s@]+@[^\s@]+\.[^\s@]+/;
    const entries = rows
      .filter(([signedAt, firstName, lastName, , , consent]) =>
        consent === true && signedAt instanceof Date && !isNaN(signedAt.getTime()) &&
        typeof firstName === 'string' && firstName.trim() &&
        typeof lastName === 'string' && lastName.trim() &&
        !containsEmail.test(`${firstName} ${lastName}`))
      .sort(([a], [b]) => b - a)
      .map(([signedAt, firstName, lastName]) => {
        const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
        const name = `${firstName.trim()} ${lastName.trim()}`.replace(/[&<>]/g, character => entities[character]);
        const timeZone = 'Europe/Tirane';
        const date = Utilities.formatDate(signedAt, timeZone, 'yyyy-MM-dd');
        const label = Utilities.formatDate(signedAt, timeZone, messages.dateFormat);
        return `<li><strong>${name}</strong><time datetime="${date}">${label}</time></li>`;
      });
    if (entries.length) {
      content = `<ul aria-label="${messages.title}">${entries.join('')}</ul>`;
    }
  } catch {
    console.error('The public signer list could not be loaded.');
    content = `<p>${messages.error}</p>`;
  }

  // This read-only page is the only web app view that is embeddable.
  return HtmlService.createHtmlOutput(`
    <!doctype html>
    <html lang="${language}">
      <head>
        <style>
          body { margin: 0; padding: 0 1rem 1rem; background: #f7f5f2; color: #211b1b;
            font: 0.9375rem/1.45 system-ui, sans-serif; overflow-wrap: anywhere; }
          p, ul { margin: 0; padding: 0; }
          li { padding: 0.65rem 0; border-top: 1px solid #dfd6d3; list-style: none; }
          time { display: block; color: #585051; font-size: 0.875rem; }
        </style>
      </head>
      <body>${content}</body>
    </html>
  `).setTitle(messages.title)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function signatureResult(language, result) {
  const messages = language === 'sq' ? {
    open: 'Nënshkruani në faqen e peticionit.',
    saved: 'Nënshkrimi juaj u regjistrua. Faleminderit për mbështetjen!',
    invalid: 'Kontrolloni emrin, mbiemrin dhe adresën e emailit nëse e keni dhënë, pastaj provoni përsëri.',
    error: 'Nuk mundëm të konfirmojmë nënshkrimin. Kthehuni te formulari dhe provoni përsëri.',
    back: 'Kthehu te peticioni',
    page: '#nenshkrimi',
  } : {
    open: 'Sign on the petition website.',
    saved: 'Your signature was recorded. Thank you for your support!',
    invalid: 'Check your first name, last name, and email address if you entered one, then try again.',
    error: 'We could not confirm your signature. Go back to the form and try again.',
    back: 'Back to the petition',
    page: 'en.html#signing',
  };
  const site = 'https://listaqytetare.github.io/zgjedhjet_lokale/';

  return HtmlService.createHtmlOutput(`
    <!doctype html>
    <html lang="${language}">
      <head>
        <base target="_top">
        <style>
          body { max-width: 40rem; margin: 3rem auto; padding: 0 1.25rem;
            background: #f7f5f2; color: #211b1b; font: 1.0625rem/1.6 system-ui, sans-serif; }
          h1 { font: 700 2rem/1.25 Georgia, serif; }
          a { color: #761722; }
        </style>
      </head>
      <body>
        <main>
          <h1>${messages[result]}</h1>
          <a href="${site}${messages.page}">${messages.back}</a>
        </main>
      </body>
    </html>
  `).setTitle(messages[result]).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
