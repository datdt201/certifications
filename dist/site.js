const filters = document.querySelector('.filters');
const buttons = [...filters.querySelectorAll('button')];
const collection = document.querySelector('.cards');
const cards = [...collection.querySelectorAll('[data-issuer]')];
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

const latest = cards.reduce((newest, card) => {
  const issueDate = card.querySelector('.grant-date').dateTime;
  return issueDate > newest.querySelector('.grant-date').dateTime ? card : newest;
});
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
