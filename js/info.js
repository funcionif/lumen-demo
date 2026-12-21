// ==========================================
// INFO.JS - CENTRO DE AYUDA, LEGAL Y NOTAS DE VERSIÓN (v2.3.0)
// Módulo independiente para mantener app.js ligero y limpio.
// ==========================================
const APP_VERSION = '2.3.1';

const getLumenLegalPlatform = () => {
    const capPlatform = window.Capacitor?.getPlatform?.();
    if (capPlatform === 'ios') return 'ios';
    if (capPlatform === 'android') return 'android';

    const ua = navigator.userAgent || '';
    const isIpadDesktopUA = navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
    if (/iPhone|iPad|iPod/i.test(ua) || isIpadDesktopUA) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    return 'web';
};

function openUniversalInfoModal(sectionKey) {
    const _plat = getLumenLegalPlatform();
    const _legalCtx = _plat === 'ios'
        ? {
            osName: 'iOS',
            deviceName: 'iPhone o iPad',
            storeName: 'Apple App Store',
            billingName: 'Apple (App Store)',
            storeTermsLabel: 'Acuerdo de Licencia de Usuario Final Estándar (EULA) de Apple y los Términos de los Servicios de Contenido Multimedia de Apple',
            storePrivacyLabel: 'Política de Privacidad de Apple',
            biometricLabel: 'Face ID, Touch ID o código del dispositivo a través de las API nativas de seguridad de iOS',
            packageExt: 'paquetes de instalación (.ipa)',
            uninstallPath: 'manteniendo pulsado el ícono de Lumen en tu dispositivo iOS o eliminando los datos del sitio web en Ajustes › Safari'
        }
        : (_plat === 'android'
            ? {
                osName: 'Android',
                deviceName: 'dispositivo Android',
                storeName: 'Google Play Store',
                billingName: 'Google Play Billing',
                storeTermsLabel: 'Términos de Servicio de Google Play',
                storePrivacyLabel: 'Política de Privacidad de Google',
                biometricLabel: 'huella dactilar, reconocimiento facial o PIN a través de las API nativas de seguridad de Android',
                packageExt: 'archivos de instalación (.apk / .aab)',
                uninstallPath: 'desinstalando Lumen en tu dispositivo Android o seleccionando "Borrar almacenamiento / Borrar datos" en los ajustes del sistema'
            }
            : {
                osName: 'Web / App instalada',
                deviceName: 'dispositivo o navegador',
                storeName: 'la tienda oficial correspondiente o tu app instalada',
                billingName: 'la plataforma de distribución oficial aplicable',
                storeTermsLabel: 'términos aplicables de la plataforma de distribución correspondiente',
                storePrivacyLabel: 'políticas de privacidad del navegador o plataforma utilizada',
                biometricLabel: 'autenticación biométrica local (WebAuthn / Passkeys) gestionada de forma aislada por tu sistema operativo',
                packageExt: 'paquetes o copias no autorizadas de la aplicación',
                uninstallPath: 'borrando los datos del sitio en los ajustes de tu navegador o desinstalando la app instalada'
            });
    let uModal = document.getElementById('universal-info-modal');

    // 1. Auto-generar el modal si no existe en el HTML
    if (!uModal) {
        uModal = document.createElement('div');
        uModal.id = 'universal-info-modal';
        uModal.className = 'modal hidden';
        uModal.setAttribute('role', 'dialog');
        uModal.setAttribute('aria-modal', 'true');
        document.body.appendChild(uModal);
    }

    // Garantizar estructura editorial unificada con botón volver (<) y cierre (✕)
    uModal.style.zIndex = '2500';
    if (!document.getElementById('universal-info-title') || !document.getElementById('universal-info-body') || !uModal.querySelector('.sim-sheet-head')) {
        uModal.innerHTML = `
            <div class="modal-content sim-modal-shell">
                <div class="sim-sheet-head">
                    <button type="button" id="universal-info-back-btn" class="sim-back-btn" aria-label="Volver" title="Volver">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                    </button>
                    <div class="sim-sheet-head-copy">
                        <h3 id="universal-info-title">Información</h3>
                    </div>
                    <button type="button" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                </div>
                <div id="universal-info-body" class="sim-sheet-body"></div>
            </div>
        `;
        uModal.querySelector('#universal-info-back-btn')?.addEventListener('click', (ev) => {
            ev.stopPropagation();
            uModal.classList.add('hidden');
            const authOverlay = document.getElementById('auth-overlay');
            const isAuthVisible = authOverlay && !authOverlay.classList.contains('hidden');
            if (!isAuthVisible && typeof openSideDrawer === 'function' && uModal.dataset.returnDrawer === '1') {
                openSideDrawer();
            }
        });
    }
    const openedFromDrawer = !!(document.getElementById('side-drawer') && !document.getElementById('side-drawer').classList.contains('closed'))
        || ['faq', 'terms', 'privacy', 'storage', 'bug'].includes(sectionKey);
    uModal.dataset.returnDrawer = openedFromDrawer ? '1' : '0';

    if (!uModal.dataset.infoEventsBound) {
        uModal.dataset.infoEventsBound = '1';
        let backdropPressed = false;
        uModal.addEventListener('pointerdown', (e) => {
            backdropPressed = (e.target === uModal);
        });
        uModal.addEventListener('click', (e) => {
            if (e.target === uModal) {
                e.stopPropagation();
                if (backdropPressed) uModal.classList.add('hidden');
                backdropPressed = false;
            }
        });
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape' || uModal.classList.contains('hidden')) return;
            const copyFallback = document.getElementById('bento-copy-fallback-modal');
            if (copyFallback && !copyFallback.classList.contains('hidden')) {
                e.stopImmediatePropagation();
                copyFallback.remove();
                return;
            }
            const authOverlay = document.getElementById('auth-overlay');
            if ((authOverlay && !authOverlay.classList.contains('hidden')) || typeof window.attemptCloseModals !== 'function') {
                e.stopImmediatePropagation();
                uModal.classList.add('hidden');
            }
        });
    }

    const titleEl = document.getElementById('universal-info-title');
    const bodyEl = document.getElementById('universal-info-body');
    if (!titleEl || !bodyEl) return;

    // Calculo exacto del peso real en disco (incluye boveda cifrada lumen_vault_v1 cuando el PIN esta activo)
    let totalBytes = 0;
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        const val = localStorage.getItem(key) || '';
        totalBytes += (String(val).length + key.length) * 2;
    }
    const isVaultEncrypted = Boolean(localStorage.getItem('lumen_vault_v1'));
    const isVaultCurrentlyLocked = Boolean(window.LumenSecurity?.isVaultLocked?.());
    const storageKBNum = totalBytes / 1024;
    const storageKB = storageKBNum.toFixed(2);
    const storagePctNum = Math.min(100, (storageKBNum / 5120) * 100);
    const storagePct = storagePctNum.toFixed(1);
    const activeTxCount = (!isVaultCurrentlyLocked && typeof financeData !== 'undefined' && Array.isArray(financeData.transactions))
        ? financeData.transactions.filter(t => !t.isDeleted).length
        : 0;
    const txCountLabel = isVaultCurrentlyLocked ? 'Protegidos (Bóveda bloqueada)' : `${activeTxCount} activos`;
    const storageColor = storagePctNum > 80 ? 'var(--sem-danger)' : (storagePctNum > 50 ? 'var(--sem-alert)' : 'var(--sem-income)');

    const rawDiagText = typeof window.buildSanitizedTechDiag === 'function'
        ? window.buildSanitizedTechDiag()
        : `Lumen v${APP_VERSION} | Plataforma: ${_legalCtx.osName} | Bóveda: ${isVaultEncrypted ? 'AES-256-GCM' : 'Sin PIN'} | Movimientos: ${isVaultCurrentlyLocked ? 'Bloqueados' : activeTxCount} | Pantalla: ${window.innerWidth}x${window.innerHeight}`;
    const diagText = typeof window.escapeHtml === 'function' ? window.escapeHtml(rawDiagText) : rawDiagText;

    const hasIdbEngine = Boolean(window.LumenDB && typeof window.LumenDB.getStorageReport === 'function');
    const initKbNum = Math.max(0, parseFloat(String(storageKB || '0').replace(',', '.')) || 0);
    const initUsedFriendly = initKbNum >= 1024
        ? `${(initKbNum / 1024).toFixed(2).replace('.', ',')} MB`
        : `${(initKbNum / 1024).toFixed(2).replace('.', ',')} MB (${Math.round(initKbNum)} KB)`;

    const contentMap = {
        storage: {
            title: 'Estado de Memoria',
            html: `
                <div class="glass-sub-box" style="font-size:0.7812rem; line-height:1.6;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <strong>Espacio usado</strong>
                        <span id="lumen-storage-pct-val" style="color:${hasIdbEngine ? 'var(--sem-income)' : storageColor}; font-weight:800;">${hasIdbEngine ? '< 0,1%' : `${storagePct}%`}</span>
                    </div>
                    <div class="pace-bar-track" style="height:8px; margin-bottom:14px; background:var(--hover-bg); border-radius:8px; overflow:hidden;">
                        <div id="lumen-storage-bar-fill" class="pace-bar-fill" style="width:${hasIdbEngine ? '1.5' : storagePct}%; min-width:6px; background-color:${hasIdbEngine ? 'var(--sem-income)' : storageColor}; height:100%; border-radius:8px; transition:width 0.45s ease;"></div>
                    </div>
                    <div style="display:flex; justify-content:space-between; margin-bottom:6px; color:var(--text-muted);">
                        <span>Usado por tus datos:</span>
                        <strong id="lumen-storage-used-val" data-raw-kb="${initKbNum}" style="color:var(--text-main);">${initUsedFriendly}</strong>
                    </div>
                    <div style="display:flex; justify-content:space-between; margin-bottom:12px; color:var(--text-muted);">
                        <span>Capacidad en este dispositivo:</span>
                        <strong id="lumen-storage-quota-val" style="color:var(--positive);">${hasIdbEngine ? 'Consultando...' : '~5 MB'}</strong>
                    </div>

                    <div class="drawer-divider" style="margin:12px 0;"></div>

                    <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
                        <span style="color:var(--text-muted);">Movimientos registrados:</span>
                        <strong style="color:var(--text-main);">${txCountLabel}</strong>
                    </div>
                    <div style="display:flex; justify-content:space-between; margin-bottom:4px; color:var(--text-muted);">
                        <span>Protección con PIN:</span>
                        <strong style="color:${isVaultEncrypted ? 'var(--positive)' : 'var(--text-main)'};">${isVaultEncrypted ? 'Activa' : 'Sin PIN activo'}</strong>
                    </div>

                    <p style="margin-top:14px; font-size:0.6875rem; color:var(--text-muted); background:var(--surface-subtle); padding:10px 12px; border-radius:11px; border:1px solid var(--border-color); line-height:1.45;">
                        <b>Tus datos viven en tu teléfono:</b> La capacidad total depende del espacio libre de tu dispositivo. Recuerda guardar una copia periódica en <b>Mi Perfil › Respaldo</b> por si algún día cambias de teléfono.
                    </p>
                </div>
            `
        },
        bug: {
            title: 'Reportar un Problema',
            html: `
                <div class="glass-sub-box" style="font-size:0.7812rem; line-height:1.5;">
                    <p style="margin-bottom:10px; color:var(--text-muted);">
                        Si encontraste un error visual o de cálculo, copia el diagnóstico técnico de tu dispositivo (no incluye datos personales ni saldos) y envíalo junto con tu reporte.
                    </p>
                    <div id="bug-diag-text-box" style="background:var(--card-bg); border:1px solid var(--border-color); border-radius:10px; padding:10px; font-size:0.6875rem; color:var(--text-muted); word-break:break-word; margin-bottom:12px;">${diagText}</div>
                    <button type="button" id="btn-copy-bug-diag" class="btn btn-primary" style="width:100%; padding:12px; border-radius:12px; font-weight:700;">
                        Copiar diagnóstico técnico
                    </button>
                </div>
            `
        },
        faq: {
            title: 'Guía Rápida y FAQ',
            html: `
                <div class="glass-sub-box" style="font-size:0.75rem; line-height:1.58; margin-bottom:0;">
                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('shield', 16) : ''} 1. Privacidad Local-First, Bóveda AES-256 y Modos de Uso
                    </h4>
                    <p style="margin-bottom:8px;"><b>100% Local-First y Offline:</b> Tus cuentas, movimientos, comprobantes, nómina y presupuestos viven exclusivamente en tu dispositivo (<code>localStorage</code> e <code>IndexedDB</code>). Función IF no opera servidores que almacenen ni lean tu contabilidad; el cortafuegos solo consulta tasas de cambio públicas cuando tú lo pides.</p>
                    <p style="margin-bottom:8px;"><b>Modos de Uso (Esencial, Intermedio y Experto):</b> En el pie del menú lateral o en <i>Mi Perfil</i> puedes adaptar la complejidad visual sin borrar datos ni alterar saldos. <b>Esencial</b> simplifica el control diario, <b>Intermedio</b> suma comercios, recurrentes, escalas de presupuesto y grupos bancarios, y <b>Experto</b> habilita nómina, 4x1000, DIAN, cuentas remuneradas, divisas nativas y paquetes compartidos.</p>
                    <p style="margin-bottom:8px;"><b>Bóveda Cifrada Real (AES-256-GCM + PBKDF2):</b> En <i>Mi Perfil › Seguridad y PIN</i> activa PIN numérico, <b>Clave Maestra alfanumérica</b> y <b>Biometría</b>. Cifra en disco tus registros, archivo histórico y <b>fotos de comprobantes</b> con 210.000 iteraciones, protege contra capturas en Android (<code>FLAG_SECURE</code>) y bloquea tras 30 segundos en segundo plano.</p>
                    <p style="margin-bottom:14px;"><b>Modo Privacidad Global y Personalización Armónica:</b> Toca el ojo en la barra superior (o la tecla <code>P</code> en PC) para ocultar cifras con <code>****</code>. En <i>Personalización Visual</i> elige temas Claro, Oscuro o AMOLED y asigna colores mate con contraste WCAG AA e <b>íconos vectoriales SVG</b> a tus cuentas, tarjetas, categorías y bolsillos.</p>

                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('laptop', 16) : ''} 2. Lumen en PC (Android + app instalada en iPhone) y Bento Desktop
                    </h4>
                    <p style="margin-bottom:8px;"><b>Sincronización Local Cero-Disco (X25519 + ChaCha20-Poly1305):</b> En <b>Android</b> levanta un servidor local directo por Wi-Fi o Hotspot del teléfono (escaneas 1 QR + código de 6 dígitos, incluso sin internet). En <b>iPhone / iPad (app instalada)</b> abre un canal directo <b>WebRTC P2P sin servidor</b> escaneando QR entre pantallas o vía AirDrop / Portapapeles Universal. El navegador del computador trabaja 100% en memoria RAM y purga todo al desconectar o bloquear tu celular.</p>
                    <p style="margin-bottom:14px;"><b>Escritorio Bento Desktop (≥ 1024 px), Atajos y Drag &amp; Drop:</b> En pantallas grandes se activa la barra lateral fija, la grilla ejecutiva Bento en 2 y 3 columnas, los atajos de teclado (<code>N</code> nuevo movimiento, <code>/</code> buscar, <code>P</code> privacidad, <code>Esc</code> cerrar), arrastrar y soltar archivos <code>.csv</code> o fotos de facturas, e impresión de <b>Reporte PDF Ejecutivo A4</b>.</p>

                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('receipt', 16) : ''} 3. Captura Rápida, OCR Offline, Comprobantes y Splits
                    </h4>
                    <p style="margin-bottom:8px;"><b>Entrada Rápida, Comercio y Autocompletar Controlable:</b> Separa la descripción del <b>Comercio o lugar</b> (ej. supermercado, restaurante, transporte) con memoria predictiva. En <i>Perfil › Cuentas y Presupuesto</i> puedes activar/limpiar el Autocompletar, abrir <b>+</b> directo en el monto y elegir la pestaña inicial del botón <code>+</code>.</p>
                    <p style="margin-bottom:8px;"><b>Comprobantes Cifrados y Escaneo OCR Offline:</b> En la bandeja de herramientas de <b>+</b> toca <b>Recibo</b> para tomar o adjuntar foto comprimida y cifrada en tu bóveda. En Android, pulsa <b>Leer datos</b> para extraer automáticamente total, comercio y fecha 100% sin conexión a internet.</p>
                    <p style="margin-bottom:8px;"><b>Splits Re-editables, Gasto Compartido y #Etiquetas:</b> Divide un movimiento entre varias categorías o cuentas (<b>Split</b>) con opción de <b>Editar grupo</b> completo después de guardado, combínalo con cobros a terceros (<code>CxC_</code>) y usa <code>#etiquetas</code> tanto en movimientos y programados como en Recurrentes y Plantillas desde el <b>Gestor de Etiquetas</b> (renombrar o fusionar).</p>
                    <p style="margin-bottom:14px;"><b>Multimoneda Congelada, Ingreso Diferible, SMS y Reembolsos:</b> Registra en otra divisa conservando su <b>tasa histórica editable</b> (<code>exchangeRateApplied</code>), difiere ingresos de fin de mes al <b>presupuesto del próximo ciclo</b> (sin alterar saldo bancario ni año fiscal DIAN), pega SMS bancarios offline, redondea vueltos a bolsillos y marca reembolsos/cashback sin inflar ingresos.</p>

                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('bank', 16) : ''} 4. Cuentas Pro, Remuneradas (% E.A.), Divisas y Grupos Bancarios
                    </h4>
                    <p style="margin-bottom:8px;"><b>Agrupar por Banco (con Bolsillos y CDTs Anidados):</b> Asigna la entidad bancaria de tus cuentas para agrupar bajo un mismo banco tus cuentas, billeteras, <b>Bolsillos</b> y <b>CDTs/CDATs</b>, activando automáticamente la exención legal de <b>4x1000 en transferencias del mismo banco</b> y monogramas vectoriales de marca.</p>
                    <p style="margin-bottom:8px;"><b>Cuentas Remuneradas (% E.A.) y Divisas Nativas (USD / EUR):</b> Proyecta rendimientos netos con capitalización diaria, mensual o anual y retefuente editable (abonables en 1 toque y excluidas de capital ocioso). También puedes crear cuentas con saldo nativo en <b>USD o EUR</b> (con equivalente automático en COP) y definir una moneda secundaria de referencia.</p>
                    <p style="margin-bottom:14px;"><b>Arqueo Verificado, Cuentas Archivadas y Reglas de Flujo:</b> Registra el sello de fecha y hora con <b>✓ Cuadra hoy</b>, archiva cuentas o tarjetas cerradas sin perder historial, excluye cuentas específicas de las gráficas de flujo y, en cuentas aisladas de ahorro/inversión, contabiliza opcionalmente los traslados como gasto y sus retornos como ingreso.</p>

                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('card', 16) : ''} 5. Tarjetas de Crédito, Convenios, Préstamos y Deudas
                    </h4>
                    <p style="margin-bottom:8px;"><b>Vista Dual de Tarjetas, Sobrecupo y Vencimiento MM/AA:</b> Alterna la lectura de tus gastos con tarjeta entre <b>TC: Consumo</b> (fecha de compra) y <b>TC: Caja</b> (cuando pagas el extracto). Recibe alertas preventivas de sobrecupo, vencimiento del plástico (<code>MM/AA</code>) con aviso de suscripciones vinculadas y recordatorios personalizables.</p>
                    <p style="margin-bottom:14px;"><b>Convenios de Manejo, BNPL y Salida de Deudas:</b> Configura exoneraciones de cuota de manejo por convenio fijo, saldo mínimo o ingresos mensuales; controla préstamos, cupos rotativos (financiación a plazos) y créditos educativos; simula <b>Reducir plazo vs. Reducir cuota</b> y proyecta estrategias <b>Avalancha / Bola de Nieve</b> o <b>Compra de Cartera</b>.</p>

                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('piggy', 16) : ''} 6. Presupuesto Integral, 5 Vistas de Movimientos, Ahorro y Activos
                    </h4>
                    <p style="margin-bottom:8px;"><b>Presupuesto por %, 4 Escalas y Meta de Ahorro del Mes:</b> Fija topes en pesos o como <b>% automático de tus ingresos</b>, consulta tu presupuesto en escala <i>Mensual · Diaria · Semanal · Anual</i>, recibe alertas al llegar al umbral (ej. 80% y 100%), usa <i>Rollover</i> o <i>Cubrir sobregiro</i> y sigue tu <b>Meta de Ahorro del Mes</b>. Además, puedes promover subcategorías a categorías principales (y viceversa) migrando historial o archivarlas temporalmente.</p>
                    <p style="margin-bottom:14px;"><b>5 Vistas en Movimientos, Modo Viaje, CDTs y Activos Fijos:</b> Consulta tu historial en <i>Diario · Calendario · Semanal · Mensual · Total</i> con botón opcional de <b>Arrastre</b> de meses previos y conciliación <i>Tap-to-Clear</i>. Aísla vacaciones grupales y multidestino con <b>Modo Viaje</b>, controla <b>Bolsillos</b> y <b>CDTs/CDATs</b>, y agenda obligaciones anuales de tus bienes (SOAT, Predial, Impuesto Vehicular).</p>

                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('briefcase', 16) : ''} 7. Nómina, 4x1000 (GMF) y Tributación Colombia (DIAN)
                    </h4>
                    <p style="margin-bottom:8px;"><b>Nómina Integral y Retefuente Art. 383 E.T.:</b> Depura salud, pensión, FSP, anticipos, libranzas y pagos no salariales (tope 40% Ley 1393), calcula prima, cesantías y vacaciones, aplica Procedimiento 1 o 2 y compara años fiscales (UVT/SMMLV).</p>
                    <p style="margin-bottom:14px;"><b>4x1000 Exacto y Radar DIAN:</b> Controla topes exentos de 350 UVT y 65 UVT (incluyendo cálculo inverso para retirar el saldo exacto), monitorea topes de declaración de renta (1.400 y 4.500 UVT) y genera el <b>Paquete para el Contador</b> (<code>.lumen-csv</code>). <i>Nota: Cálculos informativos basados en tus registros; no sustituyen extractos ni exógena oficial.</i></p>

                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('database', 16) : ''} 8. Copiloto Lumi (64 Habilidades), Excel, Respaldos y Cierre Anual
                    </h4>
                    <p style="margin-bottom:8px;"><b>Copiloto Lumi y Salud Financiera:</b> 64 habilidades 100% offline para auditar gastos por comercio, cuentas remuneradas, meta de ahorro, anomalías de 90 días, <i>Libre Seguro Hoy</i> y simulaciones, junto al puntaje de Salud Financiera (0–100) y 7 gráficas SVG.</p>
                    <p style="margin-bottom:0;"><b>Respaldos Íntegros, Excel Cifrado Opcional y .lumen-pack:</b> Tus copias <code>.lumen</code> incluyen <b>manifiesto de integridad</b> y restauración selectiva de comprobantes. En <i>Copia de Seguridad</i> exporta movimientos a Excel (<code>;</code> Latam o <code>,</code> Estándar) en <code>.csv</code> libre o protegido con contraseña (<code>.lumen-csv</code>), comparte recortes familiares o de viaje con <code>.lumen-pack</code> sin duplicados, y archiva años cerrados cifrados en <code>IndexedDB</code>.</p>
                </div>
            `
        },
        terms: {
            title: 'Términos y Condiciones de Uso',
            html: `
                <div class="glass-sub-box" style="font-size:0.75rem; line-height:1.58; margin-bottom:0;">
                    <p style="font-size:0.6875rem; color:var(--text-muted); margin:0 0 12px 0;">
                        <b>Última actualización:</b> 20 de diciembre de 2026 • <b>Versión aplicable:</b> v${APP_VERSION}<br>
                        <b>Titular y desarrollador:</b> Función IF<br>
                        <b>Jurisdicción:</b> República de Colombia • <b>Soporte oficial:</b> <a href="mailto:soporte@funcionif.co" style="color:var(--accent); font-weight:700;">soporte@funcionif.co</a>
                    </p>

                    <p style="margin-bottom:10px;">Por favor, lee detenidamente estos Términos y Condiciones antes de descargar, instalar o utilizar <b>Lumen</b>. Al adquirir, instalar o usar la aplicación en dispositivos Android (Google Play Store), dispositivos iOS (Apple App Store) o mediante la app instalada (sesión activa en <b>${_legalCtx.osName}</b>), aceptas quedar vinculado por las disposiciones aquí establecidas.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">1. Objeto y licencia de uso</h4>
                    <p style="margin-bottom:6px;">Lumen es una aplicación de software diseñada para el registro, organización y simulación de finanzas personales. Mediante su adquisición o acceso autorizado a través de los canales oficiales, <b>Función IF</b> te otorga una licencia personal, mundial, no exclusiva, intransferible y revocable para instalar y ejecutar la aplicación en los dispositivos compatibles asociados a tu cuenta personal, sujeta adicionalmente a los términos de la plataforma correspondiente:</p>
                    <ul style="margin:0 0 8px 18px; padding:0;">
                        <li style="margin-bottom:4px;"><b>En Android:</b> Sujeta a los <a href="https://play.google.com/intl/es_co/about/play-terms/" target="_blank" rel="noopener noreferrer" style="color:var(--accent); font-weight:600;">Términos de Servicio de Google Play</a>.</li>
                        <li style="margin-bottom:0;"><b>En iOS (iPhone y iPad):</b> Sujeta al <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener noreferrer" style="color:var(--accent); font-weight:600;">Acuerdo de Licencia de Usuario Final Estándar (EULA) de Apple</a> y a los Términos de los Servicios de Contenido Multimedia de Apple.</li>
                    </ul>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">2. Alcance de la licencia y actualizaciones</h4>
                    <ul style="margin:0 0 8px 18px; padding:0;">
                        <li style="margin-bottom:4px;">Cuando la aplicación sea adquirida o descargada a través de las tiendas oficiales (Google Play Store o Apple App Store), dicha licencia otorga acceso a las funcionalidades incluidas en esta edición conforme a las condiciones publicadas en la ficha oficial de la tienda, sin cargos ocultos.</li>
                        <li style="margin-bottom:4px;">Esta licencia incluye las actualizaciones de mantenimiento, corrección de errores y mejoras evolutivas que el desarrollador publique para esta línea de producto de Lumen.</li>
                        <li style="margin-bottom:0;">El desarrollador se reserva el derecho de publicar en el futuro aplicaciones independientes, ediciones o servicios complementarios distintos bajo sus propios términos.</li>
                    </ul>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">3. Naturaleza de la herramienta y exención de asesoría financiera, laboral y tributaria</h4>
                    <p style="margin-bottom:8px;"><b>Lumen es exclusivamente una herramienta tecnológica de apoyo organizativo y cálculo matemático.</b> Función IF no es una entidad bancaria, establecimiento de crédito, cooperativa financiera, sociedad fiduciaria ni firma de asesoría financiera, laboral, contable, jurídica, tributaria o de inversión.</p>
                    <div style="background:var(--bg-body); border-left:3px solid var(--accent); padding:9px 11px; border-radius:8px; margin-bottom:8px;">
                        <b>AVISO IMPORTANTE:</b> Toda la información, simulaciones, métricas, reportes y exportaciones generadas en Lumen (incluyendo el <i>Paquete para el Contador</i>, el simulador de negociación salarial y el radar de declaración de renta) se construyen exclusivamente de acuerdo con los datos registrados manualmente por el usuario. <b>NO reemplazan la realidad económica del usuario, los desprendibles de nómina, los extractos o certificados oficiales de entidades financieras ni la información exógena oficial con la que la DIAN u otras entidades validan tus obligaciones fiscales o crediticias.</b>
                    </div>
                    <ul style="margin:0 0 8px 18px; padding:0;">
                        <li style="margin-bottom:4px;"><b>Carácter referencial de los cálculos:</b> Las proyecciones de amortización, capital e intereses, cuotas mínimas, fianzas, compra de cartera, estrategias de salida de deudas (Avalancha, Híbrida o Bola de Nieve), escalera de fondo de emergencia, renta fija (CDT/CDAT), liquidación y negociación salarial, retención en la fuente, aportes a seguridad social y FSP, 4x1000 (GMF), gastos hormiga, reembolsos y respuestas del copiloto local <b>Lumi</b> se calculan mediante fórmulas matemáticas estándar y parámetros ingresados por el usuario.</li>
                        <li style="margin-bottom:4px;"><b>Variaciones frente a terceros:</b> Los resultados pueden diferir respecto a liquidaciones oficiales de bancos, empleadores, fondos de pensiones/cesantías o entidades gubernamentales por políticas de redondeo, seguros, comisiones, acuerdos laborales o cambios normativos. Siempre prevalecerá la liquidación oficial de tu entidad o el criterio de tu contador público o asesor legal.</li>
                        <li style="margin-bottom:0;"><b>Responsabilidad de las decisiones:</b> Toda decisión de endeudamiento, pago anticipado, compra de cartera, negociación laboral, ahorro, inversión o declaración tributaria tomada a partir de Lumen es responsabilidad exclusiva del usuario.</li>
                    </ul>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">4. Custodia local, bóveda cifrada, widgets y respaldo de la información</h4>
                    <p style="margin-bottom:6px;">Lumen almacena tu información financiera localmente en tu dispositivo para proteger tu privacidad. Si habilitas el bloqueo por PIN o Clave Maestra en contextos seguros, tus datos locales se protegen mediante cifrado autenticado <b>AES-256-GCM + PBKDF2</b>.</p>
                    <ul style="margin:0 0 8px 18px; padding:0;">
                        <li style="margin-bottom:4px;"><b>Widgets opcionales de pantalla de inicio (Android):</b> La activación de widgets informativos en el escritorio del teléfono es opcional y voluntaria. El usuario es responsable de la visibilidad física de la pantalla de inicio de su dispositivo frente a terceros y dispone de controles integrados (modo discreto mediante ícono de ojo y desactivación inmediata en <i>Perfil</i>) para ocultar dicha información cuando lo requiera.</li>
                        <li style="margin-bottom:4px;"><b>Responsabilidad exclusiva de copias y credenciales:</b> El usuario es el único responsable de generar copias de seguridad periódicas (<code>.lumen</code>) y de custodiar su PIN, Clave Maestra, código de recuperación y las contraseñas elegidas para cifrar respaldos o reportes (<code>.lumen-csv</code>).</li>
                        <li style="margin-bottom:0;"><b>Imposibilidad técnica de recuperación:</b> Función IF no almacena copias de tus registros ni de tus contraseñas en servidores propios, y no será responsable por la pérdida total o parcial de información derivada de olvido de credenciales, desinstalación de la app, borrado de datos del navegador, daño físico, robo, extravío o restablecimiento de fábrica del dispositivo.</li>
                    </ul>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">5. Pagos, impuestos y política de reembolsos</h4>
                    <p style="margin-bottom:8px;">Cuando apliquen transacciones comerciales en tiendas oficiales, estas son gestionadas directamente por <b>Google Play Store</b> (en Android) o <b>Apple App Store</b> (en iOS), quienes aplican los impuestos locales correspondientes según el país del comprador. Cualquier solicitud de devolución o reembolso deberá tramitarse directamente a través de los canales oficiales de la tienda donde realizaste la operación, rigiéndose por sus políticas y plazos vigentes.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">6. Propiedad intelectual</h4>
                    <p style="margin-bottom:6px;">Todos los derechos de propiedad intelectual sobre <b>Lumen</b> —incluyendo su código fuente, arquitectura de software, diseño de interfaz (UI/UX), widgets nativos, motor de cálculos, textos, gráficos, logotipos e iconos— pertenecen de forma exclusiva a <b>Función IF</b> y están protegidos por las leyes colombianas e internacionales de derechos de autor.</p>
                    <p style="margin-bottom:8px;">Queda estrictamente prohibido copiar, modificar, descompilar, realizar ingeniería inversa, distribuir paquetes de instalación (<code>.apk</code>, <code>.aab</code>, <code>.ipa</code>) por canales no autorizados o comercializar total o parcialmente la aplicación.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">7. Limitación de responsabilidad</h4>
                    <p style="margin-bottom:8px;">En la máxima medida permitida por la legislación aplicable, Lumen se proporciona <i>"tal cual"</i> y <i>"según disponibilidad"</i>. Función IF no garantiza ausencia total de interrupciones derivadas de fallos propios del sistema operativo (Android o iOS), navegadores, actualizaciones de terceros o incompatibilidades de hardware, y no será responsable por daños indirectos, lucro cesante o pérdidas financieras derivadas del uso o imposibilidad de uso de la aplicación.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">8. Soporte técnico y contacto</h4>
                    <p style="margin-bottom:8px;">Para reportar fallos técnicos, enviar sugerencias o realizar consultas sobre el funcionamiento de la aplicación, puedes comunicarte con nuestro equipo de soporte en el correo oficial <a href="mailto:soporte@funcionif.co" style="color:var(--accent); font-weight:700;">soporte@funcionif.co</a> o a través de los canales oficiales de atención integrados en el menú de ayuda de la app. En el caso de usuarios de iOS, Apple no tiene obligación alguna de prestar servicios de mantenimiento o soporte respecto a Lumen.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">9. Legislación aplicable y resolución de controversias</h4>
                    <p style="margin-bottom:10px;">Estos Términos y Condiciones se rigen e interpretan de conformidad con las leyes de la República de Colombia, incluyendo las disposiciones aplicables del Estatuto del Consumidor (Ley 1480 de 2011). Cualquier controversia derivada de su interpretación o ejecución se someterá a la jurisdicción de los jueces competentes en Colombia.</p>

                    <p style="font-size:0.6875rem; color:var(--text-muted); border-top:1px solid var(--border-color); padding-top:8px; margin:0;">
                        Documento legal oficial de <b>Lumen</b> • Desarrollado por <b>Función IF</b> • <a href="mailto:soporte@funcionif.co" style="color:var(--accent); font-weight:700;">soporte@funcionif.co</a>
                    </p>
                </div>
            `
        },

        privacy: {
            title: 'Política de Privacidad',
            html: `
                <div class="glass-sub-box" style="font-size:0.75rem; line-height:1.58; margin-bottom:0;">
                    <p style="font-size:0.6875rem; color:var(--text-muted); margin:0 0 12px 0;">
                        <b>Última actualización:</b> 20 de diciembre de 2026 • <b>Versión aplicable:</b> v${APP_VERSION}<br>
                        <b>Responsable del tratamiento:</b> Función IF<br>
                        <b>Ubicación:</b> República de Colombia • <b>Contacto oficial:</b> <a href="mailto:soporte@funcionif.co" style="color:var(--accent); font-weight:700;">soporte@funcionif.co</a>
                    </p>

                    <p style="margin-bottom:10px;">En <b>Lumen</b> respetamos tu privacidad financiera. Esta Política de Privacidad explica de manera transparente qué información se procesa al utilizar nuestra aplicación en Android, iOS (iPhone/iPad) o en su versión web o app instalada, cómo se protege y cuáles son tus derechos conforme a las políticas de Google Play, Apple App Store y la normativa aplicable en Colombia (incluyendo la Ley 1581 de 2012).</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">1. Arquitectura 100% Local-First (Sin servidores propios)</h4>
                    <p style="margin-bottom:6px;">Lumen funciona bajo un modelo de almacenamiento estrictamente local en tu dispositivo (<i>offline-first</i>). Toda la información que registras (incluyendo cuentas, saldos, ingresos, gastos, reembolsos, presupuestos, tarjetas, deudas, bolsillos, CDTs/CDATs, activos fijos, agenda anual, nómina y parámetros tributarios) <b>se guarda exclusivamente en la memoria local de tu dispositivo</b> (<code>localStorage</code> e <code>IndexedDB</code>), mientras que los borradores temporales de formularios sin guardar residen únicamente en memoria RAM volátil.</p>
                    <p style="margin-bottom:8px;"><b>Función IF</b> no posee bases de datos externas ni servidores propios que reciban, lean, analicen, compartan o comercialicen tus datos financieros. Tanto el copiloto <b>Lumi</b> como el extractor de texto de alertas bancarias (SMS pegados manualmente por el usuario) operan 100% de forma local en tu dispositivo; Lumen no solicita permiso de lectura de SMS en segundo plano ni envía tus consultas a servicios de inteligencia artificial en la nube.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">2. Desglose de datos, cifrado, widgets y permisos del sistema</h4>
                    <ul style="margin:0 0 8px 18px; padding:0;">
                        <li style="margin-bottom:4px;"><b>Bóveda cifrada en disco (AES-256-GCM):</b> Cuando activas un PIN numérico o una Clave Maestra alfanumérica en contextos seguros (app instalada o HTTPS), Lumen cifra localmente tus registros financieros y el archivo histórico de <code>IndexedDB</code> usando cifrado autenticado <b>AES-256-GCM</b> con derivación <b>PBKDF2-SHA256 (210.000 iteraciones)</b>, protege la ventana frente a capturas en Android (<code>FLAG_SECURE</code>), cubre la pantalla al pasar a segundo plano y bloquea automáticamente la sesión tras 30 segundos de inactividad.</li>
                        <li style="margin-bottom:4px;"><b>Widgets de pantalla de inicio en Android (Opcionales):</b> Los widgets de atajos rápidos (<code>4×1</code> y <code>2×2</code>) funcionan como lanzadores puros sin leer ni almacenar datos fuera de la bóveda. Los widgets informativos (<i>Pulso Financiero</i> y <i>Próximos Vencimientos sin saldos</i>) vienen <b>desactivados por defecto</b>: únicamente si el usuario los activa de forma expresa en <i>Perfil › Notificaciones y Alertas</i>, Lumen guarda ese resumen mínimo en almacenamiento privado interno de la app en Android (<code>MODE_PRIVATE</code>, excluido de respaldos en la nube mediante <code>allowBackup="false"</code>). Incluyen control nativo de privacidad (ícono de ojo) en la pantalla de inicio y sus datos se eliminan de inmediato al desactivar la opción o reiniciar la aplicación.</li>
                        <li style="margin-bottom:4px;"><b>Autenticación biométrica:</b> Si habilitas el acceso mediante huella dactilar, Face ID o Touch ID, dicha verificación se ejecuta de forma aislada mediante las API nativas de seguridad de Android, iOS o WebAuthn. Lumen jamás accede, captura ni almacena tus plantillas biométricas.</li>
                        <li style="margin-bottom:4px;"><b>Consultas voluntarias de tasas de cambio (TRM):</b> Lumen bloquea conexiones externas silenciosas y aloja localmente su tipografía. Únicamente cuando pulsas de forma manual la opción para consultar tasas de cambio, la app realiza una petición puntual de solo lectura (<code>GET</code> sin credenciales ni datos personales) a fuentes públicas de tasa de cambio (<code>datos.gov.co</code>, <code>open.er-api.com</code> y <code>api.frankfurter.app</code>).</li>
                        <li style="margin-bottom:4px;"><b>Notificaciones locales (opcionales):</b> Si activas recordatorios en dispositivos compatibles, las alertas se programan localmente en tu equipo sin servidores push externos.</li>
                        <li style="margin-bottom:4px;"><b>Soporte voluntario sin saldos:</b> Si decides contactarnos por correo electrónico o canales oficiales de atención adjuntando el diagnóstico técnico de la app, dicha cadena contiene únicamente metadatos técnicos de versión y plataforma, excluyendo saldos, cuentas o movimientos.</li>
                        <li style="margin-bottom:4px;"><b>Datos de compra y facturación:</b> La adquisición en tiendas oficiales se procesa íntegramente mediante <b>Google Play Billing</b> (Android) o <b>Apple App Store</b> (iOS). Función IF no tiene acceso a números de tarjeta ni credenciales bancarias.</li>
                        <li style="margin-bottom:0;"><b>Diagnósticos anónimos de tienda:</b> Google Play Console o Apple pueden recopilar de manera agregada y anónima métricas técnicas sobre bloqueos (<i>crashes</i>) o rendimiento conforme a la <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" style="color:var(--accent); font-weight:600;">Política de Privacidad de Google</a> o la <a href="https://www.apple.com/legal/privacy/es-la/" target="_blank" rel="noopener noreferrer" style="color:var(--accent); font-weight:600;">Política de Privacidad de Apple</a>.</li>
                    </ul>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">3. Cero publicidad y estadísticas de uso anónimas (Google Analytics 4 / Firebase)</h4>
                    <p style="margin-bottom:6px;">Lumen <b>no muestra anuncios</b>, no integra redes publicitarias, no recoge el Identificador de Publicidad (<code>AD_ID</code>) ni comparte tus registros financieros con bancos, centrales de riesgo o terceros.</p>
                    <p style="margin-bottom:6px;">Con el único fin de entender qué funciones y modos de uso resultan más útiles para mejorar la experiencia, nuestros activos digitales (sitio web, demo interactiva y aplicación móvil) utilizan <b>Google Analytics 4</b> y, en la app móvil, <b>Google Analytics para Firebase</b> (servicios de Google LLC / Google Ireland Limited):</p>
                    <ul style="margin:0 0 8px 18px; padding:0;">
                        <li style="margin-bottom:4px;"><b>Qué se recopila:</b> Únicamente eventos técnicos y de interacción agregados (como pantallas visitadas, clics en botones de navegación y modo de uso seleccionado), apoyados en cookies (en entorno web) o identificadores técnicos de instancia de la app. Jamás se envían datos personales identificables, saldos, montos, nombres de cuentas ni textos escritos por el usuario.</li>
                        <li style="margin-bottom:4px;"><b>Tratamiento por parte de Google:</b> Puedes consultar cómo Google recopila y trata estos datos en <a href="https://www.google.com/policies/privacy/partners/" target="_blank" rel="noopener noreferrer" style="color:var(--accent); font-weight:600;">Cómo utiliza Google la información de sitios web o aplicaciones que utilizan nuestros servicios</a>.</li>
                        <li style="margin-bottom:0;"><b>Control y exclusión (Opt-out):</b> Puedes activar o desactivar el envío de estadísticas anónimas en cualquier momento desde <i>Mi Perfil › Seguridad y PIN › Estadísticas de uso anónimas</i>. En entorno web puedes bloquear cookies desde tu navegador.</li>
                    </ul>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">4. Copias de seguridad y reportes exportados</h4>
                    <p style="margin-bottom:8px;">Lumen te permite exportar copias de seguridad cifradas con contraseña (<code>.lumen</code>) y reportes contables cifrados (<code>.lumen-csv</code>) o en texto plano (<code>.csv</code>) directamente en tu dispositivo. Una vez exportado un archivo, su custodia, almacenamiento en servicios de terceros (como iCloud Drive, Google Drive, OneDrive o correo electrónico) y el resguardo de su contraseña son responsabilidad exclusiva del usuario.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">5. Retención y eliminación de datos</h4>
                    <p style="margin-bottom:6px;">Dado que tus datos no se almacenan en servidores de Función IF, la retención depende únicamente de ti. Puedes eliminar tus registros de forma inmediata e irreversible mediante:</p>
                    <ul style="margin:0 0 8px 18px; padding:0;">
                        <li style="margin-bottom:4px;">Las opciones internas de borrado o <i>Reiniciar Lumen</i> dentro de la aplicación (que limpian el almacenamiento local, <code>IndexedDB</code>, preferencias de widgets en Android y llaves biométricas asociadas).</li>
                        <li style="margin-bottom:0;">La desinstalación de la aplicación en tu dispositivo Android o iOS, o el borrado de datos del sitio en los ajustes de tu navegador si utilizas la versión web o la app instalada.</li>
                    </ul>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">6. Derechos del titular de la información</h4>
                    <p style="margin-bottom:8px;">Tienes derecho a conocer, actualizar, rectificar y suprimir tu información en cualquier momento directamente desde tu dispositivo. Para consultas sobre privacidad, ejercicio de derechos de Habeas Data o protección de datos personales, puedes escribirnos al canal oficial <a href="mailto:soporte@funcionif.co" style="color:var(--accent); font-weight:700;">soporte@funcionif.co</a>.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">7. Privacidad de menores de edad</h4>
                    <p style="margin-bottom:8px;">Lumen es una herramienta de organización financiera dirigida al público general adulto y no está diseñada para menores de 13 años. No recopilamos intencionalmente datos personales de menores de edad.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">8. Modificaciones a esta política</h4>
                    <p style="margin-bottom:10px;">Nos reservamos el derecho de actualizar esta Política de Privacidad para reflejar nuevas funcionalidades o cambios normativos. Cualquier actualización entrará en vigor desde su publicación en esta misma URL.</p>

                    <p style="font-size:0.6875rem; color:var(--text-muted); border-top:1px solid var(--border-color); padding-top:8px; margin:0;">
                        Documento legal oficial de <b>Lumen</b> • Desarrollado por <b>Función IF</b> • <a href="mailto:soporte@funcionif.co" style="color:var(--accent); font-weight:700;">soporte@funcionif.co</a>
                    </p>
                </div>
            `
        },
       about: {
            title: 'Acerca y Novedades',
            html: `
                <div style="text-align:center; margin-bottom:14px;">
                    <div style="width:58px; height:58px; margin:0 auto 10px auto; border-radius:18px; background:var(--accent-soft); border:1px solid var(--accent-border); display:flex; align-items:center; justify-content:center;">
                        <svg width="36" height="36" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                            <defs>
                                <linearGradient id="lumenAboutGrad" x1="15%" y1="10%" x2="85%" y2="90%">
                                    <stop offset="0%" stop-color="#00C49F"/>
                                    <stop offset="50%" stop-color="#0033AA"/>
                                    <stop offset="100%" stop-color="#00C49F"/>
                                </linearGradient>
                            </defs>
                            <path d="M 48 74 L 48 24 A 10 10 0 0 0 28 24 L 28 54 A 12 12 0 0 0 40 66 L 76 66 A 10 10 0 0 1 76 86 L 60 86 A 12 12 0 0 1 48 74 Z" stroke="url(#lumenAboutGrad)" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </div>
                    <h3 style="font-size:1.125rem; font-weight:800; color:var(--accent); margin:0;">Lumen • v${APP_VERSION}</h3>
                    <p style="font-size:0.75rem; color:var(--text-muted); margin-top:3px;">Desarrollado por <b>Función IF</b> • © 2026</p>
                </div>

                <div class="glass-sub-box" style="text-align:center; padding:14px 16px;">
                    <p style="font-size:0.7812rem; font-weight:700; color:var(--text-main); margin:0 0 6px 0;">Claridad real sobre cada peso.</p>
                    <p style="font-size:0.7188rem; color:var(--text-muted); line-height:1.52; margin:0 0 12px 0;">
                        Tu espacio privado para organizar liquidez, presupuestos, deudas, ahorro e impuestos en Colombia, con la seguridad de una bóveda directamente en tu dispositivo.
                    </p>
                    <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:6px;">
                        <span style="font-size:0.6562rem; font-weight:700; color:var(--accent); background:var(--accent-soft); border:none; border-left:2.5px solid var(--accent); padding:0.1875rem 0.5625rem 0.1875rem 0.4375rem; border-radius:0.25rem 0.4375rem 0.4375rem 0.25rem;">100% Local-First</span>
                        <span style="font-size:0.6562rem; font-weight:700; color:var(--text-main); background:var(--surface-subtle); border:none; border-left:2.5px solid color-mix(in srgb, var(--text-muted) 65%, transparent); padding:0.1875rem 0.5625rem 0.1875rem 0.4375rem; border-radius:0.25rem 0.4375rem 0.4375rem 0.25rem;">Bóveda AES-256</span>
                        <span style="font-size:0.6562rem; font-weight:700; color:var(--text-main); background:var(--surface-subtle); border:none; border-left:2.5px solid color-mix(in srgb, var(--text-muted) 65%, transparent); padding:0.1875rem 0.5625rem 0.1875rem 0.4375rem; border-radius:0.25rem 0.4375rem 0.4375rem 0.25rem;">Sin nube ni rastreo</span>
                    </div>
                </div>

                <h4 style="font-size:13px; font-weight:800; margin:14px 0 8px 0; text-align:left;">Historial de Versiones</h4>

                <details class="changelog-accordion" data-changelog-v231="1" open>
                    <summary><span><svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg> Versión 2.3.1 • Lumen en PC, Modos de Uso, Presupuesto Inteligente y OCR Local (Actual)</span><span>▾</span></summary>
                    <ul data-v231-full="1">
                        <li><b>Nuevo • Lumen en PC (Android Wi-Fi/Hotspot y app instalada en iOS P2P) + Bento Desktop:</b> Conecta tu teléfono al navegador del PC mediante túnel cifrado <b>X25519 + ChaCha20-Poly1305</b>, código temporal de 6 dígitos y cero rastro en disco (servidor local en Android y canal directo WebRTC sin servidor en app instalada iOS/Web). En escritorio disfruta barra lateral fija, grilla Bento, atajos (<code>N</code>, <code>/</code>, <code>P</code>, <code>Esc</code>), Drag &amp; Drop e impresión PDF A4.</li>
                        <li><b>Nuevo • Modos de Uso (Esencial, Intermedio y Experto), Mi Perfil e Interfaz Minimalista:</b> Adapta cuántas herramientas ves sin borrar datos ni alterar saldos, separa <i>Mi Perfil</i> de <i>Personalización Visual</i> (con control de velocidad de animaciones, pantalla al guardar y sonido), simplifica formularios con <i>Opciones avanzadas</i> desplegables y adopta ejemplos neutros universales.</li>
                        <li><b>Nuevo • Centro «Cuentas y Presupuesto» en Configuración:</b> Apartado dedicado con indicadores en vivo para gestionar cuenta predeterminada, reglas contables activas, tope mensual global, método de presupuesto, meta de ahorro, escalas de lectura, criterio contable de tarjetas, proyecciones futuras y captura rápida <code>(+)</code> con retorno contextual directo.</li>
                        <li><b>Nuevo • Vista «Ahorros», Presupuesto por % de Ingresos y 5 Reglas Opcionales:</b> Selector <i>Gastos · Ingresos · Ahorros</i> en Presupuesto (con meta mensual en <code>$</code> o <code>%</code> y plan por Bolsillos), modo complementario <b>Monto fijo (<code>$</code>) / <code>%</code> sobre ingresos</b> al crear o editar categorías, 4 escalas de lectura, <b>5 reglas guiadas con ejemplos</b> (<i>Base Cero, 50/30/20, Págate Primero, Quincenas y Piso y Capas</i>), reorganización Categorías ↔ Subcategorías y 24 íconos SVG.</li>
                        <li><b>Nuevo • Exportación a Excel por Periodos (.csv / .zip con clave) y Paquetes .lumen-pack:</b> Descarga movimientos eligiendo entre 9 rangos de fechas con formato <code>;</code> o <code>,</code>, opción de proteger en archivo <b>.ZIP con contraseña</b> compatible con cualquier sistema (manteniendo lectura de <code>.lumen-csv</code>) y paquetes cifrados <code>.lumen-pack</code> para compartir meses, viajes o cuentas sin duplicados.</li>
                        <li><b>Nuevo • Comprobantes Cifrados, OCR Offline y Calculadora Integrada:</b> Adjunta fotos de facturas cifradas con <b>AES-256-GCM</b> con manifiesto de integridad en respaldos <code>.lumen</code> y purga en Papelera, extrae monto, comercio y fecha 100% sin conexión en Android (<b>Leer datos</b>) y opera campos monetarios con la hoja de calculadora numérica con <code>+10%</code> de servicio.</li>
                        <li><b>Nuevo • Cuentas Pro, Remuneradas (% E.A.), Monogramas y Divisas Nativas:</b> Proyección neta diaria, mensual o anual en cuentas remuneradas, cuentas nativas en <b>USD / EUR</b> con conversión a tu moneda base, moneda secundaria de referencia, <i>Agrupar por entidad</i> con Bolsillos y CDTs anidados (y exención intra-banco de 4×1000 cuando aplique), sello de arqueo con fecha y hora, cuentas archivadas y exclusión de gráficas.</li>
                        <li><b>Nuevo • Movimientos en 5 Vistas, Entrada Rápida y Re-edición de Splits:</b> Vistas <i>Diario · Calendario · Semanal · Mensual · Total</i>, modo <b>TC: Consumo vs. Caja</b>, arrastre de saldo acumulado, campo <i>Comercio / Lugar</i>, limpieza total de sugerencias de Autocompletar, <code>#etiquetas</code> heredables en recurrentes con Gestor de Etiquetas, edición unificada de divisiones (<i>Split</i>), tasa histórica congelada e ingreso diferible al próximo ciclo.</li>
                        <li><b>Mejora • Tarjetas, Convenios Bancarios y Transferencias Aisladas:</b> Exoneración de cuota de manejo por convenio, saldo o ingresos mínimos, alertas de sobrecupo y vencimiento <code>MM/AA</code>, recordatorios flexibles, flujo bidireccional en cuentas ilíquidas (traslado como gasto y retorno como ingreso) e ícono monocromo blindado en notificaciones Android.</li>
                        <li><b>Mejora • Copiloto Lumi Ampliado (64 habilidades offline):</b> Consultas por comercio, rendimiento de cuentas remuneradas, avance de meta de ahorro, guía de <i>Lumen en PC</i> y sugerencias rápidas adaptadas a tu modo activo.</li>
                        <li><b>Mejora • Privacidad Transparente, Estadísticas Opcionales y Android 15+ Edge-to-Edge:</b> Métricas agregadas opcionales (sin saldos, montos, textos libres ni <code>AD_ID</code>) controlables en <i>Seguridad y Privacidad</i>, actualización de Términos y Política de Privacidad, pantalla completa <i>Edge-to-Edge</i> (Material 1.14) y monogramas vectoriales SVG con contraste accesible WCAG AA.</li>
                    </ul>
                </details>

                <details class="changelog-accordion" data-changelog-v230="1">
                    <summary><span><svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg> Versión 2.3.0 • Nueva Generación Editorial, Modo Viaje Pro y Calculadora Global</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo • Identidad Editorial y Resumen Renovado:</b> Cabecera simétrica de una fila, barra inferior flotante con píldora deslizante, menú lateral organizado en 3 secciones, botón <i>Volver (‹)</i> en todos los módulos y botón flotante para subir al inicio. En <i>Resumen</i> se estrenan <b>Gastos de la semana</b>, <b>Movimientos recientes</b>, <i>Libre seguro hoy</i> en la tarjeta protagonista, <i>Hoja de Balance</i> con grupos desplegables y reordenamiento táctil de widgets.</li>
                        <li><b>Nuevo • Estudio de Color, Foto de Perfil y Tarjetas a Medida:</b> Motor de armonía cromática con contraste <b>AA</b> automático (<i>Claro, Oscuro y AMOLED</i>), degradado tonal unificado en todas las tarjetas Hero (incluyendo <i>Tarjetas de Crédito</i> y <i>Hoja de Balance</i>), <b>18 tonos curados</b>, <b>color personalizado libre</b>, botón <i>Restablecer</i>, <b>3 estilos de tarjeta</b> (<i>Sólida, Tintada y Borde</i>), contraste automático en barras Hero y editor de <b>foto de perfil con recorte y zoom</b>.</li>
                        <li><b>Nuevo • Modo Viaje Pro (Multi-destino, 35 Divisas y Grupos):</b> Crea varios países o tramos más una bolsa general (<i>Vuelos y reservas</i>) con barra de distribución de presupuesto, buscador de <b>35 monedas</b> con tasas actualizables y aislamiento total por viaje. Divide gastos con varias personas en <b>partes iguales o porcentajes (%)</b>, excluye participantes por gasto con vista previa en vivo, registra <b>abonos entre viajeros</b> con sincronización bancaria opcional y liquida el grupo en mínimos pagos con devolución de sobrante al bolsillo o cuenta elegida.</li>
                        <li><b>Nuevo • Calculadora Global Automática y Registro Inteligente (+):</b> Al tocar cualquier campo de dinero se abre directamente la calculadora integrada de Lumen sin desplegar el teclado del teléfono (signos alineados <i>÷, ×, −, +</i>, tecla <i>000</i> y <i>+10% Serv.</i>). El registro recuerda tu última cuenta por tipo de movimiento, agrupa herramientas en <i>Opciones adicionales</i>, añade <b>división rápida por número de personas</b> en gastos compartidos, acordeón de asignación en pagos de deuda y onda animada de confirmación con nuevo saldo.</li>
                        <li><b>Nuevo • Opciones de Cálculo y Simulador del 4×1000:</b> En <i>Mi Perfil › Opciones de Cálculo</i> elige amortización <i>Francesa</i> o <i>Alemana</i> en tarjetas (global o individual), activa <i>1 cuota sin interés</i>, define base anual de CDT (<i>360/365 días</i>) y configura el redondeo del 4×1000 por cuenta. Incluye nuevo <b>Simulador 4×1000</b> en <i>Asesores Inteligentes</i> (con registro directo a Gasto o Transferencia), barra mensual de consumo en UVT y exclusión automática de <i>Efectivo</i> del tope de 350 UVT.</li>
                        <li><b>Mejora • Deudas, Movimientos, Presupuesto, Análisis y Simuladores:</b> Planes de amortización en <b>tarjetas verticales</b> (en <i>Préstamos</i> y <i>Simulador de Crédito</i>), extractos y compras diferidas en acordeones, <i>Movimientos</i> con barra de totales en vivo, <b>pendientes agrupados</b> y filtro combinable Estado + <i>#Etiquetas</i>, nueva hoja de <b>Opciones de presupuesto</b> con indicador de ritmo diario, filtros por año y tipo en <b>Archivo Histórico</b>, <i>Top 3</i> de <i>#Etiquetas</i> desplegable, horizontes en <i>Proyección de caja</i>, chips rápidos en <i>Compra Inteligente</i> y <i>Asesor de Tarjetas</i>, filtro por periodo en detalle de cuentas y guías <i>(?)</i> unificadas.</li>
                        <li><b>Mejora • Primeros Pasos, Perfil, Bóveda y Experiencia Nativa (iOS / Android):</b> Rediseño editorial de las 7 subvistas de <i>Mi Perfil</i> (con pestañas <i>Mi Desprendible / Configurar</i> en Nómina y sincronización de adelantos), registro de efectivo y billeteras extra con animación de preparación en <i>Primeros Pasos</i>, barra visual de <i>Estado de memoria</i>, bóveda reforzada con respaldo espejo local, exportación <i>.lumen</i> y PDF afinados en móvil, navegación <i>Atrás</i> jerárquica y bloqueo automático al pasar a segundo plano.</li>
                    </ul>
                </details>

                <details class="changelog-accordion" data-changelog-v228="1">
                    <summary><span><svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg> Versión 2.2.8 • Inicio Guiado en 1 Minuto y Salario Integral</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo • Asistente de Primeros Pasos (60s):</b> Configura tu base financiera en cuatro pasos conectados: elige tu cuenta principal según su naturaleza (<i>Ahorros, Billetera digital o Efectivo</i>) con aplicación exacta del 4x1000 en Colombia (<b>350 UVT</b> en ahorros y <b>65 UVT</b> automáticas en billeteras), proyecta tu ingreso mensual, desglosa tus pagos fijos y servicios públicos (<i>Luz, Agua, Gas, Aseo</i>, mensual o bimestral), define tus topes cotidianos y consulta tu margen libre estimado.</li>
                        <li><b>Nuevo • Detección y Motor de Salario Integral:</b> Al ingresar un sueldo igual o superior a <b>13 SMMLV</b> en <i>Mi Perfil › Mi Salario</i> o en el asistente inicial, Lumen habilita la modalidad de <i>Salario Integral</i> (Art. 132 CST): cotiza Salud, Pensión y FSP sobre el <b>70%</b> (respetando el techo legal de 25 SMMLV), depura tu Retefuente exacta, pausa los recurrentes automáticos de prima y cesantías (incluidos en el 30% prestacional) y mantiene tus vacaciones sobre el 100%.</li>
                        <li><b>Nuevo • Confirmación Inteligente de Asientos Automáticos:</b> Cuando un ingreso de nómina o pago recurrente tiene activo <i>Registrar automáticamente</i>, Lumen te notifica en la fecha programada y despliega al abrir la app una tarjeta de verificación rápida para confirmar el monto en 1 toque, ajustar el valor real recibido/pagado (recalculando 4x1000 y presupuesto) o dejarlo pendiente si aún no ha ocurrido.</li>
                        <li><b>Mejora • Edición Precisa de Montos y Resumen Limpio:</b> Corrección del formateo numérico en vivo al borrar dígitos junto a separadores de miles (evitando saltos involuntarios a decimales) y arranque garantizado con los 5 bloques esenciales de <i>Resumen</i> al instalar o reiniciar la aplicación.</li>
                        <li><b>Mejora • Mi Perfil y Conceptos No Salariales:</b> Cabecera compacta automática al navegar en subvistas internas para ampliar el área útil de lectura, campos horizontales separados en <i>Conceptos No Salariales</i> sin recortes de texto y pulido de bordes y botones en los tres temas (<i>Claro, Oscuro y AMOLED</i>).</li>
                    </ul>
                </details>

                <details class="changelog-accordion" data-changelog-v227="1">
                    <summary><span><svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg> Versión 2.2.7 • Sincronización Total y Blindaje de Producción</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo • Plan de Salida de Deudas v2 (Estrategia Híbrida):</b> Compara en paralelo <i>Avalancha</i>, <i>Híbrida</i> y <i>Bola de Nieve</i> con cambio en 1 toque, mes estimado de tu primera deuda liquidada, costo exacto de priorizar motivación y desglose del ahorro en intereses y seguros fijos mensuales.</li>
                        <li><b>Nuevo • Simulador de Negociación y Contraoferta Salarial:</b> En <i>Mi Salario y Proyecciones</i> despeja el sueldo básico necesario para llegar a tu meta de <i>Neto Total</i> o evalúa una oferta con desglose de Salud, Pensión, tope FSP (4 SMMLV), Retefuente (UVT), paquete anual integral y alternativas de bono no salarial (Ley 1393) y trabajo remoto.</li>
                        <li><b>Nuevo • Escalera de Fondo de Emergencia en Bolsillos:</b> Calcula tus metas de 1, 3 y 6 meses sobre tus gastos fijos y cuotas reales, muestra cuántos meses cubres hoy y ofrece 3 ritmos de ahorro aterrizados a tu flujo libre y margen diario para aplicarlos en 1 toque.</li>
                        <li><b>Mejora • Fugas y Gastos Hormiga (Este mes / 90 días):</b> Vista unificada en <i>Analítica</i> con selector de período para medir cuotas de manejo, 4x1000 y compras pequeñas sin contradicciones, destacando el ahorro bancario evitable (con simulación directa en deudas) y filtrando alzas menores en recurrentes.</li>
                        <li><b>Mejora • Sincronización Total (Presupuesto, Recurrentes y Activos Fijos):</b> Vincula obligaciones anuales con recurrentes existentes sin duplicarlos y conserva su reserva en Presupuesto. Al desmarcar, pausar, editar o eliminar un recurrente, el cambio se refleja automáticamente en los tres módulos.</li>
                        <li><b>Mejora • Formularios Protegidos y Borrador Temporal:</b> Confirmación antes de perder avances en formularios largos (Movimientos, Préstamos, Tarjetas y Nómina) y recuperación en 1 toque si cierras por accidente un movimiento a medio llenar (solo en memoria temporal, nunca en disco).</li>
                        <li><b>Mejora • Estabilidad, Carga Fluida y Seguridad:</b> Aislamiento por bloques con opción de reintentar en Inicio y Análisis, bloqueo de PINs obvios (como <code>1234</code> o dígitos repetidos), estados de carga claros al cifrar o consultar tasas y registro técnico local sin saldos en <i>Reportar un Problema</i>.</li>
                        <li><b>Correcciones • Cupos Rotativos y Pulido Visual:</b> Los créditos rotativos con límite ahora muestran su barra real de consumo en <i>Préstamos Vigentes</i> sin alterar el porcentaje global pagado; además, corregimos el encuadre del aviso en <i>Ajustes contables</i> y renovamos el ícono de huella dactilar en el acceso biométrico.</li>
                        ${_plat === 'android' ? '<li><b>Nuevo • 4 Widgets de Pantalla de Inicio (Claro/Oscuro):</b> Registra movimientos o abre Lumi en 1 toque (<b>4×1</b> y <b>2×2</b>), revisa tus <i>Próximos Vencimientos</i> sin exponer saldos y consulta tu <i>Libre Seguro Hoy</i> con botón de ojo discreto en el escritorio.</li>' : ''}
                    </ul>
                </details>
                <details class="changelog-accordion" data-changelog-v226="1">
                    <summary><span><svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg> Versión 2.2.6 • Lumi Conversacional, Super-Calendario y Nómina en Recurrentes</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo • Lumi Conversacional:</b> Chat multi-turno con memoria temporal (se purga al bloquear la app), comprensión tolerante a errores al escribir, botones de acción en 1 toque y nuevas consultas de deuda, Renta DIAN y anomalías.</li>
                        <li><b>Nuevo • Pulso del Día y Campana:</b> Radar en Inicio que resalta baches de caja, vencimientos o tu margen libre diario, con botón <b>✓</b> para mover avisos a la campana de notificaciones.</li>
                        <li><b>Nuevo • Tips en Vivo y Radar de Anomalías:</b> Consejos al instante al registrar pagos (como cambiar a la tarjeta con más plazo a 0%) y detector de gastos atípicos o subidas en suscripciones.</li>
                        <li><b>Nuevo • Siguiente Mejor Acción y Calibrador de Topes:</b> Recomendación prioritaria en <i>Salud Financiera</i> y ajuste automático de tus límites según tu mediana real de gasto.</li>
                        <li><b>Nuevo • Super-Calendario Financiero:</b> Modos <i>Calor · Flujo · Saldo</i> para liquidez y tarjetas, vista ampliada desde el menú lateral y saldo proyectado en <i>Próximos 7 Días</i>.</li>
                        <li><b>Nuevo • Créditos al Detalle y Presupuesto Ágil:</b> Tasas con 4 decimales, seguros mensuales separados, histórico de aportes, ingresos recurrentes con asiento automático, conciliación dual y guía de <i>Primeros pasos</i>.</li>
                        <li><b>Nuevo • Nómina y Prestaciones en Recurrentes:</b> Al configurar tu salario, Lumen programa automáticamente tu sueldo (con festivos de Colombia), primas, intereses (12%) y cesantías sin duplicarlos en tu calendario ni proyecciones.</li>
                        <li><b>Nuevo • Cesantías sin Inflar tu Liquidez:</b> Tu consignación al fondo aparece como <i>Fondo · No líquido</i> con botón directo <b>Consignar</b>. No altera tu efectivo diario y suma exacto a tu bolsillo y topes de Renta DIAN.</li>
                        <li><b>Nuevo • Conciliación en Pagos Divididos y Tardíos:</b> Si pagas un gasto fijo entre dos cuentas (por ejemplo, banco + tarjeta), ambos tramos se enlazan al mismo compromiso y la fecha avanza una sola vez. Pagar un recibo vencido días después cubre el mes correcto sin ocultar el siguiente.</li>
                        <li><b>Mejora • Ingresos Recurrentes en Toda la App:</b> El filtro <i>Pendientes</i>, las sugerencias en <b>+</b>, el planificador y <b>Lumi</b> ahora distinguen con claridad tus ingresos programados de tus gastos fijos.</li>
                        <li><b>Correcciones • Precisión Contable y Seguridad:</b> Ajustes en fechas de fin de mes, mejor filtrado en alertas de crédito y mayor privacidad en el diagnóstico técnico cuando la bóveda está bloqueada.</li>
                    </ul>
                </details>
                <details class="changelog-accordion" data-changelog-v225="1">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('users', 14) : ''} Versión 2.2.5 • A Favor Inteligente y Gastos Compartidos Multipersona</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo • A Favor (Por Cobrar) y Cupos Prestados:</b> Diferencia préstamos propios, ventas por cobrar (suman al ingreso real y DIAN al cobrarse) y tarjetas o cupos prestados sin alterar tus gastos personales.</li>
                        <li><b>Nuevo • Cobros en 1 Toque y «Solo Capital»:</b> Elige si te pagaron directo a la entidad o a tu cuenta, cobra solo capital en tarjetas con interés, activa el <i>Escudo DataCrédito</i> y descarga soporte en PDF.</li>
                        <li><b>Nuevo • Gasto Compartido Multipersona:</b> Divide un gasto entre varias personas con atajos de <b>50%</b> y <b>100%</b>, multimoneda o cuotas, y revierte todo junto desde la Papelera.</li>
                        <li><b>Mejora • Lumi y Fluidez en iOS:</b> Lumi detalla quién te debe y cómo afecta tus topes DIAN; además eliminamos destellos en el gesto <i>Atrás</i> y mejoramos la accesibilidad del menú.</li>
                    </ul>
                </details>
                <details class="changelog-accordion" data-changelog-v224="1">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('home', 14) : ''} Versión 2.2.4 • Nuevos Widgets para personalización de hoja "Resumen"</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo • Tres Hojas Principales Nativas:</b> <i>Resumen</i>, <i>Movimientos</i> y <i>Presupuesto</i> ahora viven en un flujo continuo con periodo sincronizado y <i>Reportes</i> dedicados en el menú lateral.</li>
                        <li><b>Nuevo • Gestor de Widgets en Perfil:</b> Activa, oculta, busca, reordena y previsualiza en vivo los 20 bloques de tu pantalla de inicio desde <i>Perfil › Widgets de Resumen</i>.</li>
                        <li><b>Mejora • Fluidez Móvil:</b> Pantalla de carga adaptativa (Claro/Oscuro/AMOLED), botón flotante <i>Volver arriba</i> y soporte completo para el botón físico <i>Atrás</i>.</li>
                    </ul>
                </details>
                <details class="changelog-accordion" data-changelog-v223="1">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('shield', 14) : ''} Versión 2.2.3 • Bóveda Cifrada y Presupuesto Vivo</span><span>▾</span></summary>
                    <ul>
                        <li><b>Seguridad • Bóveda Cifrada Real (AES-256):</b> Activa PIN, Clave Maestra o biometría para cifrar tus datos en el dispositivo, con cortina de privacidad al minimizar y auto-bloqueo a los 30 segundos.</li>
                        <li><b>Seguridad • Respaldos Cifrados (.lumen):</b> Exporta e importa copias de seguridad protegidas con contraseña, retrocompatibles con archivos <code>.json</code> y sin telemetría externa.</li>
                        <li><b>Nuevo • Recurrentes y Captura Rápida:</b> Pagos fijos en COP/USD/EUR, plantillas en 1 toque, confirmación por lote, extractor offline de SMS bancarios, detector de duplicados y <i>Modo Reembolso</i> sin inflar ingresos.</li>
                        <li><b>Nuevo • Presupuesto Vivo e Historial:</b> Consulta tu balance en cualquier fecha pasada, revisa tu margen diario hasta la próxima nómina, cubre sobregiros moviendo cupo libre y busca en años archivados.</li>
                        <li><b>Nuevo • Estrategia Patrimonial y DIAN:</b> Simulador de <i>Compra de Cartera</i>, abonos extra en tarjetas, redondeo de ahorro digital, agenda anual de activos (SOAT, Predial) y <i>Paquete para el Contador</i>.</li>
                        <li><b>Mejora • Lumi Contextual y Precisión Contable:</b> Sugerencias según la pantalla abierta, alertas al 80% del tope 4x1000 y ajustes de exactitud en nómina, tarjetas y iOS Safari.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('trending-up', 14) : ''} Versión 2.2.2 • Bienvenido Lumi (BETA) y Renta Fija</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo • Lumi: Tu Copiloto Financiero 100% Offline:</b> Asistente inteligente local con más de 60 habilidades financieras que analiza tus datos reales sin conexión a internet. Consulta tu <i>Libre Seguro Hoy</i>, qué tarjeta te conviene usar según su fecha de corte, proyecciones de cierre de mes, detección de gastos hormiga, simulaciones de abonos a capital, rastreo de <code>#etiquetas</code> y guías paso a paso sobre el funcionamiento de Lumen.</li>
                        <li><b>Nuevo • Módulo de Renta Fija (CDT y CDAT):</b> Simula y controla tus certificados de depósito a término (CDT desde 30 días y CDAT desde 5 días) con conversión exacta de tasa Efectiva Anual (<code>% E.A.</code>), base comercial o calendario (360/365 días), retención en la fuente del 4%, avance diario, vista de ganancias causadas y alertas inteligentes de vencimiento.</li>
                        <li><b>Nuevo • Desbloqueo Automático por PIN:</b> Activa el interruptor en <i>Perfil > Seguridad y PIN</i> para entrar directamente a Lumen en el instante en que termines de digitar tu PIN correcto, sin necesidad de pulsar el botón de confirmación.</li>
                        <li><b>Mejora • Escudo de Modo Viaje Compartido (50/50):</b> Protección a nivel de sistema (<i>Kernel Shield</i>) al registrar gastos pagados por tu acompañante (<code>CxC_Gastos_Acompanante</code>) para evitar descontar saldos de tus cuentas personales y asegurar un cruce exacto 50/50 al finalizar el viaje.</li>
                        <li><b>Mejora • Selección Múltiple y Papelera en Cascada:</b> Mantén pulsado un movimiento en el historial (o toca <i>Seleccionar</i>) para eliminar registros en lote de forma segura. Además, los movimientos vinculados (intereses y libranzas) se envían y restauran en conjunto desde la Papelera.</li>
                        <li><b>Mejora • Soporte Integrado y Mantenimiento:</b> Lumi incorpora guías exactas para liquidar CDTs vencidos sin descuadrar rendimientos, recuperar registros borrados y ejecutar la herramienta de <i>Sincronización y Recálculo</i>.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('award', 14) : ''} Versión 2.2.1 • Lanzamiento Lumen</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nueva Identidad • Evolución a Lumen:</b> Evolucionamos nuestro nombre e imagen visual con un nuevo isologo y una paleta fintech de alto contraste (Verde Menta y Azul Zafiro), acompañada de una pantalla de bienvenida para usuarios sin alterar tu información guardada.</li>
                        <li><b>Nuevo • Restauración Selectiva de Respaldos:</b> Al importar un archivo <code>.json</code>, una nueva hoja Bento analiza su contenido y te permite elegir exactamente qué módulos deseas restaurar (Cuentas, Movimientos, Presupuesto, etc.) conservando intactos tus datos actuales en los módulos no seleccionados.</li>
                        <li><b>Nuevo • Sincronización y Recálculo:</b> Añadimos una herramienta de mantenimiento en <i>Preferencias</i> que escanea todo tu historial, corrige desajustes matemáticos de decimales y limpia transacciones huérfanas de forma segura.</li>
                        <li><b>Mejora • Salud Financiera en Lenguaje Claro:</b> Tradujimos todos los diagnósticos y recomendaciones (Flujo, Liquidez, Deuda y Patrimonio) a un lenguaje cotidiano, directo y sin tecnicismos bancarios para que sepas exactamente qué paso dar.</li>
                        <li><b>Mejora • Rediseño de Cuentas y Plan de Deudas:</b> Renovamos la lista de liquidez con un diseño de tarjeta premium y saldos dinámicos (verde/rojo). Además, transformamos el cronograma de deudas en tarjetas verticales Bento, eliminando el scroll horizontal en móviles.</li>
                        <li><b>Mejora • Personalización Visual Unificada:</b> Ahora todos los botones principales, alertas y el degradado cristalino de la cabecera se sincronizan dinámicamente con el color principal que elijas en tu perfil.</li>
                        <li><b>Mejora • Ecosistema Bento y Cristal Acelerado:</b> Reemplazo de menús nativos y cuadros de diálogo por hojas inferiores deslizantes y modales Glassmorphism con buscador instantáneo, agrupación inteligente y desenfoque acelerado por hardware en iOS y Android.</li>
                        <li><b>Nuevo • Descubrimiento de Biometría:</b> Banner inteligente de bienvenida que detecta automáticamente si tu dispositivo soporta Face ID o Huella Dactilar, invitándote a activarlo con un solo toque.</li>
                        <li><b>Corrección • Proyecciones, Modales Móviles y CxC:</b> Colores dinámicos (verde/rojo) aplicados a la <i>Proyección Realista Híbrida</i>, límite de altura responsiva en la ventana de <i>Nuevo Movimiento</i> para evitar recortes en celulares, ajuste de etiquetas en <i>Modo Viaje</i>, cabeceras fijas al hacer scroll y ajuste contable en Cuentas por Cobrar.</li>
                        <li><b>Técnico • Sincronización de App Instalada y Portapapeles:</b> Actualización del Service Worker a una estrategia <i>Network-First</i> para recibir mejoras al instante, sumado a un respaldo nativo para la copia segura del código de recuperación.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('layers', 14) : ''} Versión 2.2.0</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo • Recorrido Interactivo de Bienvenida (Coachmarks):</b> Tutorial guiado paso a paso con foco iluminado tras el registro inicial que presenta los 4 puntos clave de navegación y seguridad, con ajuste automático al teclado en iOS.</li>
                        <li><b>Nuevo • Control y Cálculo de 4x1000 (GMF):</b> Configura tus cuentas exentas o gravadas con el Gravamen a los Movimientos Financieros y visualiza el impacto real del impuesto en tus retiros y transferencias.</li>
                        <li><b>Nuevo • Modo Viaje y División Compartida 50/50:</b> Aísla el presupuesto de tus vacaciones con etiqueta automática (<code>#destino</code>), vincúlalo a un bolsillo de ahorro (con asistente para transferir o conservar el sobrante al volver) y activa el modo <b>Viaje Compartido 50/50</b> para registrar con un toque quién pagó cada gasto y generar la liquidación automática (cuenta por cobrar o deuda) al cerrar el viaje.</li>
                        <li><b>Nuevo • Resumen de Cierre de Mes (Recap) y Balance Anual Proactivo:</b> Carrusel interactivo en tarjetas Bento con logros desbloqueables, gráficas comparativas SVG, consejos estacionales personalizados para cada mes del año, alertas de alzas en suscripciones o gastos hormiga, diagnóstico de memoria local y activación inteligente solo cuando existe historial cerrado.</li>
                        <li><b>Nuevo • Gestor Múltiple de Pagos No Salariales y Primas Extralegales:</b> Activa el interruptor en <i>Nómina y Prestaciones</i> para agregar bonos, auxilios o primas extralegales con nombre personalizado, valor, mes específico de pago (o fijo mensual), control individual de <i>Base Retefuente</i>, validación automática del tope del 40% de la Ley 1393 y guía visual con ejemplos comparativos.</li>
                        <li><b>Nuevo • Contadores de Días Restantes en Cabecera:</b> Indicadores flotantes alineados sobre el selector de fechas que muestran en tiempo real cuántos días faltan para terminar el mes y el año en curso.</li>
                        <li><b>Mejorado • Diálogos de Confirmación:</b> Reemplazo de las alertas nativas del navegador por modales personalizados con iconografía vectorial, integrados al tema activo y compatibles con modo claro, oscuro y AMOLED.</li>
                        <li><b>Mejorado • Nueva Visual del Modal de Registro de Movimientos:</b> Interfaz renovada, más limpia y ergonómica con selector segmentado, conversión de Dólar (USD) y Euro (EUR) a COP en vivo, etiquetas rápidas (<code>#tags</code>), ahorro de vueltos, división de gastos y controles contextuales inteligentes.</li>
                        <li><b>Mejorado • Asesores Inteligentes y Simuladores Financieros:</b> Optimización del <i>Asesor de Tarjetas</i> (días de gracia, cupo y exoneración de cuota de manejo), <i>Simulador de Compra Inteligente</i> (equivalencia en horas/días de trabajo e impacto en tu punto más bajo de caja a 30 días), <i>Comparador de Créditos (Banco A vs. B)</i> y <i>Proyección de Efectivo Día por Día</i>.</li>
                        <li><b>Mejorado • Motor Laboral con Promedios CST y Retroactivos:</b> Cálculo de promedios salariales ponderados para Prima (Art. 306 CST) y Cesantías (Art. 253 CST), simulación de aumentos con retroactivo, sincronización mensual en presupuesto y proyección anual de Renta DIAN.</li>
                        <li><b>Mejorado • Navegación y Distribución en Cuentas y Liquidez:</b> Reinicio automático al listado principal al cerrar el modal, liberación de altura fija en el historial para aprovechar toda la pantalla y cálculo exacto al 100% en la barra de distribución excluyendo cuentas por cobrar (<code>CxC_</code>).</li>
                        <li><b>Corregido • Auditoría del Motor Financiero y Ciclos Personalizados:</b> Exclusión estricta de movimientos en la Papelera y gastos pagados por acompañantes en Modo Viaje en todos los cálculos (topes de 4x1000, extractos de tarjetas, cupos rotativos, topes DIAN, Salud Financiera y cierre de año), además de sincronizar el día de inicio de mes personalizado en <i>Libre Seguro Hoy</i>, mapa de calor y proyección de efectivo.</li>
                        <li><b>Corregido • Estabilidad Visual y Compatibilidad en Safari iOS:</b> Reparación de reglas globales de caja en CSS, aislamiento del desenfoque (<code>blur</code>) en bordes de modales en iPhone, eliminación del doble desplazamiento en presupuestos anuales, cabeceras ancladas con <code>position: sticky</code> y ajuste de saltos de línea en cifras monetarias.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('chart', 14) : ''} Versión 2.1.0</span><span>▾</span></summary>
                    <ul>
                        <li><b>Modo Viaje con Presupuesto Aislado:</b> Activa un tope exclusivo para vacaciones sin alterar tus categorías mensuales habituales, con guía interactiva, auto-etiquetado (<code>#destino</code>), filtro rápido de gastos y color de tema dedicado.</li>
                        <li><b>Cálculo y Conversión de Dólar (USD) y Euro (EUR) a COP:</b> Selector de divisa directo en el registro de movimientos con <b>cálculo en vivo a pesos colombianos</b>, constancia del valor original en la descripción, auto-etiquetado (<code>#usd</code> / <code>#eur</code>), tasas configurables y consulta de TRM oficial en tiempo real con respaldo 100% offline.</li>
                        <li><b>Asesor de Tarjetas (¿Con qué tarjeta pago hoy?):</b> Analiza días de gracia hasta la fecha de pago, cupo disponible, cuotas sin interés y metas de exoneración de cuota de manejo para recomendarte la mejor tarjeta en cada compra.</li>
                        <li><b>Simulador de Compra Inteligente:</b> Convierte cualquier precio en horas y días de trabajo según tu nómina, evalúa el impacto en tu <i>Libre Seguro Hoy</i>, el punto más bajo de caja a 30 días y el costo financiero si difieres a cuotas.</li>
                        <li><b>Simulador de Crédito y Comparador (Banco A vs. B):</b> Proyecta cuotas fijas con conversión automática <code>% E.A.</code> ↔ <code>% M.V.</code>, seguros, abonos extra a capital, cálculo de cupo máximo endeudable y comparativa real entre dos entidades financieras.</li>
                        <li><b>Proyección de Efectivo Día por Día:</b> Línea de tiempo interactiva desde <i>Libre Seguro Hoy</i> (fin de mes, 15, 30 y 60 días) con detalle desplegable por fecha y detección del punto más bajo de liquidez.</li>
                        <li><b>Calculadora de Ahorro (Interés Compuesto):</b> Proyecta el crecimiento de tu capital por edades, frecuencia de aporte y tasa E.A., con integración a tus bolsillos, gráfica SVG y tabla año por año.</li>
                        <li><b>Resumen y Cierre del Mes:</b> Carrusel guiado de 3 tarjetas Bento para revisar tu tasa de ahorro, detectar desviaciones de presupuesto y transferir excedentes directos a un bolsillo.</li>
                        <li><b>Detector de Gastos Hormiga y Alzas en Suscripciones:</b> Nueva tarjeta en Análisis con tope configurable, impacto anualizado (<code>×12</code>), ranking de compras pequeñas frecuentes y alertas de incrementos en servicios recurrentes.</li>
                        <li><b>Hoja de Balance Comparativa en Análisis:</b> Nueva tarjeta que contrasta el cierre del mes anterior contra el corte actual cuenta por cuenta, con barra de solvencia, variación neta y filtros (<i>Todos</i>, <i>Con cambios</i>, <i>Activos</i>, <i>Pasivos</i>).</li>
                        <li><b>Extractos y Proyección de Tarjetas de Crédito:</b> Selector de extractos mensuales (<code>-1</code> a <code>+4</code> meses), gráfica de barras interactiva, exoneración de cuota de manejo por compras o por ingresos en cuenta y botón para cargar cargos al saldo.</li>
                        <li><b>Cuentas Líquidas vs. Aisladas:</b> Opción en cada cuenta para excluirla del cálculo de <i>Libre Seguro Hoy</i> (ideal para CDTs o fondos intocables) sin sacarla de tu Patrimonio Neto.</li>
                        <li><b>Sistema de Etiquetas (#Tags) y Analítica de Proyectos:</b> Sugerencias rápidas de etiquetas al registrar, filtro instantáneo con total acumulado en historial y tarjeta de proyectos en Análisis.</li>
                        <li><b>Papelera de Reciclaje y Duplicación Rápida:</b> Borrado seguro reversible para restaurar movimientos eliminados y botón <i>Duplicar</i> para clonar transacciones frecuentes con fecha de hoy.</li>
                        <li><b>Ciclos de Fecha Personalizados:</b> Configura el día de corte de tu mes financiero (ej. día 5, 15 o 16) con indicador visible del rango activo en la cabecera.</li>
                        <li><b>Pendientes Virtuales (To-Do List Financiero):</b> Inyección automática en el filtro <i>Pendientes</i> de suscripciones próximas, cuotas de préstamos, pagos mínimos de tarjetas y gastos fijos por ejecutar.</li>
                        <li><b>Proyección de Declaración de Renta (Colombia):</b> Evaluación automática de topes DIAN en UVT (patrimonio, ingresos, consignaciones, tarjetas y compras) y simulación de Cédula General (Art. 241 E.T.).</li>
                        <li><b>Mapa de Calor Diario en Calendario:</b> Visualiza la intensidad de gasto diario en modo <i>Solo variable</i> o <i>Gasto total</i>, conteo de días sin gasto y promedio por día activo.</li>
                        <li><b>Cierre de Año en IndexedDB y Monitor de Memoria:</b> Escáner de almacenamiento local con alertas preventivas y archivo histórico por año sin perder el respaldo detallado.</li>
                        <li><b>Reportes Ejecutivos PDF y Modo Demo:</b> Generación de extracto mensual, soporte de deudas a favor y liquidación laboral imprimibles, además de datos de prueba en un toque para explorar la app.</li>
                        <li><b>Personalización Avanzada:</b> Formato de moneda configurable (símbolo, negativos y decimales), abreviación de cifras (<code>k</code>, <code>M</code>), modo pantalla Negro Puro (AMOLED) y modo rendimiento.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('sliders', 14) : ''} Versión 2.0.2</span><span>▾</span></summary>
                    <ul>
                        <li><b>Sistema de Etiquetas (#Tags):</b> Clasifica movimientos por proyecto o evento y consulta sus totales acumulados en Análisis.</li>
                        <li><b>Papelera de Reciclaje y Duplicación:</b> Recupera movimientos eliminados por error y clona registros frecuentes con fecha de hoy.</li>
                        <li><b>Ciclos de Fecha Personalizados:</b> Configura el día de corte de tu mes financiero (ej. día 15 o 16) para presupuestos y gráficos.</li>
                        <li><b>Reporte Ejecutivo PDF y Cierre de Año:</b> Generación de extracto mensual imprimible y compresión histórica en <code>IndexedDB</code>.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('calendar', 14) : ''} Versión 2.0.1</span><span>▾</span></summary>
                    <ul>
                        <li><b>Control Anual Rediseñado:</b> Nueva vista de balance anual con diseño vertical Bento UI, reemplazando la tabla horizontal para una mejor experiencia móvil sin scroll.</li>
                        <li><b>Formateador Ultracompacto:</b> Eliminación de decimales en el reporte anual para optimizar el espacio y mejorar la legibilidad de la cuadrícula.</li>
                        <li><b>Gestión de Deudas a Favor:</b> Nuevo selector de motivo en el registro de cobros (Préstamo vs Venta/Servicio) con vinculación directa al presupuesto de ingresos.</li>
                        <li><b>Correcciones (Bugfixes):</b> Solución al cálculo del presupuesto global en categorías que contienen subcategorías, y estabilización del scroll en el menú lateral.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('palette', 14) : ''} Versión 2.0.0</span><span>▾</span></summary>
                    <ul>
                        <li><b>Estética Fintech Editorial y Bento UI:</b> Superficies mate de alto contraste, tipografía tabular con decimales atenuados y derivación tonal dinámica (<code>color-mix</code>).</li>
                        <li><b>Formularios Plegables e Inteligentes:</b> Todos los formularios de creación ahora son desplegables para maximizar el espacio en pantalla y se cierran al guardar.</li>
                        <li><b>Iconografía Vectorial 100% Unificada:</b> Eliminación total de emojis residuales en categorías, reemplazados por íconos SVG planos y espaciado optimizado.</li>
                        <li><b>Presupuesto Adaptativo y Barra Global:</b> Los formularios mutan dinámicamente entre límites de gasto y metas de ingreso, incorporando una barra de progreso global.</li>
                        <li><b>Guía Contextual de Arrastre (Rollover):</b> Nuevo aviso explicativo dinámico que detalla el impacto del sobrante o déficit según el modo elegido.</li>
                        <li><b>Lógica Bancaria Avanzada (TC):</b> Cálculo inteligente de pagos mínimos, cuota de manejo (condicional) y seguro de deudores.</li>
                        <li><b>Ahorro de Monedas:</b> Redondeo inteligente del efectivo con contabilidad en doble partida.</li>
                        <li><b>Gestor Educativo:</b> Módulo de matrícula universitaria con plan de pagos, trámites extra y alertas a 7 días.</li>
                        <li><b>Gastos Compartidos y Deudas a Favor:</b> Divide cuentas pagadas por otros y gestiona cuentas por cobrar independientes de tu liquidez.</li>
                        <li><b>Presupuesto Restante Dinámico:</b> Auto-llenado del saldo disponible al registrar gastos y revisión de saldo en tiempo real.</li>
                        <li><b>Aumento de Sueldo y Retroactivos:</b> Simula incrementos salariales con impacto neto real y programa pagos retroactivos.</li>
                        <li><b>Ahorro Automático (Nómina):</b> Nueva opción "Descuento por nómina" en Bolsillos que abona a tus metas de ahorro automáticamente.</li>
                        <li><b>Bolsillos Ocultos:</b> Excluye metas de ahorro de la hoja de balance para proteger tu capital psicológico.</li>
                        <li><b>Suscripciones y Fijos:</b> Gestiona tus servicios recurrentes y recibe alertas tempranas para pagarlos con 1 solo toque.</li>
                        <li><b>Modo Privacidad Global:</b> Nuevo botón oculto en la cabecera ("Ojo"). Tapa al instante todos tus saldos reales con asteriscos.</li>
                        <li><b>Préstamos Fijos Flexibles:</b> Permiten registrar desembolsos adicionales manteniendo su base de amortización.</li>
                        <li><b>Analítica Suavizada y Personalizable:</b> Gráficos SVG rediseñados y reorganizables a tu gusto.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('diamond', 14) : ''} Versión 1.2.0</span><span>▾</span></summary>
                    <ul>
                        <li><b>Onboarding Mejorado:</b> Nueva experiencia de bienvenida en dos pasos, con firma visual de Función IF.</li>
                        <li><b>Cupos Rotativos Consolidados:</b> Registra múltiples compras por comercio dentro de un mismo cupo (financiación a plazos).</li>
                        <li><b>Bolsillos Inteligentes:</b> Cálculo automático de cuotas y fechas objetivo para tus metas de ahorro.</li>
                        <li><b>Fondo de Cesantías:</b> Nuevo sistema para acumular y separar tus cesantías año tras año.</li>
                        <li><b>Historial de Activos y ROI:</b> Lleva el registro de la valorización o depreciación de tu patrimonio.</li>
                        <li><b>Liquidación Completa:</b> Módulo mejorado de nómina con vacaciones compensadas y bonos ocasionales.</li>
                        <li><b>Bolsillos en Transferencias:</b> Transfiere dinero desde o hacia tus bolsillos de ahorro directamente.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('heart-pulse', 14) : ''} Versión 1.1.2</span><span>▾</span></summary>
                    <ul>
                        <li>Nuevo tablero visual con anillos SVG de Salud Financiera en 4 pilares y Metas de Ahorro.</li>
                        <li>Soporte para Cupos Rotativos / BNPL (financiación a plazos) con simulador de impacto en salud.</li>
                        <li>Descuento por libranza de préstamos integrado en el cálculo de nómina neta.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('calculator', 14) : ''} Versión 1.1.0</span><span>▾</span></summary>
                    <ul>
                        <li>Módulo completo de Nómina Colombia (Art. 383 E.T., Ley 1393, FSP, quincenas y simulador de bonos).</li>
                        <li>Planificador multi-deuda con métodos Avalancha y Bola de Nieve.</li>
                        <li>Calculadora matemática integrada sin uso de <code>eval()</code>.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('check', 14) : ''} Versión 1.0.0</span><span>▾</span></summary>
                    <ul>
                        <li>Lanzamiento inicial Local-First con bloqueo por PIN cifrado, Hoja de Balance y presupuestos.</li>
                    </ul>
                </details>
            `
        }
    };

    const selected = contentMap[sectionKey] || contentMap.about;
    titleEl.innerText = selected.title;
    bodyEl.innerHTML = selected.html;
    uModal.classList.remove('hidden');
}

const formatSanitizedTechErrors = (isLocked = false) => {
    try {
        const logs = window.LumenSecurity?.getTechErrorLog?.();
        if (!Array.isArray(logs) || logs.length === 0) return '0';
        const parts = logs.slice(-5).reverse().map((it) => {
            const loc = String(it?.loc || 'runtime:0').replace(/[^a-zA-Z0-9_.:-]/g, '').slice(0, 36);
            const err = String(it?.err || 'Error').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 28);
            const ctx = String(it?.ctx || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
            const ts = String(it?.ts || '').replace(/[^0-9: -]/g, '').trim().slice(0, 11);
            const cnt = Number(it?.n) > 1 ? ` x${Math.min(99, Number(it.n))}` : '';
            const ctxTag = (!isLocked && ctx && ctx !== 'window' && ctx !== 'global') ? `@${ctx}` : '';
            return `${ts ? ts + ' ' : ''}${loc} ${err}${ctxTag}${cnt}`;
        });
        return `${logs.length} [${parts.join(' ; ')}]`;
    } catch {
        return '0';
    }
};

const buildSanitizedTechDiag = () => {
    let totalBytes = 0;
    for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        const v = localStorage.getItem(k) || '';
        totalBytes += (v.length + k.length) * 2;
    }
    const kb = (totalBytes / 1024).toFixed(1);
    const encrypted = localStorage.getItem('lumen_vault_v1') ? 'AES-256-GCM' : 'Sin PIN';
    const isLocked = Boolean(window.LumenSecurity?.isVaultLocked?.());
    const plat = getLumenLegalPlatform().toUpperCase();
    const txCnt = (!isLocked && typeof financeData !== 'undefined' && Array.isArray(financeData?.transactions))
        ? financeData.transactions.filter(t => !t.isDeleted).length
        : 0;
    const regLabel = isLocked ? 'Bloqueados' : txCnt;
    const errLabel = formatSanitizedTechErrors(isLocked);
    return `Lumen v${APP_VERSION} | Plataforma: ${plat} | Bóveda: ${encrypted} | Memoria: ${kb} KB | Registros: ${regLabel} | Pantalla: ${window.innerWidth}x${window.innerHeight} | Errores: ${errLabel}`;
};
window.buildSanitizedTechDiag = buildSanitizedTechDiag;

const copyTechDiagToClipboard = async () => {
    const rawDiagText = buildSanitizedTechDiag();
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(rawDiagText);
            window.showLumenToast?.('Diagnóstico técnico copiado (sin datos financieros)', 'success');
            return;
        }
    } catch (_) {}
    window.openBentoCopyFallbackModal?.(rawDiagText, 'Diagnóstico técnico');
};

const LUMEN_SUPPORT_EMAIL = 'soporte@funcionif.co';
const LUMEN_WHATSAPP_URL = 'https://wa.me/message/6YGAFROB344VI1';
const LUMEN_INSTAGRAM_URL = 'https://www.instagram.com/lumen.appco/';

const LUMEN_WA_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`;
const LUMEN_IG_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>`;
const LUMEN_MAIL_ICON_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`;

const encodeMailParam = (str) => encodeURIComponent(String(str || ''))
    .replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

const _baseOpenUniversalInfoModal = openUniversalInfoModal;
window.openUniversalInfoModal = (sectionKey) => {
    _baseOpenUniversalInfoModal(sectionKey);
    const uModal = document.getElementById('universal-info-modal');
    if (!uModal) return;

    if (sectionKey === 'bug' && !uModal.querySelector('#lumen-bug-whatsapp-card')) {
        const diagLine = typeof buildSanitizedTechDiag === 'function' ? buildSanitizedTechDiag() : `Lumen v${APP_VERSION}`;
        const mailSubject = encodeMailParam(`Soporte Lumen v${APP_VERSION}`);
        const mailBody = encodeMailParam(`Hola equipo de Función IF,\n\nDescribo el reporte o sugerencia:\n\n---\nDiagnóstico técnico:\n${diagLine}`);
        const supportMailHref = `mailto:${LUMEN_SUPPORT_EMAIL}?subject=${mailSubject}&body=${mailBody}`;

        const waCard = document.createElement('section');
        waCard.id = 'lumen-bug-whatsapp-card';
        waCard.className = 'pe-info-block';
        waCard.innerHTML = `
            <div class="pe-section-head">
                <span class="pe-section-label">Canales oficiales de soporte</span>
                <span class="widget-badge good" style="font-size:0.5938rem;">Atención directa</span>
            </div>
            <p class="pe-section-desc" style="margin:0;">
                ¿Tienes dudas, encontraste un error o quieres proponer una mejora? Escríbenos por WhatsApp o envíanos un correo con el diagnóstico técnico (sin saldos).
            </p>
            <div style="display:flex; flex-direction:column; gap:8px;">
                <a href="${LUMEN_WHATSAPP_URL}" target="_blank" rel="noopener noreferrer" class="pe-social-btn" style="width:100%; background:#25D366; color:#0b141a;">
                    ${LUMEN_WA_ICON_SVG}<span>Escribir por WhatsApp</span>
                </a>
                <a href="${supportMailHref}" class="btn btn-secondary" style="width:100%; box-sizing:border-box; display:inline-flex; align-items:center; justify-content:center; gap:7px; text-decoration:none; font-weight:700; font-size:0.7812rem;">
                    ${LUMEN_MAIL_ICON_SVG}<span>${LUMEN_SUPPORT_EMAIL}</span>
                </a>
            </div>
        `;
        const diagBtn = uModal.querySelector('#btn-copy-bug-diag');
        const bugHost = diagBtn?.closest('.glass-sub-box') || uModal.querySelector('#universal-info-body');
        if (diagBtn && bugHost && bugHost.parentElement && bugHost.classList.contains('glass-sub-box')) {
            bugHost.insertAdjacentElement('beforebegin', waCard);
        } else if (bugHost) {
            bugHost.appendChild(waCard);
        }
    }

    if (sectionKey === 'about' && !uModal.querySelector('#lumen-about-social-card')) {
        const socialCard = document.createElement('section');
        socialCard.id = 'lumen-about-social-card';
        socialCard.className = 'pe-info-block';
        socialCard.innerHTML = `
            <div class="pe-section-head">
                <span class="pe-section-label">Comunidad y soporte oficial</span>
            </div>
            <p class="pe-section-desc" style="margin:0;">
                Tips financieros, novedades de versión y atención directa.
            </p>
            <div class="pe-social-grid">
                <a href="${LUMEN_INSTAGRAM_URL}" target="_blank" rel="noopener noreferrer" class="pe-social-btn" style="background:rgba(225, 48, 108, 0.12); color:#e1306c; border:1px solid rgba(225, 48, 108, 0.25);">
                    ${LUMEN_IG_ICON_SVG}<span>@lumen.appco</span>
                </a>
                <a href="${LUMEN_WHATSAPP_URL}" target="_blank" rel="noopener noreferrer" class="pe-social-btn" style="background:rgba(37, 211, 102, 0.12); color:#16a34a; border:1px solid rgba(37, 211, 102, 0.28);">
                    ${LUMEN_WA_ICON_SVG}<span>WhatsApp</span>
                </a>
            </div>
            <a href="mailto:${LUMEN_SUPPORT_EMAIL}" class="btn btn-secondary" style="width:100%; box-sizing:border-box; display:inline-flex; align-items:center; justify-content:center; gap:7px; text-decoration:none; font-size:0.75rem;">
                <span style="color:var(--accent-text, var(--accent)); display:inline-flex;">${LUMEN_MAIL_ICON_SVG}</span><span>${LUMEN_SUPPORT_EMAIL}</span>
            </a>
        `;
        const firstAcc = uModal.querySelector('details.changelog-accordion');
        const aboutHost = uModal.querySelector('#universal-info-body, .modal-content');
        if (firstAcc && firstAcc.parentElement) {
            firstAcc.insertAdjacentElement('beforebegin', socialCard);
        } else if (aboutHost) {
            aboutHost.appendChild(socialCard);
        }
    }

    // Asegura que cualquier enlace externo use protocolo seguro permitido sin filtrar saldos ni cuentas
    uModal.querySelectorAll('a[href]').forEach((link) => {
        const href = String(link.getAttribute('href') || '').trim();
        const isSafeMail = /^mailto:[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\?[a-zA-Z0-9_.%~&=-]*)?$/i.test(href);
        const isSafeWeb = /^https:\/\/funcionif\.github\.io\//i.test(href)
            || /^https:\/\/(?:www\.)?funcionif\.co\//i.test(href)
            || href === 'https://play.google.com/store/apps/details?id=com.funcionif.lumen'
            || href === 'https://www.google.com/policies/privacy/partners/'
            || href === 'https://policies.google.com/privacy'
            || href === 'https://www.apple.com/legal/privacy/es-la/'
            || href === LUMEN_WHATSAPP_URL
            || href === LUMEN_INSTAGRAM_URL;
        if (!isSafeMail && !isSafeWeb) {
            link.removeAttribute('href');
        }
    });

    if (sectionKey === 'storage') {
        const box = uModal.querySelector('.glass-sub-box');
        if (box && !box.querySelector('#btn-copy-storage-diag')) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'btn-copy-storage-diag';
            btn.className = 'btn btn-secondary';
            btn.style.cssText = 'width:100%; margin-top:12px; font-size:0.75rem; padding:10px 12px;';
            btn.textContent = 'Copiar diagnóstico técnico (sin saldos)';
            btn.addEventListener('click', copyTechDiagToClipboard);
            box.appendChild(btn);
        }

        const usedEl = uModal.querySelector('#lumen-storage-used-val');
        const quotaEl = uModal.querySelector('#lumen-storage-quota-val');
        const pctEl = uModal.querySelector('#lumen-storage-pct-val');
        const barEl = uModal.querySelector('#lumen-storage-bar-fill');

        const domKbFallback = parseFloat(usedEl?.getAttribute('data-raw-kb') || '0') || 0;
        const formatFriendlyUsed = (kbVal) => {
            const cleanKb = Math.max(0, Number(kbVal) || 0);
            const mbVal = cleanKb / 1024;
            if (cleanKb >= 1024) {
                return `${mbVal.toFixed(2).replace('.', ',')} MB`;
            }
            return `${mbVal.toFixed(2).replace('.', ',')} MB (${Math.round(cleanKb)} KB)`;
        };

        const applyFallbackQuota = () => {
            if (quotaEl) quotaEl.textContent = 'Amplia (según tu dispositivo)';
        };

        if (window.LumenDB && typeof window.LumenDB.getStorageReport === 'function') {
            window.LumenDB.getStorageReport().then((rep) => {
                if (!rep || !uModal) {
                    applyFallbackQuota();
                    return;
                }
                const usedKbNum = Math.max(Number(rep.idbKB) || 0, Number(rep.localStorageKB) || 0, domKbFallback);
                if (usedEl) usedEl.textContent = formatFriendlyUsed(usedKbNum);

                if (rep.browserQuotaMB && rep.browserQuotaMB > 0) {
                    const quotaLabel = rep.browserQuotaMB >= 1024
                        ? `~${(rep.browserQuotaMB / 1024).toFixed(1).replace('.', ',')} GB`
                        : `~${Math.round(rep.browserQuotaMB).toLocaleString('es-CO')} MB`;
                    if (quotaEl) quotaEl.textContent = quotaLabel;

                    const usedMb = usedKbNum / 1024;
                    const rawPct = (usedMb / rep.browserQuotaMB) * 100;
                    if (pctEl) {
                        pctEl.textContent = rawPct > 0 && rawPct < 0.1
                            ? '< 0,1%'
                            : `${rawPct.toFixed(1).replace('.', ',')}%`;
                    }
                    if (barEl) barEl.style.width = `${Math.min(100, Math.max(1.2, rawPct))}%`;
                } else {
                    applyFallbackQuota();
                }
            }).catch(applyFallbackQuota);
        } else {
            applyFallbackQuota();
        }
    }

    uModal.querySelector('#btn-copy-bug-diag')?.addEventListener('click', copyTechDiagToClipboard);
};

// Accesos sutiles a Instagram y WhatsApp al pie del Menú Lateral (#side-drawer)
const lockHelpDrawerIconColors = (rootEl) => {
    if (!rootEl) return;
    rootEl.querySelectorAll('.drawer-sub-item, .drawer-item').forEach((btn) => {
        const box = btn.querySelector('.drawer-icon-box');
        if (!box) return;
        const txt = (btn.textContent || '').trim().toLowerCase();
        let fixedHex = '';
        if (txt.includes('estado de memoria')) fixedHex = '#0284c7';
        else if (txt.includes('reportar un problema')) fixedHex = '#f59e0b';
        else if (txt.includes('compartir lumen') || btn.id === 'drawer-share-app') fixedHex = '#8b5cf6';
        if (fixedHex) {
            box.style.setProperty('color', fixedHex, 'important');
            box.querySelector('svg')?.style.setProperty('color', fixedHex, 'important');
        }
    });
};

const mountDrawerSocialLinks = () => {
    const drawerScroll = document.querySelector('#side-drawer .drawer-scroll');
    lockHelpDrawerIconColors(drawerScroll);
    if (!drawerScroll || document.getElementById('drawer-social-footer')) return;

    const wrap = document.createElement('div');
    wrap.id = 'drawer-social-footer';
    wrap.style.cssText = 'margin:14px 2px 4px 2px; display:grid; grid-template-columns:1fr 1fr; gap:8px;';
    wrap.innerHTML = `
        <a href="${LUMEN_INSTAGRAM_URL}" target="_blank" rel="noopener noreferrer" style="display:inline-flex; align-items:center; justify-content:center; gap:6px; text-decoration:none; padding:9px 10px; border-radius:14px; font-size:0.75rem; font-weight:700; background:var(--card-inner-bg); color:var(--text-main); border:1px solid var(--border-color);">
            <span style="color:#e1306c; display:inline-flex;">${LUMEN_IG_ICON_SVG}</span><span>Instagram</span>
        </a>
        <a href="${LUMEN_WHATSAPP_URL}" target="_blank" rel="noopener noreferrer" style="display:inline-flex; align-items:center; justify-content:center; gap:6px; text-decoration:none; padding:9px 10px; border-radius:14px; font-size:0.75rem; font-weight:700; background:var(--card-inner-bg); color:var(--text-main); border:1px solid var(--border-color);">
            <span style="color:#25D366; display:inline-flex;">${LUMEN_WA_ICON_SVG}</span><span>WhatsApp</span>
        </a>
    `;
    drawerScroll.appendChild(wrap);
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountDrawerSocialLinks, { once: true });
} else {
    mountDrawerSocialLinks();
}

const replaceVersionInTextNodes = (rootEl) => {
    if (!rootEl) return;
    rootEl.childNodes.forEach((node) => {
        if (node.nodeType === 3 && /v2\.(?:2|3)\.[0-9a-zA-Z-]+/i.test(node.nodeValue || '')) {
            node.nodeValue = node.nodeValue.replace(/v2\.(?:2|3)\.[0-9a-zA-Z-]+/gi, `v${APP_VERSION}`);
        } else if (node.nodeType === 1) {
            replaceVersionInTextNodes(node);
        }
    });
};

const _baseOpenUniversalInfoModalV231 = window.openUniversalInfoModal;
if (typeof _baseOpenUniversalInfoModalV231 === 'function' && !_baseOpenUniversalInfoModalV231._modeHelpWrapped) {
    const wrappedInfoModal = function (sectionKey) {
        const res = _baseOpenUniversalInfoModalV231.apply(this, arguments);
        const uModal = document.getElementById('universal-info-modal');
        if (!uModal) return res;

        if (sectionKey === 'about') {
            uModal.querySelectorAll('details.changelog-accordion:not([data-changelog-v231])').forEach((det) => {
                det.removeAttribute('open');
                const sumSpan = det.querySelector('summary > span:first-child');
                if (sumSpan && /\(actual\)/i.test(sumSpan.textContent || '')) {
                    sumSpan.textContent = sumSpan.textContent.replace(/\s*\(actual\)/ig, '');
                }
            });
            const v231Acc = uModal.querySelector('details.changelog-accordion[data-changelog-v231]');
            const ulTarget = v231Acc?.querySelector('ul');
            if (ulTarget && !ulTarget.dataset.v231Full) {
                ulTarget.dataset.v231Full = '1';
                const extraItems = document.createElement('div');
                extraItems.innerHTML = `
                    <li><b>Lumen en PC (Wi-Fi y Hotspot Local):</b> Conecta tu teléfono Android con cualquier navegador de computador mediante túnel cifrado <b>X25519 + ChaCha20-Poly1305</b>, código temporal de 6 dígitos, QR vectorial local y cero rastro en el disco del PC.</li>
                    <li><b>Lumen Bento Desktop (≥ 1024 px):</b> Barra lateral fija, grilla de 2 a 3 columnas, atajos de teclado (<code>N</code>, <code>/</code>, <code>P</code>, <code>Esc</code>), Drag & Drop de extractos CSV o fotos e impresión PDF ejecutiva A4.</li>
                    <li><b>Comprobantes Cifrados, Comercios y .lumen-pack:</b> Fotos de recibos cifradas con AES-256-GCM incluidas en tus respaldos <code>.lumen</code>, campo <i>Comercio o lugar</i>, Gestor de <code>#Etiquetas</code>, tasa histórica congelada, ingreso diferible al próximo ciclo y paquetes compartidos <code>.lumen-pack</code>.</li>
                    <li><b>Cuentas Pro y Remuneradas (% E.A.):</b> Proyección neta de cuentas remuneradas en Colombia, agrupación por entidad con exención automática de 4x1000 intra-banco, sello de arqueo, cuentas archivadas, monogramas vectoriales y alertas de sobrecupo o vencimiento <code>MM/AA</code>.</li>
                    <li><b>Presupuesto Integral y 5 Vistas de Flujo:</b> Topes por <code>%</code> de ingresos, escalas Diaria · Semanal · Mensual · Anual, Meta de Ahorro del Mes, reorganización Categorías ↔ Subcategorías y vistas <i>Diario · Calendario · Semanal · Mensual · Total</i> en Movimientos.</li>
                `;
                while (extraItems.firstElementChild) {
                    ulTarget.appendChild(extraItems.firstElementChild);
                }
            }
        } else if (sectionKey === 'privacy') {
            const bodyHost = uModal.querySelector('#universal-info-body');
            if (bodyHost && !bodyHost.querySelector('#lumen-privacy-v231-block')) {
                const sec = document.createElement('div');
                sec.id = 'lumen-privacy-v231-block';
                sec.className = 'glass-sub-box';
                sec.style.cssText = 'margin-top:10px; font-size:0.7812rem; line-height:1.48; color:var(--text-muted);';
                sec.innerHTML = `
                    <strong style="display:block; color:var(--text-main); margin-bottom:5px;">Comprobantes cifrados, Paquetes .lumen-pack y Lumen en PC (v${APP_VERSION})</strong>
                    • <b>Comprobantes fotográficos:</b> Las imágenes adjuntas a movimientos se comprimen localmente y se cifran con <b>AES-256-GCM</b> cuando tu bóveda tiene PIN o Clave Maestra, viajando incluidas en tus respaldos <code>.lumen</code>.<br>
                    • <b>Lumen en PC (Red local):</b> En Android, solo cuando activas manualmente <i>Lumen en PC</i>, se inicia un servicio local visible (<code>FOREGROUND_SERVICE_DATA_SYNC</code>) usando <code>ACCESS_NETWORK_STATE</code> únicamente para detectar tu IP privada Wi-Fi o Hotspot (sin permisos de ubicación ni servidores externos). El navegador del computador opera exclusivamente en memoria RAM con cifrado extremo a extremo (<b>X25519 + ChaCha20-Poly1305</b>) y limpia toda la sesión al desconectar o bloquear la bóveda.<br>
                    • <b>Titular y responsable:</b> Función IF • República de Colombia.
                `;
                bodyHost.appendChild(sec);
            }
        } else if (sectionKey === 'terms') {
            const bodyHost = uModal.querySelector('#universal-info-body');
            if (bodyHost && !bodyHost.querySelector('#lumen-terms-v231-block')) {
                const sec = document.createElement('div');
                sec.id = 'lumen-terms-v231-block';
                sec.className = 'glass-sub-box';
                sec.style.cssText = 'margin-top:10px; font-size:0.7812rem; line-height:1.48; color:var(--text-muted);';
                sec.innerHTML = `
                    <strong style="display:block; color:var(--text-main); margin-bottom:5px;">Alcance adicional v${APP_VERSION} (Cuentas Remuneradas, Respaldos y Red Local)</strong>
                    • Las proyecciones de cuentas de ahorro remuneradas (% E.A.), retención en la fuente, escalas presupuestales y simulaciones de Lumi son referenciales y no sustituyen extractos oficiales.<br>
                    • El usuario es responsable de utilizar equipos y redes locales de confianza al activar <i>Lumen en PC</i>, así como de custodiar las contraseñas de sus respaldos <code>.lumen</code>, paquetes parciales <code>.lumen-pack</code> y archivos <code>.zip / .lumen-csv</code> protegidos.<br>
                    • Todos los derechos de propiedad intelectual pertenecen exclusivamente a <b>Función IF</b>.
                `;
                bodyHost.appendChild(sec);
            }
        } else if (sectionKey === 'faq' || sectionKey === 'help') {
            const bodyHost = uModal.querySelector('#universal-info-body');
            if (bodyHost && !bodyHost.querySelector('#lumen-help-v231-card')) {
                const helpCard = document.createElement('div');
                helpCard.id = 'lumen-help-v231-card';
                helpCard.className = 'glass-sub-box';
                helpCard.style.cssText = 'margin-bottom:10px;';
                helpCard.innerHTML = `
                    <strong style="display:block; font-size:0.8438rem; color:var(--text-main); margin-bottom:8px;">Guía rápida • Novedades v${APP_VERSION}</strong>
                    <details class="changelog-accordion" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo uso Lumen en mi computador (Wi-Fi, Hotspot o app instalada en iPhone)?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">• <b>En Android:</b> abre <b>Menú › Lumen en PC › Activar</b>, escanea el QR (o escribe la dirección local) en el navegador del PC e ingresa el código de 6 dígitos (funciona en Wi-Fi o Hotspot sin internet).<br>• <b>En iPhone / iPad (app instalada):</b> abre en tu PC la dirección que muestra <b>Menú › Lumen en PC</b>, escanea el QR entre pantallas con la cámara integrada (o envía por AirDrop) e ingresa los 6 dígitos. Todo opera en RAM con cifrado X25519 y deja <b>0 datos</b> en el disco del PC.</p>
                    </details>
                    <details class="changelog-accordion" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Las fotos de recibos se incluyen en .lumen y cómo funciona el OCR offline?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">Sí. Desde el chip <b>Recibo</b> en <b>+</b>, Lumen comprime la imagen, la cifra con AES-256-GCM y la incluye con verificación de integridad en tus respaldos <code>.lumen</code>. En Android, toca <b>Leer datos</b> para rellenar automáticamente total, comercio y fecha sin conexión a internet.</p>
                    </details>
                    <details class="changelog-accordion" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo funcionan los Modos Esencial, Intermedio y Experto?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">Cambiar de modo desde el pie del menú lateral o <i>Mi Perfil</i> solo muestra u oculta herramientas avanzadas para mantener limpia la interfaz. Ninguna cuenta, movimiento o configuración se borra y tus saldos siguen cuadrando al centavo.</p>
                    </details>
                    <details class="changelog-accordion" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo agrupo cuentas con Bolsillos/CDTs, cuentas remuneradas y USD/EUR?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">En Cuentas activa <b>Agrupar por banco</b> para ver juntas tus cuentas, Bolsillos y CDTs de la misma entidad (con exención 4x1000 intra-banco). En cada cuenta puedes activar <b>Cuenta remunerada (% E.A.)</b>, marcar arqueo (<b>✓ Cuadra hoy</b>) o crear cuentas nativas en <b>USD / EUR</b>.</p>
                    </details>
                    <details class="changelog-accordion" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo uso la vista Ahorros, el Presupuesto por % y las 5 reglas opcionales?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">En <b>Presupuesto › VISTA</b> alterna entre <i>Gastos · Ingresos · Ahorros</i>. En cualquier categoría puedes elegir <b>Monto fijo ($)</b> o <b>% sobre ingresos</b> como complemento, activar cualquiera de las <b>5 reglas guiadas</b> (<i>Base Cero, 50/30/20, Págate Primero, Quincenas o Piso y Capas</i>), cambiar entre 4 escalas y elegir entre 24 íconos SVG.</p>
                    </details>
                    <details class="changelog-accordion" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo funcionan las 5 vistas de Movimientos, TC Caja y re-edición de Splits?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">En <b>Movimientos</b> alterna entre <i>Diario · Calendario · Semanal · Mensual · Total</i>, activa <b>Arrastre</b> de meses anteriores o cambia entre <b>TC: Consumo</b> y <b>TC: Caja</b>. Al abrir cualquier parte de un gasto dividido verás el botón <b>Editar grupo</b> para ajustar toda la división junta.</p>
                    </details>
                    <details class="changelog-accordion">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo exporto a Excel con contraseña opcional y comparto .lumen-pack?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">En <b>Perfil › Respaldo e Importación › Exportar a Excel</b> elige entre 9 periodos y formato <code>;</code> o <code>,</code>; si activas <i>Proteger en .ZIP con contraseña</i>, descarga un <code>.zip</code> estándar compatible con cualquier equipo. Más abajo usa <b>Paquete Compartido (.lumen-pack)</b> para fusionar gastos de un mes, viaje o cuenta con otra persona sin duplicados.</p>
                    </details>
                `;
                bodyHost.prepend(helpCard);
            }

            const activeMode = typeof window.getLumenMode === 'function' ? window.getLumenMode() : 'expert';
            const rank = activeMode === 'essential' ? 1 : (activeMode === 'intermediate' ? 2 : 3);
            if (rank < 3) {
                const evalReqRank = (raw) => {
                    const txt = String(raw || '').toLowerCase();
                    if (/(cdt|cdat|4x1000|gmf|remunerada|lumen-pack|paquete\s+compartido|n[oó]mina|cierre\s+anual|cierre\s+de\s+a[ñn]o|dian|paquete\s+contador|activos\s+fijos|por\s+cobrar)/.test(txt)) return 3;
                    if (/(recurrentes|suscripciones|modo\s+viaje|calendario\s+financiero|rebalanceo)/.test(txt)) return 2;
                    return 1;
                };

                uModal.querySelectorAll('details:not(#lumen-help-v231-card details), .help-card, li').forEach((el) => {
                    const probeTxt = el.tagName === 'DETAILS'
                        ? (el.querySelector('summary')?.textContent || el.textContent)
                        : el.textContent;
                    if (evalReqRank(probeTxt) > rank) {
                        el.classList.add('hidden');
                    }
                });

                uModal.querySelectorAll('.glass-sub-box').forEach((box) => {
                    if (box.querySelectorAll('.glass-sub-box').length > 0) return;
                    const headingTxt = box.querySelector('h4, h3, strong')?.textContent || '';
                    if (headingTxt && evalReqRank(headingTxt) > rank) {
                        box.classList.add('hidden');
                        return;
                    }
                    const items = Array.from(box.querySelectorAll('li, details'));
                    if (items.length > 0 && items.every((it) => it.classList.contains('hidden'))) {
                        box.classList.add('hidden');
                    }
                });
            }
        }
        return res;
    };
    wrappedInfoModal._modeHelpWrapped = true;
    window.openUniversalInfoModal = wrappedInfoModal;
}

const syncAllVersionBadges = () => {
    ['home-version-btn', 'profile-version-btn', 'drawer-version-btn'].forEach((id) => {
        replaceVersionInTextNodes(document.getElementById(id));
    });
    document.querySelectorAll('.version-footer-btn, #auth-overlay .auth-brand-bar span').forEach((el) => {
        replaceVersionInTextNodes(el);
    });
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncAllVersionBadges, { once: true });
} else {
    syncAllVersionBadges();
}

let _whatsNewToastTimer = null;

const checkWhatsNewBanner = () => {
    if (typeof authData === 'undefined' || !authData) return;
    if (document.body?.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.()) return;

    const triggerBioDiscoveryIfNeeded = () => {
        if (typeof window.checkBiometricDiscoveryBanner === 'function') {
            window.checkBiometricDiscoveryBanner();
        }
    };

    const lastSeen = localStorage.getItem('myFinancesLastSeenVersion');
    if (lastSeen === APP_VERSION) {
        triggerBioDiscoveryIfNeeded();
        return;
    }

    localStorage.setItem('myFinancesLastSeenVersion', APP_VERSION);

    let verToast = document.getElementById('lumen-version-whatsnew-toast');
    if (!verToast) {
        verToast = document.createElement('div');
        verToast.id = 'lumen-version-whatsnew-toast';
        verToast.className = 'sw-toast hidden';
        verToast.style.cursor = 'pointer';
        verToast.innerHTML = `${typeof renderIcon === 'function' ? renderIcon('award', 15) : ''}<span></span>`;
        document.body.appendChild(verToast);
        verToast.addEventListener('click', () => {
            if (_whatsNewToastTimer) {
                clearTimeout(_whatsNewToastTimer);
                _whatsNewToastTimer = null;
            }
            verToast.classList.add('hidden');
            window.openUniversalInfoModal('about');
        });
    }

    const span = verToast.querySelector('span:last-child');
    if (span) span.textContent = `Nueva versión v${APP_VERSION} • Ver novedades`;
    verToast.classList.remove('hidden');

    if (_whatsNewToastTimer) clearTimeout(_whatsNewToastTimer);
    _whatsNewToastTimer = setTimeout(() => {
        _whatsNewToastTimer = null;
        verToast.classList.add('hidden');
        triggerBioDiscoveryIfNeeded();
    }, 6500);
};

window.checkWhatsNewBanner = checkWhatsNewBanner;

// ============================================================
// AVISO OBLIGATORIO DE ACTUALIZACIÓN LEGAL (v2.3.1)
// ============================================================
(() => {
    'use strict';

    const REQUIRED_LEGAL_VERSION = '2.3.1';
    const LEGAL_ACCEPT_KEY = 'lumenLegalAcceptedVersion';
    const LEGAL_ACCEPT_AT_KEY = 'lumenLegalAcceptedAt';
    const MODAL_ID = 'lumen-legal-update-modal';

    const isDemoEnv = () => Boolean(window.LUMEN_IS_WEB_DEMO === true);

    const hasAcceptedCurrentLegal = () => {
        if (isDemoEnv()) return true;
        try {
            return localStorage.getItem(LEGAL_ACCEPT_KEY) === REQUIRED_LEGAL_VERSION;
        } catch (_) {
            return false;
        }
    };

    const isSessionReadyForLegalNotice = () => {
        if (isDemoEnv()) return false;
        if (document.body?.classList.contains('app-locked')) return false;
        if (window.LumenSecurity?.isVaultLocked?.()) return false;
        const authOverlay = document.getElementById('auth-overlay');
        if (authOverlay && !authOverlay.classList.contains('hidden')) return false;
        try {
            if (!localStorage.getItem('myFinancesAuth')) return false;
        } catch (_) {
            return false;
        }
        return true;
    };

    const buildLegalUpdateModal = () => {
        let modal = document.getElementById(MODAL_ID);
        if (modal) return modal;

        const iconShield = typeof renderIcon === 'function' ? renderIcon('shield', 20) : '';
        const iconDoc = typeof renderIcon === 'function' ? renderIcon('file-text', 15) : '';
        const iconLock = typeof renderIcon === 'function' ? renderIcon('lock', 15) : '';
        const iconCheck = typeof renderIcon === 'function' ? renderIcon('check-circle', 16) : '';

        modal = document.createElement('div');
        modal.id = MODAL_ID;
        modal.className = 'modal hidden';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'lumen-legal-update-title');
        modal.style.zIndex = '2450';

        modal.innerHTML = `
            <div class="modal-content" style="max-width:460px;">
                <div class="modal-header" style="border-bottom:1px solid var(--border-color); padding-bottom:12px;">
                    <div style="display:flex; align-items:center; gap:10px;">
                        <span style="display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; border-radius:12px; background:rgba(0, 196, 159, 0.14); color:var(--accent); flex-shrink:0;">
                            ${iconShield}
                        </span>
                        <div>
                            <h3 id="lumen-legal-update-title" style="margin:0; font-size:15.5px; line-height:1.25;">Actualizamos nuestras políticas</h3>
                            <p style="margin:2px 0 0 0; font-size:11.5px; color:var(--text-muted);">Lumen v${REQUIRED_LEGAL_VERSION} • Vigente desde el 20 de diciembre de 2026</p>
                        </div>
                    </div>
                </div>

                <div style="font-size:12.5px; line-height:1.55; color:var(--text-main); margin-top:12px;">
                    <p style="margin:0 0 12px 0; color:var(--text-muted);">
                        Antes de continuar usando Lumen, revisa el resumen de los principales cambios en nuestros <b>Términos y Condiciones</b> y <b>Política de Privacidad</b>:
                    </p>

                    <div class="glass-sub-box" style="margin:0 0 12px 0; padding:12px 14px;">
                        <ul style="margin:0; padding-left:18px; display:flex; flex-direction:column; gap:8px;">
                            <li>
                                <b>Privacidad 100% Local-First intacta:</b> tus cuentas, saldos, movimientos, deudas, nómina y el copiloto Lumi siguen viviendo únicamente en tu dispositivo, protegidos con cifrado local <b>AES-256-GCM</b>.
                            </li>
                            <li>
                                <b>Estadísticas de uso anónimas (Firebase Analytics):</b> incorporamos métricas agregadas de navegación (pantallas, botones y modo de uso) para mejorar la app. <b>Nunca</b> se envían saldos, montos, textos libres ni identificador publicitario (<code>AD_ID</code>).
                            </li>
                            <li>
                                <b>Control total en tus manos:</b> puedes activar o desactivar las estadísticas anónimas en cualquier momento desde <b>Mi Perfil › Seguridad y Privacidad</b>.
                            </li>
                            <li>
                                <b>Modos progresivos (v${REQUIRED_LEGAL_VERSION}):</b> incorporamos los modos <i>Esencial</i>, <i>Intermedio</i> y <i>Experto</i>, actualizando la documentación legal conforme a la Ley 1581 de 2012.
                            </li>
                        </ul>
                    </div>

                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:14px;">
                        <button type="button" id="btn-legal-update-read-terms" class="btn btn-secondary" style="padding:10px 8px; border-radius:12px; font-size:12px; font-weight:700; display:inline-flex; align-items:center; justify-content:center; gap:6px;">
                            ${iconDoc}<span>Leer Términos</span>
                        </button>
                        <button type="button" id="btn-legal-update-read-privacy" class="btn btn-secondary" style="padding:10px 8px; border-radius:12px; font-size:12px; font-weight:700; display:inline-flex; align-items:center; justify-content:center; gap:6px;">
                            ${iconLock}<span>Leer Privacidad</span>
                        </button>
                    </div>

                    <button type="button" id="btn-legal-update-accept" class="btn btn-primary" style="width:100%; padding:13px 14px; border-radius:14px; font-size:13.5px; font-weight:800; display:inline-flex; align-items:center; justify-content:center; gap:8px;">
                        ${iconCheck}<span>Aceptar nuevos Términos y Condiciones</span>
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // Evitar cierre accidental por clic en el fondo
        modal.addEventListener('click', (e) => {
            if (e.target === modal) e.stopPropagation();
        });

        modal.querySelector('#btn-legal-update-read-terms')?.addEventListener('click', (e) => {
            e.preventDefault();
            if (typeof window.openUniversalInfoModal === 'function') {
                window.openUniversalInfoModal('terms');
            }
        });

        modal.querySelector('#btn-legal-update-read-privacy')?.addEventListener('click', (e) => {
            e.preventDefault();
            if (typeof window.openUniversalInfoModal === 'function') {
                window.openUniversalInfoModal('privacy');
            }
        });

        modal.querySelector('#btn-legal-update-accept')?.addEventListener('click', () => {
            try {
                localStorage.setItem(LEGAL_ACCEPT_KEY, REQUIRED_LEGAL_VERSION);
                localStorage.setItem(LEGAL_ACCEPT_AT_KEY, new Date().toISOString());
            } catch (_) {}

            modal.classList.add('hidden');

            if (window.LumenTelemetry?.syncModeProperty) {
                window.LumenTelemetry.syncModeProperty();
            }
            if (typeof window.showLumenToast === 'function') {
                window.showLumenToast('Términos y Política de Privacidad v' + REQUIRED_LEGAL_VERSION + ' aceptados');
            }
        });

        return modal;
    };

    const ensureLegalUpdateConsent = () => {
        if (hasAcceptedCurrentLegal()) {
            document.getElementById(MODAL_ID)?.classList.add('hidden');
            return;
        }
        if (!isSessionReadyForLegalNotice()) return;
        const modal = buildLegalUpdateModal();
        modal.classList.remove('hidden');
    };

    // Ocultar si la bóveda se bloquea por inactividad
    window.addEventListener('lumen:vault-locked', () => {
        document.getElementById(MODAL_ID)?.classList.add('hidden');
    });

    const wireLegalUpdateGate = () => {
        if (isDemoEnv()) return;

        // Revisar al iniciar sesión / arrancar
        setTimeout(ensureLegalUpdateConsent, 450);

        // Revisar cada vez que se cierre el overlay de login/onboarding
        const authOverlay = document.getElementById('auth-overlay');
        if (authOverlay && typeof MutationObserver !== 'undefined') {
            const obs = new MutationObserver(() => {
                if (authOverlay.classList.contains('hidden')) {
                    setTimeout(ensureLegalUpdateConsent, 250);
                } else {
                    document.getElementById(MODAL_ID)?.classList.add('hidden');
                }
            });
            obs.observe(authOverlay, { attributes: true, attributeFilter: ['class'] });
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', wireLegalUpdateGate, { once: true });
    } else {
        wireLegalUpdateGate();
    }

    window.hasAcceptedLumenLegalV231 = hasAcceptedCurrentLegal;
    window.ensureLegalUpdateConsent = ensureLegalUpdateConsent;
})();
// ============================================================
// FUENTE ÚNICA LEGAL: LEER privacidad.html Y terminos.html EN EL MODAL
// ============================================================
(() => {
    'use strict';

    const LEGAL_FILE_MAP = Object.freeze({
        terms: './terminos.html',
        privacy: './privacidad.html'
    });
    const legalHtmlCache = new Map();

    const formatExternalLegalHtml = (rawHtml) => {
        const doc = new DOMParser().parseFromString(String(rawHtml || ''), 'text/html');
        const root = doc.querySelector('.card') || doc.body;
        if (!root) return '';

        // Eliminar elementos propios de página web completa
        root.querySelectorAll('script, style, iframe, object, embed, h1, .footer').forEach((el) => el.remove());

        // Adaptar estilos al tema activo de Lumen (Claro / Oscuro / AMOLED)
        root.querySelectorAll('.meta').forEach((el) => {
            el.removeAttribute('class');
            el.setAttribute('style', 'font-size:11px; color:var(--text-muted); background:var(--hover-bg); padding:10px 12px; border-radius:10px; margin:0 0 12px 0; line-height:1.5;');
        });
        root.querySelectorAll('.callout').forEach((el) => {
            el.removeAttribute('class');
            el.setAttribute('style', 'background:rgba(245, 158, 11, 0.08); border-left:3px solid #f59e0b; padding:10px 12px; border-radius:8px; font-size:11.5px; color:var(--text-main); margin:12px 0;');
        });
        root.querySelectorAll('h2, h3, h4').forEach((el) => {
            el.setAttribute('style', 'color:var(--accent); font-size:12.5px; font-weight:800; margin:14px 0 6px 0;');
        });
        root.querySelectorAll('p').forEach((el) => {
            el.setAttribute('style', 'margin:0 0 8px 0;');
        });
        root.querySelectorAll('ul').forEach((el) => {
            el.setAttribute('style', 'margin:0 0 10px 0; padding-left:18px;');
        });
        root.querySelectorAll('li').forEach((el) => {
            el.setAttribute('style', 'margin-bottom:6px;');
        });

        // Sanitizar atributos y enlaces (100% CSP-safe)
        root.querySelectorAll('*').forEach((el) => {
            Array.from(el.attributes).forEach((attr) => {
                if (attr.name.toLowerCase().startsWith('on')) {
                    el.removeAttribute(attr.name);
                }
            });
            if (el.tagName === 'A') {
                const href = String(el.getAttribute('href') || '').trim();
                if (/^(?:https?:|mailto:)/i.test(href)) {
                    el.setAttribute('target', '_blank');
                    el.setAttribute('rel', 'noopener noreferrer');
                    el.setAttribute('style', 'color:var(--accent); font-weight:700; text-decoration:underline;');
                } else {
                    el.removeAttribute('href');
                }
            }
        });

        return `<div class="glass-sub-box" style="font-size:12px; line-height:1.58; margin-bottom:0;">${root.innerHTML}</div>`;
    };

    const loadLegalFileHtml = async (sectionKey) => {
        if (legalHtmlCache.has(sectionKey)) return legalHtmlCache.get(sectionKey);
        const fileUrl = LEGAL_FILE_MAP[sectionKey];
        if (!fileUrl || typeof fetch !== 'function') return null;

        const sep = fileUrl.includes('?') ? '&' : '?';
        const verParam = typeof APP_VERSION === 'string' ? encodeURIComponent(APP_VERSION) : '2.3.1';
        const res = await fetch(`${fileUrl}${sep}v=${verParam}`, { cache: 'no-cache' });
        if (!res.ok) return null;

        const raw = await res.text();
        const formatted = formatExternalLegalHtml(raw);
        if (formatted) legalHtmlCache.set(sectionKey, formatted);
        return formatted || null;
    };

    const prevOpen = window.openUniversalInfoModal;
    if (typeof prevOpen === 'function' && !prevOpen._externalLegalWrapped) {
        const wrappedExternalLegal = function (sectionKey) {
            const out = prevOpen.apply(this, arguments);
            const uModal = document.getElementById('universal-info-modal');
            if (!uModal) return out;

            uModal.dataset.activeInfoSection = String(sectionKey || '');

            if (sectionKey === 'terms' || sectionKey === 'privacy') {
                loadLegalFileHtml(sectionKey)
                    .then((html) => {
                        if (!html) return;
                        if (uModal.dataset.activeInfoSection !== sectionKey) return;
                        const bodyEl = document.getElementById('universal-info-body');
                        if (bodyEl) bodyEl.innerHTML = html;
                    })
                    .catch(() => {
                        // Si falla (ej. apertura directa por file://), se conserva el respaldo de info.js
                    });
            }
            return out;
        };
        wrappedExternalLegal._externalLegalWrapped = true;
        window.openUniversalInfoModal = wrappedExternalLegal;
    }
})();

// === LUMEN_GUIDE_ENGINE_START ===
(function () {
    'use strict';

    const CHECKS_STORAGE_KEY = 'myFinancesGuideChecksV1';
    const CHEVRON_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
    let memChecksFallback = {};

    const readGuideChecks = () => {
        try {
            if (globalThis.LUMEN_IS_WEB_DEMO || globalThis.LUMEN_IS_PC_CLIENT) return memChecksFallback;
            const raw = localStorage.getItem(CHECKS_STORAGE_KEY);
            return raw ? (JSON.parse(raw) || {}) : {};
        } catch (_) {
            return memChecksFallback;
        }
    };

    const writeGuideChecks = (obj) => {
        memChecksFallback = obj || {};
        try {
            if (globalThis.LUMEN_IS_WEB_DEMO || globalThis.LUMEN_IS_PC_CLIENT) return;
            localStorage.setItem(CHECKS_STORAGE_KEY, JSON.stringify(memChecksFallback));
        } catch (_) {}
    };

    const esc = (s) => (window.escapeHtml
        ? window.escapeHtml(String(s ?? ''))
        : String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    const detectDefaultPcView = () => Boolean(
        globalThis.LUMEN_IS_PC_CLIENT === true
        || window.matchMedia?.('(min-width: 1024px)')?.matches
    );

    const openProfileSubview = (btnId) => {
        document.getElementById('profile-trigger-btn')?.click();
        if (btnId) setTimeout(() => document.getElementById(btnId)?.click(), 75);
    };

    const executeSafeGuideJump = (jumpKey) => {
        if (!jumpKey || window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        document.getElementById('universal-info-modal')?.classList.add('hidden');

        setTimeout(() => {
            const clickOrFn = (sel, fn) => {
                if (typeof fn === 'function') { fn(); return; }
                document.querySelector(sel)?.click();
            };
            switch (jumpKey) {
                case 'home': window.switchMainTab?.('home'); break;
                case 'movements': window.switchMainTab?.('movements'); break;
                case 'budget': window.switchMainTab?.('budget'); break;
                case 'new_tx': clickOrFn('#fab-btn', typeof window.openOmniModal === 'function' ? () => window.openOmniModal({ type: 'expense' }) : null); break;
                case 'lumi': clickOrFn('#btn-open-lumi', window.openLumenAssistant); break;
                case 'accounts': clickOrFn('#drawer-accounts', window.openAccountsOverviewFlow); break;
                case 'cards': clickOrFn('#drawer-cards', window.openCardsOverviewFlow); break;
                case 'debts': clickOrFn('#drawer-debts', window.openDebtsOverviewFlow); break;
                case 'cxc': clickOrFn('#dash-receivables-pill', window.openReceivablesModal); break;
                case 'pockets': clickOrFn('#drawer-pockets', window.openPocketsFlow); break;
                case 'cdt': clickOrFn('#drawer-cdt', window.openCdtPortfolioFlow); break;
                case 'assets': clickOrFn('#drawer-assets', window.openAssetsFlow); break;
                case 'recurring': clickOrFn('#drawer-subscriptions', window.openSubscriptionsFlow); break;
                case 'calendar': clickOrFn('#drawer-calendar', window.openFullCalendarModal); break;
                case 'cash_proj': clickOrFn('#drawer-calendar', window.openCashProjectionModal); break;
                case 'health': clickOrFn('#drawer-health', window.openHealthFlow); break;
                case 'analytics': clickOrFn('#drawer-analytics', null); break;
                case 'expenses_month': clickOrFn('#drawer-expenses', null); break;
                case 'trip': clickOrFn('#drawer-trip-mode', null); break;
                case 'card_advisor': clickOrFn('#drawer-card-advisor', window.openCardAdvisorModal); break;
                case 'debt_planner': clickOrFn('#drawer-debt-planner', window.openDebtPlannerFlow); break;
                case 'buyout': clickOrFn('#open-portfolio-buyout-btn', window.openPortfolioBuyoutFlow); break;
                case 'smart_purchase': clickOrFn('#drawer-smart-purchase', window.openSmartPurchaseModal); break;
                case 'credit_sim': clickOrFn('#drawer-credit-sim', window.openCreditSimulatorModal); break;
                case 'credit_compare': clickOrFn('#drawer-credit-compare', window.openCreditCompareModal); break;
                case 'savings_calc': clickOrFn('#drawer-savings-calc', null); break;
                case 'gmf_calc': clickOrFn('#drawer-gmf-calc', null); break;
                case 'recap': clickOrFn('#drawer-month-recap', window.openMonthlyRecapModal); break;
                case 'modes': clickOrFn('.drawer-mode-pill', window.openLumenModeSelector); break;
                case 'pc_bridge': clickOrFn('#drawer-pc-bridge', window.openPcBridgeModal); break;
                case 'trash': clickOrFn('#drawer-trash', null); break;
                case 'storage': window.openUniversalInfoModal?.('storage'); break;
                case 'profile': openProfileSubview(''); break;
                case 'profile_account': if (typeof window.openProfileAccountView === 'function') window.openProfileAccountView(); else openProfileSubview(''); break;
                case 'salary': openProfileSubview('menu-salary-btn'); break;
                case 'tax': openProfileSubview('menu-tax-params-btn'); break;
                case 'calc_opts': openProfileSubview('menu-calc-options-btn'); break;
                case 'currency': openProfileSubview('menu-currency-btn'); break;
                case 'theme': openProfileSubview('menu-theme-btn'); break;
                case 'widgets': openProfileSubview('menu-widgets-btn'); break;
                case 'notifications': openProfileSubview('menu-notifications-btn'); break;
                case 'backup': openProfileSubview('menu-backup-btn'); break;
                case 'security': openProfileSubview('menu-security-btn'); break;
                default: break;
            }
        }, 35);
    };

    // Marco base de teléfono móvil vertical (240 x 304) con barra superior y cápsula flotante inferior
    const wrapMobilePhoneFrame = (innerSvg, showBottomDock = true) => `
        <rect x="10" y="6" width="220" height="292" rx="24" fill="var(--surface-card)" stroke="currentColor" stroke-opacity="0.34" stroke-width="1.8"/>
        <line x1="96" y1="14" x2="144" y2="14" stroke="currentColor" stroke-opacity="0.18" stroke-width="3" stroke-linecap="round"/>
        <line x1="24" y1="30" x2="36" y2="30" stroke="currentColor" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round"/>
        <line x1="44" y1="30" x2="84" y2="30" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/>
        <circle cx="182" cy="30" r="4.5" fill="none" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.3"/>
        <circle cx="198" cy="30" r="4.5" fill="none" stroke="currentColor" stroke-opacity="0.4" stroke-width="1.3"/>
        <circle cx="214" cy="30" r="6" fill="var(--accent)" fill-opacity="0.85"/>
        <line x1="18" y1="42" x2="222" y2="42" stroke="currentColor" stroke-opacity="0.1" stroke-width="1"/>
        ${innerSvg}
        ${showBottomDock ? `
        <rect x="22" y="264" width="154" height="24" rx="12" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.24" stroke-width="1.2"/>
        <rect x="27" y="268" width="52" height="16" rx="8" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.5" stroke-width="1"/>
        <circle cx="102" cy="276" r="3.2" fill="currentColor" fill-opacity="0.35"/>
        <circle cx="130" cy="276" r="3.2" fill="currentColor" fill-opacity="0.35"/>
        <circle cx="158" cy="276" r="3.2" fill="currentColor" fill-opacity="0.35"/>
        <circle cx="202" cy="276" r="12" fill="var(--accent)"/>
        <line x1="197" y1="276" x2="207" y2="276" stroke="var(--accent-ink)" stroke-width="2" stroke-linecap="round"/>
        <line x1="202" y1="271" x2="202" y2="281" stroke="var(--accent-ink)" stroke-width="2" stroke-linecap="round"/>` : ''}
    `;

    // Marco base de Escritorio / Lumen en PC (380 x 216) con sidebar izquierdo y dock derecho
    const wrapDesktopBentoFrame = (innerSvg) => `
        <rect x="8" y="8" width="364" height="200" rx="14" fill="var(--surface-card)" stroke="currentColor" stroke-opacity="0.34" stroke-width="1.7"/>
        <line x1="78" y1="8" x2="78" y2="208" stroke="currentColor" stroke-opacity="0.16" stroke-width="1.2"/>
        <line x1="20" y1="24" x2="58" y2="24" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/>
        <line x1="20" y1="44" x2="64" y2="44" stroke="currentColor" stroke-opacity="0.24" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="20" y1="58" x2="60" y2="58" stroke="currentColor" stroke-opacity="0.24" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="20" y1="72" x2="66" y2="72" stroke="currentColor" stroke-opacity="0.24" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="16" y="184" width="54" height="14" rx="5" fill="var(--accent-soft)"/>
        <line x1="78" y1="32" x2="372" y2="32" stroke="currentColor" stroke-opacity="0.12" stroke-width="1"/>
        <rect x="348" y="76" width="16" height="58" rx="8" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.25" stroke-width="1"/>
        <circle cx="356" cy="148" r="8" fill="var(--accent)"/>
        ${innerSvg}
    `;

    // 9 MÓDULOS VISUALES INTERACTIVOS (63 FUNCIONES NUMERADAS CON COORDENADAS MÓVIL Y PC)
    const SCENES = [
        {
            id: 'tu_resumen',
            label: '1. Tu resumen y Widgets Bento (21)',
            drawMobile: () => wrapMobilePhoneFrame(`
                <line x="24" y="54" x1="24" y1="54" x2="88" y2="54" stroke="currentColor" stroke-opacity="0.7" stroke-width="3.5" stroke-linecap="round"/>
                <rect x="152" y="47" width="66" height="14" rx="7" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.2" stroke-width="1"/>
                <rect x="22" y="66" width="196" height="18" rx="6" fill="var(--sem-danger-soft)" stroke="var(--sem-danger)" stroke-opacity="0.35" stroke-width="1"/>
                <rect x="22" y="90" width="196" height="74" rx="13" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.55" stroke-width="1.5"/>
                <line x1="34" y1="108" x2="124" y2="108" stroke="currentColor" stroke-opacity="0.8" stroke-width="4" stroke-linecap="round"/>
                <line x1="34" y1="121" x2="146" y2="121" stroke="currentColor" stroke-opacity="0.38" stroke-width="2.2" stroke-linecap="round"/>
                <rect x="34" y="131" width="80" height="16" rx="5" fill="var(--surface-card)" fill-opacity="0.7"/>
                <rect x="124" y="131" width="80" height="16" rx="5" fill="var(--surface-card)" fill-opacity="0.7"/>
                <line x1="34" y1="155" x2="198" y2="155" stroke="currentColor" stroke-opacity="0.3" stroke-width="1.8" stroke-linecap="round"/>
                <rect x="22" y="170" width="196" height="50" rx="12" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.2"/>
                <rect x="38" y="192" width="12" height="20" rx="3" fill="var(--accent)"/>
                <rect x="62" y="202" width="12" height="10" rx="3" fill="currentColor" fill-opacity="0.16"/>
                <rect x="86" y="198" width="12" height="14" rx="3" fill="currentColor" fill-opacity="0.16"/>
                <rect x="110" y="204" width="12" height="8" rx="3" fill="currentColor" fill-opacity="0.16"/>
                <rect x="134" y="195" width="12" height="17" rx="3" fill="currentColor" fill-opacity="0.16"/>
                <rect x="158" y="200" width="12" height="12" rx="3" fill="currentColor" fill-opacity="0.16"/>
                <rect x="182" y="196" width="12" height="16" rx="3" fill="currentColor" fill-opacity="0.16"/>
                <rect x="22" y="226" width="196" height="31" rx="10" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.2"/>
            `, true),
            drawDesktop: () => wrapDesktopBentoFrame(`
                <rect x="90" y="42" width="248" height="16" rx="5" fill="var(--sem-danger-soft)" stroke="var(--sem-danger)" stroke-opacity="0.35" stroke-width="1"/>
                <rect x="90" y="64" width="144" height="74" rx="11" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.55" stroke-width="1.4"/>
                <rect x="242" y="64" width="96" height="74" rx="11" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.2"/>
                <rect x="256" y="104" width="8" height="24" rx="2" fill="var(--accent)"/>
                <rect x="272" y="112" width="8" height="16" rx="2" fill="currentColor" fill-opacity="0.18"/>
                <rect x="288" y="108" width="8" height="20" rx="2" fill="currentColor" fill-opacity="0.18"/>
                <rect x="304" y="100" width="8" height="28" rx="2" fill="currentColor" fill-opacity="0.18"/>
                <rect x="90" y="146" width="120" height="50" rx="10" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.2"/>
                <rect x="218" y="146" width="120" height="50" rx="10" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.22" stroke-width="1.2"/>
            `),
            pieces: [
                { mx: 68, my: 106, dx: 126, dy: 82, title: 'Disponible Total y Moneda Secundaria', mode: 'Esencial', what: 'Suma tu liquidez real inmediata (efectivo, cuentas de ahorro/corrientes y billeteras marcadas en Liquidez Total). Si activaste USD o EUR como moneda secundaria, muestra debajo su equivalencia aproximada.', where: 'Tarjeta superior en Tu resumen; tócala para ver el desglose cuenta por cuenta.', jump: 'accounts', jumpLabel: 'Ver Cuentas' },
                { mx: 162, my: 121, dx: 198, dy: 96, title: 'Libre Seguro Hoy y Margen Diario', mode: 'Esencial', what: 'Resta de tu liquidez tus pagos recurrentes pendientes del ciclo, cuotas próximas y ritmo de presupuesto para decirte cuánto puedes gastar hoy sin descuadrarte, más tu margen diario hasta la próxima quincena o nómina.', where: 'Debajo de Disponible Total en Tu resumen.', jump: 'home', jumpLabel: 'Ir a Tu resumen' },
                { mx: 118, my: 144, dx: 160, dy: 124, title: 'Ingresos, Gastos y Deudas a Favor (CxC)', mode: 'Esencial', what: 'Muestra tus ingresos y gastos reales del ciclo (excluyendo transferencias entre tus propias cuentas y reembolsos) junto al acceso directo a lo que terceros te deben (Por cobrar).', where: 'Base de la tarjeta protagonista en Tu resumen.', jump: 'cxc', jumpLabel: 'Abrir Deudas a Favor' },
                { mx: 118, my: 75, dx: 214, dy: 50, title: 'Vencimientos ≤ 3 Días, Viaje y Excedentes', mode: 'Esencial', what: 'Franja inteligente que aparece solo cuando hay vencimientos en 3 días o menos, un Modo Viaje activo, señales del Pulso Diario o excedentes libres del mes anterior por asignar.', where: 'Parte superior de Tu resumen.', jump: 'notifications', jumpLabel: 'Configurar Alertas' },
                { mx: 118, my: 195, dx: 290, dy: 88, title: 'Gastos de la Semana (Lun–Dom)', mode: 'Esencial', what: 'Compara tu consumo de los 7 días de la semana contra la semana previa. Al tocar cualquier barra diaria saltas directo a los movimientos de esa fecha.', where: ' Debajo de Disponible Total en móvil (y a su derecha en escritorio).', jump: 'movements', jumpLabel: 'Ver Movimientos' },
                { mx: 198, my: 30, dx: 330, dy: 20, title: 'Modo Privacidad (****), Campana y Perfil', mode: 'Esencial', what: 'El ojo oculta al instante todos los saldos con asteriscos (tecla P en PC); la campana reúne tus alertas locales; y tu avatar abre Perfil y Configuración.', where: 'Barra superior derecha en toda la app.', jump: 'profile', jumpLabel: 'Abrir Perfil y Configuración' },
                { mx: 120, my: 242, dx: 214, dy: 172, title: '21 Widgets Bento y Barra Flotante (+)', mode: 'Esencial', what: 'Activa, previsualiza con el ojo y reordena hasta 21 widgets especializados (Ordenar / Widgets de Resumen). Abajo tienes la cápsula flotante (Resumen · Movimientos · Presupuesto · Lumi) y el botón (+).', where: 'Sección Tus objetivos y patrimonio y Perfil › Widgets de Resumen.', jump: 'widgets', jumpLabel: 'Gestionar 21 Widgets' }
            ]
        },
        {
            id: 'omnimodal',
            label: '2. Nuevo movimiento (+) · Captura, OCR y Splits',
            drawMobile: () => wrapMobilePhoneFrame(`
                <rect x="22" y="50" width="196" height="20" rx="7" fill="var(--surface-subtle)"/>
                <rect x="25" y="53" width="62" height="14" rx="5" fill="var(--surface-card)" stroke="var(--accent)" stroke-width="1"/>
                <rect x="22" y="75" width="94" height="15" rx="5" fill="none" stroke="currentColor" stroke-opacity="0.24" stroke-dasharray="3 2"/>
                <rect x="122" y="75" width="96" height="15" rx="5" fill="none" stroke="currentColor" stroke-opacity="0.24" stroke-dasharray="3 2"/>
                <rect x="22" y="96" width="196" height="36" rx="10" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.5" stroke-width="1.3"/>
                <rect x="22" y="138" width="95" height="22" rx="7" fill="var(--surface-subtle)"/>
                <rect x="123" y="138" width="95" height="22" rx="7" fill="var(--surface-subtle)"/>
                <rect x="22" y="166" width="196" height="22" rx="7" fill="var(--surface-subtle)"/>
                <rect x="22" y="194" width="128" height="22" rx="7" fill="var(--surface-subtle)"/>
                <rect x="156" y="194" width="62" height="22" rx="7" fill="var(--surface-subtle)" stroke="var(--accent)" stroke-opacity="0.45"/>
                <rect x="22" y="222" width="196" height="20" rx="7" fill="var(--surface-subtle)"/>
                <rect x="22" y="248" width="56" height="24" rx="8" fill="var(--surface-subtle)"/>
                <rect x="84" y="248" width="134" height="24" rx="8" fill="var(--accent)"/>
            `, false),
            drawDesktop: () => wrapDesktopBentoFrame(`
                <rect x="224" y="14" width="142" height="188" rx="12" fill="var(--surface-card)" stroke="var(--accent)" stroke-opacity="0.6" stroke-width="1.6"/>
                <rect x="234" y="34" width="122" height="16" rx="5" fill="var(--surface-subtle)"/>
                <rect x="234" y="55" width="122" height="28" rx="8" fill="var(--accent-soft)"/>
                <rect x="234" y="89" width="58" height="18" rx="5" fill="var(--surface-subtle)"/>
                <rect x="298" y="89" width="58" height="18" rx="5" fill="var(--surface-subtle)"/>
                <rect x="234" y="113" width="122" height="18" rx="5" fill="var(--surface-subtle)"/>
                <rect x="234" y="137" width="76" height="18" rx="5" fill="var(--surface-subtle)"/>
                <rect x="314" y="137" width="42" height="18" rx="5" fill="var(--surface-subtle)"/>
                <rect x="234" y="174" width="38" height="20" rx="6" fill="var(--surface-subtle)"/>
                <rect x="276" y="174" width="80" height="20" rx="6" fill="var(--accent)"/>
            `),
            pieces: [
                { mx: 170, my: 82, dx: 295, dy: 42, title: 'Plantillas 1 Toque y Extractor SMS Offline', mode: 'Intermedio', what: 'Carga gastos repetitivos con un toque o pega el texto del SMS/notificación bancaria (notificaciones o SMS de tu banco o billetera digital) para extraer monto, comercio y fecha 100% sin conexión.', where: 'Franja de chips debajo del selector Gasto / Ingreso / Transferencia en (+).', jump: 'new_tx', jumpLabel: 'Abrir Nuevo movimiento' },
                { mx: 84, my: 114, dx: 295, dy: 69, title: 'Calculadora (+10%) y Multimoneda Congelada', mode: 'Esencial', what: 'Opera sumas/divisiones en el monto (con botón +10% para propinas) y cambia entre COP, USD, EUR o divisa de viaje congelando la tasa histórica aplicada (editable) sin alterar compras pasadas cuando cambie la TRM.', where: 'Tarjeta del monto en (+). En Alertas y Calendario puedes activar que (+) abra directo en el monto.', jump: 'new_tx', jumpLabel: 'Probar calculadora' },
                { mx: 120, my: 149, dx: 295, dy: 98, title: 'Cuenta, Categoría Predictiva, 4×1000 y Duplicados', mode: 'Esencial', what: 'Sugiere categoría según lo que escribes, muestra saldo/cupo real, calcula el 4×1000 (con ajuste inverso si vacías la cuenta), lanza tips de Lumi en vivo y avisa si ya existe un registro igual ese día.', where: 'Selectores Cuenta / Tarjeta y Categoría en (+).', jump: 'new_tx', jumpLabel: 'Registrar en (+)' },
                { mx: 120, my: 177, dx: 295, dy: 122, title: 'Descripción, Comercio / Lugar y Autocompletar', mode: 'Intermedio', what: 'Separa el detalle de la compra del Comercio / Lugar (ej. supermercado, restaurante, transporte) con chips predictivos para consultar luego tus gastos por establecimiento. La memoria de autocompletar se pausa o limpia en Perfil.', where: 'Campos Descripción y Comercio / Lugar dentro de (+).', jump: 'accounts_budget', jumpLabel: 'Cuentas y Presupuesto rápida' },
                { mx: 187, my: 205, dx: 335, dy: 146, title: 'Foto de Recibo AES-256 y Escaneo OCR Offline', mode: 'Intermedio', what: 'Adjunta la foto comprimida de tu factura cifrada con AES-256-GCM (viaja incluida en tus respaldos .lumen). En Android, pulsa "Leer datos" para extraer monto, comercio y fecha por OCR local sin internet.', where: 'Botón Recibo junto a la fecha en (+) o soltando una imagen en PC.', jump: 'new_tx', jumpLabel: 'Adjuntar recibo' },
                { mx: 120, my: 232, dx: 295, dy: 160, title: 'Split Re-editable, Compartido, Vueltos y Reembolso', mode: 'Intermedio', what: 'Divide en varias categorías o cuentas (Split con botón Editar grupo), cobra la parte de terceros (Gasto Compartido → CxC), redondea vueltos a un bolsillo o marca un Ingreso como Reembolso/Cashback sin inflar DIAN.', where: 'Desplegable Opciones adicionales en (+) y switch Reembolso en Ingreso.', jump: 'new_tx', jumpLabel: 'Ver opciones adicionales' },
                { mx: 50, my: 260, dx: 253, dy: 184, title: 'Ráfaga (+ Otro), Programados e Ingreso Diferible', mode: 'Esencial', what: 'Guarda varios recibos seguidos con "+ Otro", agenda pagos futuros como Pendientes (con alarma .ics) o difiere tu sueldo de fin de mes al presupuesto del próximo ciclo sin alterar tu saldo bancario hoy.', where: 'Pie de guardado en (+) y opción de ciclo en la pestaña Ingreso.', jump: 'new_tx', jumpLabel: 'Abrir (+)' }
            ]
        },
        {
            id: 'movimientos_presupuesto',
            label: '3. Movimientos (5 Vistas), Presupuesto y Viajes',
            drawMobile: () => wrapMobilePhoneFrame(`
                <rect x="22" y="48" width="196" height="18" rx="6" fill="var(--surface-subtle)"/>
                <rect x="22" y="72" width="196" height="46" rx="11" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.5"/>
                <rect x="34" y="98" width="172" height="8" rx="4" fill="var(--surface-card)"/>
                <rect x="34" y="98" width="102" height="8" rx="4" fill="var(--accent)"/>
                <line x1="146" y1="94" x2="146" y2="110" stroke="currentColor" stroke-width="2"/>
                <rect x="22" y="124" width="196" height="32" rx="9" fill="var(--surface-subtle)"/>
                <rect x="22" y="162" width="196" height="48" rx="10" fill="var(--surface-subtle)"/>
                <circle cx="36" cy="186" r="6" fill="none" stroke="var(--accent)" stroke-width="1.6"/>
                <line x1="50" y1="180" x2="144" y2="180" stroke="currentColor" stroke-opacity="0.5" stroke-width="2.4" stroke-linecap="round"/>
                <line x1="50" y1="192" x2="116" y2="192" stroke="currentColor" stroke-opacity="0.28" stroke-width="2" stroke-linecap="round"/>
                <rect x="22" y="216" width="95" height="38" rx="10" fill="var(--surface-subtle)"/>
                <rect x="123" y="216" width="95" height="38" rx="10" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.45"/>
            `, true),
            drawDesktop: () => wrapDesktopBentoFrame(`
                <rect x="90" y="42" width="248" height="44" rx="10" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.5"/>
                <rect x="104" y="68" width="220" height="8" rx="4" fill="var(--surface-card)"/>
                <rect x="104" y="68" width="126" height="8" rx="4" fill="var(--accent)"/>
                <rect x="90" y="94" width="120" height="48" rx="9" fill="var(--surface-subtle)"/>
                <rect x="218" y="94" width="120" height="48" rx="9" fill="var(--surface-subtle)"/>
                <rect x="90" y="150" width="154" height="46" rx="9" fill="var(--surface-subtle)"/>
                <rect x="252" y="150" width="86" height="46" rx="9" fill="var(--accent-soft)"/>
            `),
            pieces: [
                { mx: 120, my: 57, dx: 154, dy: 54, title: '5 Vistas en Movimientos, Arrastre y TC Caja', mode: 'Esencial', what: 'Consulta tu historial en vista Diario, Calendario, Semanal, Mensual o Total; activa Arrastre del saldo previo y alterna entre TC: Consumo (fecha de compra) y TC: Caja (pago del extracto).', where: 'Pestaña Movimientos en la barra flotante.', jump: 'movements', jumpLabel: 'Abrir Movimientos' },
                { mx: 38, my: 186, dx: 166, dy: 173, title: 'Conciliación Tap-to-Clear (✓), Lotes y Papelera', mode: 'Esencial', what: 'Puntea con (✓) cada renglón verificado contra tu extracto bancario, confirma varios Pendientes por lote, fusiona etiquetas en el Gestor de #Etiquetas y restaura en cascada desde Papelera.', where: 'Controles superiores de Movimientos y Menú › Papelera.', jump: 'movements', jumpLabel: 'Conciliar historial' },
                { mx: 84, my: 84, dx: 280, dy: 54, title: 'Presupuesto en $ o % y 4 Escalas de Tiempo', mode: 'Intermedio', what: 'Fija topes globales o por categoría/subcategoría en pesos o como % automático de tus ingresos, y léelos en escala Mensual, Diaria, Semanal o Anual con alertas al 80% y 100%.', where: 'Pestaña Presupuesto en la barra flotante.', jump: 'budget', jumpLabel: 'Ir a Presupuesto' },
                { mx: 146, my: 102, dx: 230, dy: 72, title: 'Aguja Hoy, Rollover, Sobregiro y Calibrador', mode: 'Intermedio', what: 'Compara tu ejecución contra el marcador Hoy, arrastra saldos (Rollover +, +/- o limpio), usa Cubrir sobregiro en 1 toque entre categorías y ajusta límites irreales con el Calibrador por medianas.', where: 'Pestaña Presupuesto › barra maestra y menú Opciones.', jump: 'budget', jumpLabel: 'Calibrar Presupuesto' },
                { mx: 120, my: 140, dx: 150, dy: 118, title: 'Meta de Ahorro, Macrogrupos, 24 Íconos y Migración', mode: 'Intermedio', what: 'Sigue tu Meta de Ahorro del Mes, agrupa por Macrogrupos, elige entre 24 íconos SVG, archiva subcategorías temporales o promueve Subcategorías ↔ Categorías migrando su historial.', where: 'Pestaña Presupuesto › Meta de ahorro y edición de categorías.', jump: 'budget', jumpLabel: 'Gestionar Categorías' },
                { mx: 70, my: 235, dx: 278, dy: 118, title: 'Pagos Recurrentes en Doble Vía y Auto-Pago', mode: 'Intermedio', what: 'Arriendo, servicios y suscripciones (semanales a anuales, en COP/USD/EUR) reservan su cupo automáticamente en Presupuesto (prorrateado o en el mes de cobro) con bandeja de auto-pago supervisado.', where: 'Menú › Recurrentes.', jump: 'recurring', jumpLabel: 'Abrir Recurrentes' },
                { mx: 170, my: 235, dx: 295, dy: 173, title: 'Modo Viaje Multidestino (35 Divisas) y en Grupo', mode: 'Intermedio', what: 'Aísla vacaciones de tu presupuesto mensual, auto-etiqueta gastos, define tramos por país en 35 monedas, descuenta de un bolsillo vinculado y liquida gastos en pareja (50/50) o grupo por porcentaje.', where: 'Menú › Modo Viaje.', jump: 'trip', jumpLabel: 'Abrir Modo Viaje' }
            ]
        },
        {
            id: 'cuentas_patrimonio',
            label: '4. Cuentas, Bolsillos, CDTs y Activos Fijos',
            drawMobile: () => wrapMobilePhoneFrame(`
                <rect x="22" y="50" width="196" height="44" rx="11" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.26"/>
                <line x1="34" y1="100" x2="34" y2="156" stroke="var(--accent)" stroke-width="2.2"/>
                <rect x="44" y="98" width="174" height="26" rx="8" fill="var(--surface-subtle)"/>
                <rect x="44" y="130" width="174" height="26" rx="8" fill="var(--surface-subtle)"/>
                <rect x="22" y="164" width="196" height="44" rx="11" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.24"/>
                <rect x="22" y="214" width="196" height="42" rx="11" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.45"/>
            `, true),
            drawDesktop: () => wrapDesktopBentoFrame(`
                <rect x="90" y="42" width="150" height="106" rx="11" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.26"/>
                <line x1="102" y1="84" x2="102" y2="138" stroke="var(--accent)" stroke-width="2"/>
                <rect x="110" y="84" width="120" height="24" rx="7" fill="var(--surface-card)"/>
                <rect x="110" y="114" width="120" height="24" rx="7" fill="var(--surface-card)"/>
                <rect x="248" y="42" width="90" height="106" rx="11" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.26"/>
                <rect x="90" y="156" width="248" height="40" rx="10" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.45"/>
            `),
            pieces: [
                { mx: 68, my: 72, dx: 140, dy: 62, title: 'Agrupar por Banco y Exención 4×1000 Intra-Banco', mode: 'Intermedio', what: 'Anida bajo un mismo banco tus cuentas, billeteras, Bolsillos y CDTs con monogramas oficiales de 30 entidades y exonera automáticamente el 4×1000 al transferir entre cuentas propias del mismo banco.', where: 'Menú › Cuentas › botón Agrupar por banco.', jump: 'accounts', jumpLabel: 'Abrir Cuentas' },
                { mx: 176, my: 72, dx: 212, dy: 62, title: 'Cuentas Remuneradas (% E.A.) y Divisas USD / EUR', mode: 'Experto', what: 'Proyecta intereses netos con capitalización diaria/mensual/anual y retefuente editable (abonables en 1 toque), o crea cuentas con saldo nativo en USD o EUR viendo su equivalente automático en COP.', where: 'Menú › Cuentas › Nueva Cuenta o detalle de cuenta bancaria.', jump: 'accounts', jumpLabel: 'Configurar Cuentas' },
                { mx: 130, my: 111, dx: 170, dy: 96, title: 'Arqueo (✓ Cuadra hoy), Archivo y Cuentas Aisladas', mode: 'Intermedio', what: 'Ajusta saldos o sella fecha y hora de verificación (✓ Cuadra hoy), archiva cuentas cerradas sin perder historial, excluye cuentas de gráficas y contabiliza opcionalmente traslados ilíquidos como gasto/ingreso.', where: 'Dentro del detalle de cualquier cuenta en Menú › Cuentas.', jump: 'accounts', jumpLabel: 'Conciliar Cuenta' },
                { mx: 130, my: 143, dx: 170, dy: 126, title: 'Bolsillos de Ahorro, Libranza y Ganancias', mode: 'Esencial', what: 'Define metas con cuota sugerida automática o descuento por libranza, abona rendimientos (% E.A.), revisa el gráfico Cómo van tus ganancias y ocúltalos opcionalmente de la Hoja de Balance.', where: 'Menú › Ahorro › Bolsillos de Ahorro.', jump: 'pockets', jumpLabel: 'Abrir Bolsillos' },
                { mx: 74, my: 186, dx: 293, dy: 72, title: 'Portafolio Renta Fija (CDT / CDAT)', mode: 'Experto', what: 'Calcula interés compuesto diario (base 360 o 365 días), pagos periódicos o al vencimiento, retención del 4%, rendimiento neto causado a hoy y alertas de madurez para renovar o liquidar.', where: 'Menú › Ahorro › Portafolio CDT / CDAT.', jump: 'cdt', jumpLabel: 'Abrir CDTs' },
                { mx: 176, my: 186, dx: 293, dy: 122, title: 'Activos Fijos, ROI Real y SOAT / Predial', mode: 'Experto', what: 'Controla inmuebles, vehículos o equipos con avalúo comercial, mantenimientos, ROI neto, venta directa y agenda anual de SOAT, Tecnomecánica, Predial, Impuesto Vehicular y Seguro Todo Riesgo con pronto pago.', where: 'Menú › Activos Fijos.', jump: 'assets', jumpLabel: 'Abrir Activos Fijos' },
                { mx: 120, my: 235, dx: 214, dy: 176, title: 'Hoja de Balance Histórica (Máquina del Tiempo)', mode: 'Esencial', what: 'Toca la fecha de corte en la Hoja de Balance para reconstruir con exactitud tus activos, pasivos, solvencia y Patrimonio Neto en cualquier día del pasado.', where: 'Widget Patrimonio y cuentas o Menú › Reportes y Gráficos › Hoja de Balance.', jump: 'analytics', jumpLabel: 'Ver Hoja de Balance' }
            ]
        },
        {
            id: 'tarjetas_deudas',
            label: '5. Tarjetas de Crédito, Préstamos, BNPL y CxC',
            drawMobile: () => wrapMobilePhoneFrame(`
                <rect x="22" y="50" width="196" height="62" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.5"/>
                <rect x="34" y="60" width="22" height="15" rx="3" fill="var(--accent)"/>
                <line x1="34" y1="88" x2="174" y2="88" stroke="currentColor" stroke-opacity="0.55" stroke-width="3" stroke-linecap="round"/>
                <rect x="22" y="118" width="196" height="50" rx="11" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.25"/>
                <rect x="22" y="174" width="196" height="38" rx="10" fill="var(--surface-subtle)"/>
                <rect x="22" y="218" width="95" height="36" rx="10" fill="var(--surface-subtle)"/>
                <rect x="123" y="218" width="95" height="36" rx="10" fill="var(--surface-subtle)"/>
            `, true),
            drawDesktop: () => wrapDesktopBentoFrame(`
                <rect x="90" y="42" width="120" height="72" rx="11" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.5"/>
                <rect x="218" y="42" width="120" height="72" rx="11" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.25"/>
                <rect x="90" y="122" width="248" height="34" rx="9" fill="var(--surface-subtle)"/>
                <rect x="90" y="162" width="120" height="36" rx="9" fill="var(--surface-subtle)"/>
                <rect x="218" y="162" width="120" height="36" rx="9" fill="var(--surface-subtle)"/>
            `),
            pieces: [
                { mx: 74, my: 74, dx: 130, dy: 66, title: 'Extractos a 6 Meses, Cortes y Pago Inteligente', mode: 'Intermedio', what: 'Separa capital, intereses, manejo y seguro según tu día de corte y pago (1 cuota a 0%, método alemán o francés), proyecta 6 meses y permite pagar el extracto o abonar directo a una compra puntual.', where: 'Menú › Tarjetas de Crédito › toca tu tarjeta.', jump: 'cards', jumpLabel: 'Abrir Tarjetas de Crédito' },
                { mx: 180, my: 94, dx: 182, dy: 94, title: 'Convenios de Manejo, Sobrecupo y Vencimiento MM/AA', mode: 'Intermedio', what: 'Exonera la cuota de manejo por convenio fijo, número de compras o ingresos mínimos recibidos en el ciclo; alerta por sobrecupo y avisa antes del vencimiento MM/AA listando suscripciones asociadas.', where: 'Botón de ajustes dentro del detalle de cada Tarjeta de Crédito.', jump: 'cards', jumpLabel: 'Configurar Convenios' },
                { mx: 74, my: 143, dx: 254, dy: 66, title: 'Préstamos Fijos, Educativos y Cargos de Seguro', mode: 'Esencial', what: 'Modela créditos de consumo/vehículo/hipotecarios y educativos por semestre, admitiendo tasas de hasta 4 decimales, cargos fijos mensuales de seguro/otros, libranza, tabla completa y recibos .txt.', where: 'Menú › Deudas y Cobros › Préstamos.', jump: 'debts', jumpLabel: 'Abrir Préstamos' },
                { mx: 176, my: 143, dx: 306, dy: 94, title: 'Cupos Rotativos, BNPL (financiación a plazos) y Fianza', mode: 'Experto', what: 'Calcula con precisión cupos reutilizables y BNPL incluyendo Fianza / Aval + IVA (19%) tanto sumada al capital como descontada al desembolso.', where: 'Menú › Deudas y Cobros › + Nuevo Préstamo o Cupo.', jump: 'debts', jumpLabel: 'Registrar Cupo / BNPL' },
                { mx: 120, my: 193, dx: 214, dy: 139, title: 'Deudas a Favor (CxC), Créditos Puente y PDF', mode: 'Experto', what: 'Lleva cuentas por cobrar por préstamos propios, ventas a crédito, gastos compartidos o por prestar el cupo de tu tarjeta (trasladando cuotas e intereses al deudor), con recordatorios, castigo y Estado de Cuenta PDF.', where: 'Menú › Deudas y Cobros › A Favor (o píldora Por cobrar en Inicio).', jump: 'cxc', jumpLabel: 'Abrir Deudas a Favor' },
                { mx: 70, my: 236, dx: 150, dy: 180, title: 'Simulador Abono Extra: Reducir Plazo vs. Cuota', mode: 'Intermedio', what: 'Antes de abonar a capital en cualquier préstamo o tarjeta, compara exactamente cuántos meses e intereses te ahorras reduciendo plazo frente a reduciendo cuota mensual.', where: 'Dentro del detalle de cada préstamo o tarjeta.', jump: 'debts', jumpLabel: 'Simular Abono Extra' },
                { mx: 170, my: 236, dx: 278, dy: 180, title: 'Planificador Avalancha / Bola de Nieve + Primas', mode: 'Experto', what: 'Construye tu hoja de ruta para salir de deudas combinando tu presupuesto extra mensual con inyecciones de primas salariales y excluyendo obligaciones al 0%.', where: 'Menú › Asesores Inteligentes o botón Planificador en Préstamos.', jump: 'debt_planner', jumpLabel: 'Abrir Planificador' }
            ]
        },
        {
            id: 'asesores_analitica',
            label: '6. Asesores, Salud 0–100, Calendario y Reportes',
            drawMobile: () => wrapMobilePhoneFrame(`
                <rect x="22" y="50" width="95" height="54" rx="11" fill="var(--surface-subtle)"/>
                <circle cx="52" cy="77" r="14" fill="none" stroke="var(--accent)" stroke-width="3"/>
                <rect x="123" y="50" width="95" height="54" rx="11" fill="var(--surface-subtle)"/>
                <polyline points="133,90 152,80 174,85 206,64" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round"/>
                <rect x="22" y="110" width="196" height="46" rx="11" fill="var(--surface-subtle)"/>
                <rect x="22" y="162" width="95" height="42" rx="10" fill="var(--surface-subtle)"/>
                <rect x="123" y="162" width="95" height="42" rx="10" fill="var(--surface-subtle)"/>
                <rect x="22" y="210" width="196" height="44" rx="11" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.45"/>
            `, true),
            drawDesktop: () => wrapDesktopBentoFrame(`
                <rect x="90" y="42" width="120" height="56" rx="10" fill="var(--surface-subtle)"/>
                <circle cx="116" cy="70" r="14" fill="none" stroke="var(--accent)" stroke-width="3"/>
                <rect x="218" y="42" width="120" height="56" rx="10" fill="var(--surface-subtle)"/>
                <polyline points="230,82 254,70 282,76 322,56" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round"/>
                <rect x="90" y="104" width="120" height="44" rx="9" fill="var(--surface-subtle)"/>
                <rect x="218" y="104" width="120" height="44" rx="9" fill="var(--surface-subtle)"/>
                <rect x="90" y="154" width="248" height="42" rx="10" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.45"/>
            `),
            pieces: [
                { mx: 70, my: 77, dx: 150, dy: 70, title: 'Salud Financiera (0–100), Cupo Sano y NBA', mode: 'Esencial', what: 'Evalúa Flujo, Liquidez, Deuda y Solvencia con metas ajustables, calcula tu Capacidad Sana de Endeudamiento mensual y te propone tu Siguiente Mejor Acción (NBA) personalizada.', where: 'Menú › Salud Financiera y Cupo (o widget en Inicio).', jump: 'health', jumpLabel: 'Ver Salud Financiera' },
                { mx: 170, my: 77, dx: 278, dy: 70, title: 'Calendario Financiero y Proyección 15d/30d/60d', mode: 'Intermedio', what: 'Combina el Mapa de Calor Diario (intensidad de gasto y días en $0) con la Proyección de Efectivo día a día para alertarte exactamente en qué fecha futura se apretará tu caja.', where: 'Menú › Calendario Financiero y widget Proyección de caja.', jump: 'calendar', jumpLabel: 'Abrir Calendario' },
                { mx: 120, my: 133, dx: 150, dy: 126, title: '¿Con qué Tarjeta Pago Hoy? y Compra en Horas', mode: 'Intermedio', what: 'El asesor de tarjetas te indica cuál plástico tiene hoy más días al 0% tras su corte; y Compra Inteligente traduce cualquier precio a cuántas horas reales de tu trabajo equivale.', where: 'Menú › Asesores Inteligentes.', jump: 'card_advisor', jumpLabel: 'Abrir Asesores' },
                { mx: 70, my: 183, dx: 278, dy: 126, title: 'Simulador Crédito, Banco A vs. B y Compra Cartera', mode: 'Experto', what: 'Simula préstamos nuevos contra tu capacidad real, enfrenta dos ofertas bancarias lado a lado o selecciona tus deudas actuales para verificar si una Compra de Cartera te ahorra intereses.', where: 'Menú › Asesores Inteligentes.', jump: 'buyout', jumpLabel: 'Simular Compra de Cartera' },
                { mx: 170, my: 183, dx: 144, dy: 175, title: 'Calculadoras de Ahorro Compuesto y 4×1000', mode: 'Intermedio', what: 'Proyecta cuánto crecerá un ahorro periódico con tasa % E.A. o calcula en segundos el 4×1000 directo e inverso antes de mover dinero entre bancos.', where: 'Menú › Asesores Inteligentes.', jump: 'gmf_calc', jumpLabel: 'Abrir Calculadoras' },
                { mx: 84, my: 232, dx: 224, dy: 175, title: '7 Gráficas SVG, Gasto Hormiga y Matriz Anual 12M', mode: 'Esencial', what: 'Analiza Patrimonio, Flujo, Balance, Ritmo Diario, Dona de Categorías, #Etiquetas y Gasto Hormiga, además del Control Anual Matricial de 12 meses (Presupuesto vs. Real).', where: 'Menú › Reportes y Gráficos (y botón Matriz Anual en Presupuesto).', jump: 'analytics', jumpLabel: 'Abrir Reportes y Gráficos' },
                { mx: 180, my: 232, dx: 304, dy: 175, title: 'Resumen del Mes (Recap) y Reporte PDF Ejecutivo A4', mode: 'Intermedio', what: 'Revisa el balance narrativo de tus logros del mes y genera un Reporte PDF Ejecutivo limpio en formato A4 listo para guardar o imprimir (incluso desde Modo Oscuro o AMOLED).', where: 'Menú › Asesores › Resumen del Mes y botón PDF en Reportes y Gráficos.', jump: 'recap', jumpLabel: 'Ver Resumen del Mes' }
            ]
        },
        {
            id: 'nomina_dian',
            label: '7. Nómina CO, Parámetros UVT, 4×1000 y DIAN',
            drawMobile: () => wrapMobilePhoneFrame(`
                <rect x="22" y="50" width="196" height="18" rx="6" fill="var(--surface-subtle)"/>
                <rect x="22" y="74" width="196" height="68" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.48"/>
                <line x1="34" y1="92" x2="144" y2="92" stroke="currentColor" stroke-opacity="0.65" stroke-width="3.2" stroke-linecap="round"/>
                <line x1="34" y1="110" x2="202" y2="110" stroke="currentColor" stroke-opacity="0.24" stroke-width="2"/>
                <line x1="34" y1="126" x2="202" y2="126" stroke="currentColor" stroke-opacity="0.24" stroke-width="2"/>
                <rect x="22" y="148" width="95" height="50" rx="10" fill="var(--surface-subtle)"/>
                <rect x="123" y="148" width="95" height="50" rx="10" fill="var(--surface-subtle)"/>
                <rect x="22" y="204" width="196" height="50" rx="11" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.28"/>
            `, true),
            drawDesktop: () => wrapDesktopBentoFrame(`
                <rect x="90" y="42" width="144" height="96" rx="11" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.48"/>
                <rect x="242" y="42" width="96" height="45" rx="10" fill="var(--surface-subtle)"/>
                <rect x="242" y="93" width="96" height="45" rx="10" fill="var(--surface-subtle)"/>
                <rect x="90" y="146" width="248" height="50" rx="10" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.28"/>
            `),
            pieces: [
                { mx: 120, my: 59, dx: 132, dy: 58, title: 'Mi Desprendible: Ordinario, Integral, Salud, Pensión y FSP', mode: 'Experto', what: 'Liquida salario mensual o quincenal (con días personalizados) y Salario Integral, depurando Salud (4%), Pensión (4%), Fondo de Solidaridad Pensional desde 4 SMMLV y auxilio de transporte.', where: 'Perfil y Configuración › Mi Salario y Proyecciones.', jump: 'salary', jumpLabel: 'Abrir Mi Salario' },
                { mx: 84, my: 108, dx: 196, dy: 82, title: 'Pagos No Salariales (Ley 1393 · 40%), Anticipos y Libranzas', mode: 'Experto', what: 'Registra bonos o auxilios por mes vigilando automáticamente el exceso del 40% (Ley 1393), descuenta anticipos de quincena y cruza libranzas hacia tus préstamos o bolsillos.', where: 'Perfil › Mi Salario y Proyecciones › pestaña Configurar.', jump: 'salary', jumpLabel: 'Configurar Nómina' },
                { mx: 176, my: 126, dx: 162, dy: 118, title: 'Prestaciones a Hoy y Simulador de Negociación Salarial', mode: 'Experto', what: 'Muestra cuánto llevas causado al día de hoy en Prima, Cesantías, Intereses (12%) y Vacaciones, y simula aumentos u ofertas laborales para conocer el neto real tras retefuente y FSP.', where: 'Perfil › Mi Salario y Proyecciones.', jump: 'salary', jumpLabel: 'Simular Aumento' },
                { mx: 70, my: 173, dx: 290, dy: 64, title: 'Retefuente Art. 383 (Proc. 1 y 2) y Parámetros UVT', mode: 'Experto', what: 'Aplica alivios de ley (dependientes, prepagada, vivienda, AFC/FPV, 25% exento hasta 790 UVT y tope 40% / 1.340 UVT) y compara el impacto de cambios de UVT y SMMLV entre años (ej. 2026 vs. 2027).', where: 'Perfil › Parámetros Legales (UVT / SMMLV).', jump: 'tax', jumpLabel: 'Abrir Parámetros Legales' },
                { mx: 170, my: 173, dx: 290, dy: 115, title: 'Cupos Exentos 4×1000 (350 UVT Banco / 65 UVT Billeteras)', mode: 'Experto', what: 'Respeta la norma colombiana: 1 cuenta de ahorros marcada exenta hasta 350 UVT/mes, depósitos de bajo monto con 65 UVT/mes propios y alerta preventiva al consumir el 80%.', where: 'Detalle de cuenta bancaria y widget 4×1000 y Radar DIAN.', jump: 'accounts', jumpLabel: 'Revisar 4×1000' },
                { mx: 74, my: 229, dx: 156, dy: 171, title: 'Radar Tributario DIAN (Topes 1.400 y 4.500 UVT)', mode: 'Experto', what: 'Monitorea tu avance anual frente a los 5 topes de declaración de renta: Patrimonio Bruto (4.500 UVT), Ingresos Brutos, Consumos TC, Compras y Consignaciones (1.400 UVT).', where: 'Widget 4×1000 y Radar DIAN o Perfil › Mi Salario / Parámetros.', jump: 'tax', jumpLabel: 'Ver Radar DIAN' },
                { mx: 176, my: 229, dx: 274, dy: 171, title: 'Paquete Cifrado para el Contador (.lumen-csv)', mode: 'Experto', what: 'Consolida ingresos, deducciones, 4×1000 certificado y saldos a 31 de diciembre en un sobre cifrado AES-256 (.lumen-csv) listo para desbloquear en Excel cuando lo entregues.', where: 'Sección Radar DIAN y Perfil › Copia de Seguridad.', jump: 'backup', jumpLabel: 'Exportar Paquete' }
            ]
        },
        {
            id: 'perfil_seguridad_datos',
            label: '8. Perfil, Opciones, Seguridad AES-256 y Respaldos',
            drawMobile: () => wrapMobilePhoneFrame(`
                <rect x="22" y="50" width="196" height="42" rx="11" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.5"/>
                <circle cx="42" cy="71" r="11" fill="var(--accent)"/>
                <rect x="22" y="98" width="95" height="46" rx="10" fill="var(--surface-subtle)"/>
                <rect x="123" y="98" width="95" height="46" rx="10" fill="var(--surface-subtle)"/>
                <rect x="22" y="150" width="196" height="48" rx="10" fill="var(--surface-subtle)"/>
                <rect x="22" y="204" width="95" height="50" rx="10" fill="var(--surface-subtle)"/>
                <rect x="123" y="204" width="95" height="50" rx="10" fill="var(--surface-subtle)"/>
            `, true),
            drawDesktop: () => wrapDesktopBentoFrame(`
                <rect x="224" y="14" width="142" height="188" rx="12" fill="var(--surface-card)" stroke="currentColor" stroke-opacity="0.38" stroke-width="1.5"/>
                <rect x="234" y="26" width="122" height="32" rx="9" fill="var(--accent-soft)"/>
                <rect x="234" y="64" width="122" height="26" rx="7" fill="var(--surface-subtle)"/>
                <rect x="234" y="96" width="122" height="26" rx="7" fill="var(--surface-subtle)"/>
                <rect x="234" y="128" width="122" height="26" rx="7" fill="var(--surface-subtle)"/>
                <rect x="234" y="160" width="122" height="30" rx="7" fill="var(--surface-subtle)"/>
            `),
            pieces: [
                { mx: 120, my: 71, dx: 295, dy: 42, title: 'Mi Perfil y Modos (Esencial, Intermedio, Experto)', mode: 'Esencial', what: 'Personaliza tu nombre, foto con recorte circular y cambia tu Nivel de Uso (con matriz comparativa de los 16 módulos) sin que se borre ningún dato ni cambien tus saldos.', where: 'Perfil y Configuración › tarjeta superior Hola, [Tu Nombre].', jump: 'profile_account', jumpLabel: 'Abrir Mi Perfil' },
                { mx: 70, my: 121, dx: 264, dy: 77, title: 'Opciones de Cálculo y Formato de Moneda / TRM', mode: 'Intermedio', what: 'Elige amortización de tarjetas (Abono fijo a capital o Cuota fija), 1 cuota 0%, base CDT 360/365d y redondeo 4×1000; configura decimales, abreviación k/M, tasas TRM offline y moneda secundaria.', where: 'Perfil › Opciones de Cálculo y Perfil › Formato de Moneda.', jump: 'calc_opts', jumpLabel: 'Ver Opciones de Cálculo' },
                { mx: 170, my: 121, dx: 326, dy: 77, title: 'Personalización Visual (Estudio Armónico WCAG AA)', mode: 'Esencial', what: 'Alterna entre Claro, Oscuro y Negro AMOLED, personaliza colores del Hero, acento, lienzo y colores mate por entidad con contraste legible garantizado y ajusta la velocidad de animaciones.', where: 'Perfil › Personalización Visual.', jump: 'theme', jumpLabel: 'Personalizar Colores' },
                { mx: 120, my: 174, dx: 295, dy: 109, title: 'Bóveda AES-256-GCM, Biometría y Código IF-XXXX-XX', mode: 'Esencial', what: 'Cifra en disco con 210.000 iteraciones usando PIN, Clave Maestra alfanumérica y Huella/Face ID, con bloqueo a los 30 s, escudo anti-capturas Android y código local de recuperación IF-XXXX-XX.', where: 'Perfil › Seguridad y PIN.', jump: 'security', jumpLabel: 'Abrir Seguridad y PIN' },
                { mx: 70, my: 229, dx: 264, dy: 141, title: 'Respaldo .lumen con Fotos y Restauración Selectiva', mode: 'Esencial', what: 'Exporta toda tu bóveda cifrada (incluyendo fotos de recibos y manifiesto verificador de integridad) y restaura eligiendo exactamente qué módulos recuperar con protección anti-errores.', where: 'Perfil › Copia de Seguridad › Exportar / Restaurar.', jump: 'backup', jumpLabel: 'Abrir Copia de Seguridad' },
                { mx: 170, my: 218, dx: 326, dy: 141, title: 'Excel (.csv / .lumen-csv) y Paquete .lumen-pack', mode: 'Intermedio', what: 'Descarga movimientos en Excel (.csv Latam ; o Estándar ,) libre o en sobre cifrado (.lumen-csv), importa plantillas masivas o comparte un mes/viaje/cuenta con .lumen-pack sin duplicados.', where: 'Perfil › Copia de Seguridad.', jump: 'backup', jumpLabel: 'Exportar / Compartir' },
                { mx: 170, my: 244, dx: 295, dy: 175, title: 'Cierre de Año en IndexedDB y Estado de Memoria', mode: 'Experto', what: 'Archiva años cerrados cifrados en IndexedDB (con buscador instantáneo y opción de restaurar el año) y audita el espacio ocupado en Centro de Ayuda › Estado de Memoria.', where: 'Perfil › Copia de Seguridad › Cierre de Año y Centro de Ayuda.', jump: 'storage', jumpLabel: 'Ver Estado de Memoria' }
            ]
        },
        {
            id: 'lumi_pc_desktop',
            label: '9. Asistente Lumi (64) y Lumen en PC',
            drawMobile: () => wrapMobilePhoneFrame(`
                <rect x="22" y="50" width="196" height="58" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.5"/>
                <rect x="22" y="114" width="142" height="24" rx="10" fill="var(--surface-subtle)"/>
                <rect x="76" y="144" width="142" height="24" rx="10" fill="var(--accent-soft)"/>
                <rect x="22" y="176" width="196" height="78" rx="12" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.28"/>
                <rect x="36" y="192" width="54" height="46" rx="8" fill="var(--surface-card)" stroke="currentColor" stroke-opacity="0.35"/>
                <line x1="96" y1="215" x2="124" y2="215" stroke="var(--accent)" stroke-width="2.2" stroke-dasharray="4 3"/>
                <rect x="128" y="190" width="76" height="50" rx="8" fill="var(--surface-card)" stroke="currentColor" stroke-opacity="0.35"/>
            `, true),
            drawDesktop: () => wrapDesktopBentoFrame(`
                <rect x="94" y="48" width="64" height="106" rx="11" fill="var(--surface-subtle)" stroke="currentColor" stroke-opacity="0.35"/>
                <line x1="164" y1="100" x2="204" y2="100" stroke="var(--accent)" stroke-width="2.4" stroke-dasharray="5 3"/>
                <rect x="210" y="44" width="126" height="114" rx="11" fill="var(--accent-soft)" stroke="var(--accent)" stroke-opacity="0.55"/>
                <rect x="94" y="166" width="242" height="28" rx="8" fill="var(--surface-subtle)"/>
            `),
            pieces: [
                { mx: 78, my: 78, dx: 246, dy: 72, title: 'Asistente Lumi: 64 Habilidades 100% Offline', mode: 'Esencial', what: 'Responde sin internet sobre tu Libre Seguro Hoy, cuánto gastaste en un comercio o #etiqueta, anomalías de 90 días, qué tarjeta usar, simulaciones de CDT/crédito, cuentas remuneradas y nómina.', where: 'Ícono de destellos (✦) en la barra flotante.', jump: 'lumi', jumpLabel: 'Hablar con Lumi' },
                { mx: 170, my: 126, dx: 304, dy: 72, title: 'Chips Contextuales y Puente entre Modos', mode: 'Esencial', what: 'Lumi adapta sus preguntas rápidas a la pantalla que estás mirando y, si preguntas por una herramienta de un modo superior (ej. prima o 4×1000 estando en Esencial), te ofrece activarlo en 1 toque.', where: 'Dentro del panel de Lumi.', jump: 'lumi', jumpLabel: 'Probar sugerencias' },
                { mx: 63, my: 215, dx: 126, dy: 82, title: 'Lumen en PC en Android (Wi-Fi o Hotspot sin Internet)', mode: 'Esencial', what: 'En la app Android levanta un puente local directo: escaneas 1 QR (o abres la IP local) en el navegador del PC, digitas 6 dígitos y sincroniza en vivo incluso con Hotspot sin datos móviles.', where: 'Menú › Lumen en PC.', jump: 'pc_bridge', jumpLabel: 'Abrir Lumen en PC' },
                { mx: 110, my: 215, dx: 184, dy: 100, title: 'Lumen en PC en iPhone / iPad (app instalada · WebRTC P2P con QR)', mode: 'Esencial', what: 'Conecta tu iPhone o iPad con el PC en la misma red Wi-Fi mediante túnel directo WebRTC sin servidores externos, escaneando el QR entre pantallas o en 1 toque con AirDrop / Portapapeles.', where: 'Menú › Lumen en PC (abriendo en el computador el enlace que allí se indica).', jump: 'pc_bridge', jumpLabel: 'Conectar con PC' },
                { mx: 166, my: 204, dx: 273, dy: 112, title: 'Cifrado X25519 y Cero Rastro en el Disco del PC', mode: 'Esencial', what: 'La sesión del navegador invitado vive 100% en memoria RAM cifrada con X25519 + ChaCha20-Poly1305. Al pulsar Desconectar o bloquear tu teléfono, el PC purga todo al instante (Fail-Closed).', where: 'Automático en todas las sesiones de Lumen en PC.', jump: 'pc_bridge', jumpLabel: 'Ver estado de puente' },
                { mx: 166, my: 232, dx: 356, dy: 112, title: 'Bento Desktop, Dock Derecho y Paneles Laterales', mode: 'Esencial', what: 'En pantallas ≥ 1024 px activa barra lateral izquierda, grilla Bento 12 columnas, dock flotante derecho y paneles acoplados a la derecha (Perfil, Lumi, Nuevo movimiento y módulos) donde ya está tu cursor.', where: 'Automático en computador o al conectar Lumen en PC.', jump: 'home', jumpLabel: 'Ver Tablero' },
                { mx: 120, my: 156, dx: 215, dy: 180, title: 'Salto Rápido Ctrl+K, Atajos (N, /, P, Esc) y Drag & Drop', mode: 'Esencial', what: 'En computador pulsa Ctrl+K para saltar a cualquier cuenta o módulo con teclado, usa N (nuevo), / (buscar), P (privacidad) y Esc (cerrar), o arrastra archivos .CSV, fotos de recibos y respaldos .lumen.', where: 'Disponible en toda la vista de escritorio.', jump: 'home', jumpLabel: 'Ir al Tablero' }
            ]
        }
    ];

    const renderSceneSvg = (scene, activeFeatIdx, useDesktopSchema) => {
        const isDesk = Boolean(useDesktopSchema);
        const vb = isDesk ? '0 0 380 216' : '0 0 240 304';
        const baseMarkup = isDesk ? scene.drawDesktop() : scene.drawMobile();
        const nodesHtml = scene.pieces.map((feat, idx) => {
            const cx = isDesk ? feat.dx : feat.mx;
            const cy = isDesk ? feat.dy : feat.my;
            const isAct = idx === activeFeatIdx;
            return isAct
                ? `<g class="lvg-hotspot is-active" data-lvg-feat="${idx}" role="button" tabindex="0" aria-label="${idx + 1}. ${esc(feat.title)}">
                       <circle cx="${cx}" cy="${cy}" r="15.5" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.8"/>
                       <circle cx="${cx}" cy="${cy}" r="10.8" fill="var(--accent)" stroke="var(--surface-card)" stroke-width="1.5"/>
                       <text x="${cx}" y="${cy + 3.7}" text-anchor="middle" font-size="10.5" font-weight="800" fill="var(--accent-ink)">${idx + 1}</text>
                   </g>`
                : `<g class="lvg-hotspot" data-lvg-feat="${idx}" role="button" tabindex="0" aria-label="${idx + 1}. ${esc(feat.title)}">
                       <circle cx="${cx}" cy="${cy}" r="10.4" fill="var(--surface-card)" stroke="currentColor" stroke-width="1.7"/>
                       <text x="${cx}" y="${cy + 3.6}" text-anchor="middle" font-size="10" font-weight="800" fill="currentColor">${idx + 1}</text>
                   </g>`;
        }).join('');

        return `<svg class="lvg-svg-canvas${isDesk ? ' is-desktop-schema' : ''}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-label="Esquema interactivo de ${esc(scene.label)}">
            ${baseMarkup}
            ${nodesHtml}
        </svg>`;
    };

    const getCatalogData = () => {
        const ext = globalThis.LUMEN_GUIDE_EXTRA_DATA || {};
        return {
            cases: Array.isArray(ext.cases) ? ext.cases : [],
            checklists: Array.isArray(ext.checklists) ? ext.checklists : [],
            glossary: Array.isArray(ext.glossary) ? ext.glossary : [],
            novelties: Array.isArray(ext.novelties) ? ext.novelties : [],
            chapters: Array.isArray(ext.chapters) ? ext.chapters : []
        };
    };

    const mountInteractiveLumenGuide = (uModal) => {
        const bodyHost = uModal?.querySelector('#universal-info-body');
        if (!bodyHost) return;

        // Nombre 100% unificado con Centro de Ayuda y Lanzador Ctrl+K
        const titleEl = uModal.querySelector('#universal-info-title');
        if (titleEl) titleEl.textContent = 'Guía Rápida y FAQ';
        const headCopy = uModal.querySelector('.sim-sheet-head-copy');
        if (headCopy) {
            let sub = headCopy.querySelector('#universal-info-subtitle');
            if (!sub) {
                sub = document.createElement('small');
                sub.id = 'universal-info-subtitle';
                headCopy.appendChild(sub);
            }
            sub.textContent = 'Todas las funciones de Lumen paso a paso';
        }

        const state = {
            tab: 'screens',
            sceneIdx: 0,
            featIdx: 0,
            pcSchema: detectDefaultPcView(),
            faqSubMode: 'cases',
            checklistIdx: 0,
            casesQuery: '',
            glossaryQuery: '',
            manualQuery: ''
        };

        const isLocked = () => Boolean(window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked'));

        const renderActivePane = (paneHost) => {
            if (!paneHost) return;
            const cat = getCatalogData();

            if (state.tab === 'screens') {
                const scene = SCENES[state.sceneIdx] || SCENES[0];
                const feat = scene.pieces[state.featIdx] || scene.pieces[0];
                const canJump = Boolean(feat.jump && !isLocked());

                paneHost.innerHTML = `
                    <div class="lvg-select-wrap">
                        <select id="lvg-scene-select" class="lvg-scene-select" aria-label="Elegir módulo de Lumen">
                            ${SCENES.map((sc, i) => `<option value="${i}"${i === state.sceneIdx ? ' selected' : ''}>${esc(sc.label)}</option>`).join('')}
                        </select>
                        <span class="lvg-select-chev" aria-hidden="true">${CHEVRON_SVG}</span>
                    </div>

                    <div class="lvg-diagram-box">
                        <div style="width:100%; display:flex; align-items:center; justify-content:space-between; gap:8px;">
                            <small style="font-size:0.6875rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.3px;">
                                Esquema ${state.pcSchema ? 'Lumen en PC' : 'Lumen Móvil'}
                            </small>
                            <button type="button" id="lvg-toggle-device-schema" class="mini-action-btn" style="padding:3px 9px; font-size:0.6875rem;">
                                Ver vista ${state.pcSchema ? 'Móvil' : 'PC'}
                            </button>
                        </div>
                        ${renderSceneSvg(scene, state.featIdx, state.pcSchema)}
                        <span class="lvg-diagram-caption">Toca un número (1–7) arriba o selecciona una función de la lista</span>
                    </div>

                    <article class="lvg-detail-card" aria-live="polite">
                        <div class="lvg-detail-head">
                            <div class="lvg-detail-title-wrap">
                                <span class="lvg-num-badge">${state.featIdx + 1}</span>
                                <strong style="font-size:0.8594rem; color:var(--text-main); line-height:1.25;">${esc(feat.title)}</strong>
                            </div>
                            <span class="lvg-mode-tag">Modo ${esc(feat.mode)}</span>
                        </div>
                        <p class="lvg-detail-body">${esc(feat.what)}</p>
                        <p class="lvg-detail-where"><strong style="color:var(--text-main);">Dónde ubicarla:</strong> ${esc(feat.where)}</p>
                        ${canJump ? `<button type="button" class="lvg-jump-btn" data-lvg-jump="${esc(feat.jump)}"><span>${esc(feat.jumpLabel || 'Abrir en Lumen')}</span><span aria-hidden="true">›</span></button>` : ''}
                    </article>

                    <div class="lvg-points-grid" role="tablist" aria-label="Funciones numeradas de esta pantalla">
                        ${scene.pieces.map((p, idx) => `
                            <button type="button" class="lvg-point-row${idx === state.featIdx ? ' is-active' : ''}" data-lvg-feat="${idx}">
                                <span class="lvg-point-idx">${idx + 1}</span>
                                <span class="lvg-point-lbl">${esc(p.title)}</span>
                            </button>
                        `).join('')}
                    </div>
                `;
                return;
            }

            if (state.tab === 'faq') {
                const isHabits = state.faqSubMode === 'habits';
                let innerHtml = '';

                if (!isHabits) {
                    const q = norm(state.casesQuery);
                    const list = !q ? cat.cases : cat.cases.filter((c) => norm(`${c.q} ${c.a}`).includes(q));
                    innerHtml = `
                        <input type="search" id="lvg-cases-search" class="lvg-search-input" placeholder="Buscar pregunta (ej. descuadre, amigos, cashback, fianza, 4x1000, Excel...)" value="${esc(state.casesQuery)}">
                        <div style="display:flex; flex-direction:column; gap:8px;">
                            ${list.length === 0 ? `<div class="extra-widget-empty">Sin resultados aquí. Prueba en la pestaña Manual.</div>` : list.map((c, idx) => `
                                <details class="lvg-case-card"${idx === 0 || q ? ' open' : ''}>
                                    <summary><span>${esc(c.q)}</span><span style="color:var(--text-muted);">▾</span></summary>
                                    <div style="margin-top:9px; padding-top:9px; border-top:1px solid var(--border-color); font-size:0.7656rem; color:var(--text-muted); line-height:1.52; display:flex; flex-direction:column; gap:8px;">
                                        <div>${c.a}</div>
                                        ${(!isLocked() && c.jump) ? `<button type="button" class="lvg-jump-btn" data-lvg-jump="${esc(c.jump)}"><span>${esc(c.jumpLbl || 'Abrir ahora')}</span><span aria-hidden="true">›</span></button>` : ''}
                                    </div>
                                </details>
                            `).join('')}
                        </div>
                    `;
                } else {
                    const routine = cat.checklists[state.checklistIdx] || cat.checklists[0];
                    if (!routine) {
                        innerHtml = `<div class="extra-widget-empty">Completa la Entrega 3 para cargar las rutinas.</div>`;
                    } else {
                        const checks = readGuideChecks();
                        const doneCount = routine.items.filter((it) => Boolean(checks[it.id])).length;
                        const pct = Math.round((doneCount / Math.max(1, routine.items.length)) * 100);
                        innerHtml = `
                            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                                <div class="lvg-select-wrap">
                                    <select id="lvg-checklist-select" class="lvg-scene-select" aria-label="Elegir rutina">
                                        ${cat.checklists.map((cl, i) => `<option value="${i}"${i === state.checklistIdx ? ' selected' : ''}>${esc(cl.label)}</option>`).join('')}
                                    </select>
                                    <span class="lvg-select-chev" aria-hidden="true">${CHEVRON_SVG}</span>
                                </div>
                                <button type="button" id="lvg-reset-checklist-btn" class="mini-action-btn" style="flex-shrink:0; font-size:0.7188rem;">Reiniciar</button>
                            </div>
                            <div class="glass-sub-box" style="margin:0; padding:10px 12px;">
                                <div style="display:flex; justify-content:space-between; font-size:0.75rem; font-weight:800; margin-bottom:6px;">
                                    <span>Progreso</span>
                                    <span style="color:var(--accent-text, var(--accent));">${doneCount}/${routine.items.length} (${pct}%)</span>
                                </div>
                                <div class="lvg-progress-track"><div class="lvg-progress-fill" style="width:${pct}%;"></div></div>
                            </div>
                            <div style="display:flex; flex-direction:column; gap:7px;">
                                ${routine.items.map((it) => {
                                    const checked = Boolean(checks[it.id]);
                                    return `
                                        <label class="lvg-check-item${checked ? ' is-done' : ''}">
                                            <input type="checkbox" data-lvg-check="${esc(it.id)}"${checked ? ' checked' : ''}>
                                            <div style="min-width:0;">
                                                <strong style="display:block; font-size:0.8125rem; color:var(--text-main); line-height:1.3;${checked ? ' text-decoration:line-through; opacity:0.78;' : ''}">${esc(it.title)}</strong>
                                                <small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.38; margin-top:2px;">${esc(it.sub)}</small>
                                            </div>
                                        </label>
                                    `;
                                }).join('')}
                            </div>
                        `;
                    }
                }

                paneHost.innerHTML = `
                    <div class="segmented-control" role="tablist" aria-label="Tipo de guía práctica">
                        <button type="button" class="segmented-btn${!isHabits ? ' active' : ''}" data-lvg-faq-sub="cases">Preguntas frecuentes</button>
                        <button type="button" class="segmented-btn${isHabits ? ' active' : ''}" data-lvg-faq-sub="habits">Rutinas y cierres</button>
                    </div>
                    ${innerHtml}
                `;
                return;
            }

            if (state.tab === 'glossary') {
                const q = norm(state.glossaryQuery);
                const list = !q ? cat.glossary : cat.glossary.filter((g) => norm(`${g.term} ${g.plain}`).includes(q));
                paneHost.innerHTML = `
                    <input type="search" id="lvg-glossary-search" class="lvg-search-input" placeholder="Buscar término (ej. E.A., corte, UVT, 4x1000, fianza, rollover, AES...)" value="${esc(state.glossaryQuery)}">
                    <div style="display:flex; flex-direction:column; gap:8px;">
                        ${list.length === 0 ? `<div class="extra-widget-empty">Sin coincidencias para ese término.</div>` : list.map((g) => `
                            <article class="lvg-glossary-card">
                                <strong style="font-size:0.8125rem; color:var(--accent-text, var(--accent));">${esc(g.term)}</strong>
                                <p style="margin:0; font-size:0.7656rem; color:var(--text-main); line-height:1.5;">${esc(g.plain)}</p>
                            </article>
                        `).join('')}
                    </div>
                `;
                return;
            }

            const q = norm(state.manualQuery);
            const filteredNovelties = !q ? cat.novelties : cat.novelties.filter((n) => norm(`${n.q} ${n.a}`).includes(q));
            const filteredChapters = cat.chapters.map((ch) => {
                if (!q || norm(ch.title).includes(q)) return { ...ch, matchedParagraphs: ch.paragraphs };
                const mp = ch.paragraphs.filter((p) => norm(p).includes(q));
                return mp.length > 0 ? { ...ch, matchedParagraphs: mp } : null;
            }).filter(Boolean);

            paneHost.innerHTML = `
                <input type="search" id="lvg-manual-search" class="lvg-search-input" placeholder="Buscar cualquier función en Lumen (ej. SMS, SOAT, libranza, Tap-to-Clear, TRM, CDT...)" value="${esc(state.manualQuery)}">

                ${filteredNovelties.length > 0 ? `
                <div class="glass-sub-box" style="margin:0;">
                    <strong style="display:block; font-size:0.8438rem; color:var(--text-main); margin-bottom:8px;">Guía rápida • Novedades v${esc(APP_VERSION)}</strong>
                    ${filteredNovelties.map((n, idx) => `
                        <details class="changelog-accordion" style="${idx < filteredNovelties.length - 1 ? 'margin-bottom:6px;' : ''}"${q ? ' open' : ''}>
                            <summary style="font-size:0.7812rem; font-weight:700;"><span>${esc(n.q)}</span><span>▾</span></summary>
                            <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.48;">${n.a}</p>
                        </details>
                    `).join('')}
                </div>` : ''}

                <div style="display:flex; flex-direction:column; gap:8px;">
                    ${filteredChapters.length === 0 ? `<div class="extra-widget-empty">No se encontraron funciones con "${esc(state.manualQuery)}".</div>` : filteredChapters.map((ch, idx) => `
                        <details class="lvg-manual-chapter"${idx === 0 || q ? ' open' : ''}>
                            <summary><span>${esc(ch.title)}</span><span style="color:var(--text-muted);">▾</span></summary>
                            <div class="lvg-manual-items">
                                ${ch.matchedParagraphs.map((p) => `<p>${p}</p>`).join('')}
                            </div>
                        </details>
                    `).join('')}
                </div>
            `;
        };

        bodyHost.innerHTML = `
            <div id="lumen-interactive-guide-root" class="lvg-root">
                <div class="segmented-control lvg-nav-bar" role="tablist" aria-label="Secciones de Guía Rápida y FAQ">
                    <button type="button" class="segmented-btn active" data-lvg-tab="screens">Pantallas</button>
                    <button type="button" class="segmented-btn" data-lvg-tab="faq">Preguntas</button>
                    <button type="button" class="segmented-btn" data-lvg-tab="glossary">Glosario</button>
                    <button type="button" class="segmented-btn" data-lvg-tab="manual">Manual</button>
                </div>
                <div id="lvg-dynamic-pane" style="display:flex; flex-direction:column; gap:11px;"></div>
            </div>
        `;

        const shell = uModal.querySelector('.sim-modal-shell');
        uModal.querySelector('#lvg-sticky-footer')?.remove();
        if (shell) {
            const foot = document.createElement('div');
            foot.id = 'lvg-sticky-footer';
            foot.className = 'lvg-sticky-footer';
            foot.innerHTML = `
                <small>100% local y sin conexión • Cálculos informativos basados en tus registros.</small>
                <button type="button" id="lvg-done-close-btn" class="lvg-done-btn">Entendido</button>
            `;
            shell.appendChild(foot);
            foot.querySelector('#lvg-done-close-btn')?.addEventListener('click', () => uModal.classList.add('hidden'));
        }

        const rootEl = bodyHost.querySelector('#lumen-interactive-guide-root');
        const paneEl = bodyHost.querySelector('#lvg-dynamic-pane');
        renderActivePane(paneEl);

        rootEl?.addEventListener('click', (ev) => {
            const tabBtn = ev.target.closest('[data-lvg-tab]');
            if (tabBtn) {
                state.tab = tabBtn.getAttribute('data-lvg-tab') || 'screens';
                rootEl.querySelectorAll('[data-lvg-tab]').forEach((b) => b.classList.toggle('active', b === tabBtn));
                renderActivePane(paneEl);
                bodyHost.scrollTop = 0;
                return;
            }
            const subBtn = ev.target.closest('[data-lvg-faq-sub]');
            if (subBtn) {
                state.faqSubMode = subBtn.getAttribute('data-lvg-faq-sub') || 'cases';
                renderActivePane(paneEl);
                return;
            }
            if (ev.target.closest('#lvg-toggle-device-schema')) {
                state.pcSchema = !state.pcSchema;
                renderActivePane(paneEl);
                return;
            }
            const featNode = ev.target.closest('[data-lvg-feat]');
            if (featNode) {
                state.featIdx = parseInt(featNode.getAttribute('data-lvg-feat'), 10) || 0;
                renderActivePane(paneEl);
                return;
            }
            const jumpBtn = ev.target.closest('[data-lvg-jump]');
            if (jumpBtn) {
                executeSafeGuideJump(jumpBtn.getAttribute('data-lvg-jump'));
                return;
            }
            if (ev.target.closest('#lvg-reset-checklist-btn')) {
                const routine = getCatalogData().checklists[state.checklistIdx];
                if (routine) {
                    const next = { ...readGuideChecks() };
                    routine.items.forEach((it) => { delete next[it.id]; });
                    writeGuideChecks(next);
                    renderActivePane(paneEl);
                }
            }
        });

        rootEl?.addEventListener('change', (ev) => {
            if (ev.target.id === 'lvg-scene-select') {
                state.sceneIdx = parseInt(ev.target.value, 10) || 0;
                state.featIdx = 0;
                renderActivePane(paneEl);
                return;
            }
            if (ev.target.id === 'lvg-checklist-select') {
                state.checklistIdx = parseInt(ev.target.value, 10) || 0;
                renderActivePane(paneEl);
                return;
            }
            const chkId = ev.target.getAttribute?.('data-lvg-check');
            if (chkId) {
                const next = { ...readGuideChecks(), [chkId]: Boolean(ev.target.checked) };
                writeGuideChecks(next);
                renderActivePane(paneEl);
            }
        });

        rootEl?.addEventListener('input', (ev) => {
            const id = ev.target.id;
            if (id === 'lvg-cases-search' || id === 'lvg-glossary-search' || id === 'lvg-manual-search') {
                const val = ev.target.value || '';
                const pos = ev.target.selectionStart || val.length;
                if (id === 'lvg-cases-search') state.casesQuery = val;
                else if (id === 'lvg-glossary-search') state.glossaryQuery = val;
                else state.manualQuery = val;
                renderActivePane(paneEl);
                const restored = paneEl.querySelector(`#${id}`);
                if (restored) {
                    restored.focus();
                    try { restored.setSelectionRange(pos, pos); } catch (_) {}
                }
            }
        });
    };

    const prevOpenInfo = window.openUniversalInfoModal;
    if (typeof prevOpenInfo === 'function' && !prevOpenInfo._lumenGuideEngineV2Wrapped) {
        const enhancedOpenInfo = function (sectionKey) {
            const res = prevOpenInfo.apply(this, arguments);
            const uModal = document.getElementById('universal-info-modal');
            if (!uModal) return res;

            if (sectionKey === 'faq' || sectionKey === 'help') {
                mountInteractiveLumenGuide(uModal);
            } else {
                uModal.querySelector('#universal-info-subtitle')?.remove();
                uModal.querySelector('#lvg-sticky-footer')?.remove();
            }
            return res;
        };
        enhancedOpenInfo._lumenGuideEngineV2Wrapped = true;
        window.openUniversalInfoModal = enhancedOpenInfo;
    }
})();
globalThis.LUMEN_GUIDE_EXTRA_DATA = {
    novelties: [
        {
            q: `¿Cómo uso Lumen en PC (Android Wi-Fi/Hotspot o app instalada en iPhone)?`,
            a: `• <b>En Android:</b> abre <b>Menú › Lumen en PC › Activar</b>, escanea el QR (o escribe la dirección local) en el navegador del computador e ingresa el código de 6 dígitos. Funciona incluso sin internet usando el Hotspot del celular.<br>• <b>En iPhone / iPad (app instalada):</b> abre en tu PC el enlace que muestra <b>Menú › Lumen en PC</b>, escanea el QR entre pantallas con la cámara integrada (o envía con AirDrop / Portapapeles) e ingresa los 6 dígitos. Opera 100% en memoria RAM cifrada (X25519) dejando <b>0 datos</b> en el disco del PC.`
        },
        {
            q: `¿Las fotos de recibos viajan en mi respaldo .lumen y cómo funciona el OCR offline?`,
            a: `Sí. Desde <b>(+) › Recibo</b>, Lumen comprime la imagen, la cifra con <b>AES-256-GCM</b> y la incluye con verificación de integridad dentro de tu archivo <code>.lumen</code> (con opción de restauración selectiva). En Android, el botón <b>Leer datos</b> extrae monto, comercio y fecha 100% sin conexión.`
        },
        {
            q: `¿Qué cambia entre los Modos Esencial, Intermedio y Experto?`,
            a: `Adapta cuántas herramientas, widgets y campos ves en pantalla para ir a tu ritmo. Puedes subir o bajar de modo desde el pie del menú lateral o <b>Mi Perfil</b> sin que se borre ningún registro ni cambien tus saldos.`
        },
        {
            q: `¿Cómo funcionan Agrupar por banco, las Cuentas Remuneradas (% E.A.) y USD / EUR?`,
            a: `En <b>Menú › Cuentas</b> activa <b>Agrupar por banco</b> para anidar cuentas, Bolsillos y CDTs de la misma entidad (exonerando automáticamente el 4×1000 intra-banco). En cada cuenta puedes configurar <b>Cuenta remunerada (% E.A.)</b>, registrar arqueos (<b>✓ Cuadra hoy</b>) o crear cuentas nativas en <b>USD / EUR</b>.`
        },
        {
            q: `¿Cómo elijo el periodo al exportar a Excel y cómo funciona el .ZIP con contraseña?`,
            a: `En <b>Copia de Seguridad › Exportar a Excel</b> puedes elegir exactamente qué periodo descargar: <i>El día, La semana, El mes, El mes pasado, Mes personalizado, Lo que va del año, El año pasado, Rango personalizado o Todos</i>. Si activas <b>Proteger en .ZIP con contraseña</b>, Lumen comprime el <code>.csv</code> dentro de un archivo <b>.zip</b> estándar compatible con WinRAR, Windows, Mac y celular para compartirlo sin bloqueos.`
        },
        {
            q: `¿Para qué sirve el Paquete Compartido (.lumen-pack)?`,
            a: `En <b>Perfil › Copia de Seguridad</b> te permite exportar cifrado únicamente un mes, un viaje (<code>#etiqueta</code>) o una cuenta para que tu pareja o familiar lo fusione en su Lumen sin duplicar movimientos y sin ver tus demás saldos ni tu PIN.`
        }
    ],

    cases: [
        {
            q: `Mi saldo en Lumen no cuadra con el saldo real de mi banco o efectivo`,
            a: `1) Abre <b>Menú › Cuentas</b>, entra a la cuenta y escribe el saldo exacto de tu banco en <b>Reconciliar / Ajustar Saldo</b> (si ya coincide, deja el sello <b>✓ Cuadra hoy</b> con fecha y hora).<br>2) Si quieres detectar qué movimiento faltó o se duplicó, activa el botón de verificación (<b>✓ Tap-to-Clear</b>) en <b>Movimientos</b> para puntear renglón por renglón contra tu extracto, apoyándote en el saldo corrido de cada transacción.`,
            jump: `accounts`,
            jumpLbl: `Ir a Cuentas`
        },
        {
            q: `Hice una compra que mezcla varias categorías o pagué con 2 cuentas distintas`,
            a: `En <b>(+) › Opciones adicionales › Dividir (Split)</b> reparte el total en varias líneas (cada una con su propia categoría y cuenta). Si después necesitas corregir algo, toca cualquiera de sus partes en <b>Movimientos</b> y usa <b>Editar grupo</b> para ajustar toda la división completa.`,
            jump: `new_tx`,
            jumpLbl: `Abrir (+) y dividir`
        },
        {
            q: `Pagué la cuenta de amigos o presté dinero / el cupo de mi tarjeta de crédito`,
            a: `• <b>Salida o compra compartida:</b> en <b>(+) › Opciones adicionales › Gasto compartido</b> indica cuánto te corresponde a ti y cuánto te deben; solo tu parte afectará tu Presupuesto y el resto creará cobros automáticos en <b>Deudas a Favor (CxC)</b>.<br>• <b>Préstamo o compra con tu tarjeta para un tercero:</b> regístralo en <b>Deudas y Cobros › A Favor</b> (trasladándole cuotas e intereses si usaste tarjeta) con recordatorios y <b>Estado de Cuenta PDF</b>.`,
            jump: `cxc`,
            jumpLbl: `Abrir Deudas a Favor`
        },
        {
            q: `Recibí un reembolso, devolución de garantía o cashback`,
            a: `Regístralo en <b>(+) › Ingreso</b> activando <b>Es reembolso / devolución / cashback</b> y elige la categoría original del gasto. Lumen descontará ese valor del gasto neto de la categoría sin inflar tus ingresos del mes ni sumar por error al tope de 1.400 UVT de la DIAN.`,
            jump: `new_tx`,
            jumpLbl: `Registrar reembolso`
        },
        {
            q: `Me pagan a fin de mes (días 28–31), pero ese sueldo es para el presupuesto del mes siguiente`,
            a: `En <b>(+) › Ingreso</b> activa <b>Usar en presupuesto del próximo ciclo</b>. El dinero suma hoy mismo a tu saldo bancario real (y conserva su fecha real para extractos y DIAN), pero alimenta el presupuesto del ciclo siguiente. También puedes ajustar tu día de corte mensual (1 al 28) en <b>Perfil › Alertas y Calendario</b>.`,
            jump: `notifications`,
            jumpLbl: `Ver ciclo en Alertas`
        },
        {
            q: `Me pasé del presupuesto en una categoría o mis topes quedaron desactualizados`,
            a: `• Para cubrir el exceso hoy: en <b>Presupuesto</b> toca la alerta de la categoría excedida y usa <b>Cubrir sobregiro en 1 toque</b> moviendo cupo libre desde otra categoría sin subir tu tope global.<br>• Para ajustar límites irreales: abre <b>Opciones › Calibrar con medianas</b> para alinear tus topes con tu consumo histórico real.`,
            jump: `budget`,
            jumpLbl: `Ir a Presupuesto`
        },
        {
            q: `¿Con qué tarjeta me conviene pagar hoy y cómo evito intereses o cuota de manejo?`,
            a: `Abre <b>Menú › Asesores Inteligentes › ¿Con qué tarjeta pago hoy?</b>: compara fechas de corte, días de gracia al 0% (a 1 cuota) y cupo disponible. Además, dentro de cada tarjeta puedes configurar la <b>Exoneración de cuota de manejo</b> por convenio fijo, compras o ingresos mínimos en el ciclo.`,
            jump: `card_advisor`,
            jumpLbl: `Consultar tarjeta hoy`
        },
        {
            q: `Tengo un dinero extra para abonar a deuda o me ofrecieron Compra de Cartera`,
            a: `• Entra al detalle de tu préstamo o tarjeta para simular <b>Reducir plazo vs. Reducir cuota</b> antes de abonar a capital.<br>• Si tienes varias deudas, abre el <b>Planificador Avalancha / Bola de Nieve</b> (puedes incluir primas de junio/diciembre) o valida la oferta del banco en <b>Compra de Cartera</b>.`,
            jump: `debt_planner`,
            jumpLbl: `Abrir Planificador`
        },
        {
            q: `Mi crédito o cupo BNPL (financiación a plazos) cobra fianza o seguro mensual fijo`,
            a: `Al crear o editar la obligación en <b>Menú › Deudas y Cobros › Préstamos</b> puedes ingresar tasas con hasta 4 decimales, <b>Cargos fijos mensuales</b> (seguro de vida/terceros) y <b>Fianza / Aval + IVA (19%)</b> tanto sumada al capital como descontada al desembolso, logrando que la tabla cuadre peso a peso con tu entidad.`,
            jump: `debts`,
            jumpLbl: `Configurar Préstamos`
        },
        {
            q: `Voy a salir de viaje (varios países o en grupo) y no quiero distorsionar mi mes normal`,
            a: `Activa <b>Menú › Modo Viaje</b>: aísla los gastos de tus topes mensuales ordinarios, etiqueta cada compra automáticamente, permite definir presupuesto por destino en <b>35 monedas</b>, descuenta opcionalmente de un <b>Bolsillo</b> y divide gastos en pareja (50/50) o grupo por porcentajes calculando quién le debe a quién al volver.`,
            jump: `trip`,
            jumpLbl: `Configurar Modo Viaje`
        },
        {
            q: `Necesito retirar o transferir todo el saldo de una cuenta gravada con 4×1000`,
            a: `En <b>(+)</b> (o en <b>Asesores › Calculadora del 4×1000</b>) Lumen calcula el <b>giro inverso exacto</b> para que <i>Monto + 4×1000</i> sea igual a tu saldo disponible sin rechazos. Recuerda asignar el mismo banco en <b>Cuentas</b> para transferencias propias exentas de 4×1000.`,
            jump: `gmf_calc`,
            jumpLbl: `Calculadora 4×1000`
        },
        {
            q: `Recibo salario más bonos no salariales en Colombia y quiero saber mi neto real o negociar aumento`,
            a: `En <b>Perfil › Mi Salario y Proyecciones</b> ingresa tu básico de contrato y agrega tus bonos en la sección no salarial: Lumen vigila automáticamente el tope legal del <b>40% (Ley 1393)</b>, FSP, Retefuente Art. 383 (Proc. 1 o 2), prestaciones acumuladas a hoy y te incluye un <b>Simulador de Aumento / Negociación Salarial</b>.`,
            jump: `salary`,
            jumpLbl: `Abrir Mi Salario`
        },
        {
            q: `Quiero saber cuándo vencerán mi SOAT, Tecnomecánica o Impuesto Predial y ahorrar con pronto pago`,
            a: `Registra tu vehículo o inmueble en <b>Menú › Activos Fijos</b> y agrega sus obligaciones anuales con fecha límite y descuento por pronto pago: puedes vincularlas a un Bolsillo, sincronizarlas con Recurrentes y verlas en tus alertas preventivas.`,
            jump: `assets`,
            jumpLbl: `Abrir Activos Fijos`
        },
        {
            q: `Olvidé mi PIN, voy a cambiar de teléfono o quiero aligerar años antiguos`,
            a: `• <b>Olvido de PIN / Clave Maestra:</b> usa <i>¿Olvidaste tu PIN?</i> en la pantalla de bloqueo con tu código <code>IF-XXXX-XX</code>.<br>• <b>Cambio de celular:</b> exporta tu respaldo <code>.lumen</code> en <b>Copia de Seguridad</b> (lleva todo cifrado, incluidas fotos de recibos).<br>• <b>Historial de varios años:</b> ejecuta <b>Cierre de Año</b> para mover años cerrados cifrados a <code>IndexedDB</code> con buscador instantáneo.`,
            jump: `backup`,
            jumpLbl: `Ir a Copia de Seguridad`
        }
    ],

    checklists: [
        {
            id: 'day1',
            label: '1. Configuración ideal de Día 1',
            items: [
                { id: 'd1_mode', title: 'Elegir tu Modo de Uso (Esencial, Intermedio o Experto)', sub: 'En Mi Perfil o al pie del menú lateral; puedes cambiarlo cuando quieras sin perder datos.' },
                { id: 'd1_acc', title: 'Crear tus cuentas reales, marcar la principal (★) y agrupar por banco', sub: 'En Experto marca tu cuenta de ahorros exenta de 4×1000 (350 UVT); las billeteras ya tienen 65 UVT.' },
                { id: 'd1_cards', title: 'Registrar tarjetas de crédito (corte/pago/convenio) y préstamos vigentes', sub: 'Ajusta en Opciones de Cálculo si tu banco usa abono fijo a capital o cuota fija.' },
                { id: 'd1_inc', title: 'Configurar Mi Salario (o ingreso) y tus Pagos Recurrentes fijos', sub: 'Arriendo, servicios y suscripciones reservarán su cupo automáticamente en Presupuesto.' },
                { id: 'd1_bud', title: 'Definir topes de Presupuesto ($ o %) y tu Meta de Ahorro del Mes', sub: 'Elige tu día de inicio de ciclo (1–28) y alertas en Perfil › Alertas y Calendario.' },
                { id: 'd1_pin', title: 'Activar Bóveda AES-256 en Seguridad y PIN y guardar tu código IF-XXXX-XX', sub: 'Anota el código de recuperación fuera del teléfono y exporta tu primera copia .lumen.' }
            ]
        },
        {
            id: 'weekly',
            label: '2. Rutina semanal en 2 minutos',
            items: [
                { id: 'wk_pend', title: 'Confirmar cobros de Próximos 7 días o pendientes por lote', sub: 'Verifica que el saldo proyectado después de cada pago siga holgado.' },
                { id: 'wk_rec', title: 'Registrar tirillas o notificaciones pendientes con SMS / Foto OCR', sub: 'Usa el botón (+ Otro) para anotar varios gastos seguidos en segundos.' },
                { id: 'wk_bar', title: 'Revisar Gastos de la Semana y tu Libre Seguro Hoy', sub: 'Comprueba tu margen diario disponible hasta la próxima quincena o nómina.' },
                { id: 'wk_arq', title: 'Marcar arqueo ("✓ Cuadra hoy") en tu cuenta principal y efectivo', sub: 'Mantiene tus saldos 100% fieles a la realidad bancaria.' },
                { id: 'wk_cxc', title: 'Revisar cobros pendientes en Deudas a Favor (CxC)', sub: 'Comparte un recordatorio o estado de cuenta a tiempo.' }
            ]
        },
        {
            id: 'monthly',
            label: '3. Cierre y arranque de mes',
            items: [
                { id: 'mo_clear', title: 'Puntear extractos de cuentas y tarjetas con Tap-to-Clear (✓)', sub: 'Detecta cuotas de manejo no exoneradas, seguros o suscripciones olvidadas.' },
                { id: 'mo_sob', title: 'Cubrir sobregiros en Presupuesto y revisar Gastos Hormiga', sub: 'Si tus hábitos cambiaron, usa el Calibrador por medianas para el nuevo mes.' },
                { id: 'mo_yield', title: 'Abonar rendimientos de Cuentas Remuneradas (% E.A.), Bolsillos y CDTs', sub: 'Verifica también si quedaron excedentes libres del mes anterior por asignar.' },
                { id: 'mo_recap', title: 'Revisar Salud Financiera (0–100), Proyección 30d y Resumen del Mes', sub: 'Sigue la Siguiente Mejor Acción (NBA) sugerida según tus 4 pilares.' },
                { id: 'mo_bkp', title: 'Guardar copia de seguridad cifrada (.lumen)', sub: 'Incluye tus cuentas, movimientos, configuraciones y fotos de comprobantes.' }
            ]
        },
        {
            id: 'annual',
            label: '4. Fin de año y Renta DIAN (Colombia)',
            items: [
                { id: 'yr_uvt', title: 'Actualizar UVT y SMMLV del nuevo año en Parámetros Legales', sub: 'Usa el Comparador Interanual en Mi Salario para prever cambios en retefuente.' },
                { id: 'yr_dian', title: 'Auditar los 5 topes en el Radar DIAN (4.500 y 1.400 UVT)', sub: 'Confirma que reembolsos y transferencias propias no estén registrados como ingresos.' },
                { id: 'yr_ob', title: 'Actualizar avalúo comercial de Activos Fijos y fechas de SOAT / Predial', sub: 'Deja programados los recordatorios con descuento de pronto pago.' },
                { id: 'yr_csv', title: 'Exportar Paquete para el Contador (.lumen-csv) y Reporte PDF A4', sub: 'Contiene saldos a 31 de diciembre, ingresos, patrimonio y 4×1000 certificado.' },
                { id: 'yr_arch', title: 'Exportar respaldo .lumen anual y ejecutar Cierre de Año', sub: 'Archiva el año anterior cifrado en IndexedDB manteniendo búsqueda instantánea.' }
            ]
        }
    ],

    glossary: [
        { term: 'Libre Seguro Hoy y Margen Diario', plain: 'Dinero líquido que puedes gastar hoy con tranquilidad después de apartar tus pagos fijos pendientes del ciclo, deudas próximas y el ritmo de tu presupuesto. El margen diario lo divide entre los días que faltan para tu próximo ingreso.' },
        { term: 'Tasa % E.A. vs. % M.V.', plain: 'Efectiva Anual (E.A.) refleja el costo o ganancia real en un año con interés compuesto; Mes Vencido (M.V.) es la tasa de un solo mes. Lumen convierte entre ambas con fórmula financiera exacta.' },
        { term: 'Amortización Alemana (Abono fijo) vs. Francesa (Cuota fija)', plain: 'En tarjetas colombianas suele usarse Abono fijo a capital (cada mes pagas la misma porción de capital y el interés baja mes a mes); en préstamos suele usarse Cuota fija (pagas el mismo total mensual). Puedes elegirlo en Opciones de Cálculo.' },
        { term: 'Fecha de Corte vs. Fecha de Pago', plain: 'El día de corte cierra las compras que entran en la factura actual; el día de pago es la fecha máxima para pagarla. Comprar a 1 cuota justo después del corte te da hasta ~45 días a 0% de interés.' },
        { term: 'TC: Consumo vs. TC: Caja', plain: 'En Consumo ves tus compras con tarjeta en la fecha en que las hiciste; en Caja ves la salida de dinero cuando pagas el extracto desde tu cuenta bancaria.' },
        { term: '4×1000 (GMF), Topes 350 / 65 UVT y Giro Inverso', plain: 'Impuesto de $ 4 por cada $ 1.000 retirados o transferidos. La ley permite 1 cuenta de ahorros exenta hasta 350 UVT/mes, billeteras digitales con 65 UVT/mes propios y exención entre cuentas propias del mismo banco. El giro inverso calcula cuánto transferir para vaciar una cuenta gravada al centavo.' },
        { term: 'UVT y Radar DIAN (4.500 y 1.400 UVT)', plain: 'Unidad tributaria anual en Colombia. Superar en el año 4.500 UVT de patrimonio bruto o 1.400 UVT en ingresos, compras, consumos con tarjeta o consignaciones activa la obligación de declarar renta.' },
        { term: 'Ley 1393 (Tope 40%) y FSP en Nómina', plain: 'Los pagos laborales no constitutivos de salario que excedan el 40% del total devengado pasan a cotizar seguridad social (Ley 1393). El Fondo de Solidaridad Pensional (FSP) aplica desde 4 SMMLV (1% a 2%).' },
        { term: 'Retefuente Art. 383 (Procedimiento 1 y 2)', plain: 'Anticipo mensual de renta en salarios. Lumen depura ingresos no constitutivos, dependientes, medicina prepagada, intereses de vivienda, aportes AFC/FPV, 25% exento (hasta 790 UVT/año) y el límite global del 40% (1.340 UVT/año).' },
        { term: 'Rollover (+ / +/-) y Cubrir Sobregiro', plain: 'Rollover define si el presupuesto sobrante o excedido de una categoría se arrastra al mes siguiente. Cubrir sobregiro reasigna cupo libre entre dos categorías en el mismo mes sin alterar tu presupuesto total.' },
        { term: 'Split vs. Gasto Compartido (CxC)', plain: 'Split reparte una misma compra tuya entre varias categorías o cuentas (re-editable con Editar grupo). Gasto Compartido separa lo que pagaste por terceros enviándolo a Deudas a Favor (CxC).' },
        { term: 'Ingreso Diferible al Próximo Ciclo', plain: 'Ideal si recibes tu sueldo el 28, 29, 30 o 31: suma el dinero hoy mismo a tu cuenta bancaria real, pero lo reserva para el presupuesto del mes que está por empezar.' },
        { term: 'Cuenta Remunerada vs. Bolsillo vs. CDT / CDAT', plain: 'Cuenta remunerada y Bolsillo rentan (% E.A.) con liquidez inmediata; el CDT o CDAT pacta plazo fijo (base 360 o 365 días) con retención del 4% sobre rendimientos.' },
        { term: 'Fianza / Aval + IVA (19%) y Cargos Fijos', plain: 'Costo de garantía frecuente en cupos BNPL (financiación a plazos) o libranzas que puede sumarse al crédito o descontarse del desembolso, junto a seguros mensuales fijos.' },
        { term: 'Avalancha, Bola de Nieve y Compra de Cartera', plain: 'Avalancha prioriza la deuda con mayor tasa de interés; Bola de Nieve prioriza la de menor saldo; Compra de Cartera unifica varias deudas en un nuevo crédito a menor tasa.' },
        { term: 'Conciliación Tap-to-Clear (✓) y Arqueo', plain: 'Tap-to-Clear puntea cada transacción ya validada contra tu extracto bancario. El Arqueo ("✓ Cuadra hoy") registra fecha y hora en que verificaste que el saldo total de la cuenta es exacto.' },
        { term: 'ROI Real en Activos Fijos', plain: 'Retorno neto de un bien (inmueble, vehículo, equipo) comparando su valor comercial actual frente al precio de compra más todos los mantenimientos, mejoras e impuestos invertidos.' },
        { term: 'Bóveda AES-256-GCM + PBKDF2 y Código IF-XXXX-XX', plain: 'Cifrado autenticado con 210.000 iteraciones. Tus datos y fotos quedan ilegibles en disco sin tu PIN, Clave Maestra o tu código local de emergencia IF-XXXX-XX.' },
        { term: '.lumen vs. .lumen-pack vs. .lumen-csv', plain: '• .lumen: respaldo completo cifrado (con fotos y restauración selectiva). • .lumen-pack: recorte cifrado de un mes, viaje o cuenta para fusionar gastos con otra persona. • .lumen-csv: hoja CSV sellada con AES-256 desbloqueable a Excel.' },
        { term: 'Túnel X25519 + ChaCha20-Poly1305 (Lumen en PC)', plain: 'Protocolo criptográfico de extremo a extremo entre tu teléfono y el navegador del computador: opera exclusivamente en memoria RAM y borra todo rastro al desconectar o bloquear el celular.' }
    ],

    chapters: [
        {
            title: '1. Privacidad Local-First, Bóveda AES-256-GCM, Biometría y Widgets Android',
            paragraphs: [
                '<b>Almacenamiento 100% Local-First y Espejo Extendido IndexedDB:</b> Toda tu contabilidad vive únicamente en tu dispositivo (<code>localStorage</code> + motor <code>LumenDB</code> en <code>IndexedDB</code> que supera el límite clásico de 5 MB sin pérdida de velocidad, manteniendo borradores solo en RAM). El cortafuegos interno bloquea conexiones silenciosas; solo consulta tasas TRM públicas en modo lectura cuando tú lo pides.',
                '<b>Bóveda Cifrada Real (AES-256-GCM + PBKDF2 210.000 iteraciones):</b> En <i>Perfil › Seguridad y PIN</i> activa PIN numérico (4–6 dígitos con filtro de PIN obvio y protección anti-fuerza bruta), <b>Clave Maestra alfanumérica</b> (8–64 caracteres), auto-desbloqueo al completar dígitos y <b>Biometría nativa</b> (Huella, Face ID, Touch ID, WebAuthn). Cifra registros, cierres anuales y fotos de recibos; protege contra capturas en Android (<code>FLAG_SECURE</code>), cubre la pantalla en segundo plano y bloquea a los 30 segundos.',
                '<b>Código Local de Recuperación (IF-XXXX-XX), Ojo de Privacidad y Borrado Seguro:</b> Tu llave <code>IF-XXXX-XX</code> permite desencriptar la bóveda localmente si olvidas el PIN. El ojo superior (tecla <code>P</code> en PC) oculta todas las cifras con <code>****</code>, y las acciones críticas exigen escribir <code>ELIMINAR</code>.',
                '<b>4 Widgets en Android, Estadísticas Opcionales y Diagnóstico:</b> Disfruta widgets de atajos (<code>4×1</code> y <code>2×2</code>) y widgets informativos opcionales (<i>Pulso Financiero</i> y <i>Próximos Vencimientos</i> con ojito de privacidad). En <i>Seguridad y PIN</i> controlas las métricas anónimas opcionales (sin saldos ni textos), y en <i>Centro de Ayuda</i> cuentas con <b>Estado de Memoria</b> y diagnóstico técnico limpio.'
            ]
        },
        {
            title: '2. Modos de Uso, Onboarding 60 s, Estudio de Color, Opciones de Cálculo y Moneda',
            paragraphs: [
                '<b>Modos Esencial, Intermedio y Experto + Onboarding Adaptativo:</b> Adapta la densidad visual de Lumen sin borrar datos (con matriz comparativa de los 16 módulos). Al empezar, el <b>Asistente de 60 segundos</b> y la tarjeta <i>Primeros pasos (0/4)</i> dejan listos tu cuenta, ingreso, fijos y presupuesto.',
                '<b>Mi Perfil y Estudio de Personalización Visual (WCAG AA):</b> Recorta tu foto de perfil, elige tema Automático, Claro, Oscuro o Negro AMOLED, personaliza colores de tarjeta Hero, acento, lienzo y <b>colores mate por cuenta/tarjeta/bolsillo/categoría</b> con contraste garantizado, controla la velocidad de animaciones, usa <b>monogramas vectoriales de 30 bancos/apps</b> y elige entre <b>24 íconos SVG</b>.',
                '<b>Opciones de Cálculo y Formato de Moneda / TRM:</b> En <i>Opciones de Cálculo</i> define amortización de tarjetas (Abono fijo a capital alemán o Cuota fija francesa), 1 cuota al 0%, base anual CDT (360 o 365 días) y redondeo del 4×1000. En <i>Formato de Moneda</i> ajusta símbolo <code>$</code>, decimales, abreviación <code>k/M</code>, signo negativo, aviso de nuevo saldo al guardar, actualización de tasas offline y <b>moneda secundaria de referencia (USD / EUR)</b>.'
            ]
        },
        {
            title: '3. Tu Resumen, Libre Seguro Hoy, Pulso Diario y los 21 Widgets Bento',
            paragraphs: [
                '<b>Disponible Total, Libre Seguro Hoy y Margen Diario:</b> Conoce tu liquidez inmediata real, cuánto puedes gastar hoy tras descontar compromisos fijos pendientes del ciclo y cuál es tu margen diario seguro hasta tu próximo día de pago.',
                '<b>Alertas ≤ 3 Días, Pulso Diario, Excedentes y Gastos de la Semana:</b> Recibe avisos oportunos de vencimientos cercanos, asigna excedentes libres del mes anterior y toca cualquier barra de <i>Gastos de la semana (Lun–Dom)</i> para filtrar ese día.',
                '<b>Catálogo de 21 Widgets Reordenables con Vista Previa:</b> Desde <i>Ordenar</i> o <i>Perfil › Widgets de Resumen</i> activa, oculta, arrastra y previsualiza (ícono de ojo) los 21 widgets: Flujo, Movimientos recientes, Próximos 7 días (con pago en 1 toque y saldo proyectado <i>Queda $...</i>), Metas de ahorro, Salud financiera, Presupuesto, Patrimonio y cuentas, Tarjetas, Préstamos, Proyección 30d, Mejor tarjeta hoy, Nómina, Recurrentes, Top gastos, Gasto hormiga, Ritmo diario, CDTs, Activos fijos, 4×1000 y Radar DIAN, Deudas a favor y Viajes/Tags.'
            ]
        },
        {
            title: '4. Nuevo Movimiento (+): Calculadora, SMS, OCR Offline, Splits, Vueltos y Divisas',
            paragraphs: [
                '<b>Captura Ágil, Calculadora (+10%), Plantillas y SMS Offline:</b> Opera cuentas matemáticas en el monto, abre directo en la calculadora si lo prefieres, usa <b>Plantillas en 1 toque</b>, guarda en cadena con <b>+ Otro</b>, duplica movimientos existentes, separa Descripción de <b>Comercio / Lugar</b> (con memoria de autocompletar limpiable), pega <b>SMS bancarios offline</b> y recibe alerta inmediata ante posibles duplicados.',
                '<b>Fotos de Comprobantes Cifradas (AES-256) y OCR Offline:</b> Adjunta fotos comprimidas y cifradas en tu bóveda (incluidas en copias <code>.lumen</code>) con visor completo en el historial, y en Android usa <b>Leer datos</b> para rellenar monto, comercio y fecha sin conexión.',
                '<b>Split Re-editable, Gasto Compartido, Redondeo y Reembolsos:</b> Divide compras entre múltiples categorías y cuentas (con botón <b>Editar grupo</b>), divide cuentas con terceros generando cobros <code>CxC_</code>, redondea vueltos hacia tus bolsillos y marca <b>Reembolsos / Cashback</b> sin inflar ingresos ni topes DIAN.',
                '<b>Multimoneda Congelada, Programados (.ics) e Ingreso Diferible:</b> Registra en <code>COP</code>, <code>USD</code>, <code>EUR</code> o 35 divisas de viaje congelando la tasa histórica editable, agenda pagos futuros con recordatorio <code>.ics</code> y difiere ingresos de fin de mes al <b>presupuesto del próximo ciclo</b>.'
            ]
        },
        {
            title: '5. Movimientos (5 Vistas), Conciliación Tap-to-Clear (✓), #Etiquetas y Papelera',
            paragraphs: [
                '<b>5 Vistas de Historial, Arrastre y TC Consumo vs. Caja:</b> Explora tus registros en vista <i>Diario · Calendario · Semanal · Mensual · Total</i>, arrastra el balance acumulado de meses previos, alterna la lectura de tarjetas entre <b>Consumo</b> y <b>Caja</b> y filtra por cualquier comercio, cuenta, monto o etiqueta.',
                '<b>Tap-to-Clear (✓), Lotes, Gestor de #Etiquetas y Papelera en Cascada:</b> Puntea movimientos verificados contra tu extracto bancario, confirma varios pendientes por lote, renombra o fusiona etiquetas en el <b>Gestor de #Etiquetas</b> y restaura desde la <b>Papelera</b> con reversión íntegra en cascada.'
            ]
        },
        {
            title: '6. Cuentas Pro, Grupos Bancarios, Remuneradas (% E.A.) y Divisas Nativas',
            paragraphs: [
                '<b>Agrupar por Banco y Exención 4×1000 Intra-Banco:</b> Anida cuentas, billeteras, Bolsillos y CDTs por entidad financiera con monogramas vectoriales y exención automática del 4×1000 en traslados propios dentro del mismo banco.',
                '<b>Cuentas Remuneradas (% E.A.), USD / EUR Nativos, Arqueo y Archivo:</b> Proyecta y abona rendimientos netos diarios/mensuales/anuales con retefuente editable, maneja cuentas nativas en dólares o euros, registra sellos de arqueo (<b>✓ Cuadra hoy</b>), archiva cuentas cerradas, excluye cuentas de liquidez o de gráficas y configura reglas de gasto/ingreso en cuentas ilíquidas aisladas.'
            ]
        },
        {
            title: '7. Tarjetas de Crédito, Préstamos, BNPL con Fianza y Deudas a Favor (CxC)',
            paragraphs: [
                '<b>Tarjetas de Crédito y Convenios Bancarios:</b> Controla corte y pago, extractos proyectados a 6 meses, pago de extracto o abono extraordinario a una compra puntual, exoneración de cuota de manejo por convenio o metas de compras/ingresos, seguro de deudores, alertas de sobrecupo y vencimiento <code>MM/AA</code> con aviso de suscripciones atadas.',
                '<b>Préstamos Fijos, Educativos y Cupos Rotativos / BNPL:</b> Administra créditos ordinarios, libranzas, créditos educativos por semestre y cupos de compra a plazos (BNPL) con tasas de hasta 4 decimales, <b>cargos fijos mensuales de seguro/otros</b>, <b>Fianza / Aval + IVA 19%</b> (sumada o descontada al desembolso), tabla de amortización completa y recibos <code>.txt</code>.',
                '<b>Deudas a Favor (CxC) y Créditos Puente:</b> Gestiona préstamos propios, ventas a crédito, gastos compartidos y compras hechas con tu tarjeta para terceros (trasladándoles cuotas e intereses), con recordatorios, condonación e impresión de <b>Estado de Cuenta PDF</b>.'
            ]
        },
        {
            title: '8. Suite de 8 Asesores Inteligentes y Simuladores Financieros',
            paragraphs: [
                '<b>Decisiones Cotidianas y Endeudamiento Sano:</b> 1) <i>¿Con qué tarjeta pago hoy?</i> (máximos días a 0% y cupo), 2) <i>Compra Inteligente</i> (costo real en horas de tu trabajo), 3) <i>Simulador de Crédito</i> (validado contra tu capacidad real) y 4) <i>Comparador Banco A vs. Banco B</i>.',
                '<b>Salida de Deudas, Ahorro e Impuestos:</b> 5) <i>Abono Extra: Reducir plazo vs. Reducir cuota</i>, 6) <i>Planificador Avalancha / Bola de Nieve / Híbrido</i> (integrando primas salariales y excluyendo 0%), 7) <i>Asesor de Compra de Cartera</i> con tus deudas reales, 8) <i>Calculadora de Ahorro Compuesto</i>, <i>Calculadora del 4×1000 directo/inverso</i> y <i>Resumen Ejecutivo del Mes</i>.'
            ]
        },
        {
            title: '9. Presupuesto Vivo, Gastos del Mes, Recurrentes y Modo Viaje Grupal',
            paragraphs: [
                '<b>Presupuesto en $ o %, 4 Escalas, Rollover y Calibrador:</b> Define topes fijos, variables por mes o como <code>%</code> de tus ingresos; léelos en escala Mensual, Diaria, Semanal o Anual; sigue la aguja <i>Hoy</i>; usa <i>Rollover</i>, <b>Cubrir sobregiro en 1 toque</b>, <b>Calibrador por medianas</b>, <b>Meta de Ahorro del Mes</b>, Macrogrupos, reorganización Categorías ↔ Subcategorías, vista de <b>Gastos del Mes</b> y <b>Control Anual Matricial 12M (PTTO vs. REAL)</b>.',
                '<b>Recurrentes en Doble Vía y Modo Viaje (35 Monedas y Grupos):</b> Sincroniza pagos fijos y suscripciones con Presupuesto y auto-pago supervisado. En vacaciones activa <b>Modo Viaje</b> con sub-presupuesto aislado, tramos por país en 35 divisas, bolsillo vinculado y liquidación exacta de gastos en pareja o grupo.'
            ]
        },
        {
            title: '10. Bolsillos, Portafolio CDT / CDAT, Activos Fijos, Salud 0–100 y Reportes PDF',
            paragraphs: [
                '<b>Bolsillos, Renta Fija y Activos Fijos (SOAT / Predial):</b> Ahorra con cuota sugerida, libranza y gráfica de rendimientos en Bolsillos; controla CDTs y CDATs con interés compuesto, retención del 4% y alertas; y lleva tus bienes en Activos Fijos con ROI real, venta directa y agenda anual de SOAT, Tecnomecánica, Predial, Impuesto Vehicular y Seguro Todo Riesgo.',
                '<b>Hoja de Balance Histórica, Salud 0–100, Calendario y PDF A4:</b> Viaja a cualquier fecha pasada en la Hoja de Balance, mide tus 4 pilares de Salud Financiera con Siguiente Mejor Acción (NBA), anticipa tu liquidez en el <b>Calendario Financiero + Proyección de Efectivo (15d/30d/60d)</b>, explora las <b>7 Gráficas SVG</b> e imprime tu <b>Reporte Ejecutivo PDF A4</b>.'
            ]
        },
        {
            title: '11. Nómina Colombiana, Ley 1393, Retefuente Art. 383, 4×1000 y Radar DIAN',
            paragraphs: [
                '<b>Mi Salario, Prestaciones y Simulador de Negociación:</b> Calcula contrato ordinario o Salario Integral (mensual o quincenal), Salud, Pensión, FSP escalonado, auxilio de transporte, anticipos, libranzas, pagos no salariales con validación del <b>40% (Ley 1393)</b>, acumulado diario de Prima, Cesantías, Intereses y Vacaciones, y aumentos salariales.',
                '<b>Retefuente Art. 383, Comparador UVT, 4×1000 y Paquete Contador:</b> Depura Procedimiento 1 y 2 con todas las deducciones y rentas exentas en UVT, compara años fiscales (UVT/SMMLV), controla topes exentos de 4×1000 (350 y 65 UVT) y vigila los 5 topes del <b>Radar DIAN</b> exportando el <b>Paquete Cifrado para el Contador (<code>.lumen-csv</code>)</b>.'
            ]
        },
        {
            title: '12. Asistente Lumi (64), Respaldos, Excel, .lumen-pack y Lumen en PC',
            paragraphs: [
                '<b>Asistente Lumi Offline, Respaldos y Cierre de Año:</b> Consulta 64 habilidades locales en Lumi (comercios, anomalías de 90 días, deudas, ahorro, nómina y puente entre modos). Exporta respaldos <code>.lumen</code> con fotos y <b>Restauración Selectiva</b>, descarga o importa Excel (<code>.csv</code> libre o sobre cifrado <code>.lumen-csv</code>), comparte gastos familiares con <code>.lumen-pack</code> sin duplicados y archiva años anteriores cifrados en <code>IndexedDB</code>.',
                '<b>Lumen en PC y Escritorio Bento:</b> Conecta Android (Wi-Fi o Hotspot) o app instalada en iPhone/iPad (WebRTC P2P con QR) con cifrado <b>X25519 + ChaCha20-Poly1305</b>, código de 6 dígitos y cero datos en disco. En escritorio disfruta barra lateral izquierda, dock flotante derecho, paneles laterales derechos, Drag &amp; Drop y atajos <code>Ctrl+K</code>, <code>N</code>, <code>/</code>, <code>P</code> y <code>Esc</code>.'
            ]
        }
    ]
};
// === LUMEN_GUIDE_ENGINE_END ===