#!/usr/bin/env python3
"""
E2E de accesibilidad con teclado del formulario público (/solicitud).

Completa el formulario de principio a fin usando ÚNICAMENTE el teclado (no hay ningún clic de mouse) en
Chromium real, con la API simulada. Verifica flechas, Enter, Tab, Shift+Tab, Escape, validaciones, foco
visible, orden lógico de tabulación y el envío correcto de la solicitud.

Requisitos : pip install playwright && playwright install chromium
Uso        : cd frontend && npm run build && npx vite preview --port 4173 &
             python3 tests/e2e/formulario_teclado.e2e.py [http://localhost:4173]
"""
import json, sys, tempfile, os
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:4173'
fallos, ok = [], 0

def check(cond, msg):
    global ok
    if cond: ok += 1; print('  ✓', msg)
    else: fallos.append(msg); print('  ✗ FALLO:', msg)

def activo(pg):
    return pg.evaluate("""() => { const a = document.activeElement; if (!a) return {};
      return { id: a.id, tag: a.tagName, role: a.getAttribute('role'), text: (a.innerText||'').trim().slice(0,60),
               expanded: a.getAttribute('aria-expanded'), checked: a.getAttribute('aria-checked'),
               invalid: a.getAttribute('aria-invalid'), type: a.type || '' } }""")

def tab_hasta(pg, selector, max_pasos=80, shift=False):
    """Recorre con Tab o Shift+Tab (según esté el destino detrás o delante del foco) hasta enfocar `selector`."""
    coincide = lambda: pg.evaluate("(s) => document.activeElement && document.activeElement.matches(s)", selector)
    antes = pg.evaluate("""(s) => { const t = document.querySelector(s), a = document.activeElement;
        return !!(t && a && (a.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_PRECEDING)); }""", selector)
    for _ in range(max_pasos):
        if coincide(): return True
        pg.keyboard.press('Shift+Tab' if (shift or antes) else 'Tab')
    return coincide()

def valor_trigger(pg, id_):
    return pg.evaluate("(i) => { const e = document.getElementById(i); return e ? (e.tagName==='SELECT' ? e.options[e.selectedIndex].text : e.innerText.trim()) : null }", id_)

def elegir_con_teclado(pg, id_, flechas, nativo):
    """Con el campo enfocado: ↓ abre (o cambia, si es el <select> nativo del móvil) y Enter confirma."""
    assert tab_hasta(pg, '#' + id_), f'{id_} no es alcanzable con Tab'
    if nativo:
        for _ in range(flechas): pg.keyboard.press('ArrowDown')
        return
    pg.keyboard.press('ArrowDown')                      # abre
    check(pg.locator('#' + id_).get_attribute('aria-expanded') == 'true', f'{id_}: ↓ abre la lista')
    for _ in range(flechas): pg.keyboard.press('ArrowDown')
    pg.keyboard.press('Enter')
    check(pg.locator('#' + id_).get_attribute('aria-expanded') == 'false', f'{id_}: Enter cierra la lista')
    check(activo(pg).get('id') == id_, f'{id_}: el foco vuelve al campo tras elegir')

def escribir(pg, id_, texto):
    assert tab_hasta(pg, '#' + id_), f'#{id_} no es alcanzable con Tab'
    pg.keyboard.type(texto)

def api(pg, envios, falla_primero):
    estado = {'posts': 0}
    def h(route):
        u = route.request.url
        j = lambda body, status=200: route.fulfill(status=status, content_type='application/json', body=json.dumps(body))
        if '/public/solicitud' in u:
            estado['posts'] += 1
            envios.append({'headers': route.request.headers, 'body': route.request.post_data_buffer})
            if falla_primero and estado['posts'] == 1: return j({'error': 'Servicio no disponible, intenta de nuevo'}, 503)
            return j({'ok': True}, 201)
        if '/public/ciudades' in u:
            if 'con_sedes' in u: return j([{'id': 1, 'nombre': 'Palmira'}, {'id': 2, 'nombre': 'Cali'}])
            return j([{'id': 10, 'nombre': 'Palmira', 'departamento': 'Valle'}, {'id': 11, 'nombre': 'Cali', 'departamento': 'Valle'}])
        if '/public/sedes' in u: return j([{'id': 5, 'nombre': 'Sede Industrial'}, {'id': 6, 'nombre': 'Sede Norte'}])
        if '/public/cursos' in u: return j([{'id': 1, 'nombre': 'Alturas', 'intensidad_horaria': 8, 'descripcion': 'Curso de alturas'},
                                           {'id': 2, 'nombre': 'Primeros auxilios', 'intensidad_horaria': 4}])
        return j([])
    pg.route('**/api/**', h)

def llenar_aspirante(pg, i, nativo, nombre, pdf):
    p = f'fp-asp-{i}-'
    escribir(pg, p + 'numero_documento', f'10234567{i}')
    escribir(pg, p + 'nombre1', nombre)
    escribir(pg, p + 'apellido1', 'Perez')
    elegir_con_teclado(pg, p + 'laboral-nivel_academico', 3, False)       # → Técnico
    assert tab_hasta(pg, f'#{p}fecha_nacimiento')
    pg.keyboard.type('03151995')                                           # mm/dd/aaaa (Chromium en-US)
    check(pg.locator(f'#{p}fecha_nacimiento').input_value() == '1995-03-15', f'aspirante {i+1}: fecha escrita con el teclado')
    escribir(pg, p + 'telefono', '3001234567')
    escribir(pg, p + 'email', f'asp{i}@correo.com')
    escribir(pg, p + 'contacto-nombre', 'Maria Lopez')
    escribir(pg, p + 'contacto-telefono', '3109876543')
    assert tab_hasta(pg, f'#{p}pdf')
    check(activo(pg)['id'] == f'{p}pdf', f'aspirante {i+1}: Tab llega al botón «Subir PDF»')
    pg.keyboard.press('Enter')                                             # el botón abre el selector de archivos (se atiende en `filechooser`)
    pg.wait_for_function("(i) => document.querySelector('#fp-asp-body-'+i+' .fp-pdf-sub')?.innerText.includes('.pdf')", arg=i)
    check(True, f'aspirante {i+1}: PDF adjuntado desde el botón activado con Enter')

def escenario(pw, nombre, viewport, movil, falla_primero):
    print(f'\n══ {nombre} ══')
    br = pw.chromium.launch()
    ctx = br.new_context(viewport=viewport, has_touch=False, is_mobile=False, locale='en-US')
    pg = ctx.new_page(); envios = []
    api(pg, envios, falla_primero)
    pdf = os.path.join(tempfile.gettempdir(), 'cedula.pdf')
    open(pdf, 'wb').write(b'%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF')
    # Diálogo nativo de archivos: se registra desde el inicio para no depender de una carrera con la interceptación.
    pg.on('filechooser', lambda fc: fc.set_files(pdf))
    pg.goto(BASE + '/solicitud'); pg.wait_for_selector('#fp-titulo')
    pg.wait_for_function("document.querySelectorAll('#fp-sede-ciudad').length")

    # ── Tab inicial: enlace de salto, luego barra superior ──
    pg.keyboard.press('Tab')
    a = activo(pg); check(a['text'] == 'Saltar al contenido', 'Tab inicial: primer foco = «Saltar al contenido»')
    check(pg.evaluate("() => { const r = document.activeElement.getBoundingClientRect(); return r.top >= 0 && r.height > 0 }"), 'el enlace de salto es visible al enfocarlo')
    pg.keyboard.press('Enter')
    check(activo(pg)['id'] == 'fp-main', 'Enter en el enlace de salto lleva al contenido principal')
    pg.keyboard.press('Shift+Tab'); pg.keyboard.press('Shift+Tab')       # de vuelta atrás: Shift+Tab funciona
    pg.keyboard.press('Tab')
    # tooltip del certificado: visible con foco, Escape lo descarta
    pg.locator('.fp-cert-btn').focus()
    check(pg.locator('.fp-cert-tooltip').is_visible(), 'el aviso del certificado se muestra al enfocar con el teclado')
    pg.keyboard.press('Escape')
    check(not pg.locator('.fp-cert-tooltip').is_visible(), 'Escape descarta el aviso del certificado')

    # ── Fase ciudad ──
    ciudad_nativa = movil
    assert tab_hasta(pg, '#fp-sede-ciudad')
    check(pg.locator('.fp-btn-primary').is_disabled(), 'Continuar está deshabilitado sin ciudad')
    if not ciudad_nativa:
        pg.keyboard.press('Enter'); check(pg.locator('#fp-sede-ciudad').get_attribute('aria-expanded') == 'true', 'Enter abre la lista de ciudades')
        pg.keyboard.press('ArrowDown'); pg.keyboard.press('Escape')
        check(pg.locator('#fp-sede-ciudad').get_attribute('aria-expanded') == 'false', 'Escape cierra la lista')
        check(activo(pg)['id'] == 'fp-sede-ciudad', 'Escape devuelve el foco al campo')
        check(valor_trigger(pg, 'fp-sede-ciudad').startswith('Seleccione'), 'Escape NO cambia el valor')
        pg.keyboard.press('ArrowDown')                                      # abre
        pg.keyboard.press('ArrowDown'); pg.keyboard.press('ArrowDown'); pg.keyboard.press('ArrowUp'); pg.keyboard.press('ArrowDown')
        pg.keyboard.press('Enter')
        check(valor_trigger(pg, 'fp-sede-ciudad') == 'Cali', '↑/↓ recorren y Enter selecciona (Cali)')
    else:
        pg.keyboard.press('ArrowDown'); pg.keyboard.press('ArrowDown')
        check(valor_trigger(pg, 'fp-sede-ciudad') == 'Cali', 'móvil: ↓ cambia el <select> nativo')
    check(not pg.locator('.fp-btn-primary').is_disabled(), 'Continuar se habilita al elegir ciudad')
    pg.keyboard.press('Tab'); check(activo(pg)['text'] == 'Continuar', 'Tab: del campo al botón Continuar')
    pg.keyboard.press('Shift+Tab'); check(activo(pg)['id'] == 'fp-sede-ciudad', 'Shift+Tab: vuelve al campo')
    pg.keyboard.press('Tab'); pg.keyboard.press('Enter')
    pg.wait_for_selector('#fp-sede-sede')
    check(activo(pg)['id'] == 'fp-titulo', 'al cambiar de pantalla el foco pasa al título (no se pierde)')

    # ── Fase sede ──
    if not movil:
        elegir_con_teclado(pg, 'fp-sede-sede', 1, False)
        check(valor_trigger(pg, 'fp-sede-sede') == 'Sede Industrial', 'sede elegida con ↓ + Enter')
    else:
        assert tab_hasta(pg, '#fp-sede-sede'); pg.keyboard.press('ArrowDown')
        check(valor_trigger(pg, 'fp-sede-sede') == 'Sede Industrial', 'móvil: sede elegida con ↓')
    pg.keyboard.press('Tab'); pg.keyboard.press('Enter')
    pg.wait_for_selector('[role=radiogroup]')
    check(activo(pg)['id'] == 'fp-titulo', 'foco en el título del paso 1')

    # ── Paso 1: perfil (radiogroup, flechas ← → ↑ ↓) ──
    pg.keyboard.press('Tab')
    a = activo(pg); check(a['role'] == 'radio' and a['checked'] == 'true', 'Tab entra al grupo en la opción elegida (Empresa)')
    pg.keyboard.press('ArrowDown'); check('Grupo SENA' in activo(pg)['text'] and activo(pg)['checked'] == 'true', '↓ mueve y selecciona (Grupo SENA)')
    pg.keyboard.press('ArrowRight'); check('independiente' in activo(pg)['text'].lower(), '→ avanza (Persona independiente)')
    pg.keyboard.press('ArrowRight'); check('Empresa' in activo(pg)['text'], '→ da la vuelta al inicio')
    pg.keyboard.press('ArrowLeft'); check('independiente' in activo(pg)['text'].lower(), '← retrocede con vuelta al final')
    pg.keyboard.press('ArrowUp'); pg.keyboard.press('ArrowUp'); check('Empresa' in activo(pg)['text'], '↑ retrocede (Empresa)')
    pg.keyboard.press('Tab'); check(activo(pg)['text'] == 'Continuar', 'Tab sale del grupo directamente a Continuar')
    pg.keyboard.press('Shift+Tab'); check(activo(pg)['role'] == 'radio', 'Shift+Tab vuelve al grupo')
    pg.keyboard.press('Enter')
    pg.wait_for_selector('#fp-emp-nombre')
    check(activo(pg)['id'] == 'fp-titulo', 'Enter en la opción confirma y avanza al paso 2 (foco en el título)')

    # ── Paso 2: validaciones con Enter + llenar ──
    pg.keyboard.press('Tab'); pg.keyboard.press('Enter')                   # Enter en un campo vacío = «Continuar»
    pg.wait_for_selector('#fp-error')
    check(pg.locator('#fp-error').get_attribute('role') == 'alert', 'el error se anuncia como alerta')
    pg.wait_for_function("document.activeElement && document.activeElement.id === 'fp-emp-nombre'")
    check(activo(pg)['invalid'] == 'true', 'validación: el foco va al primer campo con error (aria-invalid)')
    escribir(pg, 'fp-emp-nombre', 'Maizer SAS')
    escribir(pg, 'fp-emp-nombre_contacto', 'Laura Gomez')
    escribir(pg, 'fp-emp-nit', '9001234567')
    escribir(pg, 'fp-emp-cupos', '2')
    escribir(pg, 'fp-emp-email', 'laura@maizer.co')
    escribir(pg, 'fp-emp-telefono', '3001112233')
    pg.keyboard.press('Enter')                                              # Enter en un campo: valida y falla por ciudad
    pg.wait_for_function("document.activeElement && document.activeElement.id === 'fp-emp-ciudad_id'")
    check('ciudad' in pg.locator('#fp-error').inner_text().lower(), 'Enter valida: falta la ciudad y el foco va a ese campo')
    elegir_con_teclado(pg, 'fp-emp-ciudad_id', 2, False)
    check('Cali' in valor_trigger(pg, 'fp-emp-ciudad_id') or 'Palmira' in valor_trigger(pg, 'fp-emp-ciudad_id'), 'ciudad de la empresa elegida')
    tab_hasta(pg, '#fp-emp-ciudad_id', shift=False)
    pg.keyboard.press('Enter'); pg.keyboard.press('Escape')                 # Enter abre, Escape cierra sin perder foco
    check(activo(pg)['id'] == 'fp-emp-ciudad_id', 'Escape en un desplegable no pierde el foco')
    pg.keyboard.press('Tab'); pg.keyboard.press('Tab')                      # cargo → (curso)
    pg.keyboard.press('Enter') if activo(pg)['id'] != 'fp-curso' else None
    # curso: sin elegir → error enfocado en el curso
    pg.keyboard.press('Escape')
    pg.evaluate("document.getElementById('fp-emp-cargo_contacto').focus()")
    pg.keyboard.press('Enter')
    pg.wait_for_function("document.activeElement && document.activeElement.id === 'fp-curso'")
    check('curso' in pg.locator('#fp-error').inner_text().lower(), 'validación del curso: el foco va al desplegable de curso')
    pg.keyboard.press('ArrowDown'); pg.keyboard.press('ArrowDown'); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter')
    check('Primeros auxilios' in valor_trigger(pg, 'fp-curso'), 'curso elegido con ↓ + Enter')
    # Shift+Tab desde el curso retrocede a un campo anterior
    pg.keyboard.press('Shift+Tab'); check(activo(pg)['id'] == 'fp-emp-cargo_contacto', 'Shift+Tab retrocede al campo anterior')
    tab_hasta(pg, 'button.fp-btn-primary'); check(activo(pg)['text'] == 'Siguiente', 'Tab llega a «Siguiente»')
    pg.keyboard.press('Enter')
    pg.wait_for_selector('#fp-asp-toggle-0')
    check(activo(pg)['id'] == 'fp-titulo', 'paso 3: foco en el título')
    check(pg.locator('.fp-asp-card').count() == 2, 'cupos=2 → dos tarjetas de aspirante')

    # ── Paso 3 ──
    # acordeón: la cabecera es un botón alcanzable, con aria-expanded
    pg.keyboard.press('Tab')
    a = activo(pg); check(a['id'] == 'fp-asp-toggle-0' or a['tag'] == 'BUTTON', 'Tab alcanza una cabecera de aspirante (botón)')
    tab_hasta(pg, '#fp-asp-toggle-1')
    check(activo(pg)['expanded'] == 'false', 'aspirante 2 plegado (aria-expanded=false)')
    pg.keyboard.press('Enter'); check(activo(pg)['expanded'] == 'true', 'Enter despliega al aspirante 2')
    pg.keyboard.press(' ');     check(activo(pg)['expanded'] == 'false', 'Espacio lo pliega')
    # Enter en un campo del aspirante 1 (vacío): valida y enfoca el primer error
    pg.evaluate("document.getElementById('fp-asp-0-numero_documento').focus()")
    pg.keyboard.press('Enter')
    pg.wait_for_function("document.activeElement && document.activeElement.id === 'fp-asp-0-nombre1'")
    check(activo(pg)['invalid'] == 'true' and 'Aspirante 1' in pg.locator('#fp-error').inner_text(), 'validación aspirante 1: foco en el campo con error')
    llenar_aspirante(pg, 0, movil, 'Juan', pdf)
    # aspirante 2 plegado y vacío: el envío debe desplegarlo y enfocar su primer error
    pg.evaluate("document.getElementById('fp-asp-0-contacto-telefono').focus()")
    pg.keyboard.press('Enter')
    pg.wait_for_function("document.activeElement && document.activeElement.id === 'fp-asp-1-nombre1'")
    check(pg.locator('#fp-asp-toggle-1').get_attribute('aria-expanded') == 'true' and 'Aspirante 2' in pg.locator('#fp-error').inner_text(),
          'validación aspirante 2: se despliega la tarjeta y el foco llega a su campo')
    llenar_aspirante(pg, 1, movil, 'Ana', pdf)

    # orden lógico de Tab en todo el paso 3 (cada foco sigue al anterior en el documento)
    pg.evaluate("document.getElementById('fp-asp-toggle-0').focus()")
    previo = pg.evaluate("document.activeElement.compareDocumentPosition.bind(document.activeElement) && 0")
    desordenado = []
    for _ in range(140):
        pg.keyboard.press('Tab')
        r = pg.evaluate("""() => { const a = document.activeElement; const p = window.__prev;
            const ok = !p || p === a || (p.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING) || !document.contains(p);
            window.__prev = a; return {ok, id: a.id || a.className || a.tagName, fin: a.matches('button[type=submit].fp-btn-primary')}; }""")
        if not r['ok']: desordenado.append(r['id'])
        if r['fin']: break
    check(not desordenado, f'el orden de Tab sigue el orden visual del documento {desordenado[:3]}')
    check(activo(pg)['text'].startswith('Enviar solicitud'), 'Tab llega al botón «Enviar solicitud»')

    # foco visible
    anillo = pg.evaluate("""() => { const e = document.activeElement; const c = getComputedStyle(e);
        return { w: parseFloat(c.outlineWidth), s: c.outlineStyle, sombra: c.boxShadow }; }""")
    check((anillo['s'] != 'none' and anillo['w'] >= 2), f'foco visible en el botón de envío (outline {anillo["w"]}px)')
    pg.screenshot(path=f'/tmp/shots/foco_envio_{nombre}.png')

    pg.keyboard.press('Enter')
    if falla_primero:
        pg.wait_for_function("document.activeElement && document.activeElement.id === 'fp-error'")
        check('no disponible' in pg.locator('#fp-error').inner_text().lower(), 'error de servidor: se muestra y el foco va al mensaje')
        check(len(envios) == 1, 'primer intento llegó al servidor una sola vez')
        tab_hasta(pg, 'button[type=submit].fp-btn-primary'); pg.keyboard.press('Enter')
    pg.wait_for_selector('.fp-success-card')
    pg.wait_for_function("document.activeElement && document.activeElement.id === 'fp-titulo'")
    check('Solicitud enviada' in activo(pg)['text'], 'éxito: el foco va al mensaje «¡Solicitud enviada!»')
    cuerpo = envios[-1]['body'].decode('latin1')
    check('name="data"' in cuerpo and 'name="pdf_0"' in cuerpo and 'name="pdf_1"' in cuerpo, 'la solicitud se envió con los datos y los dos PDF')
    datos = json.loads(cuerpo.split('name="data"')[1].split('\r\n\r\n', 1)[1].split('\r\n--')[0])
    check(datos['sede_id'] == 5 and datos['ciudad_sede_id'] == 2 and datos['curso_id'] == '2' and len(datos['aspirantes']) == 2 and datos['empresa']['nit'] == '9001234567',
          'contenido enviado correcto (sede, ciudad, curso, 2 aspirantes, NIT)')
    pg.keyboard.press('Tab'); check(activo(pg)['text'] == 'Enviar otra solicitud', 'Tab llega a «Enviar otra solicitud»')
    pg.keyboard.press('Enter'); pg.wait_for_selector('#fp-sede-ciudad')
    check(activo(pg)['id'] == 'fp-titulo', 'reiniciar con Enter: el foco vuelve al título inicial')
    br.close()

with sync_playwright() as pw:
    escenario(pw, 'escritorio', {'width': 1280, 'height': 900}, False, False)
    escenario(pw, 'escritorio_error_servidor', {'width': 1280, 'height': 900}, False, True)
    escenario(pw, 'movil', {'width': 375, 'height': 780}, True, False)
print(f'\nResultado: {ok} verificaciones correctas, {len(fallos)} fallos')
for f in fallos: print('  ✗', f)
sys.exit(1 if fallos else 0)
