import {
  formatPrice,
  getLang,
  getLocalizedShopStatus,
  getLocalizedStoreInfo,
  renderLanguageSwitcherHtml,
  subscribeLang,
  t,
  translateApiError
} from '../i18n/index.ts';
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
  kurdishName?: string;
  status: 'active' | 'suspended' | 'pending';
  currency?: string;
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

const fmtMoney = (n: number, currency = 'IQD') =>
  formatPrice(Number.isFinite(n) ? n : 0, getLang(), currency);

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
  private mounted = false;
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
    subscribeLang(() => {
      if (this.mounted) {
        this.render();
      }
    });
  }

  public async mount() {
    this.mounted = true;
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
    this.mounted = false;
    this.unsubscribeAuth?.();
    this.unsubscribeAuth = null;
    this.root.innerHTML = '';
  }

  private async refreshStatus() {
    this.loading = true;
    if (this.mounted) this.render();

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
      this.bannerError = err instanceof Error ? translateApiError(err.message) : t('portal.requestFailed', { status: 'Auth' });
    } finally {
      this.loading = false;
      if (this.mounted) this.render();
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
          this.bannerError = err instanceof Error ? translateApiError(err.message) : t('portal.requestFailed', { status: 'Auth' });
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
          this.bannerError = translateApiError(data.error);
          this.render();
          return;
        }
        this.onToast(t('platform.topbarSub'));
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
        const nextStatus = toggleStatusBtn.getAttribute('data-pf-set-status') || 'active';
        const res = await platformAuthFetch(`/api/platform/shops/${shopId}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: nextStatus })
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          this.onToast(translateApiError(data.error));
          return;
        }
        this.onToast(getLocalizedShopStatus(nextStatus));
        await this.refreshStatus();
      }
    });

    this.root.addEventListener('submit', async (e) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;

      if (form.id === 'pf-create-shop-form') {
        e.preventDefault();
        const fd = new FormData(form);
        const shopName = String(fd.get('name') || '');
        const res = await platformAuthFetch('/api/platform/shops', {
          method: 'POST',
          body: JSON.stringify({
            name: shopName,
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
          this.onToast(translateApiError(data.error));
          return;
        }
        this.showCreateShop = false;
        this.onToast(t('platform.shopCreated', { name: shopName }));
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
          this.onToast(translateApiError(data.error));
          return;
        }
        this.ownerModalShop = null;
        this.onToast(t('platform.ownerSaved'));
        await this.refreshStatus();
      }
    });
  }

  public render() {
    if (this.loading) {
      this.root.innerHTML = `<div class="pr-loading"><p>${escapeHtml(t('platform.loadingFirebase'))}</p></div>`;
      return;
    }

    if (!this.status?.signedIn) {
      this.root.innerHTML = `
        <div class="pr-auth-shell">
          <div class="pr-auth-card">
            <div class="pr-auth-lang-bar">
              ${renderLanguageSwitcherHtml('lang-switch--portal')}
            </div>
            <div class="pr-auth-top">
              <span class="pr-kicker">${escapeHtml(t('platform.authEyebrow'))}</span>
              <h1>${escapeHtml(t('platform.authTitle'))}</h1>
              <p>${escapeHtml(t('platform.authSubtitle'))}</p>
            </div>
            ${
              this.bannerError
                ? `<div class="pr-alert pr-alert--err" role="alert">${escapeHtml(this.bannerError)}</div>`
                : ''
            }
            <button type="button" id="pf-google-signin" class="pr-btn pr-btn--pri">${escapeHtml(t('platform.signInGoogle'))}</button>
            <div class="pr-auth-links">
              <button type="button" class="pr-link-btn" data-portal-nav="/">${escapeHtml(t('owner.backToShowroom'))}</button>
              <button type="button" class="pr-link-btn" data-portal-nav="/owner">${escapeHtml(t('nav.ownerPortal'))}</button>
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
            <div class="pr-auth-lang-bar">
              ${renderLanguageSwitcherHtml('lang-switch--portal')}
            </div>
            <div class="pr-auth-top">
              <span class="pr-kicker">${escapeHtml(t('platform.signedInAs', { email: this.status.email || '' }))}</span>
              <h1>${escapeHtml(t('platform.accessDeniedTitle', { email: this.status.email || '' }))}</h1>
              <p>${escapeHtml(t('platform.accessDeniedBody'))}</p>
            </div>
            ${
              this.bannerError
                ? `<div class="pr-alert pr-alert--err" role="alert">${escapeHtml(this.bannerError)}</div>`
                : ''
            }
            <div class="pr-stack">
              ${
                this.status.canBootstrap
                  ? `<button type="button" id="pf-bootstrap" class="pr-btn pr-btn--pri">${escapeHtml(t('platform.activate'))}</button>`
                  : ''
              }
              <button type="button" id="pf-signout" class="pr-btn pr-btn--sec">${escapeHtml(t('platform.tryAnother'))}</button>
              <button type="button" class="pr-link-btn" data-portal-nav="/">${escapeHtml(t('owner.backToShowroom'))}</button>
            </div>
          </div>
        </div>
      `;
      return;
    }

    const totalOrders = this.shops.reduce((s, sh) => s + sh.orderCount, 0);
    const totalRevenue = this.shops.reduce((s, sh) => s + sh.totalRevenue, 0);
    const activeShops = this.shops.filter((s) => s.status === 'active').length;
    const suspendedShops = this.shops.filter((s) => s.status === 'suspended').length;
    const totalProducts = this.shops.reduce((s, sh) => s + sh.productCount, 0);

    this.root.innerHTML = `
      <div class="pr-shell">
        <header class="pr-topbar">
          <div class="pr-brand-wrap">
            <span class="pr-kicker">${escapeHtml(t('platform.topbarSub'))}</span>
            <strong>${escapeHtml(t('platform.authTitle'))}</strong>
            <span class="pr-slug ltr-num">${escapeHtml(this.status.email || '')}</span>
          </div>
          <div class="pr-top-actions">
            ${renderLanguageSwitcherHtml('lang-switch--portal')}
            <button type="button" class="pr-btn pr-btn--pri" id="pf-open-create">${escapeHtml(t('platform.newShopBtn'))}</button>
            <button type="button" class="pr-btn pr-btn--sec" data-portal-nav="/owner">${escapeHtml(t('nav.ownerPortal'))}</button>
            <button type="button" class="pr-btn pr-btn--sec" data-portal-nav="/">${escapeHtml(t('common.backToStorefront'))}</button>
            <button type="button" class="pr-btn pr-btn--ghost" id="pf-signout">${escapeHtml(t('common.signOut'))}</button>
          </div>
        </header>

        <main class="pr-main pr-main--wide">
          <div class="pr-kpi-grid">
            <article class="pr-kpi">
              <span>${escapeHtml(t('platform.kpiTotalShops'))}</span>
              <strong class="pr-num">${this.shops.length}</strong>
              <small><span class="ltr-num">${activeShops}</span> ${escapeHtml(t('platform.kpiActiveShops'))} · <span class="ltr-num">${suspendedShops}</span> ${escapeHtml(t('platform.kpiSuspendedShops'))}</small>
            </article>
            <article class="pr-kpi">
              <span>${escapeHtml(t('platform.kpiProducts'))}</span>
              <strong class="pr-num">${totalProducts}</strong>
              <small>${escapeHtml(t('platform.kpiOrders'))}: <span class="ltr-num">${totalOrders}</span></small>
            </article>
            <article class="pr-kpi">
              <span>${escapeHtml(t('platform.kpiGmv'))}</span>
              <strong class="pr-num">${fmtMoney(totalRevenue)}</strong>
              <small>${escapeHtml(t('platform.kpiOrders'))}: <span class="ltr-num">${totalOrders}</span></small>
            </article>
          </div>

          <section class="pr-panel-box">
            <div class="pr-sec-head">
              <div>
                <h2>${escapeHtml(t('platform.directoryTitle'))}</h2>
                <p>${escapeHtml(t('platform.directorySub'))}</p>
              </div>
            </div>

            <div class="pr-shop-list">
              ${
                this.shops.length === 0
                  ? `<p class="pr-muted">${escapeHtml(t('platform.noShopsYet'))}</p>`
                  : this.shops
                      .map((s) => {
                        const storeHref = s.isFlagship ? '/' : `/s/${s.slug}`;
                        const locInfo = getLocalizedStoreInfo(s);
                        return `
                  <article class="pr-shop-card">
                    <div class="pr-shop-head">
                      <div>
                        <div class="pr-shop-title-row">
                          <h3>${escapeHtml(locInfo.displayTitle)}</h3>
                          <span class="pr-status pr-status--${s.status === 'active' ? 'active' : 'muted'}">${escapeHtml(getLocalizedShopStatus(s.status))}</span>
                          ${s.isFlagship ? `<span class="pr-status pr-status--active">${escapeHtml(t('store.flagshipBadge'))}</span>` : ''}
                        </div>
                        <p class="pr-sub"><code class="ltr-num">${escapeHtml(storeHref)}</code> · ${escapeHtml(locInfo.location)}</p>
                        <p class="pr-sub">${escapeHtml(t('platform.ownerLogins'))}: ${
                          s.owners.length
                            ? s.owners.map((o) => `<code class="ltr-num">${escapeHtml(o.username)}</code>`).join(', ')
                            : escapeHtml(t('platform.ownersNone'))
                        }</p>
                      </div>
                      <div class="pr-shop-metrics">
                        <span>${escapeHtml(t('platform.shopMeta', { slug: s.slug, products: s.productCount, orders: s.orderCount, accounts: s.owners.length }))}</span>
                        <span class="pr-num">${fmtMoney(s.totalRevenue, s.currency || 'IQD')}</span>
                      </div>
                    </div>

                    <div class="pr-shop-actions">
                      <button type="button" class="pr-btn pr-btn--sec" data-portal-nav="${escapeHtml(storeHref)}">${escapeHtml(t('platform.openStore'))}</button>
                      <button type="button" class="pr-btn pr-btn--sec" data-pf-owner-modal="${s.id}">${escapeHtml(t('platform.ownerLogins'))}</button>
                      ${
                        s.status === 'active'
                          ? `<button type="button" class="pr-btn pr-btn--ghost" data-pf-shop-id="${s.id}" data-pf-set-status="suspended">${escapeHtml(t('platform.suspend'))}</button>`
                          : `<button type="button" class="pr-btn pr-btn--pri" data-pf-shop-id="${s.id}" data-pf-set-status="active">${escapeHtml(t('platform.activate'))}</button>`
                      }
                    </div>
                  </article>
                `;
                      })
                      .join('')
              }
            </div>
          </section>

          <section class="pr-panel-box">
            <h3>${escapeHtml(t('platform.auditTitle'))}</h3>
            <div class="pr-list">
              ${
                this.auditLogs.length === 0
                  ? `<p class="pr-muted">${escapeHtml(t('platform.noAudit'))}</p>`
                  : this.auditLogs
                      .slice(0, 15)
                      .map(
                        (l) => `
                <div class="pr-row">
                  <div>
                    <strong class="ltr-num">${escapeHtml(l.action)}</strong>
                    <p class="pr-sub ltr-num">${escapeHtml(l.actorId)} · ${escapeHtml(l.detailsJson)}</p>
                  </div>
                  <span class="pr-sub ltr-num">${new Date(l.createdAt).toLocaleString()}</span>
                </div>
              `
                      )
                      .join('')
              }
            </div>
          </section>
        </main>

        ${
          this.showCreateShop
            ? `
          <div class="pr-modal-backdrop">
            <div class="pr-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('platform.createShopTitle'))}">
              <div class="pr-modal-head">
                <h3>${escapeHtml(t('platform.createShopTitle'))}</h3>
                <button type="button" class="pr-icon-close" id="pf-close-create" aria-label="${escapeHtml(t('common.close'))}">×</button>
              </div>
              <p class="pr-sub">${escapeHtml(t('platform.createShopSub'))}</p>
              <form id="pf-create-shop-form" class="pr-form">
                <div class="pr-grid-2">
                  <label class="pr-field">
                    <span>${escapeHtml(t('platform.shopName'))}</span>
                    <input name="name" required placeholder="e.g. Karrada Sartorial" dir="ltr">
                  </label>
                  <label class="pr-field">
                    <span>${escapeHtml(t('platform.shopArabicName'))}</span>
                    <input name="arabicName" placeholder="كرادة للأزياء" dir="rtl">
                  </label>
                </div>
                <div class="pr-grid-2">
                  <label class="pr-field">
                    <span>${escapeHtml(t('platform.shopSlug'))}</span>
                    <input name="slug" required placeholder="karrada-sartorial" dir="ltr">
                  </label>
                  <label class="pr-field">
                    <span>${escapeHtml(t('owner.thStatus'))}</span>
                    <select name="status">
                      <option value="active">${escapeHtml(t('portal.statusActive'))}</option>
                      <option value="pending">${escapeHtml(t('portal.statusPending'))}</option>
                    </select>
                  </label>
                </div>
                <div class="pr-grid-3">
                  <label class="pr-field">
                    <span>${escapeHtml(t('platform.shopCity'))}</span>
                    <input name="location" placeholder="Baghdad / Erbil / Duhok">
                  </label>
                  <label class="pr-field">
                    <span>${escapeHtml(t('platform.shopWhatsapp'))}</span>
                    <input name="whatsappNumber" placeholder="9647700000000" dir="ltr">
                  </label>
                  <label class="pr-field">
                    <span>${escapeHtml(t('owner.orderEmail'))}</span>
                    <input name="orderEmail" type="email" placeholder="orders@shop.com" dir="ltr">
                  </label>
                </div>
                <div class="pr-subbox">
                  <strong>${escapeHtml(t('platform.addOwnerHeading'))}</strong>
                  <div class="pr-grid-3">
                    <label class="pr-field">
                      <span>${escapeHtml(t('platform.shopOwnerUser'))}</span>
                      <input name="ownerUsername" required minlength="3" placeholder="karrada_owner" dir="ltr">
                    </label>
                    <label class="pr-field">
                      <span>${escapeHtml(t('platform.newOwnerDisplay'))}</span>
                      <input name="ownerDisplayName" placeholder="Store Manager">
                    </label>
                    <label class="pr-field">
                      <span>${escapeHtml(t('platform.shopOwnerPass'))}</span>
                      <input name="ownerPassword" type="password" required minlength="8" placeholder="••••••••" dir="ltr">
                    </label>
                  </div>
                </div>
                <div class="pr-modal-foot">
                  <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('platform.createShopBtn'))}</button>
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
            <div class="pr-modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(t('platform.ownersTitle', { name: this.ownerModalShop.name }))}">
              <div class="pr-modal-head">
                <h3>${escapeHtml(t('platform.ownersTitle', { name: getLocalizedStoreInfo(this.ownerModalShop).displayTitle }))}</h3>
                <button type="button" class="pr-icon-close" id="pf-close-owner" aria-label="${escapeHtml(t('common.close'))}">×</button>
              </div>
              <p class="pr-sub">${escapeHtml(t('platform.ownersSub', { slug: this.ownerModalShop.slug }))}</p>
              <form id="pf-owner-form" class="pr-form">
                <label class="pr-field">
                  <span>${escapeHtml(t('platform.newOwnerUser'))}</span>
                  <input name="username" required minlength="3" value="${escapeHtml(this.ownerModalShop.owners[0]?.username || '')}" dir="ltr">
                </label>
                <label class="pr-field">
                  <span>${escapeHtml(t('platform.newOwnerDisplay'))}</span>
                  <input name="displayName" value="${escapeHtml(this.ownerModalShop.owners[0]?.displayName || this.ownerModalShop.name)}">
                </label>
                <label class="pr-field">
                  <span>${escapeHtml(t('platform.newOwnerPass'))}</span>
                  <input name="password" type="password" required minlength="8" placeholder="••••••••" dir="ltr">
                </label>
                <div class="pr-modal-foot">
                  <button type="submit" class="pr-btn pr-btn--pri">${escapeHtml(t('platform.saveOwnerBtn'))}</button>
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
