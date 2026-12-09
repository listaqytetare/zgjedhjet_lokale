function createPetitionForm() {
  const lock = LockService.getUserLock();
  lock.waitLock(10000);

  try {
    const properties = PropertiesService.getUserProperties();
    const formId = properties.getProperty('PETITION_FORM_ID');
    const form = formId
      ? FormApp.openById(formId)
      : FormApp.create('Nënshkruaj peticionin / Sign the petition', false);
    if (!formId) {
      properties.setProperty('PETITION_FORM_ID', form.getId());
    }

    let spreadsheetId;
    try {
      spreadsheetId = form.getDestinationId();
    } catch (error) {
      // Google Forms throws when a draft has no linked response spreadsheet.
      if (error.message !== 'The form currently has no response destination.') {
        throw error;
      }
    }

    if (!spreadsheetId) {
      configurePetitionForm(form);

      spreadsheetId = properties.getProperty('PETITION_SPREADSHEET_ID');
      if (!spreadsheetId) {
        const spreadsheet = SpreadsheetApp.create('Nënshkrimet e peticionit / Petition signatures');
        spreadsheetId = spreadsheet.getId();
        properties.setProperty('PETITION_SPREADSHEET_ID', spreadsheetId);
      }

      form.setDestination(FormApp.DestinationType.SPREADSHEET, spreadsheetId);
    }

    console.log('Form editor: ' + form.getEditUrl());
    console.log('Response spreadsheet: ' + SpreadsheetApp.openById(spreadsheetId).getUrl());
  } finally {
    lock.releaseLock();
  }
}

function configurePetitionForm(form) {
  form
    .setDescription([
      'Duke dërguar këtë formular, shprehni vullnetarisht mbështetjen për peticionin për listat e kandidatëve të pavarur për këshillat bashkiakë. Emri, mbiemri dhe emaili juaj përdoren për të regjistruar mbështetjen tuaj dhe për t’ju kontaktuar për çështje që lidhen me nënshkrimin. Për pyetje ose tërheqje të nënshkrimit, kontaktoni Prof. Dr. Kristaq Kume në kkume09@gmail.com.',
      'By submitting this form, you voluntarily support the petition for lists of independent candidates for municipal councils. Your first name, last name, and email address are used to record your support and contact you about your signature. For questions or to withdraw your signature, contact Prof. Dr. Kristaq Kume at kkume09@gmail.com.',
    ].join('\n\n'))
    .setConfirmationMessage('Faleminderit për mbështetjen. / Thank you for your support.')
    .setCollectEmail(false)
    .setLimitOneResponsePerUser(false)
    .setPublishingSummary(false)
    .setShowLinkToRespondAgain(false);

  const existingItems = form.getItems(FormApp.ItemType.TEXT);
  const fields = ['Emri / First name', 'Mbiemri / Last name', 'Adresa e emailit / Email address'];
  const emailValidation = FormApp.createTextValidation()
    .requireTextIsEmail()
    .setHelpText('Shkruani një adresë të vlefshme emaili. / Enter a valid email address.')
    .build();

  fields.forEach((title, index) => {
    const item = existingItems[index]?.asTextItem() ?? form.addTextItem();
    item.setTitle(title).setRequired(true);
    if (index === fields.length - 1) {
      item.setValidation(emailValidation);
    }
  });
}
