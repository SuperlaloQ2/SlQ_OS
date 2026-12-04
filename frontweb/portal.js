async function portalRequest(url, options = {}) {
  const response = await fetch(url, options);
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error('El servidor respondió con un formato inválido.');
  }
  if (!response.ok) throw new Error(data?.error || `Error del servidor (${response.status}).`);
  return data;
}

const portalTitle = document.querySelector('#portal-title');
const portalSubtitle = document.querySelector('#portal-subtitle');
const portalStatus = document.querySelector('#portal-status');
const portalLinks = document.querySelector('#portal-links');
const portalEmpty = document.querySelector('#portal-empty');
const portalEditor = document.querySelector('#portal-editor');
const portalForm = document.querySelector('#portal-form');
const portalEditButton = document.querySelector('#portal-edit-button');
const portalSaveButton = document.querySelector('#portal-save-button');
const portalCancelButton = document.querySelector('#portal-cancel-button');
const portalTitleInput = document.querySelector('#portal-title-input');
const portalSubtitleInput = document.querySelector('#portal-subtitle-input');
const socialOptions = document.querySelector('#portal-social-options');
const webOptions = document.querySelector('#portal-web-options');
const addSocialButton = document.querySelector('#portal-add-social');
const addWebButton = document.querySelector('#portal-add-web');
const portalLocalLink = document.querySelector('#portal-local-link');
const portalFooterAddress = document.querySelector('#portal-footer-address');

let config;
let socialLinks = [];
let webLinks = [];

function isSelected(id, selection) {
  return selection === null || selection.includes(id);
}

function buildSelection(container, links, selectedIds, groupName, category) {
  container.replaceChildren();
  if (!links.length) {
    const empty = document.createElement('p');
    empty.className = 'portal-options-empty';
    empty.textContent = 'Todavía no hay enlaces guardados.';
    container.append(empty);
    return;
  }
  for (const link of links) {
    const row = document.createElement('div');
    row.className = 'portal-option';
    const label = document.createElement('label');
    label.className = 'portal-option-choice';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.name = groupName;
    checkbox.value = link.id;
    checkbox.checked = isSelected(link.id, selectedIds);
    const details = document.createElement('span');
    details.className = 'portal-option-details';
    const name = document.createElement('strong');
    name.textContent = link.name;
    const address = document.createElement('small');
    address.textContent = link.url.replace(/^mailto:/i, '');
    details.append(name, address);
    label.append(checkbox, details);
    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.className = 'portal-remove-link';
    removeButton.textContent = 'Quitar';
    removeButton.setAttribute('aria-label', `Quitar ${link.name}`);
    removeButton.addEventListener('click', () => removeSavedLink(category, link));
    row.append(label, removeButton);
    container.append(row);
  }
}

function renderLinkCards() {
  portalLinks.replaceChildren();
  const groups = [
    { title: 'Redes sociales', links: socialLinks, selection: config.selectedSocialIds },
    { title: 'Páginas web', links: webLinks, selection: config.selectedWebIds }
  ];
  let count = 0;
  for (const group of groups) {
    const entries = group.links.filter((link) => isSelected(link.id, group.selection));
    if (!entries.length) continue;
    count += entries.length;
    const section = document.createElement('section');
    section.className = 'portal-link-section';
    const heading = document.createElement('div');
    heading.className = 'section-heading';
    const title = document.createElement('h2');
    title.textContent = group.title;
    heading.append(title);
    const grid = document.createElement('div');
    grid.className = 'category-grid portal-link-grid';
    for (const entry of entries) {
      const card = document.createElement('a');
      card.className = 'category-card portal-link-card';
      card.href = entry.url;
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
      const icon = document.createElement('span');
      icon.className = 'category-icon';
      icon.textContent = group.title === 'Redes sociales' ? '◎' : '↗';
      const name = document.createElement('h3');
      name.textContent = entry.name;
      const address = document.createElement('p');
      address.textContent = entry.url.replace(/^mailto:/i, '');
      card.append(icon, name, address);
      grid.append(card);
    }
    section.append(heading, grid);
    portalLinks.append(section);
  }
  portalEmpty.hidden = count > 0;
  portalEmpty.textContent = 'Tu portal está listo. Personalízalo y selecciona tus redes sociales y páginas web para mostrarlas aquí.';
  portalStatus.textContent = `${count} enlace${count === 1 ? '' : 's'} en tu portal.`;
}

function renderPortal() {
  portalTitle.textContent = config.title;
  portalSubtitle.textContent = config.subtitle;
  document.title = `${config.title} | SlQ-OS`;
  portalTitleInput.value = config.title;
  portalSubtitleInput.value = config.subtitle;
  buildSelection(socialOptions, socialLinks, config.selectedSocialIds, 'social-link', 'redes-sociales');
  buildSelection(webOptions, webLinks, config.selectedWebIds, 'web-link', 'webs-destacadas');
  renderLinkCards();
  portalEditButton.hidden = false;
  portalEditor.hidden = true;
}

function openEditor() {
  portalEditor.hidden = false;
  portalEditButton.hidden = true;
  portalStatus.textContent = 'Selecciona los enlaces que quieras mostrar y guarda los cambios.';
}

function closeEditor() {
  portalEditor.hidden = true;
  portalEditButton.hidden = false;
  portalStatus.textContent = `${portalLinks.querySelectorAll('.portal-link-card').length} enlaces en tu portal.`;
}

function selectedLinkIds(container, groupName) {
  return [...container.querySelectorAll(`input[name="${groupName}"]:checked`)]
    .map((input) => input.value);
}

function preserveEditorValues() {
  config.title = portalTitleInput.value.trim() || config.title;
  config.subtitle = portalSubtitleInput.value.trim();
  config.selectedSocialIds = selectedLinkIds(socialOptions, 'social-link');
  config.selectedWebIds = selectedLinkIds(webOptions, 'web-link');
}

async function addSavedLink(category, nameInput, urlInput, button) {
  const name = nameInput.value.trim();
  const url = urlInput.value.trim();
  if (!name || !url) {
    portalStatus.textContent = 'Escribe el nombre y la dirección HTTPS del enlace.';
    return;
  }
  button.disabled = true;
  portalStatus.textContent = 'Guardando enlace…';
  try {
    preserveEditorValues();
    const created = await portalRequest(`/api/links/${category}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, url })
    });
    if (category === 'redes-sociales') {
      socialLinks.push(created);
      config.selectedSocialIds = [...new Set([...config.selectedSocialIds, created.id])];
    } else {
      webLinks.push(created);
      config.selectedWebIds = [...new Set([...config.selectedWebIds, created.id])];
    }
    nameInput.value = '';
    urlInput.value = '';
    renderPortal();
    openEditor();
    portalStatus.textContent = 'Enlace agregado. Guarda los cambios del portal para conservar la selección.';
  } catch (error) {
    portalStatus.textContent = `No se pudo agregar el enlace: ${error.message}`;
  } finally {
    button.disabled = false;
  }
}

async function removeSavedLink(category, link) {
  if (!window.confirm(`¿Quitar "${link.name}" de tus enlaces guardados?`)) return;
  try {
    preserveEditorValues();
    await portalRequest(`/api/links/${category}/${encodeURIComponent(link.id)}`, { method: 'DELETE' });
    if (category === 'redes-sociales') {
      socialLinks = socialLinks.filter((entry) => entry.id !== link.id);
      config.selectedSocialIds = config.selectedSocialIds.filter((id) => id !== link.id);
    } else {
      webLinks = webLinks.filter((entry) => entry.id !== link.id);
      config.selectedWebIds = config.selectedWebIds.filter((id) => id !== link.id);
    }
    renderPortal();
    openEditor();
    portalStatus.textContent = 'Enlace quitado. Guarda los cambios del portal para conservar la selección.';
  } catch (error) {
    portalStatus.textContent = `No se pudo quitar el enlace: ${error.message}`;
  }
}

portalEditButton.addEventListener('click', openEditor);
addSocialButton.addEventListener('click', () =>
  addSavedLink('redes-sociales', document.querySelector('#portal-social-name'),
    document.querySelector('#portal-social-url'), addSocialButton)
);
addWebButton.addEventListener('click', () =>
  addSavedLink('webs-destacadas', document.querySelector('#portal-web-name'),
    document.querySelector('#portal-web-url'), addWebButton)
);
portalCancelButton.addEventListener('click', () => {
  renderPortal();
  closeEditor();
});

portalForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  portalSaveButton.disabled = true;
  portalStatus.textContent = 'Guardando tu portal local…';
  try {
    config = await portalRequest('/api/portal', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: portalTitleInput.value,
        subtitle: portalSubtitleInput.value,
        selectedSocialIds: [...socialOptions.querySelectorAll('input:checked')].map((input) => input.value),
        selectedWebIds: [...webOptions.querySelectorAll('input:checked')].map((input) => input.value)
      })
    });
    renderPortal();
    portalStatus.textContent = 'Cambios guardados en este equipo.';
  } catch (error) {
    portalStatus.textContent = `No se pudo guardar el portal: ${error.message}`;
  } finally {
    portalSaveButton.disabled = false;
  }
});

const localPortalUrl = `${location.origin}/frontweb/portal.html`;
portalLocalLink.href = localPortalUrl;
portalLocalLink.textContent = localPortalUrl;
portalFooterAddress.textContent = location.host;

Promise.all([
  portalRequest('/api/portal'),
  portalRequest('/api/links/redes-sociales'),
  portalRequest('/api/links/webs-destacadas')
]).then(([savedConfig, savedSocialLinks, savedWebLinks]) => {
  config = savedConfig;
  socialLinks = savedSocialLinks;
  webLinks = savedWebLinks;
  renderPortal();
}).catch((error) => {
  portalStatus.textContent = `No se pudo cargar el portal: ${error.message}`;
  portalEmpty.hidden = false;
  portalEmpty.textContent = 'Comprueba que el servidor local de SlQ-OS está en ejecución y vuelve a cargar esta página.';
});
