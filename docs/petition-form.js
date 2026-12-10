// Set this to the Google Apps Script web app's deployment URL ending in /exec.
const signatureWebAppUrl = 'https://script.google.com/macros/s/AKfycbzMjqMN5Q-7BQBR6UEFwAZyzqyDN5HHVgfCbR_-BLMiQpwZrZ9CxeEKA9q7VE3yUWgdeQ/exec';
const petitionFormUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSebcTm8ivDA4Os6ECXAouf1_p6XDwkcu8ifrlenXnP1-B94wA/viewform';

function showSignatureForm() {
  const isWebApp = /^https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/[\w-]+\/exec$/;
  if (!isWebApp.test(signatureWebAppUrl)) return false;

  const form = document.querySelector('[data-signature-form]');
  const fields = [...form.querySelectorAll('.signature-fields input')];
  const button = form.querySelector('button');
  const status = form.querySelector('[role="status"]');

  form.action = signatureWebAppUrl;
  form.elements.namedItem('submission_id').value ||= crypto.randomUUID();
  form.addEventListener('submit', event => {
    if (button.disabled) {
      event.preventDefault();
      return;
    }

    fields.forEach(field => field.removeAttribute('aria-invalid'));
    const invalid = fields.find(field => (field.required && !field.value.trim()) || !field.validity.valid);
    if (invalid) {
      event.preventDefault();
      invalid.setAttribute('aria-invalid', 'true');
      status.textContent = invalid.dataset.invalid;
      invalid.focus();
      return;
    }

    button.disabled = true;
    status.textContent = button.dataset.pending;
  });

  // A visitor returning with the Back button can retry the same submission.
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      button.disabled = false;
      status.textContent = '';
    }
  });

  document.querySelector('[data-form-fallback]').hidden = true;
  form.hidden = false;

  const signers = document.querySelector('[data-public-signers]');
  const signersUrl = new URL(signatureWebAppUrl);
  signersUrl.searchParams.set('view', 'signers');
  signersUrl.searchParams.set('language', document.documentElement.lang);
  signers.querySelector('iframe').src = signersUrl.href;
  signers.hidden = false;

  return true;
}

function showPetitionForm() {
  if (!petitionFormUrl) return;

  let url;
  try {
    url = new URL(petitionFormUrl);
  } catch {
    return;
  }

  const responderPath = /^\/forms\/(?:u\/\d+\/)?d\/(?:e\/)?[\w-]+\/viewform\/?$/;
  if (url.origin !== 'https://docs.google.com' || !responderPath.test(url.pathname)) {
    return;
  }

  const form = document.querySelector('[data-petition-form]');
  const fallback = document.querySelector('[data-form-fallback]');
  // Use only the form address so a copied prefilled link cannot expose its values.
  const responderUrl = new URL(url.pathname, url.origin);
  form.querySelector('a').href = responderUrl.href;
  responderUrl.searchParams.set('embedded', 'true');
  form.querySelector('iframe').src = responderUrl.href;
  form.hidden = false;
  fallback.hidden = true;
}

if (!showSignatureForm()) {
  showPetitionForm();
}
