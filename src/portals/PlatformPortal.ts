import {
  auth,
  logOutFirebase,
  onAuthStateChanged,
  platformAuthFetch,
  signInWithGoogle,
  type User
} from '../lib/firebase.ts';

interface PlatformStatus {
  signedIn: boolean;
  email?: string;
  isSuperAdmin: boolean;
  canBootstrap: boolean;
}

interface PlatformShopRow {
  id: number;
  slug: string;
  name: string;
  arabicName: string;
  status: 'active' | 'suspended' | 'pending';
  location: string;
  whatsappNumber: string;
  orderEmail: string;
  isFlagship: boolean;
  productCount: number;
  orderCount: number;
  totalRevenue: number;
  owners: Array<{
    id: number;
    username: string;
    displayName: string;
    isActive: boolean;
  }>;
  createdAt: string;
}

interface AuditRow {
  id: number;
  actorRole: string;
  actorId: string;
  shopId: number | null;
  action: string;
  detailsJson: string;
  createdAt: string;
}

const moneyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const fmtMoney = (n: number) => moneyFmt.format(Number.isFinite(n) ? n : 0);

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class PlatformPortal {
  private root: HTMLElement;
  private onNavigate: (path: string) => void;
  private onToast: (msg: string) => void;

  private unsubscribeAuth: (() => void) | null = null;
  private currentUser: User | null = null;
  private status: PlatformStatus | null = null;
  private shops: PlatformShopRow[] = [];
  private auditLogs: AuditRow[] = [];
  private loading = true;
  private bannerError = '';
  private showCreateShop = false;
  private ownerModalShop: PlatformShopRow | null = null;

  constructor(
    root: HTMLElement,
    opts: { onNavigate: (path: string) => void; onToast: (msg: string) => void }
  ) {
    this.root = root;
    this.onNavigate = opts.onNavigate;
    this.onToast = opts.onToast;
    this.bindEvents();
  }

  public async mount() {
    this.loading = true;
    this.bannerError = '';
    this.render();

    this.unsubscribeAuth?.();
    this.unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      this.currentUser = user;
      await this.refreshStatus();
    });
  }

  public unmount() {
    this.unsubscribeAuth?.();
    this.unsubscribeAuth = null;
    this.root.innerHTML = '';
  }

  private async refreshStatus() {
    this.loading = true;
    this.render();

    try {
      if (!this.currentUser) {
        this.status = { signedIn: false, isSuperAdmin: false, canBootstrap: false };
        this.shops = [];
        this.auditLogs = [];
        return;
      }

      const res = await platformAuthFetch('/api/platform/status', { cache: 'no-store' });
      const data = (await res.json()) as PlatformStatus;
      this.status = data;

      if (data.isSuperAdmin) {
        const [shopsRes, auditRes] = await Promise.all([
          platformAuthFetch('/api/platform/shops', { cache: 'no-store' }),
          platformAuthFetch('/api/platform/audit', { cache: 'no-store' })
        ]);
        if (shopsRes.ok) {
          const sd = (await shopsRes.json()) as { shops: PlatformShopRow[] };
          this.shops = sd.shops || [];
        }
        if (auditRes.ok) {
          const ad = (await auditRes.json()) as { logs: AuditRow[] };
          this.auditLogs = ad.logs || [];
        }
      }
    } catch (err) {
      this.bannerError = err instanceof Error ? err.message : 'Unable to check Super Admin status.';
    } finally {
      this.loading = false;
      this.render();
    }
  }

  private bindEvents() {
    this.root.addEventListener('click', async (e) => {
      const tgt = e.target;
      if (!(tgt instanceof Element)) return;

      const navBtn = tgt.closest('[data-portal-nav]');
      if (navBtn) {
        this.onNavigate(navBtn.getAttribute('data-portal-nav') || '/');
        return;
      }

      if (tgt.closest('#pf-google-signin')) {
        try {
          await signInWithGoogle();
        } catch (err) {
          this.bannerError = err instanceof Error ? err.message : 'Google Sign-In cancelled.';
          this.render();
        }
        return;
      }

      if (tgt.closest('#pf-signout')) {
        await logOutFirebase();
        return;
      }

      if (tgt.closest('#pf-bootstrap')) {
        const res = await platformAuthFetch('/api/platform/bootstrap', { method: 'POST' });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.bannerError = data.error || 'Could not claim Super Admin.';
          this.render();
          return;
        }
        this.onToast('Platform Super Admin activated');
        await this.refreshStatus();
        return;
      }

      if (tgt.closest('#pf-open-create')) {
        this.showCreateShop = true;
        this.render();
        return;
      }

      if (tgt.closest('#pf-close-create')) {
        this.showCreateShop = false;
        this.render();
        return;
      }

      const openOwnerBtn = tgt.closest('[data-pf-owner-modal]');
      if (openOwnerBtn) {
        const shopId = Number(openOwnerBtn.getAttribute('data-pf-owner-modal'));
        this.ownerModalShop = this.shops.find((s) => s.id === shopId) || null;
        this.render();
        return;
      }

      if (tgt.closest('#pf-close-owner')) {
        this.ownerModalShop = null;
        this.render();
        return;
      }

      const toggleStatusBtn = tgt.closest('[data-pf-set-status]');
      if (toggleStatusBtn) {
        const shopId = Number(toggleStatusBtn.getAttribute('data-pf-shop-id'));
        const nextStatus = toggleStatusBtn.getAttribute('data-pf-set-status');
        const res = await platformAuthFetch(`/api/platform/shops/${shopId}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(data.error || 'Could not update shop status.');
          return;
        }
        this.onToast(`Shop status set to ${nextStatus}`);
        await this.refreshStatus();
      }
    });

    this.root.addEventListener('submit', async (e) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;

      if (form.id === 'pf-create-shop-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await platformAuthFetch('/api/platform/shops', {
          method: 'POST',
          body: JSON.stringify({
            name: String(fd.get('name') || ''),
            arabicName: String(fd.get('arabicName') || ''),
            slug: String(fd.get('slug') || ''),
            location: String(fd.get('location') || ''),
            whatsappNumber: String(fd.get('whatsappNumber') || ''),
            orderEmail: String(fd.get('orderEmail') || ''),
            status: String(fd.get('status') || 'active'),
            ownerUsername: String(fd.get('ownerUsername') || ''),
            ownerDisplayName: String(fd.get('ownerDisplayName') || ''),
            ownerPassword: String(fd.get('ownerPassword') || '')
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(data.error || 'Could not create shop.');
          return;
        }
        this.showCreateShop = false;
        this.onToast('Shop created and activated');
        await this.refreshStatus();
        return;
      }

      if (form.id === 'pf-owner-form' && this.ownerModalShop) {
        e.preventDefault();
        const fd = new FormData(form);
        const res = await platformAuthFetch(`/api/platform/shops/${this.ownerModalShop.id}/owner`, {
          method: 'POST',
          body: JSON.stringify({
            username: String(fd.get('username') || ''),
            displayName: String(fd.get('displayName') || ''),
            password: String(fd.get('password') || '')
          })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(data.error || 'Could not update owner login.');
          return;
        }
        this.ownerModalShop = null;
        this.onToast('Shop owner login credentials saved');
        await this.refreshStatus();
      }
    });
  }

  public render() {
    if (this.loading) {
      this.root.innerHTML = `<div class="pr-loading"><p>Checking Platform Super Admin Authorization...</p></div>`;
      return;
    }

    if (!this.status?.signedIn) {
      this.root.innerHTML = `
        <div class="pr-auth-shell">
          <div class="pr-auth-card">
            <div class="pr-auth-top">
              <span class="pr-kicker">HAISEN Commerce Platform</span>
              <h1>Platform Super Admin</h1>
              <p>Sign in with your authorized Google account to create independent stores, issue Shop Owner credentials, and manage platform status.</p>
            </div>
            ${
              this.bannerError
                ? `<div class="pr-alert pr-alert--err" role="alert">${escapeHtml(this.bannerError)}</div>`
                : ''
            }
            <button type="button" id="pf-google-signin" class="pr-btn pr-btn--pri">Sign In with Google</button>
            <div class="pr-auth-links">
              <button type="button" class="pr-link-btn" data-portal-nav="/">Flagship Storefront</button>
              <button type="button" class="pr-link-btn" data-portal-nav="/owner">Shop Owner Login</button>
            </div>
          </div>
        </div>
      `;
      return;
    }

    if (!this.status.isSuperAdmin) {
      this.root.innerHTML = `
        <div class="pr-auth-shell">
          <div class="pr-auth-card">
            <div class="pr-auth-top">
              <span class="pr-kicker">Signed in as ${escapeHtml(this.status.email || '')}</span>
              <h1>Super Admin Verification</h1>
              ${
                this.status.canBootstrap
                  ? '<p>No Platform Super Admin has been initialized yet. Activate this Google account as the permanent Platform Super Admin.</p>'
                  : '<p>This Google account is not authorized as Platform Super Admin.</p>'
              }
            </div>
            ${
              this.bannerError
                ? `<div class="pr-alert pr-alert--err" role="alert">${escapeHtml(this.bannerError)}</div>`
                : ''
            }
            <div class="pr-stack">
              ${
                this.status.canBootstrap
                  ? '<button type="button" id="pf-bootstrap" class="pr-btn pr-btn--pri">Claim Platform Super Admin</button>'
                  : ''
              }
              <button type="button" id="pf-signout" class="pr-btn pr-btn--sec">Sign Out</button>
              <button type="button" class="pr-link-btn" data-portal-nav="/">Return to Storefront</button>
            </div>
          </div>
        </div>
      `;
      return;
    }

    const totalOrders = this.shops.reduce((s, sh) => s + sh.orderCount, 0);
    const totalRevenue = this.shops.reduce((s, sh) => s + sh.totalRevenue, 0);
    const activeShops = this.shops.filter((s) => s.status === 'active').length;

    this.root.innerHTML = `
      <div class="pr-shell">
        <header class="pr-topbar">
          <div class="pr-brand-wrap">
            <span class="pr-kicker">Platform Super Admin</span>
            <strong>HAISEN Multi-Store Control</strong>
            <span class="pr-slug">${escapeHtml(this.status.email || '')}</span>
          </div>
          <div class="pr-top-actions">
            <button type="button" class="pr-btn pr-btn--pri" id="pf-open-create">+ Register New Shop</button>
            <button type="button" class="pr-btn pr-btn--sec" data-portal-nav="/owner">Owner Portal</button>
            <button type="button" class="pr-btn pr-btn--sec" data-portal-nav="/">Flagship</button>
            <button type="button" class="pr-btn pr-btn--ghost" id="pf-signout">Sign Out</button>
          </div>
        </header>

        <main class="pr-main pr-main--wide">
          <div class="pr-kpi-grid">
            <article class="pr-kpi">
              <span>Registered Shops</span>
              <strong class="pr-num">${this.shops.length}</strong>
              <small>${activeShops} active storefronts</small>
            </article>
            <article class="pr-kpi">
              <span>Platform Orders</span>
              <strong class="pr-num">${totalOrders}</strong>
              <small>Across all tenants</small>
            </article>
            <article class="pr-kpi">
              <span>Gross Merchandise Value</span>
              <strong class="pr-num">${fmtMoney(totalRevenue)}</strong>
              <small>Confirmed store volume</small>
            </article>
          </div>

          <section class="pr-panel-box">
            <div class="pr-sec-head">
              <div>
                <h2>Independent Clothing Stores</h2>
                <p>Activate, suspend, inspect storefront routes, and issue private Shop Owner credentials.</p>
              </div>
            </div>

            <div class="pr-shop-list">
              ${this.shops
                .map((s) => {
                  const storeHref = s.isFlagship ? '/' : `/s/${s.slug}`;
                  return `
                  <article class="pr-shop-card">
                    <div class="pr-shop-head">
                      <div>
                        <div class="pr-shop-title-row">
                          <h3>${escapeHtml(s.name)}${s.arabicName ? ` · ${escapeHtml(s.arabicName)}` : ''}</h3>
                          <span class="pr-status pr-status--${s.status === 'active' ? 'active' : 'muted'}">${escapeHtml(s.status)}</span>
                          ${s.isFlagship ? '<span class="pr-status pr-status--active">Flagship</span>' : ''}
                        </div>
                        <p class="pr-sub">Route: <code>${escapeHtml(storeHref)}</code> · ${escapeHtml(s.location)}</p>
                        <p class="pr-sub">Owners: ${
                          s.owners.length
                            ? s.owners.map((o) => `<code>${escapeHtml(o.username)}</code>`).join(', ')
                            : 'None assigned'
                        }</p>
                      </div>
                      <div class="pr-shop-metrics">
                        <span class="pr-num">${s.productCount} products</span>
                        <span class="pr-num">${s.orderCount} orders · ${fmtMoney(s.totalRevenue)}</span>
                      </div>
                    </div>

                    <div class="pr-shop-actions">
                      <button type="button" class="pr-btn pr-btn--sec" data-portal-nav="${escapeHtml(storeHref)}">Open Storefront</button>
                      <button type="button" class="pr-btn pr-btn--sec" data-pf-owner-modal="${s.id}">Set Owner Login</button>
                      ${
                        s.status === 'active'
                          ? `<button type="button" class="pr-btn pr-btn--ghost" data-pf-shop-id="${s.id}" data-pf-set-status="suspended">Suspend Shop</button>`
                          : `<button type="button" class="pr-btn pr-btn--pri" data-pf-shop-id="${s.id}" data-pf-set-status="active">Activate Shop</button>`
                      }
                    </div>
                  </article>
                `;
                })
                .join('')}
            </div>
          </section>

          <section class="pr-panel-box">
            <h3>Platform Audit Trail</h3>
            <div class="pr-list">
              ${this.auditLogs
                .slice(0, 15)
                .map(
                  (l) => `
                <div class="pr-row">
                  <div>
                    <strong>${escapeHtml(l.action)}</strong>
                    <p class="pr-sub">${escapeHtml(l.actorId)} · ${escapeHtml(l.detailsJson)}</p>
                  </div>
                  <span class="pr-sub">${new Date(l.createdAt).toLocaleString()}</span>
                </div>
              `
                )
                .join('')}
            </div>
          </section>
        </main>

        ${
          this.showCreateShop
            ? `
          <div class="pr-modal-backdrop">
            <div class="pr-modal" role="dialog" aria-modal="true" aria-label="Register New Shop">
              <div class="pr-modal-head">
                <h3>Register Independent Shop</h3>
                <button type="button" class="pr-icon-close" id="pf-close-create" aria-label="Close">×</button>
              </div>
              <form id="pf-create-shop-form" class="pr-form">
                <div class="pr-grid-2">
                  <label class="pr-field">
                    <span>Shop Name *</span>
                    <input name="name" required placeholder="e.g. Karrada Sartorial">
                  </label>
                  <label class="pr-field">
                    <span>Arabic Name</span>
                    <input name="arabicName" placeholder="e.g. كرادة للأزياء">
                  </label>
                </div>
                <div class="pr-grid-2">
                  <label class="pr-field">
                    <span>URL Slug *</span>
                    <input name="slug" required placeholder="e.g. karrada-sartorial">
                  </label>
                  <label class="pr-field">
                    <span>Initial Status</span>
                    <select name="status">
                      <option value="active">Active (Live Immediately)</option>
                      <option value="pending">Pending Review</option>
                    </select>
                  </label>
                </div>
                <div class="pr-grid-3">
                  <label class="pr-field">
                    <span>Location</span>
                    <input name="location" placeholder="Baghdad / Erbil / Duhok">
                  </label>
                  <label class="pr-field">
                    <span>WhatsApp Number</span>
                    <input name="whatsappNumber" placeholder="9647700000000">
                  </label>
                  <label class="pr-field">
                    <span>Order Email</span>
                    <input name="orderEmail" type="email" placeholder="orders@shop.com">
                  </label>
                </div>
                <div class="pr-subbox">
                  <strong>Shop Owner Private Credentials</strong>
                  <div class="pr-grid-3">
                    <label class="pr-field">
                      <span>Owner Username *</span>
                      <input name="ownerUsername" required minlength="3" placeholder="e.g. karrada_owner">
                    </label>
                    <label class="pr-field">
                      <span>Owner Display Name</span>
                      <input name="ownerDisplayName" placeholder="Store Manager">
                    </label>
                    <label class="pr-field">
                      <span>Private Password (min 8) *</span>
                      <input name="ownerPassword" type="password" required minlength="8" placeholder="Private password">
                    </label>
                  </div>
                </div>
                <div class="pr-modal-foot">
                  <button type="submit" class="pr-btn pr-btn--pri">Create &amp; Provision Shop</button>
                </div>
              </form>
            </div>
          </div>
        `
            : ''
        }

        ${
          this.ownerModalShop
            ? `
          <div class="pr-modal-backdrop">
            <div class="pr-modal" role="dialog" aria-modal="true" aria-label="Provision Shop Owner">
              <div class="pr-modal-head">
                <h3>Set Owner Login — ${escapeHtml(this.ownerModalShop.name)}</h3>
                <button type="button" class="pr-icon-close" id="pf-close-owner" aria-label="Close">×</button>
              </div>
              <form id="pf-owner-form" class="pr-form">
                <label class="pr-field">
                  <span>Username (min 3 characters) *</span>
                  <input name="username" required minlength="3" value="${escapeHtml(this.ownerModalShop.owners[0]?.username || '')}">
                </label>
                <label class="pr-field">
                  <span>Display Name</span>
                  <input name="displayName" value="${escapeHtml(this.ownerModalShop.owners[0]?.displayName || this.ownerModalShop.name)}">
                </label>
                <label class="pr-field">
                  <span>New Private Password (min 8 characters) *</span>
                  <input name="password" type="password" required minlength="8" placeholder="Enter strong password">
                </label>
                <div class="pr-modal-foot">
                  <button type="submit" class="pr-btn pr-btn--pri">Save Owner Credentials</button>
                </div>
              </form>
            </div>
          </div>
        `
            : ''
        }
      </div>
    `;
  }
}
