const dateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
});

function setDate(element, date) {
  element.dateTime = date;
  element.textContent = dateFormat.format(new Date(date));
}

function createCard(credential) {
  const card = document.querySelector('#certification-card').content.firstElementChild.cloneNode(true);
  card.dataset.issuer = credential.issuerKey;
  card.querySelector('.issuer').textContent = credential.issuer;
  card.querySelector('h3').textContent = credential.name;
  card.querySelector('img').src = credential.badge;
  setDate(card.querySelector('.grant-date'), credential.issued);

  const expiration = card.querySelector('.expiration');
  if (credential.expires) {
    const label = document.createElement('span');
    label.className = 'expiration-label';
    const time = document.createElement('time');
    setDate(time, credential.expires);
    expiration.append(label, ' ', time);
  } else {
    expiration.textContent = 'No expiration listed';
  }

  const link = card.querySelector('a');
  if (credential.verificationUrl) {
    link.href = credential.verificationUrl;
  } else {
    link.remove();
  }
  return card;
}

async function loadCertifications() {
  const status = document.querySelector('#load-status');
  status.textContent = 'Loading certifications…';
  try {
    const response = await fetch('certifications.json');
    if (!response.ok) throw new Error('Could not fetch certification data');
    const certifications = await response.json();
    if (!certifications.length) {
      status.textContent = 'No certifications listed.';
      return;
    }
    certifications.sort((a, b) => b.issued.localeCompare(a.issued));
    initializeCertifications(certifications);
    status.hidden = true;
  } catch (error) {
    status.textContent = 'Could not load certifications. Refresh the page to try again.';
    console.error(error);
  }
}

function initializeCertifications(certifications) {
  const filters = document.querySelector('.filters');
  const collection = document.querySelector('.cards');
  const cards = certifications.map(createCard);
  collection.append(...cards);

  const issuers = new Map(certifications.map(({ issuerKey, issuer }) => [issuerKey, issuer]));
  const allButton = filters.querySelector('button');
  for (const [key, name] of [...issuers].sort(([a], [b]) => a.localeCompare(b))) {
    const button = allButton.cloneNode(true);
    button.dataset.filter = key;
    button.setAttribute('aria-pressed', 'false');
    button.firstChild.textContent = (key === 'aws' ? 'AWS' : name) + ' ';
    filters.append(button);
  }
  const buttons = [...filters.querySelectorAll('button')];
  const results = document.querySelector('#results');
  const sort = document.querySelector('#sort');
  const table = document.querySelector('.table-wrap');
  const tableBody = table.querySelector('tbody');
  const viewTools = document.querySelector('.view-tools');
  const viewButtons = [...viewTools.querySelectorAll('[data-view]')];

  filters.hidden = false;
  sort.closest('label').hidden = false;
  viewTools.hidden = false;

  for (const button of buttons) {
    const issuer = button.dataset.filter;
    const matching = cards.filter(card => issuer === 'all' || card.dataset.issuer === issuer);
    button.querySelector('.filter-count').textContent = matching.length;

    button.addEventListener('click', () => {
      for (const option of buttons) {
        option.setAttribute('aria-pressed', String(option === button));
      }
      for (const card of cards) {
        card.hidden = !matching.includes(card);
      }
      renderTable();
      results.textContent = matching.length === 1 ? '1 certification shown' : `${matching.length} certifications shown`;
    });
  }

  sort.addEventListener('change', () => {
    const sortByExpiration = sort.value === 'expiry-asc';
    const dateSelector = sortByExpiration ? '.expiration time' : '.grant-date';
    const ordered = [...cards].sort((first, second) => {
      const a = first.querySelector(dateSelector)?.dateTime;
      const b = second.querySelector(dateSelector)?.dateTime;
      if (!a || !b) return Number(Boolean(b)) - Number(Boolean(a));

      const comparison = a.localeCompare(b);
      return sortByExpiration ? comparison : -comparison;
    });
    collection.append(...ordered);
    renderTable();
    results.textContent = `Sorted by ${sort.selectedOptions[0].textContent}`;
  });

  const latest = cards[0];
  const feature = document.querySelector('.feature');
  const title = latest.querySelector('h3').textContent;
  feature.querySelector('h2').textContent = title;
  feature.querySelector('.feature-issuer').textContent = latest.querySelector('.issuer').textContent;
  feature.querySelector('.grant-date').replaceWith(latest.querySelector('.grant-date').cloneNode(true));
  feature.querySelector('.expiration').replaceWith(latest.querySelector('.expiration').cloneNode(true));
  const featureBadge = feature.querySelector('img');
  featureBadge.src = latest.querySelector('.card-badge').src;
  featureBadge.alt = title + ' badge';
  const verification = latest.querySelector('a');
  const featureLink = feature.querySelector('.verify');
  if (verification) {
    featureLink.href = verification.href;
  } else {
    featureLink.hidden = true;
  }
  feature.hidden = false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const year = today.getFullYear();
  const nextMonth = today.getMonth() + 1;
  const lastDayOfNextMonth = new Date(year, nextMonth + 1, 0).getDate();
  const warningThrough = new Date(year, nextMonth, Math.min(today.getDate(), lastDayOfNextMonth));

  for (const time of document.querySelectorAll('.expiration time')) {
    const expiration = time.closest('.expiration');
    const expiry = new Date(time.dateTime + 'T00:00:00');
    const expired = expiry < today;
    const expiringSoon = !expired && expiry <= warningThrough;
    expiration.classList.toggle('is-expired', expired);
    expiration.classList.toggle('is-expiring-soon', expiringSoon);
    const label = expired ? 'Expired' : 'Expires';
    expiration.querySelector('.expiration-label').textContent = expiringSoon ? 'Expiring soon ·' : label;
  }

  function visibleCards() {
    return [...collection.children].filter(card => !card.hidden);
  }

  function renderTable() {
    if (table.hidden) return;

    tableBody.replaceChildren();
    for (const card of visibleCards()) {
      const row = tableBody.insertRow();
      const title = document.createElement('th');
      title.scope = 'row';

      const titleContent = document.createElement('span');
      titleContent.className = 'table-title';
      const badge = card.querySelector('.card-badge').cloneNode();
      badge.width = 56;
      badge.height = 56;
      titleContent.append(badge, card.querySelector('h3').textContent);
      title.append(titleContent);
      row.append(title);

      row.insertCell().textContent = card.querySelector('.issuer').textContent;
      row.insertCell().append(card.querySelector('.grant-date').cloneNode(true));
      row.insertCell().append(card.querySelector('.expiration').cloneNode(true));
      row.insertCell().append(card.querySelector('a')?.cloneNode(true) ?? '—');
    }
  }

  for (const button of viewButtons) {
    button.addEventListener('click', () => {
      const showTable = button.dataset.view === 'table';
      for (const option of viewButtons) {
        option.setAttribute('aria-pressed', String(option === button));
      }
      collection.hidden = showTable;
      table.hidden = !showTable;
      renderTable();
    });
  }

  document.querySelector('#export-csv').addEventListener('click', () => {
    const rows = [['Certification', 'Issuer', 'Issued', 'Expiration date', 'Expiration status', 'Verification URL']];
    for (const card of visibleCards()) {
      const expiration = card.querySelector('.expiration');
      rows.push([
        card.querySelector('h3').textContent,
        card.querySelector('.issuer').textContent,
        card.querySelector('.grant-date').dateTime,
        expiration.querySelector('time')?.dateTime ?? '',
        expiration.querySelector('.expiration-label')?.textContent.replace(/ ·$/, '') ?? expiration.textContent,
        card.querySelector('a')?.href ?? '',
      ]);
    }

    const csv = rows.map(row => row.map(value => '"' + value.replaceAll('"', '""') + '"').join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv, '\r\n'], {type: 'text/csv;charset=utf-8'}));
    const download = document.createElement('a');
    download.href = url;
    download.download = 'dat-duong-certifications.csv';
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

loadCertifications();
