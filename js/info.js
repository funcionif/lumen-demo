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
                osName: 'Web / PWA',
                deviceName: 'dispositivo o navegador',
                storeName: 'la tienda oficial correspondiente o instalación PWA',
                billingName: 'la plataforma de distribución oficial aplicable',
                storeTermsLabel: 'términos aplicables de la plataforma de distribución correspondiente',
                storePrivacyLabel: 'políticas de privacidad del navegador o plataforma utilizada',
                biometricLabel: 'autenticación biométrica local (WebAuthn / Passkeys) gestionada de forma aislada por tu sistema operativo',
                packageExt: 'paquetes o copias no autorizadas de la aplicación',
                uninstallPath: 'borrando los datos del sitio en los ajustes de tu navegador o desinstalando la aplicación PWA'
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
                        ${typeof renderIcon === 'function' ? renderIcon('lock', 16) : ''} 1. Arquitectura, Privacidad y Seguridad
                    </h4>
                    <p style="margin-bottom:8px;"><b>100% Local-First y Offline:</b> Todos tus datos financieros, configuraciones y saldos se guardan localmente en tu dispositivo (<code>localStorage</code> e <code>IndexedDB</code>). No existen servidores externos, telemetría ni rastreadores de terceros; la tipografía es local y el cortafuegos solo permite consultar TRM pública cuando tú lo solicitas.</p>
                    <p style="margin-bottom:8px;"><b>Modo Privacidad Global:</b> Toca el ícono del ojo en la barra superior para enmascarar al instante todos tus saldos, cuentas, tarjetas y gráficos con asteriscos (<code>****</code>) en espacios públicos.</p>
                    <p style="margin-bottom:8px;"><b>Bóveda Cifrada Real (AES-256-GCM + PBKDF2):</b> En <i>Mi Perfil › Seguridad y PIN</i> puedes activar un PIN numérico (4–6 dígitos), una <b>Clave Maestra alfanumérica</b> (8–64 caracteres) y <b>Biometría</b>. Al activarlo, tus cuentas, movimientos, nómina, parámetros UVT, CDTs y cierres anuales se cifran en disco con 210.000 iteraciones, la pantalla se cubre al minimizar y se bloquea automáticamente a los 30 segundos.</p>
                    <p style="margin-bottom:14px;"><b>Respaldos y Reportes Cifrados:</b> Exporta e importa copias de seguridad protegidas con contraseña en formato <code>.lumen</code> (retrocompatibles con <code>.json</code> anteriores) y reportes tributarios cifrados en formato <code>.lumen-csv</code>.</p>

                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('trending-up', 16) : ''} 2. Registro Inteligente y Captura Diaria
                    </h4>
                    <p style="margin-bottom:8px;"><b>Categorización Predictiva y Plantillas en 1 Toque:</b> Al escribir el comercio en <b>+</b>, Lumen infiere la categoría y sugiere tu cuenta más frecuente. Además, puedes guardar <b>Plantillas</b> de movimientos repetitivos para registrarlos en un toque y confirmar múltiples <b>Pendientes por lote</b>.</p>
                    <p style="margin-bottom:8px;"><b>Extractor Offline de SMS y Detector de Duplicados:</b> Pega notificaciones bancarias (Bancolombia, Nequi, Nu, Davivienda, Falabella, etc.) para extraer localmente monto, comercio y fecha. El formulario también avisa si ya existe un movimiento igual en cuenta y monto ese mismo día.</p>
                    <p style="margin-bottom:8px;"><b>Calculadora, Gasto Compartido y Split (Padre + Hijos):</b> Opera montos con la calculadora integrada, divide compras entre varias categorías o medios de pago (<b>Split</b>) y combínalo con <b>Gasto Compartido</b> para imputar solo tu parte al presupuesto y crear automáticamente la cuenta por cobrar (<code>CxC_</code>) con borrado y restauración en cascada desde la Papelera.</p>
                    <p style="margin-bottom:8px;"><b>Modo Reembolso / Devolución / Cashback:</b> En <i>Nuevo Ingreso</i>, activa este interruptor para compensar el gasto neto de su categoría original sin inflar tus ingresos del mes ni distorsionar el tope de 1.400 UVT de la DIAN.</p>
                    <p style="margin-bottom:8px;"><b>Ahorro de Vueltos y Redondeo Digital:</b> Redondea compras en efectivo o desde cuentas líquidas al siguiente múltiplo ($ 1.000, $ 5.000 o $ 10.000) y traslada el sobrante automáticamente a tu alcancía o bolsillo elegido.</p>
                    <p style="margin-bottom:14px;"><b>Recurrentes ↔ Presupuesto ↔ OmniModal:</b> Gestiona cobros fijos (mensuales, trimestrales o anuales, en COP, USD o EUR) vinculados en doble vía con subcategorías de Presupuesto (provisionando mes a mes o solo el mes del cobro). Incluye pre-llenado en 1 toque en <b>+</b>, actualización opcional de tarifa, aislamiento frente a Modo Viaje y reversión automática desde Papelera.</p>

                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('card', 16) : ''} 3. Tarjetas, Préstamos y Estrategia de Deudas
                    </h4>
                    <p style="margin-bottom:8px;"><b>Conciliación Inteligente (Tap-to-Clear):</b> Activa el botón de verificación (✓) en el historial para marcar los movimientos ya validados contra el extracto real de tu banco.</p>
                    <p style="margin-bottom:8px;"><b>Tarjetas de Crédito, Manejo y Seguros:</b> Controla fecha de corte, día de pago, tasas (% M.V. o % E.A.), cuota de manejo condicional o exonerada por metas de gasto/ingresos y seguro de vida deudores, sin duplicar cargos ya asentados en el ciclo.</p>
                    <p style="margin-bottom:8px;"><b>Múltiples Modalidades y Simulador de Abono Extra:</b> Administra préstamos fijos, cupos rotativos / BNPL (como Addi o Sistecrédito, incluyendo fianza) y créditos educativos. Desde el detalle de cada tarjeta o cupo simula si te conviene más <b>Reducir plazo o Reducir cuota</b> antes de abonar a capital.</p>
                    <p style="margin-bottom:14px;"><b>Planificador Avalancha / Bola de Nieve y Compra de Cartera:</b> Proyecta cascadas de pagos extra (incluso con primas legales) o entra a <i>Asesores Inteligentes › Compra de Cartera</i> para seleccionar tus deudas reales y validar si una oferta bancaria te ahorra intereses y cuota.</p>

                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('piggy', 16) : ''} 4. Presupuesto Vivo, Metas, CDT y Activos Fijos
                    </h4>
                    <p style="margin-bottom:8px;"><b>Presupuesto con Rollover y Rebalanceo en 1 Toque:</b> Define si el saldo no gastado de cada categoría inicia limpio, arrastra superávit (+) o arrastra superávit/déficit (+/-). Si una categoría se excede, usa <b>Cubrir sobregiro</b> para mover cupo libre desde otra categoría solo en ese mes sin subir tu presupuesto global.</p>
                    <p style="margin-bottom:8px;"><b>Bolsillos Inteligentes y Renta Fija (CDT / CDAT):</b> Calcula cuotas automáticas por meta o fecha (con opción de descuento por libranza desde nómina) y controla tus CDTs o CDATs en % E.A. con retención del 4%, avance diario y alertas de vencimiento.</p>
                    <p style="margin-bottom:8px;"><b>Hoja de Balance Histórica y Margen Diario:</b> Toca la píldora de fecha en la <i>Hoja de Balance</i> para reconstruir tu Patrimonio Neto y saldos a cualquier fecha exacta pasada. Debajo de <i>Libre Seguro Hoy</i> verás tu <b>margen diario disponible hasta la próxima nómina</b> y el bloque de compromisos próximos a 7 días.</p>
                    <p style="margin-bottom:14px;"><b>Activos Fijos, ROI y Agenda Anual:</b> Registra bienes (inmuebles, vehículos, tecnología), calcula su retorno real incluyendo mantenimientos y agenda obligaciones anuales (<b>SOAT, Tecnomecánica, Predial, Impuesto Vehicular, Seguro Todo Riesgo</b>) con pronto pago, vinculación a un bolsillo existente, sincronización con Recurrentes y pago directo desde el OmniModal.</p>

                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('briefcase', 16) : ''} 5. Nómina, 4x1000 y Tributación (Colombia)
                    </h4>
                    <p style="margin-bottom:8px;"><b>Liquidación Laboral, Anticipos y Pagos No Salariales:</b> Depura salud, pensión y FSP, registra anticipos de nómina y agrega conceptos no salariales con validación automática del tope del 40% (Ley 1393) y cálculo en tiempo real de prima, cesantías, intereses y vacaciones.</p>
                    <p style="margin-bottom:8px;"><b>Retefuente Art. 383 E.T. y Comparador Interanual:</b> Calcula Procedimiento 1 (topes anuales 790 / 1.340 UVT) o Procedimiento 2 (Porcentaje Fijo) y compara el impacto de cambios de UVT y SMMLV entre años (ej. 2026 vs. 2027).</p>
                    <p style="margin-bottom:8px;"><b>Control de 4x1000 (GMF):</b> Configura tu cuenta exenta (350 UVT/mes) y billeteras bajo monto (65 UVT/mes), con cálculo automático del 0,4% y alerta preventiva al alcanzar el 80% de tu tope mensual.</p>
                    <p style="margin-bottom:14px;"><b>Radar DIAN y Paquete para el Contador (.lumen-csv):</b> Monitorea topes de patrimonio (4.500 UVT), ingresos, tarjetas, compras y consignaciones (1.400 UVT) y exporta un paquete cifrado (desbloqueable a Excel desde Lumen) con tu resumen anual, GMF y saldos a 31 de diciembre. <i>Nota: Datos informativos basados en tus registros; no reemplazan certificados ni la exógena oficial de la DIAN.</i></p>

                    <h4 style="color:var(--accent); font-size:0.8125rem; margin:0 0 8px 0; border-bottom:1px solid var(--border-color); padding-bottom:4px; display:flex; align-items:center; gap:6px;">
                        ${typeof renderIcon === 'function' ? renderIcon('heart-pulse', 16) : ''} 6. Lumi, Análisis Integral y Memoria Histórica
                    </h4>
                    <p style="margin-bottom:8px;"><b>Lumi, tu Copiloto Contextual 100% Offline:</b> Adapta sus preguntas rápidas según la vista que tengas abierta para responder sobre tu <i>Libre Seguro Hoy</i>, carga fija, anticipos, qué tarjeta usar, gastos hormiga, abonos a capital o guías de uso sin salir de tu dispositivo.</p>
                    <p style="margin-bottom:8px;"><b>Semáforo de Salud Financiera y Gráficos SVG:</b> Puntaje de 0 a 100 en 4 pilares (flujo neto, liquidez, deuda y solvencia) junto a gráficos vectoriales nativos ligeros sin librerías externas pesadas.</p>
                    <p style="margin-bottom:0;"><b>Cierre de Año y Buscador en IndexedDB:</b> Consolida años anteriores para mantener ligero <code>localStorage</code> mientras mueves el detalle histórico (cifrado si tienes bóveda activa) a <code>IndexedDB</code>, con un <b>buscador en solo lectura</b> para consultar cualquier movimiento archivado sin descomprimirlo.</p>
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

                    <p style="margin-bottom:10px;">Por favor, lee detenidamente estos Términos y Condiciones antes de descargar, instalar o utilizar <b>Lumen</b>. Al adquirir, instalar o usar la aplicación en dispositivos Android (Google Play Store), dispositivos iOS (Apple App Store) o mediante aplicación web progresiva (PWA) (sesión activa en <b>${_legalCtx.osName}</b>), aceptas quedar vinculado por las disposiciones aquí establecidas.</p>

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
                        <b>Última actualización:</b> 2 de diciembre de 2026 • <b>Versión aplicable:</b> v${APP_VERSION}<br>
                        <b>Responsable del tratamiento:</b> Función IF<br>
                        <b>Ubicación:</b> República de Colombia • <b>Contacto oficial:</b> <a href="mailto:soporte@funcionif.co" style="color:var(--accent); font-weight:700;">soporte@funcionif.co</a>
                    </p>

                    <p style="margin-bottom:10px;">En <b>Lumen</b> respetamos tu privacidad financiera. Esta Política de Privacidad explica de manera transparente qué información se procesa al utilizar nuestra aplicación en Android, iOS (iPhone/iPad) o en su versión Web/PWA, cómo se protege y cuáles son tus derechos conforme a las políticas de Google Play, Apple App Store y la normativa aplicable en Colombia (incluyendo la Ley 1581 de 2012).</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">1. Arquitectura 100% Local-First (Sin servidores propios)</h4>
                    <p style="margin-bottom:6px;">Lumen funciona bajo un modelo de almacenamiento estrictamente local en tu dispositivo (<i>offline-first</i>). Toda la información que registras (incluyendo cuentas, saldos, ingresos, gastos, reembolsos, presupuestos, tarjetas, deudas, bolsillos, CDTs/CDATs, activos fijos, agenda anual, nómina y parámetros tributarios) <b>se guarda exclusivamente en la memoria local de tu dispositivo</b> (<code>localStorage</code> e <code>IndexedDB</code>), mientras que los borradores temporales de formularios sin guardar residen únicamente en memoria RAM volátil.</p>
                    <p style="margin-bottom:8px;"><b>Función IF</b> no posee bases de datos externas ni servidores propios que reciban, lean, analicen, compartan o comercialicen tus datos financieros. Tanto el copiloto <b>Lumi</b> como el extractor de texto de alertas bancarias (SMS pegados manualmente por el usuario) operan 100% de forma local en tu dispositivo; Lumen no solicita permiso de lectura de SMS en segundo plano ni envía tus consultas a servicios de inteligencia artificial en la nube.</p>

                    <h4 style="color:var(--accent); font-size:0.7812rem; margin:12px 0 6px 0;">2. Desglose de datos, cifrado, widgets y permisos del sistema</h4>
                    <ul style="margin:0 0 8px 18px; padding:0;">
                        <li style="margin-bottom:4px;"><b>Bóveda cifrada en disco (AES-256-GCM):</b> Cuando activas un PIN numérico o una Clave Maestra alfanumérica en contextos seguros (app nativa, PWA o HTTPS), Lumen cifra localmente tus registros financieros y el archivo histórico de <code>IndexedDB</code> usando cifrado autenticado <b>AES-256-GCM</b> con derivación <b>PBKDF2-SHA256 (210.000 iteraciones)</b>, protege la ventana frente a capturas en Android (<code>FLAG_SECURE</code>), cubre la pantalla al pasar a segundo plano y bloquea automáticamente la sesión tras 30 segundos de inactividad.</li>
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
                        <li style="margin-bottom:0;">La desinstalación de la aplicación en tu dispositivo Android o iOS, o el borrado de datos del sitio en los ajustes de tu navegador si utilizas la versión Web/PWA.</li>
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
                    <summary><span><svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg> Versión 2.3.1 • Modos de Uso, Mi Perfil y Convenios Bancarios (Actual)</span><span>▾</span></summary>
                    <ul>
                        <li><b>Nuevo • Modos de Uso (Esencial, Intermedio y Experto):</b> Adapta cuántas herramientas ves en el tablero, menú lateral, formularios y analítica sin borrar datos ni alterar saldos, con comparativa de los 16 módulos.</li>
                        <li><b>Nuevo • Mi Perfil y Onboarding Adaptativo:</b> Apartado <i>Mi Perfil</i> separado de <i>Personalización Visual</i>, selector de nivel en bienvenida y asistente inicial de 3 pasos en Modo Esencial.</li>
                        <li><b>Mejora • Exoneración de Cuota de Manejo por Convenio:</b> Configura convenios fijos o por ingresos mínimos recibidos durante el ciclo de corte en tarjetas de crédito y cuentas bancarias.</li>
                        <li><b>Mejora • Copiloto Lumi Contextual:</b> Sugerencias rápidas adaptadas a tu modo activo y puente de 1 toque para consultas de niveles superiores.</li>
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
                        <li><b>Técnico • Sincronización PWA y Portapapeles:</b> Actualización del Service Worker a una estrategia <i>Network-First</i> para recibir mejoras al instante, sumado a un respaldo nativo para la copia segura del código de recuperación.</li>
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
                        <li><b>Cupos Rotativos Consolidados:</b> Registra múltiples compras por comercio dentro de un mismo cupo (Addi, Sistecrédito).</li>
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
                        <li>Soporte para Cupos Rotativos / BNPL (Addi, Sistecrédito) con simulador de impacto en salud.</li>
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
        } else if (sectionKey === 'faq' || sectionKey === 'help') {
            const activeMode = typeof window.getLumenMode === 'function' ? window.getLumenMode() : 'expert';
            const rank = activeMode === 'essential' ? 1 : (activeMode === 'intermediate' ? 2 : 3);
            if (rank < 3) {
                const evalReqRank = (raw) => {
                    const txt = String(raw || '').toLowerCase();
                    if (/(cdt|cdat|4x1000|gmf|n[oó]mina|cierre\s+anual|cierre\s+de\s+a[ñn]o|dian|paquete\s+contador|activos\s+fijos|por\s+cobrar)/.test(txt)) return 3;
                    if (/(recurrentes|suscripciones|modo\s+viaje|calendario\s+financiero|rebalanceo)/.test(txt)) return 2;
                    return 1;
                };

                uModal.querySelectorAll('details, .help-card, li').forEach((el) => {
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