# Projektligj per një listë qytetare për kandidatë të pavarur

## Website signature form

1. Open the Apps Script project that created the Google Form and response spreadsheet. Add the contents of [save-petition-signatures.gs](scripts/save-petition-signatures.gs) in a new script file.
2. Save the project and run `configurePetitionSignatureWebApp` from the account that ran `createPetitionForm`. This creates the **Website signatures** tab in the existing spreadsheet.
3. Choose **Deploy → New deployment → Web app**, select **Execute as me** and allow access to **Anyone**. Copy the deployment URL ending in `/exec`. [Google Apps Script web app setup](https://developers.google.com/apps-script/guides/web)
4. Set `signatureWebAppUrl` in [docs/petition-form.js](docs/petition-form.js) to that URL. Test both website languages and check for a row in **Website signatures** after each submission. The Google Forms embed serves as the signing form until the URL is configured.

The public signer list displays the first name, last name, and signing date for submissions with **Show on website** set to the boolean `TRUE`. To remove someone from the public list, clear that cell in **Website signatures**. Running `configurePetitionSignatureWebApp` adds the column to an existing website signature tab. Earlier submissions have a blank value.
