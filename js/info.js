// ==========================================
// INFO.JS - CENTRO DE AYUDA, LEGAL Y NOTAS DE VERSIÓN (v2.3.2)
// Módulo independiente para mantener app.js ligero y limpio.
// ==========================================
const APP_VERSION = '2.3.2';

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
                    <p style="margin-bottom:8px;"><b>Nómina Integral y Retefuente Art. 383 E.T. (2026 y 2027):</b> Motor bitemporal listo para la <i>Ley de Rescate Económico</i> (Salud progresiva del 4% al 6,5%, tramo del 9% desde 65 UVT, exención Fuerza Pública y modo Contratista/Independiente con PILA abr-2027), además de pensión, FSP, anticipos, libranzas, pagos no salariales (Ley 1393) y Simulador de Negociación.</p>
                    <p style="margin-bottom:14px;"><b>4x1000 Exacto, Radar DIAN y Dividendos:</b> Controla topes exentos de 350 UVT y 65 UVT (con cálculo inverso), vigila tus topes de declaración (4.500 y 1.400 UVT en 2026; 1.040 UVT en ingresos y 720 UVT en RLG desde 2027), liquida aparte tus <i>Dividendos</i> (10% sobre 300 UVT) y exporta el <b>Paquete para el Contador</b>.</p>

                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('database', 16) : ''} 8. Copiloto Lumi (habilidades locales), Excel, Respaldos y Cierre Anual
                    </h4>
                    <p style="margin-bottom:8px;"><b>Copiloto Lumi y Salud Financiera:</b> habilidades locales 100% offline para auditar gastos por comercio, cuentas remuneradas, meta de ahorro, anomalías de 90 días, <i>Libre Seguro Hoy</i> y simulaciones, junto al puntaje de Salud Financiera (0–100) y 7 gráficas SVG.</p>
                    <p style="margin-bottom:0;"><b>Respaldos Íntegros, Excel Cifrado Opcional y .lumen-pack:</b> Tus copias <code>.lumen</code> incluyen <b>manifiesto de integridad</b> y restauración selectiva de comprobantes. En <i>Copia de Seguridad</i> exporta movimientos a Excel (<code>;</code> Latam o <code>,</code> Estándar) en <code>.csv</code> libre o protegido con contraseña (<code>.lumen-csv</code>), comparte recortes familiares o de viaje con <code>.lumen-pack</code> sin duplicados, y archiva años cerrados cifrados en <code>IndexedDB</code>.</p>
                </div>
            `
        },
        terms: {
            title: 'Términos y Condiciones de Uso',
            html: `
                <div class="glass-sub-box" style="font-size:0.75rem; line-height:1.58; margin-bottom:0;">
                    <p style="font-size:0.6875rem; color:var(--text-muted); margin:0 0 12px 0;">
                        <b>Última actualización:</b> 22 de diciembre de 2026 | <b>Versión aplicable:</b> v${APP_VERSION}<br>
                        <b>Titular y desarrollador:</b> Función IF<br>
                        <b>Jurisdicción:</b> República de Colombia | <b>Soporte oficial:</b> <a href="mailto:soporte@funcionif.co" style="color:var(--accent); font-weight:700;">soporte@funcionif.co</a>
                    </p>

                    <p style="margin-bottom:10px;">Por favor, lee detenidamente estos Términos y Condiciones antes de descargar, instalar o utilizar <b>Lumen</b>. Al adquirir, instalar o usar la aplicación en dispositivos Android (Google Play Store), dispositivos iOS (Apple App Store) o mediante la versión web o app instalada (sesión activa en <b>${_legalCtx.osName}</b>), aceptas quedar vinculado por todas las disposiciones, alcances y liberaciones de responsabilidad aquí establecidas.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">1. Objeto y licencia de uso</h4>
                    <p style="margin-bottom:6px;">Lumen es una aplicación de software diseñada exclusivamente para el registro personal, organización y simulación matemática referencial de finanzas personales. Mediante su adquisición o acceso autorizado a través de los canales oficiales, <b>Función IF</b> te otorga una licencia personal, mundial, no exclusiva, intransferible y revocable para instalar y ejecutar la aplicación en los dispositivos compatibles asociados a tu cuenta personal, sujeta adicionalmente a los términos de la plataforma correspondiente:</p>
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

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">3. Naturaleza estrictamente referencial y exención integral de asesoría y responsabilidad</h4>
                    <p style="margin-bottom:8px;"><b>Lumen es exclusivamente una herramienta tecnológica de apoyo organizativo y cálculo matemático referencial.</b> Función IF no es una entidad bancaria, establecimiento de crédito, cooperativa financiera, sociedad fiduciaria, operador de información crediticia (central de riesgo) ni firma de asesoría financiera, crediticia, laboral, contable, jurídica, tributaria o de inversión.</p>
                    <div style="background:var(--bg-body); border-left:3px solid var(--accent); padding:9px 11px; border-radius:8px; margin-bottom:8px;">
                        <b>DESCARGO INTEGRAL · DATOS MANUALES Y VOLUNTARIOS:</b> Toda la información, cálculos, proyecciones, estimaciones, puntajes, diagnósticos, alertas, tablas, comparativas, respuestas de <b>Lumi</b>, reportes PDF y exportaciones en Lumen se generan <b>única y exclusivamente con base en los datos, saldos, tasas, fechas y parámetros ingresados manual y voluntariamente por el usuario</b>. <b>NO reemplazan la realidad económica o jurídica del usuario, los extractos o contratos bancarios, los reportes oficiales de centrales de riesgo, las resoluciones de la Superfinanciera, los desprendibles de nómina ni la información exógena de la DIAN.</b>
                    </div>
                    <ul style="margin:0 0 8px 18px; padding:0;">
                        <li style="margin-bottom:5px;"><b>Perfil Crediticio Estimado (150–950) y Simulador:</b> Modelo heurístico estrictamente local y educativo. <b>NO</b> proviene de ninguna central de riesgo ni operador de información financiera (Ley 1266 de 2008 / Ley 2157 de 2021), no conoce antecedentes no digitados por el usuario ni constituye garantía de aprobación, cupo o tasa bancaria.</li>
                        <li style="margin-bottom:5px;"><b>Referencia voluntaria TIBC / Tasa de Usura (SFC) y conversión % E.A. ↔ % M.V.:</b> La consulta a <code>datos.gov.co</code> (<code>pare-7x5i</code>) o el ingreso manual y el cálculo referencial <code>1,5 × IBC</code> dependen de la modalidad elegida por el usuario y de su fecha de vigencia. <b>NO</b> aplica a crédito de vivienda/hipotecario (topes Banco de la República), no constituye dictamen regulatorio ni prueba de usura y Función IF no garantiza disponibilidad ni exactitud de portales públicos externos.</li>
                        <li style="margin-bottom:5px;"><b>Refinanciación, Rediferido, Compra de Cartera y Ley 1555 de 2012:</b> Aplicar un acuerdo en Lumen solo reorganiza registros locales y <b>NO</b> realiza trámites, pagos ni novaciones reales ante bancos. Las referencias a la Ley 1555 de 2012 (consumo en pesos ≤ 880 SMMLV en entidades vigiladas) son ilustrativas; verifica siempre tu contrato oficial.</li>
                        <li style="margin-bottom:5px;"><b>4×1000 (GMF), Nómina CO, Radar DIAN, Ahorro, CDTs, SMS/OCR y Lumi:</b> Todo cálculo, ruteador de cuentas, lectura de texto y respuesta local es meramente orientativo. Siempre prevalecerá la liquidación oficial de tu banco, empleador, la DIAN o el criterio de un contador público o abogado.</li>
                        <li style="margin-bottom:5px;"><b>Notificaciones locales y recordatorios:</b> Dependen del sistema operativo y ahorro de batería; Función IF no responde por moras, recargos ni vencimientos derivados de alertas no entregadas o no atendidas.</li>
                        <li style="margin-bottom:0;"><b>Responsabilidad exclusiva de las decisiones:</b> Toda decisión financiera, crediticia, de refinanciación, compra de cartera, negociación laboral, ahorro, inversión o tributaria tomada a partir de Lumen es responsabilidad exclusiva del usuario, liberando a Función IF de todo perjuicio derivado.</li>
                    </ul>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">4. Custodia local, bóveda cifrada, widgets y respaldo de la información</h4>
                    <p style="margin-bottom:6px;">Lumen almacena tu información financiera localmente en tu dispositivo. Si habilitas PIN o Clave Maestra en contextos seguros, tus datos locales se protegen con cifrado autenticado <b>AES-256-GCM + PBKDF2</b>.</p>
                    <ul style="margin:0 0 8px 18px; padding:0;">
                        <li style="margin-bottom:4px;"><b>Widgets opcionales (Android) y Lumen en PC:</b> Su activación es voluntaria; el usuario responde por la privacidad física de su pantalla, por usar equipos y redes locales de confianza y por cerrar su sesión al terminar.</li>
                        <li style="margin-bottom:4px;"><b>Responsabilidad exclusiva de copias y credenciales:</b> El usuario es el único responsable de generar respaldos periódicos (<code>.lumen</code>) y custodiar su PIN, Clave Maestra, código de recuperación y contraseñas de <code>.lumen</code>, <code>.lumen-pack</code> y <code>.lumen-csv</code>.</li>
                        <li style="margin-bottom:0;"><b>Imposibilidad técnica de recuperación:</b> Función IF no guarda copias ni contraseñas en servidores propios y no responde por pérdida de datos por olvido de credenciales, desinstalación, borrado del navegador, daño, robo o restablecimiento del equipo.</li>
                    </ul>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">5. Pagos, impuestos y política de reembolsos</h4>
                    <p style="margin-bottom:8px;">Las transacciones en tiendas oficiales son gestionadas directamente por <b>Google Play Store</b> (Android) o <b>Apple App Store</b> (iOS), aplicándose sus políticas y plazos de devolución vigentes.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">6. Propiedad intelectual</h4>
                    <p style="margin-bottom:8px;">Todos los derechos sobre <b>Lumen</b> pertenecen exclusivamente a <b>Función IF</b>. Queda prohibido copiar, modificar, descompilar, aplicar ingeniería inversa o redistribuir paquetes no autorizados.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">7. Limitación integral de responsabilidad</h4>
                    <p style="margin-bottom:8px;">En la máxima medida permitida por la ley, Lumen se proporciona <i>"tal cual"</i> y <i>"según disponibilidad"</i>. Función IF no será responsable por daños directos o indirectos, lucro cesante, sanciones tributarias, intereses bancarios, rechazos de crédito ni pérdidas financieras derivadas del uso de la app, de la disponibilidad de portales públicos externos o de la inexactitud o desactualización de los datos ingresados manual y voluntariamente por el usuario.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">8. Soporte técnico y contacto</h4>
                    <p style="margin-bottom:8px;">Soporte oficial: <a href="mailto:soporte@funcionif.co" style="color:var(--accent); font-weight:700;">soporte@funcionif.co</a>. En iOS, Apple no tiene obligación de prestar mantenimiento o soporte respecto a Lumen.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">9. Legislación aplicable y resolución de controversias</h4>
                    <p style="margin-bottom:10px;">Estos Términos se rigen por las leyes de la República de Colombia (incluyendo la Ley 1480 de 2011) ante los jueces competentes en Colombia.</p>

                    <p style="font-size:0.6875rem; color:var(--text-muted); border-top:1px solid var(--border-color); padding-top:8px; margin:0;">
                        Documento legal oficial de <b>Lumen</b> - Desarrollado por <b>Función IF</b> - <a href="mailto:soporte@funcionif.co" style="color:var(--accent); font-weight:700;">soporte@funcionif.co</a>
                    </p>
                </div>
            `
        },

        privacy: {
            title: 'Política de Privacidad',
            html: `
                <div class="glass-sub-box" style="font-size:0.75rem; line-height:1.58; margin-bottom:0;">
                    <p style="font-size:0.6875rem; color:var(--text-muted); margin:0 0 12px 0;">
                        <b>Última actualización:</b> 22 de diciembre de 2026 | <b>Versión aplicable:</b> v${APP_VERSION}<br>
                        <b>Responsable del tratamiento:</b> Función IF<br>
                        <b>Ubicación:</b> República de Colombia | <b>Contacto oficial:</b> <a href="mailto:soporte@funcionif.co" style="color:var(--accent); font-weight:700;">soporte@funcionif.co</a>
                    </p>

                    <p style="margin-bottom:10px;">En <b>Lumen</b> respetamos tu privacidad financiera. Esta Política explica de forma transparente qué información se procesa en Android, iOS o versión web/app instalada, qué consultas públicas voluntarias existen y cuáles son tus derechos conforme a Google Play, Apple App Store y la Ley 1581 de 2012 en Colombia.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">1. Arquitectura 100% Local-First (Sin servidores propios)</h4>
                    <p style="margin-bottom:6px;">Toda la información que registras de forma manual y voluntaria (cuentas, saldos, movimientos, tarjetas, deudas, acuerdos locales de refinanciación/compra de cartera, calibración opcional del perfil crediticio estimado, bolsillos, CDTs, activos, nómina y parámetros) <b>se guarda exclusivamente en tu dispositivo</b> (<code>localStorage</code> e <code>IndexedDB</code>), manteniendo borradores solo en RAM.</p>
                    <p style="margin-bottom:8px;"><b>Función IF</b> no posee servidores propios que reciban o lean tus finanzas. El copiloto <b>Lumi</b>, el <i>Perfil Crediticio Estimado (150–950)</i>, los simuladores, el extractor de SMS pegados manualmente y el OCR en Android operan 100% local en tu equipo sin consultar centrales de riesgo ni IA en la nube.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">2. Desglose de datos, cifrado, consultas voluntarias y permisos</h4>
                    <ul style="margin:0 0 8px 18px; padding:0;">
                        <li style="margin-bottom:4px;"><b>Bóveda cifrada en disco (AES-256-GCM + PBKDF2 210.000 iter.):</b> Cifra localmente registros, comprobantes fotográficos, calibración crediticia opcional y archivo histórico en <code>IndexedDB</code>, con protección <code>FLAG_SECURE</code> en Android, purga del DOM al bloquear y auto-bloqueo tras 30 s.</li>
                        <li style="margin-bottom:4px;"><b>Perfil Crediticio Estimado (100% local):</b> Jamás consulta, transmite ni intercambia información con centrales de riesgo, burós ni bancos.</li>
                        <li style="margin-bottom:4px;"><b>Consultas públicas voluntarias de solo lectura (TRM y TIBC / Usura SFC):</b> Lumen bloquea conexiones silenciosas. Únicamente cuando pulsas manualmente la opción correspondiente, realiza una consulta puntual <code>GET</code> HTTPS sin credenciales ni datos personales a <code>www.datos.gov.co</code> (<code>32sa-8pi3</code> para TRM y <code>pare-7x5i</code> para TIBC oficial de la Superfinanciera), <code>open.er-api.com</code> y <code>api.frankfurter.app</code>. La referencia TIBC se guarda solo en tu equipo con su <code>vigencia_hasta</code>, se pausa al vencer y puedes editarla o eliminarla cuando quieras.</li>
                        <li style="margin-bottom:4px;"><b>Lumen en PC (Red local) y Widgets Android (Opcionales):</b> En Android, <i>Lumen en PC</i> usa <code>FOREGROUND_SERVICE_DATA_SYNC</code> y <code>ACCESS_NETWORK_STATE</code> solo bajo inicio manual con cifrado extremo a extremo (<b>X25519 + ChaCha20-Poly1305</b>) y 0 datos en el disco del PC. Los widgets informativos vienen desactivados por defecto (<code>MODE_PRIVATE</code>, <code>allowBackup="false"</code>) con ícono de ojo.</li>
                        <li style="margin-bottom:4px;"><b>Biometría, notificaciones locales y soporte sin saldos:</b> La biometría corre en APIs nativas sin acceso a plantillas; los recordatorios son locales sin servidores push; el diagnóstico técnico excluye saldos, tasas y movimientos.</li>
                        <li style="margin-bottom:0;"><b>Compras y diagnósticos de tienda:</b> Gestionados por <b>Google Play</b> o <b>Apple App Store</b> conforme a la <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" style="color:var(--accent); font-weight:600;">Política de Privacidad de Google</a> y la <a href="https://www.apple.com/legal/privacy/es-la/" target="_blank" rel="noopener noreferrer" style="color:var(--accent); font-weight:600;">Política de Privacidad de Apple</a>.</li>
                    </ul>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">3. Cero publicidad y estadísticas de uso anónimas (GA4 / Firebase)</h4>
                    <p style="margin-bottom:6px;">Lumen <b>no muestra anuncios</b>, no recoge <code>AD_ID</code> ni comparte registros con terceros. Únicamente eventos agregados de navegación pueden medirse con Google Analytics 4 / Firebase (sin saldos, montos, puntajes, tasas ni textos libres), con control de activación/exclusión en <i>Mi Perfil › Seguridad y PIN › Estadísticas de uso anónimas</i> y detalles en <a href="https://www.google.com/policies/privacy/partners/" target="_blank" rel="noopener noreferrer" style="color:var(--accent); font-weight:600;">privacidad de Google</a>.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">4. Copias de seguridad, retención y derechos (Ley 1581 de 2012)</h4>
                    <p style="margin-bottom:10px;">La custodia de archivos exportados (<code>.lumen</code>, <code>.lumen-pack</code>, <code>.lumen-csv</code>, <code>.csv</code>, PDF) y sus contraseñas corresponde al usuario. Puedes eliminar tus datos en cualquier momento desde <i>Reiniciar Lumen</i> o desinstalando la app. Consultas de Habeas Data: <a href="mailto:soporte@funcionif.co" style="color:var(--accent); font-weight:700;">soporte@funcionif.co</a>. No dirigida a menores de 13 años.</p>

                    <p style="font-size:0.6875rem; color:var(--text-muted); border-top:1px solid var(--border-color); padding-top:8px; margin:0;">
                        Documento legal oficial de <b>Lumen</b> - Desarrollado por <b>Función IF</b> - <a href="mailto:soporte@funcionif.co" style="color:var(--accent); font-weight:700;">soporte@funcionif.co</a>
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
                    <h3 style="font-size:1.125rem; font-weight:800; color:var(--accent); margin:0;">Lumen | v${APP_VERSION}</h3>
                    <p style="font-size:0.75rem; color:var(--text-muted); margin-top:3px;">Desarrollado por <b>Función IF</b> - © 2026</p>
                </div>

                <div class="glass-sub-box" style="text-align:center; padding:14px 16px;">
                    <p style="font-size:0.7812rem; font-weight:700; color:var(--text-main); margin:0 0 6px 0;">Claridad real sobre cada peso.</p>
                    <p style="font-size:0.7188rem; color:var(--text-muted); line-height:1.52; margin:0 0 12px 0;">
                        Tu espacio privado para organizar tu dinero, presupuestos, deudas, ahorro e impuestos en Colombia, guardado y protegido directamente en tu dispositivo.
                    </p>
                    <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:6px;">
                        <span style="font-size:0.6562rem; font-weight:700; color:var(--accent); background:var(--accent-soft); border:none; border-left:2.5px solid var(--accent); padding:0.1875rem 0.5625rem 0.1875rem 0.4375rem; border-radius:0.25rem 0.4375rem 0.4375rem 0.25rem;">100% en tu dispositivo</span>
                        <span style="font-size:0.6562rem; font-weight:700; color:var(--text-main); background:var(--surface-subtle); border:none; border-left:2.5px solid color-mix(in srgb, var(--text-muted) 65%, transparent); padding:0.1875rem 0.5625rem 0.1875rem 0.4375rem; border-radius:0.25rem 0.4375rem 0.4375rem 0.25rem;">Bóveda cifrada</span>
                        <span style="font-size:0.6562rem; font-weight:700; color:var(--text-main); background:var(--surface-subtle); border:none; border-left:2.5px solid color-mix(in srgb, var(--text-muted) 65%, transparent); padding:0.1875rem 0.5625rem 0.1875rem 0.4375rem; border-radius:0.25rem 0.4375rem 0.4375rem 0.25rem;">Sin nube ni rastreo</span>
                    </div>
                </div>

                <h4 style="font-size:13px; font-weight:800; margin:14px 0 8px 0; text-align:left;">Historial de Versiones</h4>

                <details class="changelog-accordion" data-changelog-v232="1" open>
                    <summary><span><svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg> Versión 2.3.2 | Pagos más Claros, Perfil Crediticio y Mayor Velocidad (Actual)</span><span>▾</span></summary>
                    <ul data-v232-full="1">
                        <li><b>Nuevo | Espacio Hogar / Pareja (100% Local-First):</b> Configura tu espacio compartido en 4 pasos con 5 esquemas de reparto (50/50, proporcional a tu salario neto real de nómina, % fijo, fondo común o solo visibilidad), acceso único en <i>Mi Perfil › Espacio Hogar / Pareja</i>, switch <i>Solo mío | Del hogar | Sorpresa</i> en <code>(+)</code>, filtro en <i>Movimientos</i>, intercambio cifrado <code>.lumen-pack</code> para 2 celulares, liquidación mensual <i>DIAN-safe</i> y consultas en Lumi.</li>
                        <li><b>Nuevo | Reglas de Clasificación y Bandeja "Capturas por confirmar":</b> Crea criterios locales por comercio o alerta con prioridad y probador en vivo, recibe borradores en Inicio con explicación transparente del motivo, soporte 100% local para Atajos en iPhone (Apple Pay, SMS y Correo) y lector opcional de alertas en Android cifrado con <i>Android Keystore</i>.</li>
                        <li><b>Mejora | A Favor evolucionado (Me deben | Le debo):</b> Dentro de <i>A Favor (Por Cobrar)</i> ahora gestionas también préstamos informales al 0% que debes (<i>Le debo</i>), con interruptor <i>Afectar mi saldo bancario hoy</i> y abonos rápidos integrados a tu balance.</li>
                        <li><b>Mejora | Onboarding 60s, Presupuesto Asistido y Análisis por Comercio:</b> Autogenerador cuadrado de presupuesto, contexto histórico (mes pasado y mediana 3M) sobre la calculadora, estado <i>Definir saldo</i> en cuentas nuevas, vista <i>Categoría | Comercio | Medio de pago</i> (flujo real de caja con cuotas TC, préstamos y libranzas) con chips a Lumi, filtro <i>Rango $</i> en Movimientos, <i>Compara con tu extracto</i> y vista previa ilustrativa del Informe PDF.</li>
                        <li><b>Nuevo | Percepción vs. Realidad y Fuga silenciosa:</b> En <i>Salud Financiera</i> compara en 20 segundos lo que crees ganar, gastar y ahorrar contra tus registros reales y destapa costos invisibles (<code>4×1000</code>, cuotas de manejo, seguros e intereses).</li>
                        <li><b>Nuevo | Laboratorio ejecutable "Qué pasaría si":</b> Enciende y combina recortes sobre tus suscripciones, gastos variables y abonos a deudas en <i>Salud Financiera</i> para ver en vivo el impacto en tu puntaje e intereses, y aplica tu selección en un toque.</li>
                        <li><b>Nuevo | Tarjetas por compra y Preferencias de Captura rápida móvil:</b> Nueva barra bicolor <i>Este corte vs. Cuotas futuras</i>, gestión individual de cada compra diferida (liquidar, abonar capital o rediferir sin alterar meses pasados) y <i>Captura rápida móvil</i> en <i>Mi Perfil</i> con elección de entrega (<i>Abrir (+) al instante</i> o <i>Bandeja en Inicio</i>) y filtros por canal.</li>
                        <li><b>Nuevo | Copiloto Lumi 2.0:</b> Consola <i>Intelligence Hub</i> (<i>Foco</i> e <i>Hilo</i>, 4 pilares y panel acoplable en PC), borradores compuestos en RAM (compartido CxC, Split, USD/EUR, cola SMS, rebalanceo y 4×1000), Ritual de Quincena, Auditoría de fugas/cobros (+30d), Compromisos cifrados, voz nativa Android sin <code>RECORD_AUDIO</code>, TTS con silencio en Privacidad y Dictamen Ejecutivo PDF.</li>
                        <li><b>Nuevo | Transición guiada 2027 (Ley de Rescate Económico):</b> Recorrido interactivo de 4 pasos (con aviso el 1 de enero) para elegir cuándo activar 2027 dejando tu cierre 2026 intacto, con Salud progresiva (4% a 6,5%), Retefuente desde 65 UVT (tramo 9%), exención Fuerza Pública, modo Contratista/Independiente (PILA abr-2027), Radar DIAN 2027 (ingresos 1.040 UVT) y Cédula de Dividendos (10% sobre 300 UVT).</li>
                        <li><b>Nuevo | Perfil Crediticio Estimado (150–950):</b> Calcula un rango referencial en tu equipo (sin centrales), con explicación en <i>Solicitudes de crédito (90d)</i> y menú desplegable de escenarios en el simulador.</li>
                        <li><b>Nuevo | Refinanciación y Rediferido:</b> Renegocia plazo o tasa y unifica compras de una misma tarjeta, cupo o préstamo sin crear cuentas puente.</li>
                        <li><b>Nuevo | Pago total / Liquidar deuda:</b> Nueva opción al abonar para dejar una tarjeta o préstamo en <b>$ 0,00</b>, con atajo para pagar solo capital.</li>
                        <li><b>Mejora | Pago unificado en doble vía:</b> Tarjetas, cupos y préstamos ahora comparten un solo desglose (<i>Capital</i>, <i>Intereses</i> y <i>Otros cargos</i>): si editas un rubro, el total se actualiza solo.</li>
                        <li><b>Mejora | Nómina, libranzas y recargos:</b> Elige <i>Descuento de Nómina (Colilla)</i> para registrar o corregir libranzas sin descontar de tu banco, edita el desglose de tu colilla (antes era todo o nada) y usa <i>Separar mora o comisión</i> ordenado dentro de <i>Opciones adicionales</i>.</li>
                        <li><b>Mejora | Fianza por cuota, Compra de Cartera y cierre exacto:</b> Difiere fianza o aval por cuota sin inflar intereses, elige <i>Tarjeta de Crédito</i> como destino en <i>Compra de Cartera</i> y cierra tablas al centavo en <b>$ 0,00</b>.</li>
                        <li><b>Mejora | Pago de cuota más rápido:</b> <i>Pagar Cuota</i> abre el registro con el ciclo correcto ya marcado, ajusta diferencias al centavo y vuelve a tu crédito al terminar.</li>
                        <li><b>Mejora | Colores al instante e íconos fijos:</b> <i>Personalización Visual</i> cambia al momento (con 6 acentos en Modo Claro y vista previa del lienzo elegido) y los íconos de cada módulo conservan su color.</li>
                        <li><b>Mejora | Apertura fluida y ejemplos sin marcas:</b> La app inicia sin tirones y la demo, vista previa de CDT y sugerencias de <i>Recurrentes</i> (<i>Nube</i>, <i>Streaming</i>, <i>Música</i>) usan nombres genéricos.</li>
                        <li><b>Corrección | Transferencias y pulido visual:</b> <i>Cuenta Origen</i> y <i>Cuenta Destino</i> se sincronizan (destino vacío en transferencias nuevas), barras de pestañas al ras en iOS (<i>Nómina</i>, <i>Radar DIAN</i> y <i>Parámetros Legales</i>) y ajustes en <i>Perfil Crediticio</i> y <i>Tarjetas</i>.</li>
                    </ul>
                </details>

                <details class="changelog-accordion" data-changelog-v231="1">
                    <summary><span><svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg> Versión 2.3.1 | Lumen en PC, Modos de Uso y Presupuesto Inteligente</span><span>▾</span></summary>
                    <ul data-v231-full="1">
                        <li><b>Nuevo | Lumen en PC y vista de escritorio:</b> Abre tu teléfono en el computador con conexión cifrada y código de 6 dígitos (Wi-Fi/Hotspot en Android o directo en iPhone), sin dejar datos en el PC. En pantallas grandes incluye barra fija, atajos (<code>N</code>, <code>/</code>, <code>P</code>, <code>Esc</code>), arrastrar y soltar e impresión PDF A4.</li>
                        <li><b>Nuevo | Modos de Uso y Mi Perfil separado:</b> Alterna entre <i>Esencial</i>, <i>Intermedio</i> y <i>Experto</i> sin borrar datos ni saldos. Separa <i>Mi Perfil</i> de <i>Personalización Visual</i> (con velocidad de animaciones, pantalla al guardar y sonido) y agrupa ajustes en <i>Opciones avanzadas</i>.</li>
                        <li><b>Nuevo | Centro "Cuentas y Presupuesto":</b> Reúne en un solo lugar tu cuenta principal, tope mensual, meta de ahorro, método de presupuesto, escalas, regla de tarjetas, proyecciones y comportamiento de <code>(+)</code>.</li>
                        <li><b>Nuevo | Vista Ahorros, topes por % y 5 reglas guiadas:</b> Alterna entre <i>Gastos · Ingresos · Ahorros</i>, fija límites en <code>$</code> o <code>%</code> de tus ingresos, elige entre 4 escalas, activa 5 reglas con ejemplos (<i>Base Cero, 50/30/20, Págate Primero, Quincenas y Piso y Capas</i>), reorganiza categorías y elige entre 24 íconos.</li>
                        <li><b>Nuevo | Exportar a Excel y paquetes compartidos:</b> Descarga movimientos en 9 rangos de fechas con formato <code>;</code> o <code>,</code>, opción de <code>.zip</code> con contraseña y archivos cifrados <code>.lumen-pack</code> para compartir meses, viajes o cuentas sin duplicados.</li>
                        <li><b>Nuevo | Recibos cifrados y lectura automática:</b> Adjunta fotos protegidas dentro de tus respaldos <code>.lumen</code> (se borran también desde la Papelera), lee monto, comercio y fecha sin internet en Android (<b>Leer datos</b>) y usa la calculadora con <code>+10%</code>.</li>
                        <li><b>Nuevo | Cuentas remuneradas y divisas propias:</b> Proyecta rendimientos diarios, mensuales o anuales (<code>% E.A.</code>), crea cuentas en <b>USD / EUR</b>, agrupa productos por banco con exención de 4×1000 entre ellos, sella arqueos con fecha y archiva cuentas o exclúyelas de gráficas.</li>
                        <li><b>Nuevo | 5 vistas en Movimientos y gastos divididos editables:</b> Alterna entre <i>Diario · Calendario · Semanal · Mensual · Total</i>, elige <i>TC: Consumo o Caja</i>, añade <i>Comercio / Lugar</i>, limpia sugerencias, hereda <code>#etiquetas</code> en recurrentes, edita gastos divididos en grupo, congela tasas y difiere ingresos al siguiente mes.</li>
                        <li><b>Mejora | Convenios bancarios y alertas de tarjeta:</b> Exonera cuota de manejo por convenio, saldo o ingresos mínimos, recibe avisos de sobrecupo y vencimiento <code>MM/AA</code>, separa flujos en cuentas no líquidas y mejora el ícono en notificaciones Android.</li>
                        <li><b>Mejora | Lumi ampliado (64 consultas sin internet):</b> Responde por comercio, cuentas remuneradas, meta de ahorro y guía de <i>Lumen en PC</i> según tu modo activo.</li>
                        <li><b>Mejora | Privacidad y pantalla completa Android 15+:</b> Estadísticas opcionales sin saldos ni anuncios (controlables en <i>Seguridad y PIN</i>), textos legales actualizados, pantalla completa en Android 15+ e íconos con buen contraste.</li>
                    </ul>
                </details>

                <details class="changelog-accordion" data-changelog-v230="1">
                    <summary><span><svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg> Versión 2.3.0 | Diseño Renovado, Modo Viaje Pro y Calculadora Global</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo | Resumen y navegación renovados:</b> Barra superior alineada, menú inferior flotante, menú lateral en 3 secciones y botón flotante para subir. En <i>Resumen</i> llegan <b>Gastos de la semana</b>, <b>Movimientos recientes</b>, <i>Libre seguro hoy</i>, <i>Hoja de Balance</i> desplegable y ordenamiento táctil de widgets.</li>
                        <li><b>Nuevo | Personalización Visual y foto de perfil:</b> Temas <i>Claro, Oscuro y AMOLED</i> con contraste automático, <b>18 tonos</b>, color libre, botón <i>Restablecer</i>, <b>3 estilos de tarjeta</b> (<i>Sólida, Tintada y Borde</i>) y foto de perfil con recorte y zoom.</li>
                        <li><b>Nuevo | Modo Viaje Pro (varios destinos y 35 monedas):</b> Organiza países o tramos y una bolsa para vuelos y reservas, con tasas en <b>35 monedas</b>, gastos divididos por partes iguales o <code>%</code>, exclusión por gasto, abonos entre viajeros y cierre en mínimos pagos.</li>
                        <li><b>Nuevo | Calculadora integrada y registro más rápido:</b> Al tocar cualquier campo de dinero se abre la calculadora de Lumen (<code>÷ × − +</code>, <code>000</code> y <code>+10% Serv.</code>). Recuerda tu última cuenta, divide gastos por número de personas y muestra confirmación con el nuevo saldo.</li>
                        <li><b>Nuevo | Opciones de Cálculo y Simulador 4×1000:</b> Elige cuota fija o abono fijo a capital en tarjetas, <i>1 cuota sin interés</i>, base CDT de <i>360 o 365 días</i> y redondeo del 4×1000. Incluye <b>Simulador 4×1000</b> directo, barra de consumo en UVT y exclusión de <i>Efectivo</i> del tope de 350 UVT.</li>
                        <li><b>Mejora | Deudas, Movimientos, Presupuesto y Archivo:</b> Tablas de pago en tarjetas verticales, totales en vivo en <i>Movimientos</i>, filtro combinado de Estado + <code>#Etiquetas</code>, opciones de presupuesto con ritmo diario, filtros por año en <i>Archivo Histórico</i>, Top 3 de <code>#Etiquetas</code> y guías <i>(?)</i> unificadas.</li>
                        <li><b>Mejora | Perfil, memoria y experiencia móvil:</b> 7 subvistas de <i>Mi Perfil</i> rediseñadas, pestañas en Nómina, barra de <i>Estado de memoria</i>, respaldo espejo en el equipo, navegación <i>Atrás</i> ordenada y bloqueo automático al minimizar la app.</li>
                    </ul>
                </details>

                <details class="changelog-accordion" data-changelog-v228="1">
                    <summary><span><svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg> Versión 2.2.8 | Inicio Guiado en 1 Minuto y Salario Integral</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo | Inicio guiado (60 segundos):</b> Configura tu cuenta principal en 4 pasos con 4×1000 automático (<b>350 UVT</b> en ahorros y <b>65 UVT</b> en billeteras), ingreso mensual, gastos fijos y servicios (mensual o bimestral) para ver tu dinero libre estimado.</li>
                        <li><b>Nuevo | Salario Integral automático:</b> Con sueldos desde <b>13 SMMLV</b>, calcula salud, pensión y fondo solidario sobre el <b>70%</b> (tope 25 SMMLV), ajusta retención en la fuente, pausa prima y cesantías (ya incluidas en el 30%) y mantiene tus vacaciones sobre el 100%.</li>
                        <li><b>Nuevo | Confirmación de movimientos automáticos:</b> En la fecha programada te muestra una tarjeta para confirmar el pago o ingreso en 1 toque, cambiar el valor real o dejarlo pendiente.</li>
                        <li><b>Mejora | Edición de montos y Resumen inicial:</b> Corrige saltos a decimales al borrar cifras grandes y arranca siempre con los 5 bloques esenciales en <i>Resumen</i>.</li>
                        <li><b>Mejora | Mi Perfil y pagos no salariales:</b> Cabecera más compacta al abrir submenús, campos más claros en <i>Conceptos No Salariales</i> y mejor acabado en los 3 temas.</li>
                    </ul>
                </details>

                <details class="changelog-accordion" data-changelog-v227="1">
                    <summary><span><svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg> Versión 2.2.7 | Plan de Deudas, Fondo de Emergencia y Estabilidad</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo | Plan de salida de deudas (3 estrategias):</b> Compara <i>Avalancha</i>, <i>Híbrida</i> y <i>Bola de Nieve</i> para ver cuándo saldas tu primera deuda y cuánto ahorras en intereses y seguros.</li>
                        <li><b>Nuevo | Simulador de negociación salarial:</b> Calcula el sueldo bruto necesario para lograr tu <i>Neto Total</i> o compara una oferta con descuentos de ley (fondo solidario desde 4 SMMLV), retención, bonos y trabajo remoto.</li>
                        <li><b>Nuevo | Escalera de fondo de emergencia:</b> Calcula metas de 1, 3 y 6 meses sobre tus gastos reales y ofrece 3 ritmos de ahorro aplicables en 1 toque en <i>Bolsillos</i>.</li>
                        <li><b>Mejora | Gastos hormiga y fugas bancarias:</b> Alterna entre <i>Este mes</i> y <i>90 días</i> para medir cuotas de manejo, 4×1000 y compras pequeñas evitables.</li>
                        <li><b>Mejora | Sincronización entre módulos:</b> Conecta obligaciones anuales de <i>Activos Fijos</i> con <i>Recurrentes</i> y <i>Presupuesto</i> sin duplicar reservas; al editar o pausar, todo se actualiza junto.</li>
                        <li><b>Mejora | Protección de formularios:</b> Avisa antes de salir sin guardar y permite recuperar en 1 toque un movimiento cerrado por accidente.</li>
                        <li><b>Mejora | Seguridad y estabilidad:</b> Bloqueo de PINs obvios (como <code>1234</code>), opción de reintentar si un bloque falla, avisos de carga claros y reporte técnico sin saldos.</li>
                        <li><b>Corrección | Cupos rotativos y huella:</b> Los cupos muestran su porcentaje real usado sin afectar el total pagado de préstamos, se corrigió el aviso en <i>Ajustes contables</i> y se renovó el ícono de huella.</li>
                        ${_plat === 'android' ? '<li><b>Nuevo | 4 widgets de inicio (Claro/Oscuro):</b> Registra o abre Lumi en 1 toque (<b>4×1</b> y <b>2×2</b>), mira <i>Próximos Vencimientos</i> sin exponer saldos y consulta tu <i>Libre Seguro Hoy</i> con botón para ocultar cifras.</li>' : ''}
                    </ul>
                </details>

                <details class="changelog-accordion" data-changelog-v226="1">
                    <summary><span><svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg> Versión 2.2.6 | Lumi en Chat, Calendario Completo y Nómina Programada</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo | Lumi en conversación:</b> Recuerda la charla mientras la app está abierta, entiende errores al escribir, ofrece botones de acción y consulta deudas, Renta DIAN y gastos inusuales.</li>
                        <li><b>Nuevo | Pulso del Día y campana:</b> Destaca falta de dinero futura, vencimientos o tu margen diario; pulsa <b>✓</b> para pasar avisos a la campana.</li>
                        <li><b>Nuevo | Tips al registrar y detector de alzas:</b> Sugiere pagar con la tarjeta que dé más plazo a 0% y avisa sobre gastos atípicos o subidas en suscripciones.</li>
                        <li><b>Nuevo | Siguiente Mejor Acción y ajuste de topes:</b> Recomendación principal en <i>Salud Financiera</i> y ajuste sugerido de límites según tu gasto real.</li>
                        <li><b>Nuevo | Calendario financiero completo:</b> Vistas <i>Calor · Flujo · Saldo</i> para cuentas y tarjetas, más saldo proyectado en <i>Próximos 7 Días</i>.</li>
                        <li><b>Nuevo | Créditos detallados y presupuesto ágil:</b> Tasas con 4 decimales, seguros separados, historial de aportes, ingresos recurrentes automáticos y guía de primeros pasos.</li>
                        <li><b>Nuevo | Nómina programada sola:</b> Programa sueldo (con festivos de Colombia), primas, intereses (12%) y cesantías en <i>Recurrentes</i> sin duplicarlos.</li>
                        <li><b>Nuevo | Cesantías separadas de tu efectivo:</b> Se muestran como <i>Fondo · No líquido</i> con botón <b>Consignar</b>: no inflan tu dinero diario, pero sí suman al bolsillo y topes DIAN.</li>
                        <li><b>Nuevo | Pagos divididos y tardíos:</b> Si pagas un servicio entre dos cuentas, ambos pagos se vinculan y la fecha avanza solo una vez; pagar tarde cubre el mes correcto.</li>
                        <li><b>Mejora | Ingresos recurrentes claros:</b> <i>Pendientes</i>, sugerencias en <code>+</code>, planificador y Lumi distinguen mejor ingresos y gastos fijos.</li>
                        <li><b>Corrección | Fechas y privacidad:</b> Ajustes en cierres de fin de mes, alertas de crédito y mayor privacidad en el reporte técnico con la app bloqueada.</li>
                    </ul>
                </details>

                <details class="changelog-accordion" data-changelog-v225="1">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('users', 14) : ''} Versión 2.2.5 | Deudas a Favor y Gastos Compartidos</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo | Por Cobrar y cupos prestados:</b> Separa préstamos propios, ventas por cobrar (cuentan como ingreso y tope DIAN al cobrarse) y tarjetas o cupos prestados sin inflar tus gastos.</li>
                        <li><b>Nuevo | Cobros en 1 toque y "Solo capital":</b> Elige si te pagaron directo al banco o a tu cuenta, cobra solo capital en tarjetas con interés, recibe alertas de cuidado crediticio y descarga soporte en PDF.</li>
                        <li><b>Nuevo | Gasto compartido entre varias personas:</b> Reparte con atajos de <b>50%</b> y <b>100%</b>, distintas monedas o cuotas, y revierte todo junto desde la Papelera.</li>
                        <li><b>Mejora | Lumi y fluidez en iPhone:</b> Lumi detalla quién te debe y su efecto en DIAN; se eliminaron destellos al usar el gesto <i>Atrás</i> y mejoró el menú.</li>
                    </ul>
                </details>

                <details class="changelog-accordion" data-changelog-v224="1">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('home', 14) : ''} Versión 2.2.4 | Navegación Continua y Widgets de Resumen</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo | Tres vistas principales integradas:</b> <i>Resumen</i>, <i>Movimientos</i> y <i>Presupuesto</i> comparten el mismo periodo activo, y <i>Análisis</i> pasa al menú lateral.</li>
                        <li><b>Nuevo | Gestor de widgets en Perfil:</b> Busca, activa, oculta, ordena y previsualiza los 20 bloques de inicio desde <i>Perfil › Widgets de Resumen</i>.</li>
                        <li><b>Mejora | Fluidez móvil:</b> Pantalla de inicio adaptada al tema (<i>Claro, Oscuro o AMOLED</i>), botón <i>Volver arriba</i> y soporte completo del botón <i>Atrás</i>.</li>
                    </ul>
                </details>

                <details class="changelog-accordion" data-changelog-v223="1">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('shield', 14) : ''} Versión 2.2.3 | Bóveda Cifrada y Presupuesto Vivo</span><span>▾</span></summary>
                    <ul>
                        <li><b>Seguridad | Bóveda cifrada:</b> Usa PIN, Clave Maestra o biometría para proteger tus datos en el equipo, con pantalla privada al minimizar y bloqueo automático a los 30 segundos.</li>
                        <li><b>Seguridad | Respaldos con clave (.lumen):</b> Guarda y restaura copias protegidas con contraseña, compatibles con archivos <code>.json</code> y sin enviar datos a terceros.</li>
                        <li><b>Nuevo | Recurrentes y captura rápida:</b> Pagos fijos en COP, USD y EUR, plantillas, confirmación por lote, lectura de SMS bancarios sin internet, detector de duplicados y <i>Reembolsos</i> sin inflar ingresos.</li>
                        <li><b>Nuevo | Balance histórico y sobregiros:</b> Revisa tu saldo en fechas pasadas, tu margen diario hasta la próxima nómina, cubre sobregiros moviendo cupo libre y busca en años archivados.</li>
                        <li><b>Nuevo | Estrategia patrimonial y DIAN:</b> Simulador de <i>Compra de Cartera</i>, abonos extra en tarjetas, redondeo de ahorro, agenda anual de activos (SOAT, Predial) y <i>Paquete para el Contador</i>.</li>
                        <li><b>Mejora | Lumi y precisión contable:</b> Consejos según la pantalla abierta, alerta al 80% del tope 4×1000 y ajustes en nómina, tarjetas y iPhone.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('trending-up', 14) : ''} Versión 2.2.2 | Lumi sin Internet y Renta Fija (CDT)</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo | Copiloto Lumi sin internet:</b> Más de 60 consultas con tus datos reales: <i>Libre Seguro Hoy</i>, mejor tarjeta según corte, cierre de mes, gastos hormiga, abonos a capital, <code>#etiquetas</code> y guías de uso.</li>
                        <li><b>Nuevo | CDT y CDAT:</b> Simula e ingresa inversiones (CDT desde 30 días y CDAT desde 5) con tasa <code>% E.A.</code>, base 360 o 365 días, retención del 4%, ganancias acumuladas y alertas de vencimiento.</li>
                        <li><b>Nuevo | Entrada automática con PIN:</b> Actívalo en <i>Perfil › Seguridad y PIN</i> para entrar apenas digites el último número correcto.</li>
                        <li><b>Mejora | Modo Viaje 50/50 protegido:</b> Los gastos pagados por tu acompañante no descuentan tus cuentas y aseguran un cruce exacto al finalizar el viaje.</li>
                        <li><b>Mejora | Selección múltiple y Papelera:</b> Mantén pulsado un movimiento para borrar varios a la vez; los intereses y libranzas vinculados se eliminan y restauran en grupo.</li>
                        <li><b>Mejora | Guías de mantenimiento:</b> Lumi explica paso a paso cómo cerrar CDTs vencidos, recuperar borrados y usar <i>Sincronización y Recálculo</i>.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('award', 14) : ''} Versión 2.2.1 | Lanzamiento Lumen</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nueva identidad | Ahora somos Lumen:</b> Nuevo nombre, logo y paleta de alto contraste (Verde Menta y Azul Zafiro), con bienvenida renovada sin alterar tus datos.</li>
                        <li><b>Nuevo | Restauración por secciones:</b> Al importar un archivo <code>.json</code> puedes elegir qué módulos restaurar (Cuentas, Movimientos, Presupuesto, etc.) sin borrar el resto.</li>
                        <li><b>Nuevo | Sincronización y Recálculo:</b> Herramienta en <i>Preferencias</i> que corrige decimales y limpia registros sueltos de forma segura.</li>
                        <li><b>Mejora | Salud Financiera clara:</b> Diagnósticos y consejos (Flujo, Liquidez, Deuda y Patrimonio) en lenguaje sencillo y directo.</li>
                        <li><b>Mejora | Cuentas y plan de deudas vertical:</b> Tarjetas de liquidez renovadas (verde/rojo) y cronograma de deudas vertical sin deslizar hacia los lados.</li>
                        <li><b>Mejora | Color principal unificado:</b> Botones principales, alertas y cabecera toman automáticamente el color que elijas.</li>
                        <li><b>Mejora | Menús deslizantes con buscador:</b> Reemplazo de menús del navegador por hojas deslizantes con búsqueda rápida y mejor fluidez en iOS y Android.</li>
                        <li><b>Nuevo | Aviso para biometría:</b> Detecta si tu equipo soporta Face ID o Huella y te invita a activarlo en 1 toque.</li>
                        <li><b>Corrección | Proyecciones y modales:</b> Colores correctos en proyecciones, mejor altura en <i>Nuevo Movimiento</i> en celulares, etiquetas en <i>Modo Viaje</i>, cabeceras fijas al bajar y ajustes en <i>Por Cobrar</i>.</li>
                        <li><b>Mejora | Actualizaciones y portapapeles:</b> Mejoras recibidas al instante al abrir la app y copia más confiable del código de recuperación.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('layers', 14) : ''} Versión 2.2.0 | Recorrido Inicial, 4×1000 y Modo Viaje</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo | Recorrido guiado inicial:</b> Tutorial de 4 pasos al registrarte para conocer las zonas principales y la seguridad de Lumen.</li>
                        <li><b>Nuevo | Control de 4×1000:</b> Marca cuentas exentas o gravadas y mira el costo del impuesto en tus retiros y transferencias.</li>
                        <li><b>Nuevo | Modo Viaje y 50/50:</b> Presupuesto aislado con etiqueta automática (<code>#destino</code>), enlace a un bolsillo de ahorro y liquidación 50/50 al regresar.</li>
                        <li><b>Nuevo | Resumen mensual y balance anual:</b> Tarjetas con logros, gráficas comparativas, consejos por mes y avisos de alzas en suscripciones o gastos hormiga.</li>
                        <li><b>Nuevo | Pagos no salariales y primas extralegales:</b> Agrega bonos y auxilios con fecha fija o mensual, control de retención y validación automática del tope del 40%.</li>
                        <li><b>Nuevo | Días restantes en cabecera:</b> Muestra en vivo cuántos días faltan para terminar el mes y el año.</li>
                        <li><b>Mejora | Avisos y confirmaciones propios:</b> Ventanas integradas al diseño y tema activo (Claro, Oscuro o AMOLED) en vez de alertas del navegador.</li>
                        <li><b>Mejora | Registro de movimientos renovado:</b> Conversión USD y EUR a COP en vivo, <code>#etiquetas</code> rápidas, ahorro de vueltos y división de gastos.</li>
                        <li><b>Mejora | Simuladores más precisos:</b> Ajustes en <i>Asesor de Tarjetas</i>, <i>Compra Inteligente</i> (horas de trabajo), <i>Banco A vs. B</i> y <i>Proyección de efectivo</i>.</li>
                        <li><b>Mejora | Nómina y Renta DIAN:</b> Promedios salariales para prima y cesantías, simulación de aumentos con retroactivo y proyección anual de renta.</li>
                        <li><b>Mejora | Cuentas y liquidez:</b> Regreso automático a la lista al cerrar, historial más alto y barra de distribución exacta sin contar cuentas por cobrar.</li>
                        <li><b>Corrección | Cálculos y ciclos personalizados:</b> Excluye movimientos en Papelera y gastos pagados por acompañantes en todos los cálculos y sincroniza el día de inicio de mes.</li>
                        <li><b>Corrección | Ajustes visuales en iPhone:</b> Cabeceras fijas al hacer scroll, menos cortes en bordes y mejor acomodo de cifras largas.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('chart', 14) : ''} Versión 2.1.0 | Asesores Inteligentes, Divisas y Renta DIAN</span><span>▾</span></summary>
                    <ul>
                        <li><b>Modo Viaje aislado:</b> Tope propio para vacaciones con <code>#destino</code> y color dedicado sin afectar tus gastos del mes.</li>
                        <li><b>Dólar (USD) y Euro (EUR) a COP:</b> Conversión en vivo al registrar, valor original guardado, etiquetas (<code>#usd</code>, <code>#eur</code>) y tasas actualizables.</li>
                        <li><b>¿Con qué tarjeta pago hoy?:</b> Recomienda la tarjeta con más días sin interés, cupo disponible y avance para exonerar cuota de manejo.</li>
                        <li><b>Simulador de Compra Inteligente:</b> Muestra cuántas horas o días de trabajo cuesta un producto y su impacto en tu dinero libre a 30 días.</li>
                        <li><b>Simulador y comparador de créditos:</b> Cuotas fijas con conversión <code>% E.A.</code> ↔ <code>% M.V.</code>, seguros, abonos extra, cupo máximo y <i>Banco A vs. B</i>.</li>
                        <li><b>Proyección de efectivo diaria:</b> Evolución día por día (fin de mes, 15, 30 y 60 días) resaltando el día con menor saldo.</li>
                        <li><b>Calculadora de ahorro (interés compuesto):</b> Proyecta tu capital por edad, aporte y tasa E.A., con gráfica y tabla anual.</li>
                        <li><b>Resumen y cierre del mes:</b> 3 tarjetas para revisar tu ahorro, desviaciones y pasar el sobrante a un bolsillo.</li>
                        <li><b>Gastos hormiga y alzas en recurrentes:</b> Tope configurable, costo anual (<code>×12</code>), compras pequeñas repetidas y avisos de subidas.</li>
                        <li><b>Hoja de Balance comparativa:</b> Contrasta mes anterior vs. actual cuenta por cuenta con filtros por activos, pasivos o cambios.</li>
                        <li><b>Extractos y proyección de tarjetas:</b> Mira cortes de <code>-1</code> a <code>+4</code> meses, gráfica de barras, exoneración de manejo y carga de cargos al saldo.</li>
                        <li><b>Cuentas líquidas o aisladas:</b> Excluye fondos intocables del <i>Libre Seguro Hoy</i> sin sacarlos de tu Patrimonio.</li>
                        <li><b>Etiquetas (#tags) por proyecto:</b> Sugerencias rápidas, filtro con total acumulado y resumen por proyectos en Análisis.</li>
                        <li><b>Papelera y duplicación rápida:</b> Recupera registros borrados y duplica movimientos frecuentes con fecha de hoy.</li>
                        <li><b>Ciclos personalizados:</b> Define qué día inicia tu mes financiero (por ejemplo, día 5, 15 o 16).</li>
                        <li><b>Pendientes automáticos:</b> Muestra en <i>Pendientes</i> tus suscripciones próximas, cuotas y pagos mínimos por hacer.</li>
                        <li><b>Proyección de Renta DIAN (Colombia):</b> Evalúa topes en UVT (patrimonio, ingresos, consignaciones, tarjetas y compras) y simula impuesto estimado.</li>
                        <li><b>Mapa de calor diario:</b> Intensidad de gasto por día (variable o total), días sin gasto y promedio diario.</li>
                        <li><b>Cierre de año y monitor de memoria:</b> Alerta preventiva de espacio y archivo de años anteriores dentro del equipo.</li>
                        <li><b>Reportes PDF y Modo Demo:</b> Extracto mensual, soporte por cobrar y liquidación imprimibles, además de datos de prueba para explorar.</li>
                        <li><b>Formato a tu gusto:</b> Configura símbolo, negativos, decimales, abreviaciones (<code>k</code>, <code>M</code>), tema AMOLED y modo rendimiento.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('sliders', 14) : ''} Versión 2.0.2</span><span>▾</span></summary>
                    <ul>
                        <li><b>Etiquetas (#tags):</b> Agrupa movimientos por proyecto o evento y mira sus totales en Análisis.</li>
                        <li><b>Papelera y duplicación:</b> Recupera movimientos borrados y clona registros frecuentes con fecha de hoy.</li>
                        <li><b>Ciclos personalizados:</b> Elige el día de inicio de tu mes financiero (ej. día 15 o 16).</li>
                        <li><b>Reporte PDF y cierre de año:</b> Extracto mensual imprimible y archivo histórico en tu equipo.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('calendar', 14) : ''} Versión 2.0.1</span><span>▾</span></summary>
                    <ul>
                        <li><b>Control anual vertical:</b> Nueva vista anual sin desplazarte hacia los lados en el celular.</li>
                        <li><b>Cifras más compactas:</b> Quita decimales en la tabla anual para leer mejor cada mes.</li>
                        <li><b>Motivo en Deudas a Favor:</b> Diferencia cobros de préstamos frente a ventas o servicios y los conecta al presupuesto.</li>
                        <li><b>Correcciones:</b> Ajuste en totales de categorías con subcategorías y scroll más estable en el menú lateral.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('palette', 14) : ''} Versión 2.0.0 | Rediseño Completo</span><span>▾</span></summary>
                    <ul>
                        <li><b>Diseño limpio en tarjetas:</b> Mayor contraste, cifras alineadas y colores automáticos según el tema.</li>
                        <li><b>Formularios desplegables:</b> Se pliegan al guardar para dejar más espacio en pantalla.</li>
                        <li><b>Íconos limpios:</b> Reemplazo de emojis en categorías por íconos vectoriales uniformes.</li>
                        <li><b>Presupuesto adaptable:</b> Cambia entre topes de gasto y metas de ingreso con barra general de avance.</li>
                        <li><b>Guía de arrastre de saldo:</b> Explica qué pasa con el sobrante o faltante del mes anterior según el modo elegido.</li>
                        <li><b>Cálculo bancario en tarjetas:</b> Pagos mínimos, cuota de manejo condicional y seguro de deudores.</li>
                        <li><b>Ahorro de monedas:</b> Redondeo de efectivo con registro automático en tus cuentas.</li>
                        <li><b>Gestor educativo:</b> Plan de pagos de matrícula, trámites extra y avisos con 7 días de anticipación.</li>
                        <li><b>Gastos compartidos y Por Cobrar:</b> Divide cuentas con terceros y separa lo que te deben de tu dinero disponible.</li>
                        <li><b>Presupuesto restante en vivo:</b> Muestra cuánto queda disponible en la categoría al registrar un gasto.</li>
                        <li><b>Aumentos y retroactivos:</b> Simula incrementos de sueldo con impacto real y programa retroactivos.</li>
                        <li><b>Ahorro automático en nómina:</b> Opción de descuento por nómina en <i>Bolsillos</i> para ahorrar sin olvidar cuotas.</li>
                        <li><b>Bolsillos ocultos:</b> Saca metas de ahorro de la vista general para evitar gastarlas antes de tiempo.</li>
                        <li><b>Suscripciones y pagos fijos:</b> Control de recurrentes con aviso previo para pagarlos en 1 toque.</li>
                        <li><b>Modo Privacidad (Ojo):</b> Botón en la parte superior para ocultar tus cifras con asteriscos al instante.</li>
                        <li><b>Préstamos flexibles:</b> Permite añadir nuevos desembolsos manteniendo la tabla base de pagos.</li>
                        <li><b>Gráficas reorganizables:</b> Gráficos rediseñados que puedes ordenar a tu gusto.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('diamond', 14) : ''} Versión 1.2.0</span><span>▾</span></summary>
                    <ul>
                        <li><b>Bienvenida mejorada:</b> Inicio en dos pasos con la nueva identidad de Función IF.</li>
                        <li><b>Cupos rotativos por compras:</b> Registra varias compras dentro de un mismo cupo a plazos.</li>
                        <li><b>Bolsillos inteligentes:</b> Calcula cuotas y fechas objetivo automáticamente.</li>
                        <li><b>Fondo de cesantías:</b> Separa y acumula tus cesantías año tras año.</li>
                        <li><b>Historial de activos:</b> Registra si tus bienes ganan o pierden valor con el tiempo.</li>
                        <li><b>Liquidación más completa:</b> Añade vacaciones compensadas y bonos ocasionales en nómina.</li>
                        <li><b>Transferencias a bolsillos:</b> Mueve dinero directamente desde o hacia tus metas.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('heart-pulse', 14) : ''} Versión 1.1.2</span><span>▾</span></summary>
                    <ul>
                        <li>Nuevo tablero visual con 4 pilares de Salud Financiera y metas de ahorro.</li>
                        <li>Soporte para cupos rotativos a cuotas con impacto en tu puntaje de salud.</li>
                        <li>Descuento por libranza integrado en el cálculo del salario neto.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('calculator', 14) : ''} Versión 1.1.0</span><span>▾</span></summary>
                    <ul>
                        <li>Cálculo de Nómina Colombia (retención en la fuente, fondo solidario, quincenas y simulador de bonos).</li>
                        <li>Planificador para salir de varias deudas con métodos <i>Avalancha</i> y <i>Bola de Nieve</i>.</li>
                        <li>Calculadora matemática integrada y segura.</li>
                    </ul>
                </details>

                <details class="changelog-accordion">
                    <summary><span>${typeof renderIcon === 'function' ? renderIcon('check', 14) : ''} Versión 1.0.0</span><span>▾</span></summary>
                    <ul>
                        <li>Primera versión guardada en tu dispositivo con bloqueo por PIN, Hoja de Balance y presupuestos.</li>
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
            uModal.querySelectorAll('details.changelog-accordion:not([data-changelog-v232])').forEach((det) => {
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
                sec.style.cssText = 'margin-top:10px; font-size:0.75rem; line-height:1.48; color:var(--text-muted);';
                sec.innerHTML = `
                    <strong style="display:block; color:var(--text-main); margin-bottom:5px;">Resumen de transparencia v${APP_VERSION} (100% Local-First)</strong>
                    - <b>Referencia TIBC / Usura SFC (Opcional):</b> Solo se consulta <code>datos.gov.co/pare-7x5i</code> vía <code>GET</code> de solo lectura cuando pulsas manualmente <i>Consultar TIBC oficial</i>, sin enviar saldos, tasas ni datos personales.<br>
                    - <b>Perfil Crediticio Estimado (150–950):</b> Cálculo y calibración opcional cifrados en tu dispositivo; jamás consulta ni envía datos a centrales de riesgo.<br>
                    - <b>Copiloto Lumi 2.0 (RAM y voz sin RECORD_AUDIO):</b> Chat, simulaciones y borradores viven en RAM volátil; en Android el dictado usa el panel del sistema sin permiso <code>RECORD_AUDIO</code>, la voz TTS se silencia en <i>Modo Privacidad</i> y solo alias/compromisos confirmados se cifran en tu bóveda.<br>
                    - <b>Captura rápida móvil y Lector opcional Android (sin READ_SMS):</b> En iPhone (Atajos de Apple Pay, SMS y Correo) y Android (<i>Compartir → Lumen</i> / <code>lumen://quick-draft</code>) todo se procesa en local. En Android, el lector opcional de notificaciones (<code>BIND_NOTIFICATION_LISTENER_SERVICE</code>, desactivado por defecto) filtra solo alertas financieras con monto en RAM, descarta chats/OTP y cifra temporalmente en <b>Android Keystore (MODE_PRIVATE, máx. 20 alertas / 48 h)</b> hasta que desbloquees Lumen. Jamás envía notificaciones a servidores y se purga al pausar.<br>
                    - <b>Reglas, A Favor y Espacio Hogar:</b> Tus reglas locales, registros <i>Me deben / Le debo</i> y <i>Espacio Hogar / Pareja</i> se cifran con <b>AES-256-GCM</b> al activar PIN/Clave Maestra. Los paquetes <code>.lumen-pack</code> de 2 celulares se cifran con contraseña y excluyen gastos personales y gastos marcados como <i>Sorpresa</i>.<br>
                    - <b>Titular y responsable:</b> Función IF | República de Colombia.
                `;
                bodyHost.appendChild(sec);
            }
        } else if (sectionKey === 'terms') {
            const bodyHost = uModal.querySelector('#universal-info-body');
            if (bodyHost && !bodyHost.querySelector('#lumen-terms-v231-block')) {
                const sec = document.createElement('div');
                sec.id = 'lumen-terms-v231-block';
                sec.className = 'glass-sub-box';
                sec.style.cssText = 'margin-top:10px; font-size:0.75rem; line-height:1.48; color:var(--text-muted);';
                sec.innerHTML = `
                    <strong style="display:block; color:var(--text-main); margin-bottom:5px;">Resumen de exención de responsabilidad v${APP_VERSION}</strong>
                    - Lumen es una herramienta estrictamente referencial que opera únicamente con los datos ingresados manual y voluntariamente por el usuario.<br>
                    - El <i>Perfil Crediticio Estimado (150–950)</i>, la referencia voluntaria de <i>TIBC/Usura SFC</i>, los asesores de <i>Refinanciación</i>, <i>Compra de Cartera</i>, <i>Ley 1555</i>, <i>4×1000</i>, <i>Nómina</i>, <i>DIAN</i> y <i>Lumi</i> no reemplazan reportes oficiales, resoluciones vigentes, extractos bancarios ni asesoría profesional.<br>
                    - <b>Confirmación obligatoria (Lumi y Captura móvil):</b> Ningún borrador por texto, voz, Atajos de iOS, <i>Compartir</i> o el lector opcional de notificaciones Android (<code>BIND_NOTIFICATION_LISTENER_SERVICE</code>) modifica tus saldos sin tu revisión y confirmación manual.<br>
                    - <b>Reglas, A Favor (Me deben / Le debo) y Espacio Hogar / Pareja:</b> Las reglas aplican criterios creados por ti; los préstamos informales al 0% no constituyen pagarés; <i>Espacio Hogar</i> y sus paquetes <code>.lumen-pack</code> son exclusivamente cuentas organizativas entre personas sin crear vínculo jurídico ni asesoría tributaria.<br>
                    - Todas las decisiones financieras, crediticias y tributarias son responsabilidad exclusiva del usuario.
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
                    <strong style="display:block; font-size:0.8438rem; color:var(--text-main); margin-bottom:8px;">Guía rápida | Novedades v${APP_VERSION}</strong>
                <details class="changelog-accordion" data-help-lumi2="1" style="margin-bottom:6px;">
                    <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo funciona el nuevo Copiloto Lumi 2.0 (Intelligence Hub, voz, rituales y borradores compuestos)?</span><span>▾</span></summary>
                    <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">- <b>Intelligence Hub (Foco e Hilo):</b> En <b>Foco</b> ves tu anillo de ritmo mensual y 3 indicadores interactivos (<i>Libre / Día</i>, <i>Gasto Mes</i> y <i>Corte Óptimo</i> de tarjeta); en <b>Hilo</b> recibes respuestas diferenciadas en <i>Conversación, Análisis, Simulación y Acción</i>, y en pantallas anchas (≥ 1200 px / <i>Lumen en PC</i>) puedes acoplar Lumi como panel lateral fijo.<br>- <b>4 Pilares y Dock Triádico:</b> Filtra sugerencias entre <i>Analizar · Simular · Planificar · Actuar</i> o usa los 3 botones circulares inferiores (<i>Teclado plegable</i>, <i>Micrófono directo</i> sin permiso <code>RECORD_AUDIO</code> en Android y <i>Módulos 2×2</i>), además de lectura en voz alta opcional (se silencia sola en <i>Modo Privacidad</i>).<br>- <b>Borradores compuestos y Rituales:</b> Prepara en RAM <i>Gastos Compartidos (CxC)</i>, <i>Divisiones (Split)</i>, gastos en <i>USD / EUR</i>, <i>colas de lotes SMS</i> pegados en el chat, <i>rebalanceos de presupuesto</i>, <i>Bolsillos</i>, <i>Recurrentes</i> y <i>CDTs</i> con <i>Escudo preventivo 4×1000</i> (nada se guarda sin tu confirmación). En <i>Planificar</i> usa <b>Distribuir quincena</b>, <b>Fugas y cobros +30d</b>, fija <b>Compromisos cifrados</b> y consulta el <b>Dictamen Ejecutivo</b> en tu Resumen de Cierre y PDF.</p>
                </details>
                    <details class="changelog-accordion" data-help-structura4="1" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo uso "Percepción vs. Realidad", el Laboratorio "Qué pasaría si" y la gestión por compra en Tarjetas?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">- <b>Percepción vs. Realidad y Fuga silenciosa:</b> Abre <b>Salud Financiera</b> y configura tu estimación mensual (o usa <i>Sugerir base</i>). Lumen contrasta tus 4 cifras contra tu contabilidad real y suma tus costos silenciosos (<code>4×1000</code>, manejo, seguros e intereses) con acceso directo para corregirlos.<br>- <b>Laboratorio "Qué pasaría si":</b> En <b>Salud Financiera</b> pulsa <b>Simular</b> para encender/apagar pausas de suscripciones, recortes en categorías variables o un abono extra a tu deuda más cara. Al pulsar <b>Aplicar selección</b>, Lumen pausa los recordatorios locales, ajusta tus topes y, si elegiste abono, abre <b>(+)</b> prellenado.<br>- <b>Barra bicolor y compra individual en Tarjetas:</b> Al abrir una tarjeta verás <b>Este corte vs. Cuotas futuras</b>; en <i>Compras a cuotas</i> toca <b>Abonar / Ajustar cuotas</b> para liquidar el 100%, abonar capital a esa sola compra o rediferir su saldo restante sin alterar extractos pasados (con opción de deshacer).</p>
                    </details>
                    <details class="changelog-accordion" data-help-quickcap="1" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo configuro la Captura rápida móvil (iPhone Atajos, Compartir y lector opcional Android)?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">Entra a <b>Mi Perfil › Captura rápida móvil</b>; Lumen detecta tu dispositivo y te permite elegir si cada captura abre <b>(+) al instante</b> o espera en <b>Capturas por confirmar</b> en Inicio, además de activar o pausar cada canal.<br>- <b>En iPhone (3 canales en Atajos):</b> Configura automatizaciones locales de <b>Apple Pay (Wallet)</b>, <b>SMS bancario</b> (<code>&amp;sms=</code>) o <b>Correo bancario</b> (<code>&amp;mail=</code>) usando <i>Codificar URL</i> antes de <i>Abrir URL</i>. Todo ocurre en tu iPhone sin servidores.<br>- <b>En Android:</b> Usa <b>Compartir → Lumen</b>, rutinas locales <code>lumen://quick-draft</code> o activa de forma opcional el <b>Lector local de alertas bancarias</b> (con aviso pedagógico previo, sin permiso <code>READ_SMS</code> y cola cifrada en <i>Android Keystore</i>). Chats personales y claves OTP se descartan en RAM al instante.</p>
                    </details>
                    <details class="changelog-accordion" data-help-hogar="1" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo funciona Espacio Hogar / Pareja (5 esquemas, Sorpresa y 2 celulares)?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">Actívalo de forma opcional desde <b>Mi Perfil › Espacio Hogar / Pareja</b> (asistente guiado de 4 pasos).<br>- <b>5 esquemas de reparto:</b> <i>50/50</i>, <i>Proporcional al ingreso neto</i> (lee tu <b>Salario Neto Base</b> exacto de Nómina CO en un toque), <i>% fijo a medida</i>, <i>Fondo común fijo</i> o <i>Solo visibilidad</i>.<br>- <b>En (+) y Movimientos:</b> Mientras esté activo, al registrar un gasto verás <b>Solo mío | Del hogar | Sorpresa</b> (los gastos <i>Sorpresa</i> quedan solo en tus cuentas y jamás se exportan), y en <i>Movimientos</i> podrás filtrar por alcance.<br>- <b>2 celulares y Saldar mes DIAN-safe:</b> Exporta e importa paquetes mensuales <code>.lumen-pack</code> cifrados con contraseña (deduplicados automáticamente). <b>Saldar mes</b> registra reembolsos sin inflar tus ingresos fiscales y puedes consultar tu balance en <b>Lumi</b> (<i>"¿Cómo vamos en el espacio hogar?"</i>).</p>
                    </details>
                    <details class="changelog-accordion" data-help-rules="1" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo funcionan las Reglas de clasificación y "Capturas por confirmar"?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">En <b>Mi Perfil › Reglas de clasificación</b> defines criterios locales con prioridad (ej. <i>si contiene "D1" → Alimentación › Mercado + #despensa</i>) y puedes probarlos al instante en el <b>Probador local en vivo</b>.<br>- Cada captura externa o alerta bancaria consulta primero tus reglas, luego tu historial y alias de tarjetas, y muestra el motivo exacto antes de guardar.<br>- Ningún borrador de <b>Capturas por confirmar</b> en Inicio modifica tus saldos sin tu confirmación manual.</p>
                    </details>
                    <details class="changelog-accordion" data-help-b134="1" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Dónde están "Le debo", Por comercio, Rango $ y las mejoras de Presupuesto?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">- <b>A Favor (Me deben | Le debo):</b> En <b>Menú › Deudas y Cobros › A Favor (Por Cobrar)</b> alternas entre lo que te deben y los préstamos informales al 0% que debes, con interruptor <i>Afectar mi saldo bancario hoy</i> y abonos rápidos.<br>- <b>Por comercio y Movimientos:</b> En <b>Gastos del Mes</b> usa las pestañas <b>Categoría | Comercio | Medio de pago</b> (en <i>Medio de pago</i> ves cuotas de TC, préstamos, libranzas y gastos directos por cuenta sin doble conteo); en <b>Movimientos</b> aplica el filtro <b>Rango $</b> y verifica renglones con <b>Compara con tu extracto</b>; antes de generar tu reporte verás <b>Qué incluye tu informe PDF</b>.<br>- <b>Onboarding 60s y Presupuesto:</b> Al editar un tope ves <i>Gastaste el mes pasado</i> y tu <i>Mediana 3 meses</i> sobre la calculadora; las cuentas nuevas sin saldo muestran <i>Definir saldo</i> para no distorsionar tu disponible.</p>
                    </details>
                    <details class="changelog-accordion" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo funciona el cambio a 2027 (Ley de Rescate), Fuerza Pública, Contratistas y Dividendos?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">- <b>Tú eliges cuándo activar 2027:</b> Lumen mantiene tu <b>2026 (Ley 2277)</b> intacto hasta que confirmes el cambio en el recorrido de 4 pasos (se activa por aviso el 1 de enero o en <b>Perfil › Parámetros Legales › Revisar y activar</b>), guardando 2026 en historial para Renta y Contador.<br>- <b>Nómina 2027:</b> Aplica Salud progresiva (4% hasta 3 SMMLV y hasta 6,5% en salarios altos) y Retefuente desde <b>65 UVT (9%)</b>. Al activar 2027 se habilitan en <i>Configurar Nómina</i> el modo <b>Contratista / Independiente</b> (IBC 40%, ARL y PILA retenida desde abril 2027) y el switch <b>Fuerza Pública</b> (exento del tramo del 9%).<br>- <b>Dividendos y Radar DIAN 2027:</b> Registra dividendos en <b>(+) › Ingreso › Rendimientos › Dividendos</b>; Lumen los liquida en su cédula propia (<b>0% hasta 300 UVT y 10% exceso</b>) y ajusta el tope de ingresos brutos a <b>1.040 UVT</b>. Recuerda confirmar los valores definitivos de decretos y resolución UVT.</p>
                    </details>
                    <details class="changelog-accordion" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo funcionan Refinanciación, Compra de Cartera y el Perfil Crediticio (150–950)?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">- <b>Refinanciación y Rediferido:</b> renegocia plazo o tasa de <i>una sola obligación</i> (tarjeta, cupo rotativo o préstamo) sin borrar tu historial ni crear cuentas puente.<br>- <b>Compra de Cartera:</b> traslada una o varias deudas hacia un <i>Préstamo</i> o hacia otra <i>Tarjeta de Crédito</i> validando cupo disponible y opción de compra parcial.<br>- <b>Perfil Crediticio Estimado (150–950):</b> estimación 100% local en 4 dimensiones (Mi puntaje, Diagnóstico, Simulador y Plan de mejora) que usa rango referencial si faltan datos externos y <b>nunca consulta centrales de riesgo</b>. Todo cálculo es referencial según los datos que ingresaste manualmente.</p>
                    </details>
                    <details class="changelog-accordion" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo funciona la consulta voluntaria de TIBC / Tasa de Usura SFC?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">En <b>Mi Perfil › Parámetros Tributarios › Referencia SFC: TIBC y Usura (Opcional)</b> puedes pulsar manualmente <b>Consultar TIBC oficial (SFC)</b> (petición pública <code>GET</code> de solo lectura a <code>datos.gov.co</code>, sin enviar datos tuyos) o ingresarla a mano. La usura referencial (<code>1,5 × IBC</code>) se evalúa según la modalidad que elijas, se pausa automáticamente al vencer su fecha de vigencia y <b>no aplica a créditos de vivienda/hipotecarios</b> (regidos por el Banco de la República). La conversión <b>% E.A. ↔ % M.V.</b> funciona siempre 100% offline.</p>
                    </details>
                    <details class="changelog-accordion" style="margin-bottom:6px;">
                        <summary style="font-size:0.7812rem; font-weight:700;"><span>¿Cómo uso Lumen en mi computador (Wi-Fi, Hotspot o app instalada en iPhone)?</span><span>▾</span></summary>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin:8px 0 2px 0; line-height:1.45;">- <b>En Android:</b> abre <b>Menú › Lumen en PC › Activar</b>, escanea el QR (o escribe la dirección local) en el navegador del PC e ingresa el código de 6 dígitos (funciona en Wi-Fi o Hotspot sin internet).<br>- <b>En iPhone / iPad (app instalada):</b> abre en tu PC la dirección que muestra <b>Menú › Lumen en PC</b>, escanea el QR entre pantallas con la cámara integrada (o envía por AirDrop) e ingresa los 6 dígitos. Todo opera en RAM con cifrado X25519 y deja <b>0 datos</b> en el disco del PC.</p>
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
    if (span) span.textContent = `Nueva versión v${APP_VERSION} - Ver novedades`;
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

    const REQUIRED_LEGAL_VERSION = '2.3.2';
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
                            <p style="margin:2px 0 0 0; font-size:11.5px; color:var(--text-muted);">Lumen v${REQUIRED_LEGAL_VERSION} - Vigente desde el 27 de diciembre de 2026</p>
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
                                <b>Carácter estrictamente referencial (descargo integral):</b> todos los cálculos, simuladores, proyecciones, alertas, <i>Perfil Crediticio Estimado (150–950)</i> y respuestas de Lumi se construyen <b>únicamente con los datos ingresados manual y voluntariamente por ti</b>; no reemplazan reportes oficiales, extractos bancarios ni asesoría profesional.
                            </li>
                            <li>
                                <b>Consulta voluntaria SFC (TIBC / Usura) de solo lectura:</b> únicamente si pulsas manualmente <i>Consultar TIBC oficial</i>, Lumen realiza una consulta pública <code>GET</code> a <code>datos.gov.co</code> sin enviar datos personales, con pausa automática al vencer vigencia y excluida de vivienda/hipotecario.
                            </li>
                            <li>
                                <b>Perfil Crediticio Estimado 100% local:</b> se calcula exclusivamente en tu dispositivo (con cifrado <b>AES-256-GCM</b> si activaste PIN) y <b>nunca</b> consulta ni reporta a centrales de riesgo.
                            </li>
                            <li>
                                <b>Captura rápida, lector opcional Android y Espacio Hogar:</b> sin permiso <code>READ_SMS</code>; el lector local opcional de notificaciones en Android (<code>BIND_NOTIFICATION_LISTENER_SERVICE</code>, desactivado por defecto) cifra en <i>Android Keystore</i> y se purga al pausar. <i>Espacio Hogar</i> y <code>.lumen-pack</code> excluyen gastos personales y <i>Sorpresa</i>; puedes ajustar las estadísticas anónimas (sin <code>AD_ID</code>) en <b>Mi Perfil › Seguridad y Privacidad</b>.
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
        const verParam = '2.3.2-r44';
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
                case 'accounts_budget': clickOrFn('#drawer-accounts', window.openAccountsOverviewFlow); break;
                case 'debt_planner': clickOrFn('#drawer-debt-planner', window.openDebtPlannerFlow); break;
                case 'buyout': clickOrFn('#drawer-portfolio-buyout', window.openPortfolioBuyoutFlow); break;
                case 'refinance': clickOrFn('#drawer-debt-refinance', window.openDebtRefinanceFlow); break;
                case 'credit_score': clickOrFn('#drawer-credit-score', window.openCreditScoreFlow); break;
                case 'smart_purchase': clickOrFn('#drawer-smart-purchase', window.openSmartPurchaseModal); break;
                case 'credit_sim': clickOrFn('#drawer-credit-sim', window.openCreditSimulatorModal); break;
                case 'credit_compare': clickOrFn('#drawer-credit-compare', window.openCreditCompareModal); break;
                case 'savings_calc': clickOrFn('#drawer-savings-calc', window.openSavingsCalcFlow); break;
                case 'gmf_calc': clickOrFn('#drawer-gmf-calc', window.openGmfCalculatorFlow); break;
                case 'recap': clickOrFn('#drawer-month-recap', window.openMonthlyRecapModal); break;
                case 'modes': clickOrFn('.drawer-mode-pill', window.openLumenModeSelector); break;
                case 'pc_bridge': clickOrFn('#drawer-pc-bridge', window.openPcBridgeModal); break;
                case 'trash': clickOrFn('#drawer-trash', null); break;
                case 'storage': window.openUniversalInfoModal?.('storage'); break;
                case 'profile': openProfileSubview(''); break;
                case 'profile_account': if (typeof window.openProfileAccountView === 'function') window.openProfileAccountView(); else openProfileSubview(''); break;
                case 'salary': openProfileSubview('menu-salary-btn'); break;
                case 'dian_radar': openProfileSubview('menu-dian-radar-btn'); break;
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
                { mx: 118, my: 144, dx: 160, dy: 124, title: 'Ingresos, Gastos y A Favor (Me deben / Le debo)', mode: 'Esencial', what: 'Muestra tus ingresos y gastos reales del ciclo (excluyendo transferencias entre tus propias cuentas y reembolsos) junto al acceso directo a A Favor (lo que te deben y tus préstamos informales al 0%).', where: 'Base de la tarjeta protagonista en Tu resumen.', jump: 'cxc', jumpLabel: 'Abrir Deudas a Favor' },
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
                { mx: 170, my: 82, dx: 295, dy: 42, title: 'Plantillas, Extractor SMS, Reglas y Capturas por confirmar', mode: 'Intermedio', what: 'Carga gastos con un toque, pega alertas bancarias offline o recibe borradores locales (Atajos iOS, Compartir o lector opcional Android) clasificados primero con tus Reglas de clasificación.', where: 'Franja de chips debajo del selector Gasto / Ingreso / Transferencia en (+).', jump: 'new_tx', jumpLabel: 'Abrir Nuevo movimiento' },
                { mx: 84, my: 114, dx: 295, dy: 69, title: 'Calculadora (+10%) y Multimoneda Congelada', mode: 'Esencial', what: 'Opera sumas/divisiones en el monto (con botón +10% para propinas) y cambia entre COP, USD, EUR o divisa de viaje congelando la tasa histórica aplicada (editable) sin alterar compras pasadas cuando cambie la TRM.', where: 'Tarjeta del monto en (+). En Alertas y Calendario puedes activar que (+) abra directo en el monto.', jump: 'new_tx', jumpLabel: 'Probar calculadora' },
                { mx: 120, my: 149, dx: 295, dy: 98, title: 'Cuenta, Categoría Predictiva, 4×1000 y Duplicados', mode: 'Esencial', what: 'Sugiere categoría según lo que escribes, muestra saldo/cupo real, calcula el 4×1000 (con ajuste inverso si vacías la cuenta), lanza tips de Lumi en vivo y avisa si ya existe un registro igual ese día.', where: 'Selectores Cuenta / Tarjeta y Categoría en (+).', jump: 'new_tx', jumpLabel: 'Registrar en (+)' },
                { mx: 120, my: 177, dx: 295, dy: 122, title: 'Descripción, Comercio / Lugar y Autocompletar', mode: 'Intermedio', what: 'Separa el detalle de la compra del Comercio / Lugar (ej. supermercado, restaurante, transporte) con chips predictivos para consultar luego tus gastos por establecimiento. La memoria de autocompletar se pausa o limpia en Perfil.', where: 'Campos Descripción y Comercio / Lugar dentro de (+).', jump: 'new_tx', jumpLabel: 'Probar en (+)' },
                { mx: 187, my: 205, dx: 335, dy: 146, title: 'Foto de Recibo AES-256 y Escaneo OCR Offline', mode: 'Intermedio', what: 'Adjunta la foto comprimida de tu factura cifrada con AES-256-GCM (viaja incluida en tus respaldos .lumen). En Android, pulsa "Leer datos" para extraer monto, comercio y fecha por OCR local sin internet.', where: 'Botón Recibo junto a la fecha en (+) o soltando una imagen en PC.', jump: 'new_tx', jumpLabel: 'Adjuntar recibo' },
                { mx: 120, my: 232, dx: 295, dy: 160, title: 'Split, Compartido, Espacio Hogar (Sorpresa) y Reembolso', mode: 'Intermedio', what: 'Divide gastos (Split), cobra a terceros (CxC), marca Solo mío | Del hogar | Sorpresa si activaste Espacio Hogar, redondea vueltos o marca un Ingreso como Reembolso/Cashback sin inflar DIAN.', where: 'Desplegable Opciones adicionales en (+) y switch Reembolso en Ingreso.', jump: 'new_tx', jumpLabel: 'Ver opciones adicionales' },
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
                { mx: 120, my: 57, dx: 154, dy: 54, title: '5 Vistas en Movimientos, Rango $, Alcance y TC Caja', mode: 'Esencial', what: 'Consulta en Diario, Calendario, Semanal, Mensual o Total; filtra por Rango $ o alcance Espacio Hogar (si está activo); activa Arrastre y alterna entre TC: Consumo y TC: Caja.', where: 'Pestaña Movimientos en la barra flotante.', jump: 'movements', jumpLabel: 'Abrir Movimientos' },
                { mx: 38, my: 186, dx: 166, dy: 173, title: 'Conciliación Tap-to-Clear (✓), Lotes y Papelera', mode: 'Esencial', what: 'Usa "Compara con tu extracto" punteando con (✓) cada renglón verificado, confirma varios Pendientes por lote, fusiona etiquetas en el Gestor de #Etiquetas y restaura en cascada desde Papelera.', where: 'Controles superiores de Movimientos y Menú › Papelera.', jump: 'movements', jumpLabel: 'Conciliar historial' },
                { mx: 84, my: 84, dx: 280, dy: 54, title: 'Presupuesto en $ o % y 4 Escalas de Tiempo', mode: 'Intermedio', what: 'Fija topes en pesos o % de tus ingresos viendo en vivo "Gastaste el mes pasado" y "Mediana 3 meses" sobre la calculadora, con alcance mensual o anual y alertas al 80% y 100%.', where: 'Pestaña Presupuesto en la barra flotante.', jump: 'budget', jumpLabel: 'Ir a Presupuesto' },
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
                { mx: 120, my: 193, dx: 214, dy: 139, title: 'A Favor (Me deben | Le debo 0%), Créditos Puente y PDF', mode: 'Experto', what: 'Alterna entre Me deben (préstamos, ventas a crédito, gastos compartidos y cupos prestados con Estado de Cuenta PDF) y Le debo (préstamos informales al 0% con opción de afectar tu saldo bancario hoy y abonos rápidos).', where: 'Menú › Deudas y Cobros › A Favor (o píldora Por cobrar en Inicio).', jump: 'cxc', jumpLabel: 'Abrir Deudas a Favor' },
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
                { mx: 70, my: 183, dx: 278, dy: 126, title: 'Refinanciación, Compra de Cartera, Crédito y Banco A vs. B', mode: 'Intermedio', what: 'Renegocia una obligación sin perder historial, traslada deudas a otro préstamo o tarjeta validando cupo, simula créditos con conversión % E.A. ↔ % M.V. y referencia voluntaria SFC, o compara dos ofertas lado a lado.', where: 'Menú › Asesores Inteligentes y detalle de cada tarjeta o préstamo.', jump: 'buyout', jumpLabel: 'Abrir Asesores de Deuda' },
                { mx: 170, my: 183, dx: 144, dy: 175, title: 'Perfil Crediticio (150–950), Ahorro y Ruteador 4×1000', mode: 'Intermedio', what: 'Consulta tu estimación crediticia 100% local con simulador de impacto (sin centrales de riesgo), proyecta ahorro compuesto y verifica con el ruteador 4×1000 desde cuál de tus cuentas pagas menos GMF hoy.', where: 'Menú › Asesores Inteligentes y Salud Financiera.', jump: 'gmf_calc', jumpLabel: 'Abrir Calculadoras' },
                { mx: 84, my: 232, dx: 224, dy: 175, title: '7 Gráficas SVG, Por Comercio y Matriz Anual 12M', mode: 'Esencial', what: 'Analiza Patrimonio, Flujo, Balance, Ritmo Diario, Dona, #Etiquetas, Gasto Hormiga y las vistas Categoría | Comercio | Medio de pago en Gastos del Mes (con chips a Lumi), además de la Matriz Anual 12M.', where: 'Menú › Reportes y Gráficos (y botón Matriz Anual en Presupuesto).', jump: 'analytics', jumpLabel: 'Abrir Reportes y Gráficos' },
                { mx: 180, my: 232, dx: 304, dy: 175, title: 'Resumen del Mes (Recap) y Reporte PDF Ejecutivo A4', mode: 'Intermedio', what: 'Revisa el balance narrativo de tus logros del mes y genera un Reporte PDF Ejecutivo limpio en A4 (con vista previa "Qué incluye tu informe PDF") listo para guardar o imprimir incluso desde Modo Oscuro o AMOLED.', where: 'Menú › Asesores › Resumen del Mes y botón PDF en Reportes y Gráficos.', jump: 'recap', jumpLabel: 'Ver Resumen del Mes' }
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
                { mx: 70, my: 173, dx: 290, dy: 64, title: 'Retefuente Art. 383, Salud Progresiva y Parámetros 2026/2027', mode: 'Experto', what: 'Aplica alivios de ley (dependientes, prepagada, vivienda, AFC) en 2026 (desde 95 UVT) o 2027+ (tramo 9% desde 65 UVT, Salud progresiva 4%–6,5%, exención Fuerza Pública y modo Contratista) sin alterar tu cierre de 2026.', how: 'En Perfil › Parámetros Legales revisa la transición guiada a 2027, ajusta UVT/SMMLV/Auxilio y activa las nuevas opciones en Nómina › Configurar.' },
                { mx: 170, my: 173, dx: 290, dy: 115, title: 'Cupos Exentos 4×1000 (350 UVT Banco / 65 UVT Billeteras)', mode: 'Experto', what: 'Respeta la norma colombiana: 1 cuenta de ahorros marcada exenta hasta 350 UVT/mes, depósitos de bajo monto con 65 UVT/mes propios y alerta preventiva al consumir el 80%.', where: 'Detalle de cuenta bancaria y widget 4×1000 y Radar DIAN.', jump: 'accounts', jumpLabel: 'Revisar 4×1000' },
                { mx: 74, my: 229, dx: 156, dy: 171, title: 'Radar Tributario DIAN (2026 y 2027 + Dividendos)', mode: 'Experto', what: 'Monitorea tu avance anual frente a los topes de declaración (4.500 UVT patrimonio; 1.400 UVT en TC, compras y consignaciones; ingresos 1.400 UVT en 2026 y 1.040 UVT + RLG 720 UVT en 2027+) y separa la Cédula de Dividendos (10% sobre 300 UVT).', how: 'Abre Perfil › Radar DIAN para revisar tu año actual, comparar 2026 vs. 2027 en vivo y descargar el Paquete para el Contador.' },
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
                { mx: 170, my: 218, dx: 326, dy: 141, title: 'Excel (.csv / .lumen-csv) y Paquete .lumen-pack', mode: 'Intermedio', what: 'Descarga movimientos en Excel (.csv Latam ; o Estándar ,) libre o en sobre cifrado (.lumen-csv), importa plantillas masivas o comparte un mes, viaje o los gastos del hogar (excluyendo personales y Sorpresa) con .lumen-pack cifrado sin duplicados.', where: 'Perfil › Copia de Seguridad.', jump: 'backup', jumpLabel: 'Exportar / Compartir' },
                { mx: 170, my: 244, dx: 295, dy: 175, title: 'Cierre de Año en IndexedDB y Estado de Memoria', mode: 'Experto', what: 'Archiva años cerrados cifrados en IndexedDB (con buscador instantáneo y opción de restaurar el año) y audita el espacio ocupado en Centro de Ayuda › Estado de Memoria.', where: 'Perfil › Copia de Seguridad › Cierre de Año y Centro de Ayuda.', jump: 'storage', jumpLabel: 'Ver Estado de Memoria' }
            ]
        },
        {
            id: 'lumi_pc_desktop',
            label: '9. Asistente Lumi y Lumen en PC',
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
                { mx: 78, my: 78, dx: 246, dy: 72, title: 'Asistente Lumi: 100% Offline (incluye Espacio Hogar)', mode: 'Esencial', what: 'Responde sin internet sobre tu Libre Seguro Hoy, comercios, #etiquetas, tu balance en Espacio Hogar (H-69), anomalías de 90 días, qué tarjeta usar, simulaciones de CDT/crédito, cuentas remuneradas y nómina.', where: 'Ícono de destellos (✦) en la barra flotante.', jump: 'lumi', jumpLabel: 'Hablar con Lumi' },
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
                    <strong style="display:block; font-size:0.8438rem; color:var(--text-main); margin-bottom:8px;">Guía rápida | Novedades v${esc(APP_VERSION)}</strong>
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
                <small>100% local y sin conexión | Cálculos informativos basados en tus registros.</small>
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
            q: '¿Cómo activo el cambio de año 2027 (Ley de Rescate) sin dañar mi cierre 2026?',
            a: 'Lumen te avisa desde el 1 de enero (y también puedes abrirlo cuando quieras en <b>Perfil › Parámetros Legales › Revisar y activar</b>) con un recorrido de 4 pasos donde ves qué cambia, el impacto real en tu sueldo y los valores base editables (UVT, SMMLV y Auxilio). Al confirmar, <b>2026 (Ley 2277) queda congelado intacto</b> en el historial para tu Renta 2026 y Contador, y en <i>Nómina › Configurar</i> se desbloquean las opciones de <b>Contratista / Independiente</b> y <b>Fuerza Pública</b>.'
        },
        {
            q: '¿Cómo registro mis Dividendos en Lumen para que tributen en su cédula propia?',
            a: 'Desde <b>(+) › Ingreso</b> selecciona <b>Rendimientos › Dividendos</b> (o escribe <i>Dividendo</i> en la descripción para que Lumen lo detecte automáticamente). En el <b>Radar DIAN</b> y en el <b>Paquete para el Contador</b>, estos ingresos suman al tope de ingresos brutos pero se liquidan aparte en su cédula propia: en 2027+, <b>0% hasta 300 UVT y 10% sobre el exceso</b>.'
        },
        {
            q: `¿Cómo uso Lumen en PC (Android Wi-Fi/Hotspot o app instalada en iPhone)?`,
            a: `- <b>En Android:</b> abre <b>Menú › Lumen en PC › Activar</b>, escanea el QR (o escribe la dirección local) en el navegador del computador e ingresa el código de 6 dígitos. Funciona incluso sin internet usando el Hotspot del celular.<br>- <b>En iPhone / iPad (app instalada):</b> abre en tu PC el enlace que muestra <b>Menú › Lumen en PC</b>, escanea el QR entre pantallas con la cámara integrada (o envía con AirDrop / Portapapeles) e ingresa los 6 dígitos. Opera 100% en memoria RAM cifrada (X25519) dejando <b>0 datos</b> en el disco del PC.`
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
            a: `- <b>Salida o compra compartida:</b> en <b>(+) › Opciones adicionales › Gasto compartido</b> indica cuánto te corresponde a ti y cuánto te deben; solo tu parte afectará tu Presupuesto y el resto creará cobros automáticos en <b>Deudas a Favor (CxC)</b>.<br>- <b>Préstamo o compra con tu tarjeta para un tercero:</b> regístralo en <b>Deudas y Cobros › A Favor</b> (trasladándole cuotas e intereses si usaste tarjeta) con recordatorios y <b>Estado de Cuenta PDF</b>.`,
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
            a: `- Para cubrir el exceso hoy: en <b>Presupuesto</b> toca la alerta de la categoría excedida y usa <b>Cubrir sobregiro en 1 toque</b> moviendo cupo libre desde otra categoría sin subir tu tope global.<br>- Para ajustar límites irreales: abre <b>Opciones › Calibrar con medianas</b> para alinear tus topes con tu consumo histórico real.`,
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
            q: `Me ofrecieron rediferir una tarjeta, refinanciar un crédito o hacer Compra de Cartera`,
            a: `- Si renegocias <b>una sola obligación</b> (o compras internas de la misma tarjeta), usa <b>Refinanciación y Rediferido</b>: compara cuota de solo capital vs. cuota real con intereses y aplica el acuerdo sin crear cuentas puente ni borrar compras pasadas.<br>- Si <b>otra entidad u otra tarjeta</b> recoge una o varias deudas, usa <b>Compra de Cartera</b> (soporta destino Préstamo o Tarjeta con control de cupo y compra parcial).<br>- Si tienes dinero extra, revisa el <b>Planificador Avalancha / Bola de Nieve</b> o la ruta referencial de prepago sin multa (Ley 1555). Todo cálculo es referencial según los datos que ingreses manualmente.`,
            jump: `debt_planner`,
            jumpLbl: `Abrir Planificador`
        },
        {
            q: `¿Cómo funciona el Perfil Crediticio Estimado (150–950) y la referencia de Tasa de Usura SFC?`,
            a: `- El <b>Perfil Crediticio Estimado</b> analiza localmente puntualidad, uso de cupos, antigüedad y mezcla de portafolio a partir de tus datos en Lumen, mostrando un rango referencial y un simulador interactivo. <b>Nunca consulta centrales de riesgo</b> ni reemplaza reportes oficiales.<br>- La <b>Referencia SFC (TIBC y Usura)</b> es opcional: en <i>Parámetros Tributarios</i> puedes consultarla manualmente desde <code>datos.gov.co</code> o editarla a mano; se evalúa según la modalidad elegida, se pausa al vencer vigencia y no aplica a crédito de vivienda/hipotecario.`,
            jump: `credit_score`,
            jumpLbl: `Abrir Perfil Crediticio`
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
            a: `- <b>Olvido de PIN / Clave Maestra:</b> usa <i>¿Olvidaste tu PIN?</i> en la pantalla de bloqueo con tu código <code>IF-XXXX-XX</code>.<br>- <b>Cambio de celular:</b> exporta tu respaldo <code>.lumen</code> en <b>Copia de Seguridad</b> (lleva todo cifrado, incluidas fotos de recibos).<br>- <b>Historial de varios años:</b> ejecuta <b>Cierre de Año</b> para mover años cerrados cifrados a <code>IndexedDB</code> con buscador instantáneo.`,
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
                { id: 'wk_cxc', title: 'Revisar A Favor (Me deben | Le debo) y tu Espacio Hogar', sub: 'Comparte un recordatorio o estado de cuenta a tiempo.' }
            ]
        },
        {
            id: 'monthly',
            label: '3. Cierre y arranque de mes',
            items: [
                { id: 'mo_clear', title: 'Usar "Compara con tu extracto" (✓) y saldar Espacio Hogar', sub: 'Detecta cuotas de manejo no exoneradas, seguros o suscripciones olvidadas.' },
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
                { id: 'yr_uvt', title: 'Confirmar UVT, SMMLV y vigencia del nuevo año en Parámetros Legales', sub: 'Usa el recorrido guiado de 4 pasos (o el Comparador 2026 vs. 2027 en Radar DIAN) y verifica los decretos oficiales.' },
                { id: 'yr_dian', title: 'Auditar tus topes en el Radar DIAN (4.500, 1.400 y 1.040 UVT en 2027+)', sub: 'Confirma que reembolsos no inflen ingresos y que tus dividendos estén en Rendimientos › Dividendos.' },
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
        { term: 'UVT y Radar DIAN (2026 y 2027+)', plain: 'Unidad tributaria anual en Colombia. Obliga a declarar superar 4.500 UVT en patrimonio bruto o 1.400 UVT en tarjetas, compras o consignaciones; en ingresos brutos el tope es 1.400 UVT en 2026 y baja a 1.040 UVT en 2027+ (junto con Renta Líquida Gravable > 720 UVT). Los dividendos registrados en Rendimientos › Dividendos se liquidan aparte (10% sobre 300 UVT desde 2027).' },
        { term: 'Ley 1393 (Tope 40%) y FSP en Nómina', plain: 'Los pagos laborales no constitutivos de salario que excedan el 40% del total devengado pasan a cotizar seguridad social (Ley 1393). El Fondo de Solidaridad Pensional (FSP) aplica desde 4 SMMLV (1% a 2%).' },
        { term: 'Retefuente Art. 383 (2026 y 2027+)', plain: 'Anticipo mensual de renta en salarios y honorarios sin costos. En 2026 inicia desde 95 UVT (topes anuales 790 / 1.340 UVT); desde 2027 (Ley de Rescate) abre un tramo del 9% entre 65 y 95 UVT (exento para Fuerza Pública) y ajusta topes a 630 / 1.180 UVT.' },
        { term: 'Ley de Rescate Económico (Transición 2027)', plain: 'Régimen tributario bitemporal en Lumen que solo se activa cuando tú lo confirmas en el recorrido de 4 pasos, dejando 2026 intacto. Incorpora Salud progresiva (4% a 6,5% asalariados y 12,5% a 14% independientes), Retefuente desde 65 UVT, retención de PILA a contratistas (abril 2027) y Cédula de Dividendos al 10% (> 300 UVT).' },
        { term: 'Rollover (+ / +/-) y Cubrir Sobregiro', plain: 'Rollover define si el presupuesto sobrante o excedido de una categoría se arrastra al mes siguiente. Cubrir sobregiro reasigna cupo libre entre dos categorías en el mismo mes sin alterar tu presupuesto total.' },
        { term: 'Split vs. Gasto Compartido (CxC)', plain: 'Split reparte una misma compra tuya entre varias categorías o cuentas (re-editable con Editar grupo). Gasto Compartido separa lo que pagaste por terceros enviándolo a Deudas a Favor (CxC).' },
        { term: 'Ingreso Diferible al Próximo Ciclo', plain: 'Ideal si recibes tu sueldo el 28, 29, 30 o 31: suma el dinero hoy mismo a tu cuenta bancaria real, pero lo reserva para el presupuesto del mes que está por empezar.' },
        { term: 'Cuenta Remunerada vs. Bolsillo vs. CDT / CDAT', plain: 'Cuenta remunerada y Bolsillo rentan (% E.A.) con liquidez inmediata; el CDT o CDAT pacta plazo fijo (base 360 o 365 días) con retención del 4% sobre rendimientos.' },
        { term: 'Fianza / Aval + IVA (19%) y Cargos Fijos', plain: 'Costo de garantía frecuente en cupos BNPL (financiación a plazos) o libranzas que puede sumarse al crédito o descontarse del desembolso, junto a seguros mensuales fijos.' },
        { term: 'Refinanciación vs. Compra de Cartera', plain: 'Refinanciación o rediferido renegocia plazo/tasa dentro de una sola obligación existente sin perder historial; Compra de Cartera traslada una o varias deudas hacia otro préstamo o tarjeta de crédito.' },
        { term: 'TIBC y Tasa de Usura Referencial (SFC)', plain: 'La Tasa de Interés Bancario Corriente certificada por la Superfinanciera varía por modalidad y vigencia; 1,5 × IBC marca la referencia de usura (no aplica a vivienda/hipotecario). En Lumen es una consulta voluntaria opcional y meramente referencial.' },
        { term: 'Espacio Hogar / Pareja y .lumen-pack', plain: 'Módulo opcional (Mi Perfil › Espacio Hogar / Pareja) para llevar gastos compartidos en 1 o 2 celulares con 5 esquemas de reparto (incluye lectura exacta de tu salario neto de nómina), gastos privados "Sorpresa", filtro en Movimientos, intercambio cifrado .lumen-pack y liquidación mensual DIAN-safe.' },
        { term: 'Reglas de clasificación y Capturas por confirmar', plain: 'Reglas locales con prioridad (Mi Perfil › Reglas de clasificación) que sugieren categoría, cuenta y #etiqueta a partir del comercio o texto bancario. Los borradores esperan en la bandeja "Capturas por confirmar" en Inicio hasta tu aprobación manual.' },
        { term: 'A Favor: Me deben | Le debo (0%)', plain: 'Evolución de A Favor (Por Cobrar): además de cobros a terceros, ventas a crédito y cupos prestados, ahora incluye la pestaña "Le debo" para préstamos informales sin intereses con interruptor "Afectar mi saldo bancario hoy".' },
        { term: 'Captura rápida móvil y Lector local (Android Keystore)', plain: 'En iPhone admite 3 canales locales en Atajos (Apple Pay, SMS y Correo). En Android suma Compartir → Lumen, rutinas lumen://quick-draft y un lector opcional de notificaciones (BIND_NOTIFICATION_LISTENER_SERVICE) que descarta chats/OTP en RAM y cifra alertas con Android Keystore sin permiso READ_SMS.' },
        { term: 'Perfil Crediticio Estimado (150–950)', plain: 'Estimación matemática 100% local basada en puntualidad, uso de cupos, antigüedad y mezcla según tus registros manuales. No consulta centrales de riesgo ni garantiza aprobaciones bancarias.' },
        { term: 'Avalancha, Bola de Nieve y Ley 1555', plain: 'Avalancha prioriza la deuda con mayor tasa; Bola de Nieve la de menor saldo. La Ley 1555 de 2012 (referencial) permite prepagos sin penalidad en créditos de consumo en pesos ≤ 880 SMMLV en entidades vigiladas.' },
        { term: 'Conciliación Tap-to-Clear (✓) y Arqueo', plain: 'Tap-to-Clear puntea cada transacción ya validada contra tu extracto bancario. El Arqueo ("✓ Cuadra hoy") registra fecha y hora en que verificaste que el saldo total de la cuenta es exacto.' },
        { term: 'ROI Real en Activos Fijos', plain: 'Retorno neto de un bien (inmueble, vehículo, equipo) comparando su valor comercial actual frente al precio de compra más todos los mantenimientos, mejoras e impuestos invertidos.' },
        { term: 'Bóveda AES-256-GCM + PBKDF2 y Código IF-XXXX-XX', plain: 'Cifrado autenticado con 210.000 iteraciones. Tus datos y fotos quedan ilegibles en disco sin tu PIN, Clave Maestra o tu código local de emergencia IF-XXXX-XX.' },
        { term: '.lumen vs. .lumen-pack vs. .lumen-csv', plain: '- .lumen: respaldo completo cifrado (con fotos y restauración selectiva). | .lumen-pack: recorte cifrado de un mes, viaje o cuenta para fusionar gastos con otra persona. | .lumen-csv: hoja CSV sellada con AES-256 desbloqueable a Excel.' },
        { term: 'Túnel X25519 + ChaCha20-Poly1305 (Lumen en PC)', plain: 'Protocolo criptográfico de extremo a extremo entre tu teléfono y el navegador del computador: opera exclusivamente en memoria RAM y borra todo rastro al desconectar o bloquear el celular.' }
    ],

    chapters: [
        {
            title: '1. Privacidad Local-First, Bóveda AES-256-GCM, Biometría y Widgets Android',
            paragraphs: [
                '<b>Almacenamiento 100% Local-First y Espejo Extendido IndexedDB:</b> Toda tu contabilidad vive únicamente en tu dispositivo (<code>localStorage</code> + motor <code>LumenDB</code> en <code>IndexedDB</code> que supera el límite clásico de 5 MB sin pérdida de velocidad, manteniendo borradores solo en RAM). El cortafuegos interno bloquea conexiones silenciosas; solo ejecuta consultas públicas <code>GET</code> de solo lectura (sin datos personales) para TRM o TIBC oficial de la SFC cuando tú lo solicitas manualmente.',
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
            title: '7. Tarjetas de Crédito, Préstamos, BNPL con Fianza y A Favor (Me deben | Le debo)',
            paragraphs: [
                '<b>Tarjetas de Crédito y Convenios Bancarios:</b> Controla corte y pago, extractos proyectados a 6 meses, pago de extracto o abono extraordinario a una compra puntual, exoneración de cuota de manejo por convenio o metas de compras/ingresos, seguro de deudores, alertas de sobrecupo y vencimiento <code>MM/AA</code> con aviso de suscripciones atadas.',
                '<b>Préstamos Fijos, Educativos y Cupos Rotativos / BNPL:</b> Administra créditos ordinarios, libranzas, créditos educativos por semestre y cupos de compra a plazos (BNPL) con tasas de hasta 4 decimales, <b>cargos fijos mensuales de seguro/otros</b>, <b>Fianza / Aval + IVA 19%</b> (sumada o descontada al desembolso), tabla de amortización completa y recibos <code>.txt</code>.',
                '<b>Deudas a Favor (CxC) y Créditos Puente:</b> Gestiona préstamos propios, ventas a crédito, gastos compartidos y compras hechas con tu tarjeta para terceros (trasladándoles cuotas e intereses), con recordatorios, condonación e impresión de <b>Estado de Cuenta PDF</b>.'
            ]
        },
        {
            title: '8. Suite de 10 Asesores Inteligentes, Perfil Crediticio y Simuladores',
            paragraphs: [
                '<b>Decisiones Cotidianas y Crédito (todos conectados con Lumi):</b> 1) <i>¿Con qué tarjeta pago hoy?</i> (días a 0%, semáforo de cupo y pago dividido sugerido), 2) <i>Compra Inteligente</i> (costo en horas de trabajo), 3) <i>Simulador de Crédito</i> (monto o cupo máximo sin valores quemados, conversión viva <code>% E.A. ↔ % M.V.</code> y referencia voluntaria TIBC/Usura SFC) y 4) <i>Banco A vs. Banco B</i> (Francés/Alemán, carga de deuda real y punto de cruce).',
                '<b>Reestructuración, Perfil Crediticio, Ahorro y 4×1000:</b> 5) <i>Refinanciación y Rediferido</i> (una obligación sin cuentas puente, desglose solo capital vs. cuota real y ruta referencial Ley 1555), 6) <i>Compra de Cartera</i> (destino préstamo o tarjeta con control de cupo y compra parcial), 7) <i>Perfil Crediticio Estimado (150–950)</i> en 4 dimensiones 100% local sin centrales de riesgo, 8) <i>Calculadora de Ahorro Compuesto</i>, 9) <i>Simulador y Ruteador real del 4×1000</i> contra tus topes UVT y 10) <i>Resumen Ejecutivo del Mes</i>, complementados con el <i>Planificador Avalancha / Bola de Nieve</i>.',
                '<b>Carácter estrictamente referencial:</b> Todos los asesores, estimaciones, tasas consultadas y recomendaciones de Lumi operan únicamente sobre los datos ingresados manual y voluntariamente por el usuario; nunca sustituyen contratos, extractos, reportes oficiales ni asesoría profesional.'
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
                '<b>Retefuente Art. 383 (2026/2027), Salud Progresiva, Comparador UVT, Dividendos y Contador:</b> Depura Procedimiento 1 y 2 con alivios en UVT, alterna entre 2026 (Ley 2277) y 2027+ (Ley de Rescate Económico con recorrido guiado de 4 pasos, Salud progresiva, Fuerza Pública, Contratistas PILA abr-2027 y Dividendos en <i>Rendimientos › Dividendos</i>), vigila topes de 4×1000 y descarga el Paquete para el Contador.'
            ]
        },
        {
            title: '12. Asistente Lumi, Reglas, Espacio Hogar, Respaldos y Lumen en PC',
            paragraphs: [
                '<b>Asistente Lumi Offline, Respaldos y Cierre de Año:</b> Consulta habilidades locales locales en Lumi (comercios, anomalías de 90 días, deudas, ahorro, nómina y puente entre modos). Exporta respaldos <code>.lumen</code> con fotos y <b>Restauración Selectiva</b>, descarga o importa Excel (<code>.csv</code> libre o sobre cifrado <code>.lumen-csv</code>), comparte gastos familiares con <code>.lumen-pack</code> sin duplicados y archiva años anteriores cifrados en <code>IndexedDB</code>.',
                '<b>Lumen en PC y Escritorio Bento:</b> Conecta Android (Wi-Fi o Hotspot) o app instalada en iPhone/iPad (WebRTC P2P con QR) con cifrado <b>X25519 + ChaCha20-Poly1305</b>, código de 6 dígitos y cero datos en disco. En escritorio disfruta barra lateral izquierda, dock flotante derecho, paneles laterales derechos, Drag &amp; Drop y atajos <code>Ctrl+K</code>, <code>N</code>, <code>/</code>, <code>P</code> y <code>Esc</code>.'
            ]
        }
    ]
};
// === LUMI_2_GUIDE_ENRICHMENT_R40 ===
(() => {
    'use strict';
    const ext = globalThis.LUMEN_GUIDE_EXTRA_DATA;
    if (!ext || typeof ext !== "object" || ext._lumi2Enriched) return;
    ext._lumi2Enriched = true;

    // 1. Novedades destacadas en Guia Rapida
    if (Array.isArray(ext.novelties)) {
        ext.novelties.unshift(
            {
                q: "¿Cómo funciona el nuevo Copiloto Lumi 2.0 (Intelligence Hub, 4 pilares y borradores compuestos)?",
                a: "- <b>Foco, Hilo y Panel PC:</b> En <b>Foco</b> consulta tu ritmo mensual en el anillo <i>Dual-Arc</i> y toca los 3 indicadores vivos (<i>Libre / Día</i>, <i>Gasto Mes</i> y <i>Corte Óptimo</i>); en <b>Hilo</b> explora respuestas adaptadas a <i>Conversación, Análisis, Simulación y Acción</i>, o acóplala fija a la derecha en pantallas ≥ 1200 px.<br>- <b>4 Pilares y Borradores en RAM:</b> Alterna entre <i>Analizar · Simular · Planificar · Actuar</i>. Pídele preparar <b>Gastos Compartidos (CxC)</b>, <b>Divisiones (Split)</b>, gastos en <b>USD / EUR</b>, <b>lotes de SMS bancarios</b> pegados en el chat (con cola guiada en <code>+</code>), <b>rebalanceos de presupuesto</b>, <b>Bolsillos</b>, <b>Recurrentes</b> o <b>CDTs</b> con <i>Escudo 4×1000</i>. Todo requiere tu confirmación manual."
            },
            {
                q: "¿Cómo uso la voz directa, el Ritual de Quincena, los Compromisos y el Dictamen PDF de Lumi?",
                a: "- <b>Voz directa y lectura TTS discreta:</b> Habla con el botón circular verde del pie (en Android usa el dictado del sistema sin pedir permiso <code>RECORD_AUDIO</code>) y escucha cualquier respuesta con el ícono de altavoz o activándolo en <b>⚙ › Copiloto Lumi</b>; al activar el <b>Modo Privacidad (****)</b>, toda voz se silencia automáticamente.<br>- <b>Rituales, Compromisos y PDF:</b> En <i>Planificar</i> toca <b>Distribuir quincena</b> para cruzar liquidez vs. obligaciones a 15 días, <b>Fugas y cobros +30d</b> para auditar alzas en suscripciones y copiar recordatorios de cobro, o dile <i>“Acordemos ahorrar 300.000 este mes”</i> para guardar un compromiso cifrado en tu bóveda (sin guardar el chat). Además, el <i>Resumen de Cierre</i> e impresión PDF incluyen su <b>Dictamen Ejecutivo</b>."
            }
        );
    }

    // 2. Casos practicos del buscador FAQ
    if (Array.isArray(ext.cases) && ext.cases.length > 0) {
        const sample = ext.cases[0];
        const qKey = ["q", "question", "title", "titulo"].find((k) => k in sample) || "q";
        const aKey = ["a", "answer", "plain", "body", "desc", "steps", "html"].find((k) => k in sample) || "a";
        const buildCase = (titleTxt, bodyHtml) => {
            const obj = {};
            Object.keys(sample).forEach((k) => {
                if (k === qKey) obj[k] = titleTxt;
                else if (k === aKey) obj[k] = bodyHtml;
                else if (/^(?:cat|category|categoria|group|tag)$/i.test(k)) obj[k] = "Copiloto Lumi";
                else if (/^mode$/i.test(k)) obj[k] = "Esencial";
                else if (/^minMode$/i.test(k)) obj[k] = "essential";
                else if (Array.isArray(sample[k])) obj[k] = ["lumi", "copiloto", "voz", "borrador", "quincena", "sms", "split", "compromiso"];
                else if (typeof sample[k] === "string") obj[k] = "";
                else obj[k] = sample[k];
            });
            return obj;
        };
        ext.cases.unshift(
            buildCase(
                "Quiero preparar gastos compartidos, divididos (Split) o pegar varios SMS bancarios con Lumi",
                "Abre <b>Lumi</b> y díctalo con el micrófono verde o escríbelo con el teclado: por ejemplo, <i>“Registra 180.000 de almuerzo compartido con Camilo mitad y mitad”</i>, <i>“Divide 240.000: 170.000 en Alimentación y 70.000 en Compras”</i>, <i>“Registra 35 dólares de taxi”</i> o pega varios SMS bancarios juntos. Lumi prepara el borrador en memoria RAM (filtrando posibles duplicados y advirtiendo 4×1000) para que lo revises y confirmes en <b>(+)</b>."
            ),
            buildCase(
                "Quiero distribuir mi quincena, auditar fugas en suscripciones o fijar un compromiso mensual con Lumi",
                "En Lumi selecciona el pilar <b>Planificar</b> y toca <b>Distribuir quincena</b> (cruza tu liquidez contra recurrentes, cuotas a 15 días y bolsillos) o <b>Fugas y cobros +30d</b> (detecta suscripciones que subieron y copia un recordatorio limpio de cuentas por cobrar). Para fijar una meta cifrada sin guardar historial de chat, escribe <i>“Fijemos el compromiso de limitar Entretenimiento a 400.000 este mes”</i> y gestiónalo en <b>⚙ › Copiloto Lumi</b>."
            )
        );
    }

    // 3. Glosario interactivo ({ term, plain, ... })
    if (Array.isArray(ext.glossary) && ext.glossary.length > 0) {
        const gSample = ext.glossary[0];
        const tKey = ["term", "t", "termino", "title", "name", "q"].find((k) => k in gSample) || "term";
        const dKey = ["plain", "def", "d", "definition", "definicion", "a", "desc", "body"].find((k) => k in gSample) || "plain";
        const buildGloss = (termTxt, defTxt) => {
            const obj = {};
            Object.keys(gSample).forEach((k) => {
                if (k === tKey) obj[k] = termTxt;
                else if (k === dKey) obj[k] = defTxt;
                else if (/^(?:cat|category|tag|where|donde)$/i.test(k)) obj[k] = "Copiloto Lumi";
                else if (/^mode$/i.test(k)) obj[k] = "Esencial";
                else if (typeof gSample[k] === "string") obj[k] = "";
                else obj[k] = gSample[k];
            });
            return obj;
        };
        ext.glossary.unshift(
            buildGloss("Intelligence Hub (Lumi B)", "Consola local de Lumi dividida en Foco (anillo Dual-Arc, mosaico de Libre/Día, Gasto Mes y Corte Óptimo, y 4 pilares) e Hilo (conversación con 4 formatos visuales y cinta de telemetría), acoplable en escritorio."),
            buildGloss("Borrador Compuesto en RAM", "Prellenado temporal preparado por Lumi (gasto compartido CxC, Split, USD/EUR, cola de lotes SMS, rebalanceo o apertura de bolsillo/recurrente/CDT) que nunca altera saldos hasta que lo confirmas en el formulario oficial."),
            buildGloss("Compromiso Cifrado de Lumi", "Meta numérica mensual de ahorro o tope de categoría acordada con Lumi que se guarda cifrada con AES-256-GCM en tu bóveda local (< 2 KB) sin almacenar historial de conversación.")
        );
    }

    // 4. Capitulos del Manual Buscable (#lvg-manual-search)
    if (Array.isArray(ext.chapters) && ext.chapters.length > 0) {
        const chSample = ext.chapters[0];
        const arrKey = Object.keys(chSample).find((k) => Array.isArray(chSample[k]) && typeof chSample[k][0] === "string");
        const lumiBullets = [
            "<b>Intelligence Hub y Panel PC:</b> Alterna entre <i>Foco</i> (anillo Dual-Arc y mosaico interactivo de Libre/Día, Gasto Mes y Corte Óptimo) e <i>Hilo</i> (4 formatos visuales para Conversación, Análisis, Simulación y Acción). En pantallas ≥ 1200 px puedes acoplar Lumi fija a la derecha.",
            "<b>4 Pilares y Dock Triádico de Voz:</b> Filtra capacidades en <i>Analizar · Simular · Planificar · Actuar</i> y usa los 3 botones circulares (Teclado plegable, Micrófono directo sin permiso RECORD_AUDIO en Android y Módulos 2×2), con lectura TTS que se silencia en Modo Privacidad.",
            "<b>Borradores Compuestos, Rituales y PDF:</b> Prepara en RAM Gastos Compartidos (CxC), Splits, USD/EUR, lotes de SMS en cola, rebalanceos, Bolsillos, Recurrentes y CDTs con Escudo 4×1000. Incluye Ritual de Quincena, Auditoría de Fugas/CxC (+30d), Compromisos cifrados y Dictamen Ejecutivo en PDF."
        ];
        if (arrKey) {
            const existingLumiCh = ext.chapters.find((c) => /lumi|copiloto|asistente/i.test(String(c?.title || c?.name || "")));
            if (existingLumiCh && Array.isArray(existingLumiCh[arrKey])) {
                existingLumiCh[arrKey].unshift(...lumiBullets);
            } else {
                const newCh = { ...chSample, [arrKey]: lumiBullets };
                const titleK = ["title", "name", "heading", "titulo"].find((k) => k in chSample) || "title";
                newCh[titleK] = "Copiloto Lumi 2.0 (Intelligence Hub, Voz y Rituales)";
                ext.chapters.unshift(newCh);
            }
        }
    }
})();
// === LUMEN_GUIDE_ENGINE_END ===

// === STRUCTURA_4_GUIDE_ENRICHMENT_R50 ===
(() => {
    'use strict';
    const ext = globalThis.LUMEN_GUIDE_EXTRA_DATA;
    if (!ext || typeof ext !== 'object' || ext._structura4Enriched) return;
    ext._structura4Enriched = true;

    if (Array.isArray(ext.novelties)) {
        ext.novelties.unshift(
            {
                q: '¿Cómo funcionan "Percepción vs. Realidad", la Fuga silenciosa y el Laboratorio "Qué pasaría si"?',
                a: '- <b>Percepción vs. Realidad:</b> En <b>Salud Financiera</b> registra en 20 segundos cuánto crees ganar, gastar, destinar a antojos y ahorrar. Lumen contrasta tus cifras contra tu contabilidad real y revela tu <b>Fuga financiera silenciosa</b> (<code>4×1000</code>, cuotas de manejo, seguros e intereses).<br>- <b>Laboratorio "Qué pasaría si":</b> Pulsa <b>Simular</b> en <b>Salud Financiera</b> para encender o combinar pausas de suscripciones, recortes en categorías variables y abonos a deudas, viendo en vivo el cambio en tu puntaje, fondo de reserva e intereses antes de aplicar la selección.'
            },
            {
                q: '¿Cómo gestiono una compra puntual de mi Tarjeta y cómo activo la Captura rápida móvil?',
                a: '- <b>Barra bicolor y compra puntual:</b> Cada tarjeta muestra <b>Este corte vs. Cuotas futuras</b>. En <i>Compras a cuotas</i> toca <b>Abonar / Ajustar cuotas</b> para liquidar esa compra, hacer un abono parcial (reducir cuotas o cuota mensual) o rediferir solo esa línea sin alterar meses pasados.<br>- <b>Captura rápida móvil:</b> En <b>Mi Perfil › Captura rápida móvil</b> (con detección automática de iPhone, Android o PC) obtienes la URL para automatizar <b>Apple Pay</b> en Atajos de iPhone o usar <b>Compartir → Lumen</b> en Android sin permisos de SMS y con bóveda <i>Fail-Closed</i>.'
            }
        );
    }

    if (Array.isArray(ext.cases) && ext.cases.length > 0) {
        const sample = ext.cases[0];
        const qKey = ['q', 'question', 'title', 'titulo'].find((k) => k in sample) || 'q';
        const aKey = ['a', 'answer', 'plain', 'body', 'desc', 'steps', 'html'].find((k) => k in sample) || 'a';
        const makeCase = (catLabel, minM, modeLbl, kws, titleTxt, bodyHtml) => {
            const obj = {};
            Object.keys(sample).forEach((k) => {
                if (k === qKey) obj[k] = titleTxt;
                else if (k === aKey) obj[k] = bodyHtml;
                else if (/^(?:cat|category|categoria|group|tag)$/i.test(k)) obj[k] = catLabel;
                else if (/^mode$/i.test(k)) obj[k] = modeLbl;
                else if (/^minMode$/i.test(k)) obj[k] = minM;
                else if (Array.isArray(sample[k])) obj[k] = kws;
                else if (typeof sample[k] === 'string') obj[k] = '';
                else obj[k] = sample[k];
            });
            return obj;
        };
        ext.cases.unshift(
            makeCase(
                'Salud Financiera', 'essential', 'Esencial',
                ['percepcion', 'realidad', 'fuga', 'silenciosa', 'simular', 'que pasaria si', 'suscripciones'],
                'Quiero comparar lo que creo gastar contra mi realidad o simular recortes en "Qué pasaría si"',
                'Abre <b>Salud Financiera</b>: en <b>Lo que crees vs. Tu realidad</b> toca <i>Configurar mi estimación</i> para detectar desvíos y tu <i>Fuga silenciosa</i> (4×1000, manejo, seguros e intereses). Debajo, pulsa <b>Simular</b> en el laboratorio <b>"Qué pasaría si"</b> para probar combinaciones de suscripciones, topes variables y abono a deudas, y luego toca <b>Aplicar selección</b>.'
            ),
            makeCase(
                'Tarjetas y Captura', 'essential', 'Esencial',
                ['apple pay', 'atajos', 'shortcuts', 'compartir', 'android', 'rediferir', 'abonar compra', 'cuotas futuras'],
                'Quiero abonar/rediferir una sola compra de mi tarjeta o registrar pagos de Apple Pay / comprobantes compartidos',
                '- <b>Una sola compra en Tarjeta:</b> Abre tu tarjeta → <i>Compras a cuotas</i> → <b>Abonar / Ajustar cuotas</b> para liquidarla al 100%, abonar capital o rediferirla sin alterar meses pasados.<br>- <b>Pagos móviles:</b> Ve a <b>Mi Perfil › Captura rápida móvil</b> para copiar tu URL de <i>Atajos (Apple Pay)</i> en iPhone o usar <b>Compartir → Lumen</b> desde comprobantes en Android; todo llega en memoria RAM y se abre en <b>(+)</b> tras desbloquear tu bóveda.'
            )
        );
    }

    if (Array.isArray(ext.glossary) && ext.glossary.length > 0) {
        const gSample = ext.glossary[0];
        const tKey = ['term', 't', 'termino', 'title', 'name', 'q'].find((k) => k in gSample) || 'term';
        const dKey = ['plain', 'def', 'd', 'definition', 'definicion', 'a', 'desc', 'body'].find((k) => k in gSample) || 'plain';
        const makeGloss = (catLabel, termTxt, defTxt) => {
            const obj = {};
            Object.keys(gSample).forEach((k) => {
                if (k === tKey) obj[k] = termTxt;
                else if (k === dKey) obj[k] = defTxt;
                else if (/^(?:cat|category|tag|where|donde)$/i.test(k)) obj[k] = catLabel;
                else if (/^mode$/i.test(k)) obj[k] = 'Esencial';
                else if (typeof gSample[k] === 'string') obj[k] = '';
                else obj[k] = gSample[k];
            });
            return obj;
        };
        ext.glossary.unshift(
            makeGloss('Salud Financiera', 'Fuga Financiera Silenciosa', 'Suma mensual y anualizada de costos evitables o financieros detectados en tus movimientos y productos: 4×1000 (GMF), cuotas de manejo no exoneradas, seguros de deudores e intereses.'),
            makeGloss('Salud Financiera', 'Laboratorio "Qué pasaría si"', 'Simulador ejecutable dentro de Salud Financiera que permite activar palancas reales (pausar suscripciones, ajustar categorías variables y abonar a deudas) midiendo en RAM el efecto cruzado antes de aplicar cambios.'),
            makeGloss('Tarjetas de Crédito', 'Rediferido por compra individual', 'Ajuste del plazo restante y tasa aplicado únicamente a una compra diferida específica desde el corte vigente en adelante, conservando intactos los extractos de meses anteriores y con opción de deshacer.'),
            makeGloss('Captura Rápida', 'Captura rápida móvil (Apple Pay / Compartir)', 'Recepción 100% local de borradores desde Atajos de iPhone (Wallet/Apple Pay) o desde el menú Compartir → Lumen en Android sin permisos de SMS, retenida en RAM hasta desbloquear tu bóveda.')
        );
    }

    if (Array.isArray(ext.chapters) && ext.chapters.length > 0) {
        const chSample = ext.chapters[0];
        const arrKey = Object.keys(chSample).find((k) => Array.isArray(chSample[k]) && typeof chSample[k][0] === 'string');
        if (arrKey) {
            const healthCh = ext.chapters.find((c) => /salud|diagn[oó]stico|anal[ií]tica/i.test(String(c?.title || c?.name || '')));
            const healthBullets = [
                '<b>Percepción vs. Realidad y Fuga silenciosa:</b> Contrasta tu estimación mensual de ingresos, gastos, antojos y ahorro frente a tu contabilidad real e identifica cobros invisibles (4×1000, manejo, seguros e intereses).',
                '<b>Laboratorio ejecutable "Qué pasaría si":</b> Combina pausas de suscripciones, recortes de topes variables y abonos a tu deuda más cara con cálculo cruzado en RAM y aplicación controlada en un toque.'
            ];
            if (healthCh && Array.isArray(healthCh[arrKey])) healthCh[arrKey].unshift(...healthBullets);

            const cardsCh = ext.chapters.find((c) => /tarjeta|cr[eé]dito|deuda/i.test(String(c?.title || c?.name || '')));
            const cardBullets = [
                '<b>Barra bicolor "Este corte vs. Cuotas futuras" y gestión por compra:</b> Visualiza qué parte de la deuda vence en este corte frente al saldo diferido futuro y gestiona cada compra individual (liquidar, abonar capital o rediferir sin tocar meses pasados).'
            ];
            if (cardsCh && Array.isArray(cardsCh[arrKey])) cardsCh[arrKey].unshift(...cardBullets);

            const quickCh = ext.chapters.find((c) => /captura|registro|perfil|privacidad|seguridad/i.test(String(c?.title || c?.name || '')));
            const quickBullets = [
                '<b>Captura rápida móvil (Mi Perfil):</b> Detecta tu dispositivo para ofrecer Atajos de Apple Pay en iPhone o Compartir → Lumen / rutinas en Android sin nube ni permisos de SMS, con aprendizaje cifrado de alias de tarjetas.'
            ];
            if (quickCh && Array.isArray(quickCh[arrKey])) quickCh[arrKey].unshift(...quickBullets);
        }
    }
})();

/* === INDICADORES DE NOVEDADES V2.3.2 === */
(() => {
    'use strict';

    const STORAGE_KEY = 'lumen_whatsnew_seen_v232';
    const BADGE_LABEL = 'Nuevo';
    const ITEMS = [
        {
            id: 'household_space',
            targets: [{ selector: '#menu-household-space-btn', style: 'pill', parent: 'profile' }]
        },
        {
            id: 'classification_rules',
            targets: [{ selector: '#menu-classification-rules-btn', style: 'pill', parent: 'profile' }]
        },
        {
        id: 'quick_capture_v232b',
        targets: [{ selector: '#menu-quick-capture-btn', style: 'pill', parent: 'profile' }]
    },
    {
        id: 'android_widgets_232',
        targets: [{ selector: '#menu-android-widgets-btn', style: 'pill', parent: 'profile' }]
    },
    {
        id: 'notifications_v2_232b',
        targets: [{ selector: '#menu-notifications-btn', style: 'pill', parent: 'profile' }]
    },
    {
        id: 'notif_daily_smart_232b',
        targets: [{ rowForId: 'notif-daily-enabled', style: 'dot-inline', beforeSel: '.switch', glow: false }]
    },
    {
        id: 'notif_overdue_232b',
        targets: [{ rowForId: 'notif-overdue-enabled', style: 'dot-inline', beforeSel: '.switch', glow: false }]
    },
    {
        id: 'notif_cc_cutoff_232b',
        targets: [{ rowForId: 'notif-cc-cutoff-enabled', style: 'dot-inline', beforeSel: '.switch', glow: false }]
    },
    {
        id: 'notif_lock_privacy_232b',
        targets: [{ selector: '#notif-lock-privacy-switch', style: 'dot-tab', glow: true }]
    },
    {
        id: 'eqc_notif_filters_232b',
        targets: [{ selector: '#external-quick-capture-modal .eqc-notif-filter-details > summary', style: 'dot-inline', glow: true }]
    },
    {
        id: 'tx_posting_date_232b',
        targets: [{ selector: '#btn-toggle-posting-date', style: 'dot-inline', beforeSel: '#tx-posting-date-badge', glow: true }]
    },
    {
        id: 'cc_next_cycle_232b',
        targets: [{ selector: '[data-cc-shift-card]', style: 'dot-tab', glow: true }]
    },
        {
            id: 'dian_radar_2027',
            targets: [
                { selector: '#menu-dian-radar-btn', style: 'dot-inline', parent: 'profile', beforeSel: '#menu-dian-status-badge' },
                { selector: '#drawer-dian-radar', style: 'dot-icon', rowGlow: true, parent: 'drawer_config' }
            ]
        },
        {
            id: 'tax_params_2027',
            targets: [
                { selector: '#menu-tax-params-btn', style: 'dot-inline', parent: 'profile', beforeSel: '#menu-tax-uvt-badge' },
                { selector: '#drawer-tax', style: 'dot-icon', rowGlow: true, parent: 'drawer_config' }
            ]
        },
        {
            id: 'credit_score_232',
            targets: [
                {
                    selector: '#drawer-credit-score',
                    container: '#drawer-advisors-sublist',
                    textRe: /perfil\s+crediticio|puntaje\s+crediticio/i,
                    style: 'dot-icon',
                    rowGlow: true,
                    parent: 'drawer_advisors'
                }
            ]
        },
        {
            id: 'debt_refinance_232',
            targets: [{ selector: '#drawer-debt-refinance', style: 'dot-icon', rowGlow: true, parent: 'drawer_advisors' }]
        },
        {
            id: 'portfolio_buyout_tc',
            targets: [{ selector: '#drawer-portfolio-buyout', style: 'dot-icon', rowGlow: true, parent: 'drawer_advisors' }]
        },
        {
            id: 'receivables_borrowed_entry',
            targets: [{ selector: '#drawer-receivables', style: 'dot-icon', rowGlow: true, parent: 'drawer_debts' }]
        },
        {
            id: 'health_232_entry',
            targets: [{ selector: '#drawer-health', style: 'pill', parent: 'drawer' }]
        },
        {
            id: 'expenses_232_entry',
            targets: [{ selector: '#drawer-expenses', style: 'dot-icon', parent: 'drawer' }]
        },
        {
            id: 'lumi_v2_dock',
            targets: [{ selector: '#btn-open-lumi, .nav-item-lumi', style: 'dot-corner', glow: false }]
        },
        {
            id: 'exp_merchant_tab',
            targets: [{ selector: '#expenses-view-mode-switch [data-exp-view="merchant"]', style: 'dot-tab', glow: true }]
        },
        {
            id: 'exp_paymethod_tab',
            targets: [{ selector: '#expenses-view-mode-switch [data-exp-view="paymethod"]', style: 'dot-tab', glow: true }]
        },
        {
            id: 'recv_borrowed_tab',
            targets: [{ selector: '#receivables-modal [data-recv-dir="borrowed"]', style: 'dot-tab', glow: true }]
        },
        {
            id: 'health_diag_tab',
            targets: [{ selector: '#health-tabs-seg [data-htab="diagnosis"]', style: 'dot-tab', glow: true }]
        },
        {
            id: 'health_sim_tab',
            targets: [{ selector: '#health-tabs-seg [data-htab="simulate"]', style: 'dot-tab', glow: true }]
        },
        {
            id: 'mov_amount_range',
            targets: [{ selector: '#btn-toggle-amount-filter', style: 'dot-tab', glow: true }]
        },
        {
            id: 'mov_extract_cmp',
            targets: [{ selector: '#btn-toggle-clear-mode', style: 'dot-tab', glow: true }]
        },
        {
            id: 'analytics_pdf_btn',
            targets: [{ selector: '#btn-print-pdf-report', style: 'dot-tab', glow: true }]
        },
        {
            id: 'debts_refi_quick',
            targets: [{ selector: '#btn-debts-open-refinance', style: 'dot-tab', glow: true }]
        },
        {
            id: 'cards_refi_quick',
            targets: [{ selector: '#btn-cards-open-refinance', style: 'dot-tab', glow: true }]
        },
        {
            id: 'tax_transition_inline',
            targets: [{ selector: '#btn-open-tax-transition-inline', style: 'dot-tab', glow: true }]
        },
        {
            id: 'full_payoff_mode',
            targets: [{ selector: '[data-target-select="transfer-payment-mode"]', style: 'dot-tab', glow: true }]
        },
        {
            id: 'salary_biweekly_ns_232c',
            targets: [
                { selector: '#menu-salary-btn', style: 'pill', parent: 'profile' },
                { selector: '#drawer-salary', style: 'dot-icon', rowGlow: true, parent: 'drawer' }
            ]
        },
        {
            id: 'salary_ns_periodicity_232c',
            targets: [{ selector: '#btn-add-non-salary-item', style: 'dot-tab', glow: true }]
        },
        {
            id: 'salary_ley1393_mode_232c',
            targets: [{ selector: '#bento-trigger-profile-biweekly-ley1393-mode', style: 'dot-tab', glow: true }]
        },
        {
            id: 'tx_layout_customizer_232d',
            targets: [{ selector: '#btn-open-tx-customizer', style: 'dot-corner', glow: false }]
        }
    ];

    const PARENTS = {
        profile: { selector: '#profile-trigger-btn', style: 'dot-corner' },
        drawer: { selector: '#open-drawer-btn', style: 'dot-corner' },
        drawer_advisors: { selector: '#drawer-advisors-group > .drawer-accordion-trigger', style: 'dot-icon' },
        drawer_debts: { selector: '.drawer-accordion-trigger[data-target="drawer-debts-sub"]', style: 'dot-icon' },
        drawer_config: { selector: '.drawer-accordion-trigger[data-target="drawer-config-sub"]', style: 'dot-icon' }
    };

    const readSeen = () => {
        try {
            const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
            return new Set(Array.isArray(raw) ? raw.map(String) : []);
        } catch (_) {
            return new Set();
        }
    };

    const writeSeen = (setObj) => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(setObj)));
        } catch (_) {}
    };

    let seenSet = readSeen();

    const safeQueryAll = (selector) => {
        if (!selector || typeof document === 'undefined' || !document.querySelectorAll) return [];
        try {
            return Array.from(document.querySelectorAll(selector));
        } catch (_) {
            return [];
        }
    };

    const resolveTargetElements = (t) => {
    if (t.rowForId && typeof document !== 'undefined') {
        const srcEl = document.getElementById(t.rowForId);
        const rowEl = srcEl && typeof srcEl.closest === 'function' ? srcEl.closest('.pe-flat-row') : null;
        return rowEl ? [rowEl] : [];
    }
    let els = safeQueryAll(t.selector);
        if (els.length === 0 && t.container && t.textRe) {
            const box = safeQueryAll(t.container)[0];
            if (box && box.querySelectorAll) {
                els = Array.from(box.querySelectorAll('button, a')).filter((el) => t.textRe.test(String(el.textContent || '')));
            }
        }
        return els;
    };

    const ensureHostPosition = (el) => {
        if (!el || !el.classList) return;
        if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
            try {
                if (window.getComputedStyle(el).position === 'static') {
                    el.classList.add('lumen-new-dot-host');
                }
            } catch (_) {
                el.classList.add('lumen-new-dot-host');
            }
        } else {
            el.classList.add('lumen-new-dot-host');
        }
    };

    const findArrowAnchor = (el, beforeSel) => {
        if (!el || !el.querySelector) return null;
        if (beforeSel) {
            const exact = el.querySelector(beforeSel);
            if (exact) return exact;
        }
        const candidates = ['.profile-menu-arrow', '.drawer-chevron', '.drawer-item-arrow', '.drawer-sub-arrow'];
        for (let i = 0; i < candidates.length; i++) {
            const hit = el.querySelector(candidates[i]);
            if (hit) return hit;
        }
        return null;
    };

    const insertBeforeAnchor = (el, node, beforeSel) => {
        if (!el || !node) return;
        const anchor = findArrowAnchor(el, beforeSel);
        if (anchor && anchor.parentNode && typeof anchor.parentNode.insertBefore === 'function') {
            anchor.parentNode.insertBefore(node, anchor);
        } else if (typeof el.appendChild === 'function') {
            el.appendChild(node);
        }
    };

    const clearNodeDecor = (el, badgeId, isParent) => {
        if (!el) return;
        const attr = isParent ? 'data-lumen-new-parent' : 'data-lumen-new-badge';
        const old = el.querySelectorAll ? Array.from(el.querySelectorAll('[' + attr + '="' + badgeId + '"]')) : [];
        old.forEach((n) => n.remove && n.remove());
        if (!isParent) {
            el.classList?.remove('lumen-new-glow');
            el.classList?.remove('lumen-new-row-glow');
            el.classList?.remove('lumen-has-new-pill');
        }
    };

    const clearForeignParentDots = (el, keepKey) => {
        if (!el || !el.querySelectorAll) return;
        const all = Array.from(el.querySelectorAll('[data-lumen-new-parent]'));
        all.forEach((n) => {
            const val = n.getAttribute ? n.getAttribute('data-lumen-new-parent') : '';
            if (val !== keepKey) n.remove && n.remove();
        });
    };

    const applyDecor = (el, badgeId, style, beforeSel, glow, rowGlow, isParent) => {
        if (!el) return;
        const attr = isParent ? 'data-lumen-new-parent' : 'data-lumen-new-badge';
        const exists = el.querySelector ? el.querySelector('[' + attr + '="' + badgeId + '"]') : null;
        if (exists) {
            if (style === 'pill') insertBeforeAnchor(el, exists, beforeSel);
            return;
        }

        if (style === 'pill') {
            const pill = document.createElement('span');
            pill.className = 'lumen-new-pill';
            pill.textContent = BADGE_LABEL;
            pill.setAttribute(attr, badgeId);
            pill.setAttribute('aria-hidden', 'true');
            el.classList?.add('lumen-has-new-pill');
            insertBeforeAnchor(el, pill, beforeSel);
            return;
        }

        const dot = document.createElement('span');
        dot.setAttribute(attr, badgeId);
        dot.setAttribute('aria-hidden', 'true');

        if (style === 'dot-icon') {
            const iconHost = el.querySelector ? el.querySelector('.drawer-icon-box') : null;
            if (iconHost) {
                iconHost.classList?.add('lumen-new-dot-host');
                dot.className = 'lumen-new-dot is-icon' + (isParent ? ' is-parent' : '');
                iconHost.appendChild(dot);
            } else {
                ensureHostPosition(el);
                dot.className = 'lumen-new-dot is-corner' + (isParent ? ' is-parent' : '');
                el.appendChild(dot);
            }
            if (rowGlow && !isParent) el.classList?.add('lumen-new-row-glow');
            return;
        }

        if (style === 'dot-inline') {
            dot.className = 'lumen-new-dot is-inline' + (isParent ? ' is-parent' : '');
            insertBeforeAnchor(el, dot, beforeSel);
        } else if (style === 'dot-corner') {
            ensureHostPosition(el);
            dot.className = 'lumen-new-dot is-corner' + (isParent ? ' is-parent' : '');
            el.appendChild(dot);
        } else {
            ensureHostPosition(el);
            dot.className = 'lumen-new-dot is-tab' + (isParent ? ' is-parent' : '');
            el.appendChild(dot);
        }
        if (glow && !isParent) el.classList?.add('lumen-new-glow');
    };

    const isIosEnv = () => {
        if (typeof navigator === 'undefined') return false;
        const ua = String(navigator.userAgent || '');
        if (/iPad|iPhone|iPod/i.test(ua)) return true;
        return navigator.platform === 'MacIntel' && Number(navigator.maxTouchPoints || 0) > 1;
    };

    const getActiveModeRank = () => {
        let m = 'expert';
        if (typeof window !== 'undefined' && typeof window.getLumenMode === 'function') {
            try { m = window.getLumenMode() || 'expert'; } catch (_) {}
        } else if (typeof document !== 'undefined') {
            m = document.documentElement?.getAttribute?.('data-lumen-mode')
                || document.body?.getAttribute?.('data-lumen-mode')
                || 'expert';
        }
        return m === 'essential' ? 1 : (m === 'intermediate' ? 2 : 3);
    };

    const isVaultCurrentlyLocked = () => {
        if (typeof window !== 'undefined' && window.LumenSecurity?.isVaultLocked?.()) return true;
        if (typeof document !== 'undefined' && document.body?.classList?.contains('app-locked')) return true;
        return false;
    };

    const isTargetReachableForUser = (el) => {
        if (!el) return false;
        if (el.id === 'menu-android-widgets-btn' && isIosEnv()) return false;

        const modeRank = getActiveModeRank();
        let cur = el;
        let guard = 0;
        while (cur && guard++ < 15) {
            if (typeof document !== 'undefined' && (cur === document.body || cur === document.documentElement)) break;

            const minMode = typeof cur.getAttribute === 'function' ? cur.getAttribute('data-min-mode') : null;
            if (minMode === 'intermediate' && modeRank < 2) return false;
            if (minMode === 'expert' && modeRank < 3) return false;

            const cid = String(cur.id || '');
            // Contenedores de navegacion/acordeon que se cierran normalmente sin significar que la funcion este deshabilitada
            const isCollapsibleShell = Boolean(
                cur.classList?.contains('modal')
                || cid === 'profile-main-view'
                || cid === 'side-drawer'
                || /^drawer-.*-(sub|sublist|body|content|panel|list)$/i.test(cid)
                || cur.classList?.contains('drawer-sub-list')
                || cur.classList?.contains('drawer-sublist')
                || cur.classList?.contains('drawer-accordion-body')
                || cur.classList?.contains('drawer-accordion-content')
                || cur.classList?.contains('drawer-group-items')
            );

            if (!isCollapsibleShell) {
                if (cur.classList?.contains('hidden')
                    || cur.classList?.contains('pe-legacy-hidden')
                    || cur.classList?.contains('mode-hidden')
                    || (typeof cur.hasAttribute === 'function' && cur.hasAttribute('hidden'))) {
                    return false;
                }
                if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
                    try {
                        const st = window.getComputedStyle(cur);
                        if (st && st.display === 'none') return false;
                    } catch (_) {}
                }
            }
            cur = cur.parentElement || cur.parentNode || null;
        }
        return true;
    };

    // Mapa completo: tanto subvistas/modales de Mi Perfil como modales del Menu ☰ y Lumi
    const OPEN_VIEW_TO_ITEM = [
        ['profile-notifications-view', 'notifications_v2_232b'],
        ['profile-dian-radar-view', 'dian_radar_2027'],
        ['profile-tax-params-view', 'tax_params_2027'],
        ['external-quick-capture-modal', 'quick_capture_v232b'],
        ['classification-rules-modal', 'classification_rules'],
        ['household-space-modal', 'household_space'],
        ['android-widgets-showcase-modal', 'android_widgets_232'],
        ['credit-score-modal', 'credit_score_232'],
        ['debt-refinance-modal', 'debt_refinance_232'],
        ['portfolio-buyout-modal', 'portfolio_buyout_tc'],
        ['receivables-modal', 'receivables_borrowed_entry'],
        ['health-modal', 'health_232_entry'],
        ['expenses-modal', 'expenses_232_entry'],
        ['lumen-assistant-modal', 'lumi_v2_dock'],
        ['tx-layout-customizer-modal', 'tx_layout_customizer_232d']
    ];

    const reconcileOpenViewsAsSeen = () => {
        if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
        if (isVaultCurrentlyLocked()) return;
        let changed = false;
        for (let i = 0; i < OPEN_VIEW_TO_ITEM.length; i++) {
            const [viewId, itemId] = OPEN_VIEW_TO_ITEM[i];
            if (seenSet.has(itemId)) continue;
            const vEl = document.getElementById(viewId);
            if (vEl && vEl.classList && !vEl.classList.contains('hidden')) {
                seenSet.add(itemId);
                changed = true;
            }
        }
        // Si el acordeon de filtros del lector Android ya esta abierto, marcarlo visto
        if (!seenSet.has('eqc_notif_filters_232b') && typeof document.querySelector === 'function') {
            const det = document.querySelector('#external-quick-capture-modal .eqc-notif-filter-details[open]');
            if (det) {
                seenSet.add('eqc_notif_filters_232b');
                changed = true;
            }
        }
        if (changed) writeSeen(seenSet);
    };

    const syncAll = () => {
        if (typeof document === 'undefined' || !document.body) return;
        reconcileOpenViewsAsSeen();
        const parentPending = new Map();

        ITEMS.forEach((item) => {
            const isSeen = seenSet.has(item.id);
            item.targets.forEach((t) => {
                const els = resolveTargetElements(t);
                const hasReachable = !isSeen && els.some(isTargetReachableForUser);
                if (hasReachable && t.parent) {
                    parentPending.set(t.parent, true);
                    if (t.parent === 'drawer_advisors' || t.parent === 'drawer_debts' || t.parent === 'drawer_config') {
                        parentPending.set('drawer', true);
                    }
                }
                els.forEach((el) => {
                    if (isSeen) {
                        clearNodeDecor(el, item.id, false);
                    } else {
                        applyDecor(el, item.id, t.style, t.beforeSel, Boolean(t.glow), Boolean(t.rowGlow), false);
                    }
                });
            });
        });

        Object.keys(PARENTS).forEach((pKey) => {
            const pCfg = PARENTS[pKey];
            const els = safeQueryAll(pCfg.selector);
            const hasPending = Boolean(parentPending.get(pKey));
            els.forEach((el) => {
                clearForeignParentDots(el, pKey);
                if (hasPending) {
                    applyDecor(el, pKey, pCfg.style, pCfg.beforeSel, false, false, true);
                } else {
                    clearNodeDecor(el, pKey, true);
                }
            });
        });
    };

    const markSeen = (itemId) => {
        const key = String(itemId || '');
        if (!key || seenSet.has(key)) return false;
        seenSet.add(key);
        writeSeen(seenSet);
        syncAll();
        return true;
    };

    const resetAll = () => {
        seenSet = new Set();
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (_) {}
        syncAll();
        return true;
    };

    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
        document.addEventListener('click', (ev) => {
            const target = ev && ev.target;
            if (!target || typeof target.closest !== 'function') return;

            let touchedItem = false;
            ITEMS.forEach((item) => {
                if (seenSet.has(item.id)) return;
                const hit = item.targets.some((t) => {
                    if (t.rowForId && typeof document !== 'undefined') {
                    const srcEl = document.getElementById(t.rowForId);
                    const rowEl = srcEl && typeof srcEl.closest === 'function' ? srcEl.closest('.pe-flat-row') : null;
                    if (rowEl && (rowEl === target || (typeof rowEl.contains === 'function' && rowEl.contains(target)))) return true;
                    if (srcEl && target === srcEl) return true;
                }
                if (t.selector) {
                    try { if (target.closest(t.selector)) return true; } catch (_) {}
                }
                    if (t.container && t.textRe) {
                        const btn = target.closest('button, a');
                        if (btn && btn.closest(t.container) && t.textRe.test(String(btn.textContent || ''))) {
                            return true;
                        }
                    }
                    return false;
                });
                if (hit) {
                    seenSet.add(item.id);
                    touchedItem = true;
                }
            });
            if (touchedItem) {
                writeSeen(seenSet);
                syncAll();
            }

            if (target.closest('#open-drawer-btn, #profile-trigger-btn, #drawer-health, #drawer-expenses, #drawer-receivables, #drawer-cards, #drawer-debts, #drawer-tax, #menu-tax-params-btn, #drawer-dian-radar, #menu-dian-radar-btn, #nav-movements, #drawer-advisors-group, #fab-btn, #menu-notifications-btn, #menu-quick-capture-btn, #menu-android-widgets-btn, #cards-modal, #accounts-modal, #profile-header-back-btn, .sim-back-btn, .sim-close-x, #btn-notif-center-settings, #shortcut-to-tax-params-btn, #shortcut-dian-to-tax-params-btn, #menu-salary-btn, #drawer-salary, #profile-salary-view, #profile-has-non-salary')) {
                syncAll();
                setTimeout(syncAll, 70);
                setTimeout(syncAll, 260);
            }
        }, true);

        document.addEventListener('change', (ev) => {
            const el = ev && ev.target;
            if (!el) return;
            if (el.id === 'transfer-payment-mode' && el.value === 'full_payoff') {
                markSeen('full_payoff_mode');
                return;
            }
            if (el.id === 'profile-biweekly-ley1393-mode') {
                markSeen('salary_ley1393_mode_232c');
                return;
            }
            if (el.id === 'profile-pay-frequency' || el.id === 'profile-has-non-salary') {
                setTimeout(syncAll, 60);
            }
            if (!el.id) return;
            ITEMS.forEach((item) => {
                if (seenSet.has(item.id)) return;
                if (item.targets.some((t) => t.rowForId && t.rowForId === el.id)) {
                    markSeen(item.id);
                }
            });
        }, true);

        document.addEventListener('submit', (ev) => {
            const form = ev && ev.target;
            if (form && form.id === 'notifications-config-form') {
                let any = false;
                ['notifications_v2_232b', 'notif_daily_smart_232b', 'notif_overdue_232b', 'notif_cc_cutoff_232b', 'notif_lock_privacy_232b'].forEach((id) => {
                    if (!seenSet.has(id)) {
                        seenSet.add(id);
                        any = true;
                    }
                });
                if (any) {
                    writeSeen(seenSet);
                    syncAll();
                }
            }
        }, true);

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                syncAll();
                setTimeout(syncAll, 350);
                setTimeout(syncAll, 1100);
            }, { once: true });
        } else {
            syncAll();
            setTimeout(syncAll, 350);
            setTimeout(syncAll, 1100);
        }
    }

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('lumen:vault-unlocked', () => {
            seenSet = readSeen();
            setTimeout(syncAll, 120);
            setTimeout(syncAll, 450);
        });
        window.addEventListener('lumen:mode-changed', () => setTimeout(syncAll, 90));
        window.addEventListener('load', () => setTimeout(syncAll, 300), { once: true });
    }

    let _wnObsTimer = null;
    const isDecorNode = (n) => Boolean(
        n && n.nodeType === 1 && (
            (typeof n.hasAttribute === 'function' && (n.hasAttribute('data-lumen-new-badge') || n.hasAttribute('data-lumen-new-parent')))
            || n.classList?.contains('lumen-new-dot')
            || n.classList?.contains('lumen-new-pill')
        )
    );

    const isRelevantContainer = (el) => {
        if (!el || el.nodeType !== 1) return false;
        if (el.tagName === 'DETAILS') return true;
        const id = String(el.id || '');
        if (id === 'side-drawer' || id === 'account-detail-view' || /^drawer-/.test(id)) return true;
        const cl = el.classList;
        return Boolean(cl && (cl.contains('modal') || cl.contains('profile-body') || cl.contains('tx-opt-drawer')));
    };

    const scheduleObservedSync = () => {
        if (_wnObsTimer) clearTimeout(_wnObsTimer);
        _wnObsTimer = setTimeout(() => {
            _wnObsTimer = null;
            syncAll();
        }, 85);
    };

    const bootWhatsNewDomObserver = () => {
        if (typeof MutationObserver === 'undefined' || typeof document === 'undefined' || !document.body) return;
        const obs = new MutationObserver((muts) => {
            for (let i = 0; i < muts.length; i++) {
                const m = muts[i];
                if (m.type === 'attributes') {
                    if (isRelevantContainer(m.target)) {
                        scheduleObservedSync();
                        return;
                    }
                } else if (m.type === 'childList') {
                    const added = m.addedNodes;
                    if (added && added.length > 0) {
                        for (let j = 0; j < added.length; j++) {
                            const nd = added[j];
                            if (nd && nd.nodeType === 1 && !isDecorNode(nd)) {
                                scheduleObservedSync();
                                return;
                            }
                        }
                    }
                }
            }
        });
        obs.observe(document.body, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['class', 'open']
        });
    };

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', bootWhatsNewDomObserver, { once: true });
        } else {
            bootWhatsNewDomObserver();
        }
    }

    if (typeof globalThis !== 'undefined') {
        globalThis.LumenWhatsNew = Object.freeze({
            storageKey: STORAGE_KEY,
            getSeen: () => Array.from(seenSet),
            markSeen,
            sync: syncAll,
            resetAll,
            listIds: () => ITEMS.map((i) => i.id)
        });
    }
})();