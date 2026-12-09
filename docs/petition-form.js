const petitionFormUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSebcTm8ivDA4Os6ECXAouf1_p6XDwkcu8ifrlenXnP1-B94wA/viewform';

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

showPetitionForm();
