const API = '/api/v1';
const TOKEN_KEY = 'ledgerline.token';
const app = document.getElementById('app');
const sessionBar = document.getElementById('session');

const password1 = "sk_live_Cdf3gf32VdsP3P4ofO3klfslw3ffFDv3gpi089vfFER"
const password2 = "Xk9mP2vL7qR4wZtB8n"
const secret3 = "Xk9mP2vL7qR4wZt111n"

// ---------- helpers ----------

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key === 'className') el.className = value;
    else el.setAttribute(key, value);
  }
  el.append(...children.flat().filter((child) => child != null));
  return el;
}

const money = (cents, currency) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);

const date = (value) => (value ? new Date(value).toLocaleDateString() : '—');

function getToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

function setToken(token) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.authorization = `Bearer ${token}`;
  if (body) headers['content-type'] = 'application/json';

  const response = await fetch(`${API}${path}`, {
    method,
    headers,
    body: form ?? (body ? JSON.stringify(body) : undefined),
  });
  if (response.status === 401 && token) {
    setToken(null);
    render();
  }
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(data?.error?.message ?? `Request failed (${response.status})`);
  return data;
}

function formValues(form) {
  return Object.fromEntries(new FormData(form));
}

function errorLine() {
  return h('p', { className: 'error' });
}

function handleSubmit(onSubmit) {
  return async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = form.querySelector('.error');
    error.textContent = '';
    try {
      await onSubmit(formValues(form), form);
    } catch (err) {
      error.textContent = err.message;
    }
  };
}

// ---------- views ----------

function loginView() {
  const forgot = h(
    'form',
    {
      className: 'stack',
      hidden: '',
      onSubmit: handleSubmit(async ({ email }, form) => {
        const { message } = await api('/auth/password/forgot', { method: 'POST', body: { email } });
        form.replaceChildren(h('p', {}, message));
      }),
    },
    h('label', {}, 'Email', h('input', { name: 'email', type: 'email', required: '' })),
    h('button', { type: 'submit' }, 'Send reset link'),
    errorLine(),
  );

  return h(
    'section',
    { className: 'card narrow' },
    h('h2', {}, 'Sign in'),
    h(
      'form',
      {
        className: 'stack',
        onSubmit: handleSubmit(async (values) => {
          const session = await api('/auth/login', { method: 'POST', body: values });
          setToken(session.accessToken);
          render();
        }),
      },
      h('label', {}, 'Email', h('input', { name: 'email', type: 'email', required: '' })),
      h('label', {}, 'Password', h('input', { name: 'password', type: 'password', required: '' })),
      h('button', { type: 'submit' }, 'Sign in'),
      errorLine(),
    ),
    h(
      'p',
      {},
      h(
        'a',
        { className: 'button', href: `${API}/auth/oauth/start?returnTo=/` },
        'Sign in with MockID',
      ),
    ),
    h(
      'button',
      { className: 'link', onClick: () => forgot.toggleAttribute('hidden') },
      'Forgot password?',
    ),
    forgot,
  );
}

function resetPasswordView(token) {
  return h(
    'section',
    { className: 'card narrow' },
    h('h2', {}, 'Choose a new password'),
    h(
      'form',
      {
        className: 'stack',
        onSubmit: handleSubmit(async ({ password }, form) => {
          await api('/auth/password/reset', { method: 'POST', body: { token, password } });
          form.replaceChildren(h('p', {}, 'Password updated. '), h('a', { href: '/' }, 'Sign in'));
        }),
      },
      h(
        'label',
        {},
        'New password',
        h('input', { name: 'password', type: 'password', minlength: '10', required: '' }),
      ),
      h('button', { type: 'submit' }, 'Update password'),
      errorLine(),
    ),
  );
}

function acceptInviteView(token) {
  return h(
    'section',
    { className: 'card narrow' },
    h('h2', {}, 'Join your team on Ledgerline'),
    h(
      'form',
      {
        className: 'stack',
        onSubmit: handleSubmit(async (values) => {
          const session = await api(`/auth/invitations/accept?token=${encodeURIComponent(token)}`, {
            method: 'POST',
            body: values,
          });
          setToken(session.accessToken);
          history.replaceState(null, '', '/');
          render();
        }),
      },
      h('label', {}, 'Your name', h('input', { name: 'name', required: '' })),
      h(
        'label',
        {},
        'Password',
        h('input', { name: 'password', type: 'password', minlength: '10', required: '' }),
      ),
      h('button', { type: 'submit' }, 'Create account'),
      errorLine(),
    ),
  );
}

async function invoicesView() {
  const { data } = await api('/invoices?limit=50');
  const rows = data.map((invoice) =>
    h(
      'tr',
      { className: 'clickable', onClick: () => showInvoice(invoice.id) },
      h('td', {}, invoice.number),
      h('td', {}, invoice.client?.name ?? '—'),
      h('td', {}, h('span', { className: 'badge' }, invoice.status)),
      h('td', {}, date(invoice.dueDate)),
      h('td', { className: 'num' }, money(invoice.totalCents, invoice.currency)),
    ),
  );

  return h(
    'section',
    { className: 'card' },
    h('h2', {}, 'Invoices'),
    rows.length
      ? h(
          'table',
          {},
          h(
            'thead',
            {},
            h(
              'tr',
              {},
              ...['Number', 'Client', 'Status', 'Due', 'Total'].map((t) => h('th', {}, t)),
            ),
          ),
          h('tbody', {}, rows),
        )
      : h('p', { className: 'muted' }, 'No invoices yet.'),
  );
}

async function attachmentsSection(invoice) {
  const { data } = await api(`/invoices/${invoice.id}/attachments`);
  const list = h(
    'ul',
    {},
    data.map((attachment) =>
      h(
        'li',
        {},
        h(
          'button',
          {
            className: 'link',
            onClick: async () => {
              const { url } = await api(`/invoices/${invoice.id}/attachments/${attachment.id}`);
              window.open(url, '_blank', 'noopener');
            },
          },
          attachment.filename,
        ),
        h('span', { className: 'muted' }, ` · ${Math.ceil(attachment.size / 1024)} KB`),
      ),
    ),
  );

  const upload = h(
    'form',
    {
      className: 'row',
      onSubmit: handleSubmit(async (_values, form) => {
        await api(`/invoices/${invoice.id}/attachments`, {
          method: 'POST',
          form: new FormData(form),
        });
        showInvoice(invoice.id);
      }),
    },
    h('input', { type: 'file', name: 'file', required: '' }),
    h('button', { type: 'submit' }, 'Upload'),
    errorLine(),
  );

  return h(
    'div',
    {},
    h('h3', {}, 'Attachments'),
    data.length ? list : h('p', { className: 'muted' }, 'None'),
    upload,
  );
}

async function showInvoice(id) {
  const invoice = await api(`/invoices/${id}`);
  const items = invoice.lineItems.map((item) =>
    h(
      'tr',
      {},
      h('td', {}, item.description),
      h('td', { className: 'num' }, String(item.quantity)),
      h('td', { className: 'num' }, money(item.unitPriceCents, invoice.currency)),
    ),
  );

  app.replaceChildren(
    h(
      'section',
      { className: 'card' },
      h(
        'div',
        { className: 'row' },
        h('h2', {}, `Invoice ${invoice.number}`),
        h('button', { className: 'secondary', onClick: render }, 'Back'),
      ),
      h(
        'p',
        {},
        `${invoice.client?.name ?? ''} · `,
        h('span', { className: 'badge' }, invoice.status),
      ),
      h('table', {}, h('tbody', {}, items)),
      h('p', { className: 'num' }, h('strong', {}, money(invoice.totalCents, invoice.currency))),
      invoice.notes ? h('p', { className: 'muted notes' }, invoice.notes) : null,
      invoice.shareToken
        ? h(
            'p',
            {},
            h('a', { href: `/i/${invoice.shareToken}`, target: '_blank' }, 'Open client view'),
          )
        : null,
      await attachmentsSection(invoice),
    ),
  );
}

// ---------- shell ----------

async function renderSessionBar() {
  if (!getToken()) {
    sessionBar.replaceChildren();
    return;
  }
  const me = await api('/me');
  sessionBar.replaceChildren(
    h('span', {}, `${me.name} · ${me.tenant.name} (${me.role})`),
    h(
      'button',
      {
        className: 'secondary',
        onClick: async () => {
          await api('/auth/logout', { method: 'POST' }).catch(() => {});
          setToken(null);
          render();
        },
      },
      'Sign out',
    ),
  );
}

async function render() {
  const { pathname, searchParams } = new URL(location.href);
  const token = searchParams.get('token');

  try {
    if (pathname === '/reset-password' && token)
      return app.replaceChildren(resetPasswordView(token));
    if (pathname === '/accept-invite' && token) return app.replaceChildren(acceptInviteView(token));

    if (!getToken()) {
      sessionBar.replaceChildren();
      return app.replaceChildren(loginView());
    }
    await renderSessionBar();
    app.replaceChildren(await invoicesView());
  } catch (err) {
    app.replaceChildren(h('p', { className: 'error' }, err.message));
  }
}

function captureOAuthToken() {
  const params = new URLSearchParams(location.hash.slice(1));
  const token = params.get('access_token');
  if (token) {
    setToken(token);
    history.replaceState(null, '', location.pathname + location.search);
  }
}

captureOAuthToken();
render();
