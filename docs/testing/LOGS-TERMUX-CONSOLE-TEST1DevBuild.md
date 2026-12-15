~/.../in_shift/dual-tracker $ git branch
* main

              ~/.../in_shift/dual-tracker $ ls
AGENT.md                        LICENSE           app            docs              gm.py        
   modules            plugins  tsconfig.json
AUDIT-VERIFICATION-TEMPLATE.md  PROJECT_STATE.md  app.config.ts  eas.json          index.js     
   node_modules       scripts
AUDIT-VERIFICATION.md           README.md         app.json       eslint.config.js  ios          
   package-lock.json  src
CHANGELOG.md                    android           assets         expo-env.d.ts     jest.config.t
s  package.json       test
~/.../in_shift/dual-tracker $ git diff origin/main
~/.../in_shift/dual-tracker $ git status origin/main
On branch main
Your branch is up to date with 'origin/main'.

nothing to commit, working tree clean
~/.../in_shift/dual-tracker $ ls
AGENT.md                        LICENSE           app            docs              gm.py        
   modules            plugins  tsconfig.json
AUDIT-VERIFICATION-TEMPLATE.md  PROJECT_STATE.md  app.config.ts  eas.json          index.js     
   node_modules       scripts
AUDIT-VERIFICATION.md           README.md         app.json       eslint.config.js  ios          
   package-lock.json  src
CHANGELOG.md                    android           assets         expo-env.d.ts     jest.config.t
s  package.json       test
~/.../in_shift/dual-tracker $ cat AUDIT-VERIFICATION-TEMPLATE.md
# AUDITORÍA TÉCNICA DE CONFORMIDAD
## Dual Tracker - Rama `main`

**Fecha:** ___________________________

**Auditor:** ___________________________

**Repositorio:** ___________________________

**Commit auditado:** ___________________________

**Rama auditada:** `main`

**Versión reportada:** ___________________________

---

# OBJETIVO

Verificar si la implementación actual de Dual Tracker cumple realmente con su propósito fundamen
tal:

> Convertir una jornada laboral en un expediente laboral verificable, autocontenido, trazable, r
esistente a disputas y verificable independientemente, sin depender de confianza en el trabajado
r, el empleador, servidores externos o los desarrolladores.

---

# JERARQUÍA DE REFERENCIA OBLIGATORIA

1. `AGENT.md`
2. `CHANGELOG.md`
3. `PROJECT_STATE.md`
4. Rama `main`
5. Código fuente real
6. Tests automatizados

---

# CRITERIOS DE EVALUACIÓN

## Estado

- [ ] IMPLEMENTADO
- [ ] PARCIALMENTE IMPLEMENTADO
- [ ] NO IMPLEMENTADO
- [ ] NO ENCONTRADO

## Evidencia requerida

### Archivos analizados

```text
-
-
-
```

### Componentes identificados

```text
-
-
-
```

### Flujo real encontrado

```text

```

### Evidencia en AGENT.md

```text

```

### Evidencia en CHANGELOG.md

```text

```

### Evidencia en PROJECT_STATE.md

```text

```

### Evidencia en código

```text

```

### Evidencia en tests

```text

```

### Riesgos identificados

```text

```

### Deuda técnica

```text

```

### Diferencias documentación vs implementación

```text

```

---

# PREGUNTA OBLIGATORIA

> Mostrar la evidencia verificable encontrada en la rama `main`, indicando archivos exactos, imp
lementación real, pruebas asociadas y diferencias respecto a AGENT.md, CHANGELOG.md y PROJECT_ST
ATE.md.

---

# 1. FUENTE DE VERDAD

## Verificación

- [ ] El teléfono es la única fuente de verdad.
- [ ] No hay dependencia de servidores.
- [ ] No hay sincronización obligatoria.
- [ ] Ningún sistema externo puede reescribir hechos.
- [ ] No existen canales ocultos de modificación.

## Pregunta crítica

> ¿Qué mecanismos impiden técnica y no conceptualmente que una fuente externa sobrescriba hechos
 históricos?

### Resultado

```text

```

---

# 2. INICIO DE JORNADA

## Verificación

- [ ] La geocerca no crea jornadas.
- [ ] La geocerca solo informa proximidad.
- [ ] El registro manual queda identificado.
- [ ] Configurar destinos no genera tiempo pagable.

## Pregunta crítica

> ¿Qué evento crea realmente una jornada según el código?

### Resultado

```text

```

---

# 3. GEOCERCAS

## Verificación

- [ ] Solo generan hechos.
- [ ] No ejecutan decisiones laborales.
- [ ] Registran precisión.
- [ ] Manejan errores GPS.
- [ ] Se destruyen correctamente.

## Pregunta crítica

> ¿Qué impide que una geocerca altere directamente el estado laboral?

### Resultado

```text

```

---

# 4. MÁQUINA DE ESTADOS

## Verificación

- [ ] Estados existentes identificados.
- [ ] Transiciones permitidas identificadas.
- [ ] Transiciones prohibidas identificadas.
- [ ] Validaciones identificadas.

## Pregunta crítica

> ¿Existe una máquina de estados formal o el comportamiento está distribuido en múltiples lugare
s?

### Resultado

```text

```

---

# 5. SALIDAS Y DECISIONES

## Verificación

- [ ] La salida preserva la primera hora.
- [ ] La salida no cierra automáticamente.
- [ ] La salida abre una decisión.

## Pregunta crítica

> ¿Qué garantiza que la primera salida nunca sea reemplazada por eventos posteriores?

### Resultado

```text

```

---

# 6. ALMUERZO

## Verificación

- [ ] Descuento único por día.
- [ ] Sin dobles descuentos.
- [ ] Recuperación ante errores.

## Pregunta crítica

> ¿Cómo puede demostrarse que jamás se descontará dos veces el mismo almuerzo?

### Resultado

```text

```

---

# 7. TRASLADOS

## Verificación

- [ ] Tramo pagado independiente.
- [ ] Destino obligatorio.
- [ ] Recuperación de traslados incompletos.

## Pregunta crítica

> ¿Qué evidencia demuestra que un traslado ocurrió realmente?

### Resultado

```text

```

---

# 8. LIBRO APPEND-ONLY

## Verificación

- [ ] Sin UPDATE destructivos.
- [ ] Sin DELETE de hechos.
- [ ] Persistencia inmutable.

## Pregunta crítica

> ¿Qué impide modificar un hecho histórico ya registrado?

### Resultado

```text

```

---

# 9. CADENA CRIPTOGRÁFICA

## Verificación

- [ ] Hash por evento.
- [ ] Encadenamiento.
- [ ] Verificación de integridad.

## Pregunta crítica

> ¿Qué ocurre si se altera un único evento intermedio?

### Resultado

```text

```

---

# 10. ENMIENDAS

## Verificación

- [ ] Conservación del hecho original.
- [ ] Justificación obligatoria.
- [ ] Autor identificable.
- [ ] Cuarentena.

## Pregunta crítica

> ¿Puede una corrección ocultar el hecho original?

### Resultado

```text

```

---

# 11. CLASE DE INTEGRIDAD

## Verificación

- [ ] Válida.
- [ ] Manual.
- [ ] Automática.
- [ ] Conflicto.

## Pregunta crítica

> ¿Qué reglas determinan realmente la clasificación?

### Resultado

```text

```

---

# 12. CONFLICTOS

## Verificación

- [ ] Duda → conflicto.
- [ ] Persistencia de conflictos.
- [ ] Trazabilidad.

## Pregunta crítica

> ¿Puede un conflicto desaparecer sin dejar evidencia?

### Resultado

```text

```

---

# 13. EVIDENCIA VS PAGO

## Verificación

- [ ] Variables que afectan pago.
- [ ] Variables informativas.
- [ ] GPS no afecta pago.
- [ ] Cobertura no afecta pago.

## Pregunta crítica

> ¿Qué evidencia garantiza que la calidad GPS nunca altera el pago?

### Resultado

```text

```

---

# 14. CIERRE DE JORNADA

## Verificación

- [ ] Validaciones previas.
- [ ] Estados incompletos.
- [ ] Conflictos abiertos.

## Pregunta crítica

> ¿Qué condiciones impiden un cierre inválido?

### Resultado

```text

```

---

# 15. SELLADO SEMANAL

## Verificación

- [ ] Construcción del sello.
- [ ] Congelación de reglas.
- [ ] Integridad posterior.

## Pregunta crítica

> ¿Puede recalcularse una semana con reglas distintas después del sellado?

### Resultado

```text

```

---

# 16. COMPROBANTE ESPEJO

## Verificación

- [ ] Mismo documento.
- [ ] Misma evidencia.
- [ ] Misma verificación.

## Pregunta crítica

> ¿Cómo se demuestra que trabajador y empleador poseen exactamente el mismo expediente?

### Resultado

```text

```

---

# 17. APROVISIONAMIENTO DEL EMPLEADOR

## Verificación

- [ ] Códigos firmados.
- [ ] Un solo uso.
- [ ] Protección del PIN.

## Pregunta crítica

> ¿Cómo se detecta un código manipulado o reutilizado?

### Resultado

```text

```

---

# 18. RECUPERACIÓN ANTE FALLOS

## Verificación

- [ ] Reinicios.
- [ ] Cierres forzados.
- [ ] Falta de almacenamiento.
- [ ] Procesos terminados.

## Pregunta crítica

> ¿Qué evidencia puede perderse ante una interrupción inesperada?

### Resultado

```text

```

---

# 19. DOCUMENTACIÓN VS IMPLEMENTACIÓN

## Verificación

- [ ] Documentado y ausente.
- [ ] Implementado y no documentado.
- [ ] Contradicciones.

## Pregunta crítica

> ¿Cuál es la diferencia real entre la visión declarada y la implementación actual?

### Resultado

```text

```

---

# 20. DEMOSTRABILIDAD DE LAS LEYES FUNDAMENTALES DEL SISTEMA

## Verificación

- [ ] Las leyes están identificadas.
- [ ] Las fuentes están identificadas.
- [ ] Las implementaciones están identificadas.
- [ ] Existen pruebas.

## Matriz obligatoria

| Ley | Documento fuente | Implementación | Tests | Estado |
|------|------|------|------|------|
| | | | | |
| | | | | |
| | | | | |

## Pregunta crítica

> ¿Qué leyes están declaradas pero no pueden demostrarse técnicamente?

### Resultado

```text

```

---

# 21. CAPACIDAD DE RECONSTRUCCIÓN FORENSE

## Verificación

- [ ] Reconstrucción de jornadas.
- [ ] Reconstrucción semanal.
- [ ] Reconstrucción de correcciones.
- [ ] Reconstrucción de conflictos.

## Pregunta crítica

> Si desaparece la base de datos operativa y solo queda el expediente sellado, ¿qué puede recons
truirse exactamente?

### Resultado

```text

```

---

# 22. DEFENSA ANTE DISPUTAS

## Verificación

- [ ] Evidencia del trabajador.
- [ ] Evidencia del empleador.
- [ ] Simetría de información.

## Pregunta crítica

> ¿Qué argumentos podrían utilizarse para impugnar el expediente?

### Resultado

```text

```

---

# 23. CADENA DE CUSTODIA DE LA EVIDENCIA

## Verificación

- [ ] Origen.
- [ ] Secuencia.
- [ ] Persistencia.
- [ ] Trazabilidad.

## Pregunta crítica

> ¿Cómo demuestra el sistema que la evidencia presentada es exactamente la capturada originalmen
te?

### Resultado

```text

```

---

# 24. RESISTENCIA A ERRORES HUMANOS

## Verificación

- [ ] Errores del trabajador.
- [ ] Errores del empleador.
- [ ] Mecanismos de mitigación.

## Pregunta crítica

> ¿Qué errores humanos pueden generar consecuencias económicas incorrectas?

### Resultado

```text

```

---

# 25. PUNTOS DE CONFIANZA OCULTOS

## Verificación

- [ ] Dependencias del reloj.
- [ ] Dependencias del GPS.
- [ ] Dependencias del SO.
- [ ] Dependencias de librerías externas.

## Pregunta crítica

> ¿Qué componentes deben ser creídos porque no existe verificación independiente?

### Resultado

```text

```

---

# 26. SUPERFICIE DE MANIPULACIÓN

## Verificación

- [ ] Tiempo.
- [ ] Fecha.
- [ ] Ubicación.
- [ ] Estados.
- [ ] Expedientes.

## Pregunta crítica

> ¿Qué evidencias deja cada intento de manipulación?

### Resultado

```text

```

---

# 27. INVARIANTES DEL SISTEMA

## Verificación

- [ ] Un hecho nunca desaparece.
- [ ] Una jornada requiere creación.
- [ ] Una corrección conserva el original.
- [ ] Un conflicto no se vuelve válido silenciosamente.
- [ ] Un expediente sellado nunca cambia.

## Pregunta crítica

> ¿Dónde y cómo se valida cada invariante fundamental?

### Resultado

```text

```

---

# 28. COHERENCIA ENTRE FILOSOFÍA Y CÓDIGO

## Verificación

- [ ] Principios identificados.
- [ ] Implementación identificada.
- [ ] Validaciones identificadas.
- [ ] Tests identificados.

## Pregunta crítica

> ¿Qué principios fundacionales dependen actualmente de confianza y no de mecanismos verificable
s?

### Resultado

```text

```

---

# 29. MATRIZ DE AFIRMACIONES DEL PRODUCTO

## Objetivo

Verificar que cada afirmación fundamental del producto tenga respaldo verificable en el código.

## Matriz

| Afirmación | Fuente | Implementación | Tests | Estado |
|------------|----------|----------|----------|----------|
| El teléfono es la fuente de verdad | | | | |
| La geocerca no decide | | | | |
| Evidencia sobre conveniencia | | | | |
| La duda genera conflicto | | | | |
| Libro append-only | | | | |
| Expediente verificable | | | | |

## Pregunta crítica

> ¿Qué afirmaciones del producto aparecen en documentación o diseño pero no pueden demostrarse t
écnicamente?

### Resultado

```text

```

---

# 30. MATRIZ DE DEPENDENCIAS DE CONFIANZA

## Objetivo

Identificar dónde aún existe confianza residual.

## Matriz

| Elemento | Verificable | Requiere confianza | Mitigación |
|-----------|-----------|-----------|-----------|
| Reloj del dispositivo | | | |
| GPS | | | |
| Android | | | |
| Base de datos local | | | |
| Almacenamiento del dispositivo | | | |
| Librerías externas | | | |

## Pregunta crítica

> ¿Qué partes del modelo de evidencia siguen dependiendo de confianza externa?

### Resultado

```text

```

---

# 31. BRECHAS ENTRE VISIÓN E IMPLEMENTACIÓN

## Objetivo

Identificar diferencias entre:

- visión del producto;
- documentación;
- implementación real.

## Matriz

| Elemento | Visión | Implementación actual | Brecha |
|-----------|-----------|-----------|-----------|
| | | | |

## Pregunta crítica

> ¿Qué impide afirmar hoy que Dual Tracker cumple completamente su visión de producto?

### Resultado

```text

```

---

# PREGUNTA FINAL DE AUDITORÍA

> Basándose exclusivamente en AGENT.md, CHANGELOG.md, PROJECT_STATE.md, la rama main, los tests 
automatizados y el código fuente real:

1. ¿Qué partes del sistema son objetivamente verificables?
2. ¿Qué partes siguen dependiendo de confianza?
3. ¿Qué afirmaciones del producto no pudieron demostrarse?
4. ¿Qué contradicciones existen entre visión e implementación?
5. ¿Qué riesgos impiden afirmar conformidad total con los principios fundamentales de Dual Track
er?
6. ¿Qué nivel de alineación existe entre:
   - visión del producto,
   - documentación,
   - implementación,
   - pruebas automatizadas?

### Respuesta final

```text

```

---

# PREGUNTA DE CIERRE DE AUDITORÍA

> Si mañana un trabajador, un empleador, un auditor externo, una autoridad laboral o un juez rec
ibieran únicamente el expediente sellado, el comprobante espejo y el verificador criptográfico:

- ¿Qué hechos podrían demostrar por sí mismos?
- ¿Qué hechos requerirían confianza?
- ¿Qué afirmaciones pueden verificarse independientemente?
- ¿Qué afirmaciones no pueden verificarse?

### Respuesta definitiva

```text

```

---

# PREGUNTA DEFINITIVA DE CONFORMIDAD

> Utilizando únicamente la evidencia contenida dentro del expediente sellado, su comprobante esp
ejo y el mecanismo de verificación criptográfica:

- ¿Qué afirmaciones laborales pueden verificarse independientemente?
- ¿Qué afirmaciones requieren confiar en el sistema?
- ¿Qué afirmaciones requieren confiar en el trabajador?
- ¿Qué afirmaciones requieren confiar en el empleador?
- ¿Qué afirmaciones requieren confiar en terceros?

## Criterio de evaluación

Todo aquello que:

1. No pueda verificarse independientemente.
2. No pueda reconstruirse desde la evidencia.
3. No pueda rastrearse hasta su origen.
4. No pueda justificarse mediante código y pruebas.

debe considerarse una brecha abierta respecto al objetivo fundamental de Dual Tracker.

### Respuesta definitiva

```text

```

# CONCLUSIÓN EJECUTIVA

## Estado General

- [ ] Conforme
- [ ] Conforme con observaciones
- [ ] Parcialmente conforme
- [ ] No conforme

## Riesgos críticos

```text

```

## Brechas identificadas

```text

```

## Acciones recomendadas

```text

```

## Veredicto del auditor

```text

```
~/.../in_shift/dual-tracker $ git branch
* main
~/.../in_shift/dual-tracker $ npx expo start --dev-client
npm notice run dual-tracker@1.0.0 npx
npm notice run 'expo' start --dev-client
Starting project at /data/data/com.termux/files/home/all_Tracks/all_Tracks/in_shift/dual-tracker
React Compiler enabled
Starting Metro Bundler
▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄
█ ▄▄▄▄▄ █▄▀ ▀  ▄▄▀▄ ▄▀▄  ████ █ ▄▄▄▄▄ █
█ █   █ █   █▀█▀▀▄▀▀ ▀█ █▄  ███ █   █ █
█ █▄▄▄█ █▄█▀ ▄▀▄▀ ▄  ▄█ █▄▄ ▄ █ █▄▄▄█ █
█▄▄▄▄▄▄▄█▄█ █ █▄▀ ▀ ▀▄█▄▀▄█ █▄█▄▄▄▄▄▄▄█
█  ▄▄██▄▀▄█ ▄  ▀ █ ▀ ▄ ▄ ██ █▀▄██▄▄▄▀▄█
█ █▀  ▀▄█▄  ▄▄▄██ █▄▀██▄▄ ▀█▀▄▀ ▄▀ ▀███
█▀█▄███▄▀▄▄ ▀ █ ▄▀  ▀ █▀▄█ ▀▀▀  █ ▄▄  █
█▄ ▄  █▄▀▀▀  █▄▀▄ ▄▀ ▀  ██▄ ▀  ▀▄ ▄▄ ██
██  █▀ ▄▄▀▄ █▄█ ▄ █▀▄▄█ ▀▀ █ █▀▀ █▀▄▄ █
█  █▄▄▀▄██▀▀▀█  ▄▄ █▀▀▄▀█▄▄█▄ ▀██ ▄█▀▄█
█  ▀ ▀█▄▀  ▀██▄▄▀ ▄▀ ▄ ▄▀▄▀▄█  █▀▄█▀▀██
██▀█▀▄█▄▄▀ █▀▀▀  █▄ ▀██▄▄ ▀█▀█▄█▄▄ ▀███
█▄ █▄ █▄█▀██ █▀███    █▀█▀      ▀ ▀▄█▀█
█▀▄▀▀ █▄▄▀▀▀█ ▀▄▀█▄█▄▄ ▄▀▄▄▀▀▀ ▄█ █▄ ▀█
███▄▄▄█▄▄▀▀▀▄▀▀█▀ ▄▄███ ▀▄ ██ ▄▄▄ ▄ █▀█
█ ▄▄▄▄▄ ██▄█▄ ██▄█▀ ▀██▄█▀█▄▀ █▄█  ▄ ▄█
█ █   █ █▀▄▄▄  ▀▄█ █▄▀ ▄ ▀▀▄▀▄▄ ▄ ▀█▀▀█
█ █▄▄▄█ █   ▄▄▄██▀▄██▄█▄▄▀ █▄█  ▄  ▀███
█▄▄▄▄▄▄▄█▄███▄█▄▄▄▄▄█▄████▄▄██▄▄██▄▄▄▄█

› Metro waiting on exp+dual-tracker://expo-development-client/?url=http%3A%2F%2F192.168.5.26%3A8
081
› Scan the QR code above to open the project in a development build. Learn more: https://expo.fy
i/start

› Web is waiting on http://localhost:8081

› Using development build
› Press s │ switch to Expo Go

› Press a │ open Android
› Press w │ open web

› Press j │ open debugger
› Press r │ reload app
› Press m │ toggle menu
› shift+m │ more tools
› Press o │ open project code in your editor

› Press ? │ show all commands

Logs for your project will appear below. Press Ctrl+C to exit.
Android Bundled 3292ms index.js (2233 modules)
 LOG  [2026-12-05T19:50:13.521Z] 🟢 [SERVICIOS_ACTIVOS] PRAGMAs SQLite configurados {"journal_mo
de": "wal"}
 LOG  [2026-12-05T19:50:13.718Z] 🟢 [SERVICIOS_ACTIVOS] DB inicializada de forma segura
Android Bundled 970ms index.js (1 module)
 LOG  [2026-12-05T20:03:40.268Z] 🟢 [SERVICIOS_ACTIVOS] PRAGMAs SQLite configurados {"journal_mo
de": "wal"}
 LOG  [2026-12-05T20:03:40.277Z] 🟢 [SERVICIOS_ACTIVOS] DB inicializada de forma segura
Android Bundled 1966ms index.js (1 module)
 LOG  [2026-12-05T20:04:11.074Z] 🟢 [SERVICIOS_ACTIVOS] PRAGMAs SQLite configurados {"journal_mo
de": "wal"}
 LOG  [2026-12-05T20:04:11.090Z] 🟢 [SERVICIOS_ACTIVOS] DB inicializada de forma segura
 LOG  [2026-12-05T20:04:12.078Z] 🔵 [NOTIFICACION] Acción de notificación recibida {"action": "e
xpo.modules.notifications.actions.DEFAULT", "sessionId": null}
 LOG  [2026-12-05T20:05:01.812Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:05:01.981Z] 🟢 [UBICACION] geocerca iniciada {"radius": 200, "regions": 1, 
"sessionId": 1, "siteId": 1}
 LOG  [2026-12-05T20:05:03.095Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:18:03.794Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:18:03.815Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:18:03.816Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:18:04.198Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 ERROR  [2026-12-05T20:58:24.098Z] 🔴 [ERROR_CRITICO] fallo en tarea de miga de pan null

Code: LoggingService.ts
  194 |       const msg = `[${full.timestampStr}] ${ICONS[entry.color]} [${entry.category}] ${en
try.message}`;
  195 |       const meta = entry.metadata === undefined ? "" : entry.metadata;
> 196 |       if (entry.severity === "ERROR") console.error(msg, meta);
      |                                                    ^
  197 |       else if (entry.severity === "WARN") console.warn(msg, meta);
  198 |       else console.log(msg, meta);
  199 |     }
Call Stack
  system (src/services/persistence/LoggingService.ts:196:52)
  log (src/services/persistence/LoggingService.ts:222:26)
  runBreadcrumbTask (src/services/runtime/tasks/breadcrumb.task.ts:67:23)
 ERROR  [2026-12-05T20:58:24.161Z] 🔴 [ERROR_CRITICO] fallo en tarea de miga de pan null

Code: LoggingService.ts
  194 |       const msg = `[${full.timestampStr}] ${ICONS[entry.color]} [${entry.category}] ${en
try.message}`;
  195 |       const meta = entry.metadata === undefined ? "" : entry.metadata;
> 196 |       if (entry.severity === "ERROR") console.error(msg, meta);
      |                                                    ^
  197 |       else if (entry.severity === "WARN") console.warn(msg, meta);
  198 |       else console.log(msg, meta);
  199 |     }
Call Stack
  system (src/services/persistence/LoggingService.ts:196:52)
  log (src/services/persistence/LoggingService.ts:222:26)
  runBreadcrumbTask (src/services/runtime/tasks/breadcrumb.task.ts:67:23)
 LOG  [2026-12-05T20:58:25.438Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:58:25.443Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:58:25.448Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:58:25.465Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:58:25.474Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:58:25.479Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:58:25.487Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:58:25.502Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:58:25.518Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:58:25.537Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:58:25.562Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:58:25.577Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:58:25.894Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 LOG  [2026-12-05T20:58:26.071Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ESPERANDO"}
 WARN  [2026-12-05T20:58:27.405Z] 🟠 [MUTEX] ARRIVAL_CONFIRMED rechazada: candado de GEOFENCE
 LOG  [2026-12-05T20:58:27.581Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ACTIVA"}
 LOG  [2026-12-05T20:58:27.860Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ACTIVA"}
 LOG  [2026-12-05T20:58:58.972Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T20:58:59.175Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T21:00:44.606Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T21:00:44.770Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
Android Bundled 1227ms index.js (1 module)
 LOG  [2026-12-05T21:00:50.469Z] 🟢 [SERVICIOS_ACTIVOS] PRAGMAs SQLite configurados {"journal_mo
de": "wal"}
 LOG  [2026-12-05T21:00:50.484Z] 🟢 [SERVICIOS_ACTIVOS] DB inicializada de forma segura
 LOG  [2026-12-05T21:00:52.189Z] 🔵 [NOTIFICACION] Acción de notificación recibida {"action": "e
xpo.modules.notifications.actions.DEFAULT", "sessionId": null}
 LOG  [2026-12-05T21:00:52.620Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T21:00:53.586Z] 🟢 [UBICACION] geocerca iniciada {"radius": 200, "regions": 1, 
"sessionId": 1, "siteId": 1}
 ERROR  [2026-12-05T22:32:52.057Z] 🔴 [ERROR_CRITICO] SESSION_WATCHDOG null

Code: LoggingService.ts
  194 |       const msg = `[${full.timestampStr}] ${ICONS[entry.color]} [${entry.category}] ${en
try.message}`;
  195 |       const meta = entry.metadata === undefined ? "" : entry.metadata;
> 196 |       if (entry.severity === "ERROR") console.error(msg, meta);
      |                                                    ^
  197 |       else if (entry.severity === "WARN") console.warn(msg, meta);
  198 |       else console.log(msg, meta);
  199 |     }
Call Stack
  system (src/services/persistence/LoggingService.ts:196:52)
  log (src/services/persistence/LoggingService.ts:222:26)
  runSessionWatchdog._catch$argument_0 (src/services/runtime/monitoring/TaskOrchestratorService.
ts:131:65)
 LOG  [2026-12-05T22:32:53.787Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.830Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.842Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.843Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.846Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.850Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.887Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.889Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.893Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.908Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.925Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.936Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.953Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.969Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:53.988Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:54.003Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:54.015Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:54.063Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:54.100Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 WARN  [2026-12-05T22:32:57.264Z] 🟠 [MUTEX] STAY_WORKING rechazada: candado de SYSTEM
 LOG  [2026-12-05T22:32:59.204Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:32:59.557Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
Android Bundled 1308ms index.js (1 module)
 LOG  [2026-12-05T22:33:07.920Z] 🟢 [SERVICIOS_ACTIVOS] PRAGMAs SQLite configurados {"journal_mo
de": "wal"}
 LOG  [2026-12-05T22:33:07.939Z] 🟢 [SERVICIOS_ACTIVOS] DB inicializada de forma segura
 LOG  [2026-12-05T22:33:09.345Z] 🔵 [NOTIFICACION] Acción de notificación recibida {"action": "e
xpo.modules.notifications.actions.DEFAULT", "sessionId": null}
 LOG  [2026-12-05T22:33:09.701Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:33:10.065Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:33:10.761Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T22:33:10.901Z] 🟢 [UBICACION] geocerca iniciada {"radius": 200, "regions": 1, 
"sessionId": 1, "siteId": 1}
 ERROR  [2026-12-05T22:34:59.396Z] 🔴 [ERROR_CRITICO] No se pudo iniciar el servicio en primer p
lano null

Code: LoggingService.ts
  194 |       const msg = `[${full.timestampStr}] ${ICONS[entry.color]} [${entry.category}] ${en
try.message}`;
  195 |       const meta = entry.metadata === undefined ? "" : entry.metadata;
> 196 |       if (entry.severity === "ERROR") console.error(msg, meta);
      |                                                    ^
  197 |       else if (entry.severity === "WARN") console.warn(msg, meta);
  198 |       else console.log(msg, meta);
  199 |     }
Call Stack
  system (src/services/persistence/LoggingService.ts:196:52)
  log (src/services/persistence/LoggingService.ts:222:26)
  sync (src/services/runtime/monitoring/ForegroundWorkService.ts:188:25)
 ERROR  [2026-12-05T22:47:58.959Z] 🔴 [ERROR_CRITICO] No se pudo iniciar el servicio en primer p
lano null

Code: LoggingService.ts
  194 |       const msg = `[${full.timestampStr}] ${ICONS[entry.color]} [${entry.category}] ${en
try.message}`;
  195 |       const meta = entry.metadata === undefined ? "" : entry.metadata;
> 196 |       if (entry.severity === "ERROR") console.error(msg, meta);
      |                                                    ^
  197 |       else if (entry.severity === "WARN") console.warn(msg, meta);
  198 |       else console.log(msg, meta);
  199 |     }
Call Stack
  system (src/services/persistence/LoggingService.ts:196:52)
  log (src/services/persistence/LoggingService.ts:222:26)
  sync (src/services/runtime/monitoring/ForegroundWorkService.ts:188:25)
 ERROR  [2026-12-05T22:47:59.420Z] 🔴 [ERROR_CRITICO] No se pudo iniciar el servicio en primer p
lano null

Code: LoggingService.ts
  194 |       const msg = `[${full.timestampStr}] ${ICONS[entry.color]} [${entry.category}] ${en
try.message}`;
  195 |       const meta = entry.metadata === undefined ? "" : entry.metadata;
> 196 |       if (entry.severity === "ERROR") console.error(msg, meta);
      |                                                    ^
  197 |       else if (entry.severity === "WARN") console.warn(msg, meta);
  198 |       else console.log(msg, meta);
  199 |     }
Call Stack
  system (src/services/persistence/LoggingService.ts:196:52)
  log (src/services/persistence/LoggingService.ts:222:26)
  sync (src/services/runtime/monitoring/ForegroundWorkService.ts:188:25)
 ERROR  [2026-12-05T22:47:59.685Z] 🔴 [ERROR_CRITICO] No se pudo iniciar el servicio en primer p
lano null

Code: LoggingService.ts
  194 |       const msg = `[${full.timestampStr}] ${ICONS[entry.color]} [${entry.category}] ${en
try.message}`;
  195 |       const meta = entry.metadata === undefined ? "" : entry.metadata;
> 196 |       if (entry.severity === "ERROR") console.error(msg, meta);
      |                                                    ^
  197 |       else if (entry.severity === "WARN") console.warn(msg, meta);
  198 |       else console.log(msg, meta);
  199 |     }
Call Stack
  system (src/services/persistence/LoggingService.ts:196:52)
  log (src/services/persistence/LoggingService.ts:222:26)
  sync (src/services/runtime/monitoring/ForegroundWorkService.ts:188:25)
 ERROR  Looks like you have configured linking in multiple places. This is likely an error since
 deep links should only be handled in one place to avoid conflicts. Make sure that:
- You don't have multiple NavigationContainers in the app each with 'linking' enabled
- Only a single instance of the root component is rendered
- You have set 'android:launchMode=singleTask' in the '<activity />' section of the 'AndroidMani
fest.xml' file to avoid launching multiple instances

Code: construct.js
  2 | var setPrototypeOf = require("./setPrototypeOf.js");
  3 | function _construct(t, e, r) {
> 4 |   if (isNativeReflectConstruct()) return Reflect.construct.apply(null, arguments);
    |                                                                 ^
  5 |   var o = [null];
  6 |   o.push.apply(o, e);
  7 |   var p = new (t.bind.apply(t, o))();
Call Stack
  construct (<native>)
  apply (<native>)
  _construct (node_modules/@babel/runtime/helpers/construct.js:4:65)
  Wrapper (node_modules/@babel/runtime/helpers/wrapNativeSuper.js:15:23)
  construct (<native>)
  _callSuper (node_modules/@babel/runtime/helpers/callSuper.js:5:108)
  NamelessError (node_modules/@expo/metro-runtime/src/metroServerLogs.native.ts:102:20)
  captureCurrentStack (node_modules/@expo/metro-runtime/src/metroServerLogs.native.ts:106:27)
  HMRClient.log (node_modules/@expo/metro-runtime/src/metroServerLogs.native.ts:39:79)
  console.level (node_modules/react-native/Libraries/Core/setUpDeveloperTools.js:41:24)
  React.useEffect$argument_0 (node_modules/expo-router/build/fork/useLinking.native.js:69:26)
  callCreate.reactStackBottomFrame (node_modules/react-native/Libraries/Renderer/implementations
/ReactFabric-dev.js:15973:26)
  runWithFiberInDEV (node_modules/react-native/Libraries/Renderer/implementations/ReactFabric-de
v.js:683:21)
  commitHookEffectListMount (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:9661:46)
  commitHookPassiveMountEffects (node_modules/react-native/Libraries/Renderer/implementations/Re
actFabric-dev.js:9782:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:10925:42)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:11048:49)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:10918:49)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:10918:49)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:10918:49)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:10918:49)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:11048:49)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:10918:49)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:11048:49)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:10918:49)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:11048:49)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:10918:49)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:11048:49)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:10918:49)
  recursivelyTraversePassiveMountEffects (node_modules/react-native/Libraries/Renderer/implement
ations/ReactFabric-dev.js:10899:36)
  commitPassiveMountOnFiber (node_modules/react-native/Libraries/Renderer/implementations/ReactF
abric-dev.js:10937:49)
  flushPassiveEffects (node_modules/react-native/Libraries/Renderer/implementations/ReactFabric-
dev.js:12726:34)
  flushPendingEffects (node_modules/react-native/Libraries/Renderer/implementations/ReactFabric-
dev.js:12691:33)
  performSyncWorkOnRoot (node_modules/react-native/Libraries/Renderer/implementations/ReactFabri
c-dev.js:3085:30)
  flushSyncWorkAcrossRoots_impl (node_modules/react-native/Libraries/Renderer/implementations/Re
actFabric-dev.js:2942:42)
  flushSpawnedWork (node_modules/react-native/Libraries/Renderer/implementations/ReactFabric-dev
.js:12666:38)
  commitRoot (node_modules/react-native/Libraries/Renderer/implementations/ReactFabric-dev.js:12
491:25)
  commitRootWhenReady (node_modules/react-native/Libraries/Renderer/implementations/ReactFabric-
dev.js:11740:17)
  performWorkOnRoot (node_modules/react-native/Libraries/Renderer/implementations/ReactFabric-de
v.js:11702:34)
  performWorkOnRootViaSchedulerTask (node_modules/react-native/Libraries/Renderer/implementation
s/ReactFabric-dev.js:3073:24)

Code: ExpoRoot.js
  142 |     }
  143 |     return (<storeContext_1.StoreContext.Provider value={store}>
> 144 |       <NavigationContainer_1.NavigationContainer ref={store.navigationRef} initialState=
{store.state} linking={store.linking} onUnhandledAction={onUnhandledAction} documentTitle={docum
entTitle} onReady={store.onReady}>
      |       ^
  145 |         <serverLocationContext_1.ServerContext.Provider value={serverContext}>
  146 |           <WrapperComponent>
  147 |             <Content />
Call Stack
  ContextNavigator (node_modules/expo-router/build/ExpoRoot.js:144:7)
  ExpoRoot (node_modules/expo-router/build/ExpoRoot.js:87:12)
  App (node_modules/expo-router/build/qualified-entry.js:21:7)
  WithDevTools (node_modules/expo/src/launch/withDevTools.tsx:21:12)
 LOG  [2026-12-05T23:23:26.403Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:23:27.487Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:23:27.540Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:23:27.834Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
Android Bundled 1255ms index.js (1 module)
 LOG  [2026-12-05T23:23:51.773Z] 🟢 [SERVICIOS_ACTIVOS] PRAGMAs SQLite configurados {"journal_mo
de": "wal"}
 LOG  [2026-12-05T23:23:51.801Z] 🟢 [SERVICIOS_ACTIVOS] DB inicializada de forma segura
 LOG  [2026-12-05T23:23:54.059Z] 🔵 [NOTIFICACION] Acción de notificación recibida {"action": "e
xpo.modules.notifications.actions.DEFAULT", "sessionId": null}
 LOG  [2026-12-05T23:23:54.437Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:23:54.845Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:23:55.712Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:23:55.933Z] 🟢 [UBICACION] geocerca iniciada {"radius": 200, "regions": 1, 
"sessionId": 1, "siteId": 1}
 LOG  [2026-12-05T23:23:56.375Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:23:57.543Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:23:57.775Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:24:30.704Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ACTIVA"}
 LOG  [2026-12-05T23:24:31.711Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ACTIVA"}
 LOG  [2026-12-05T23:24:33.112Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:24:33.510Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:24:46.444Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ACTIVA"}
 LOG  [2026-12-05T23:24:47.726Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ACTIVA"}
 LOG  [2026-12-05T23:24:50.526Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:24:52.072Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:25:32.588Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:25:32.972Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "SALIDA"}
 LOG  [2026-12-05T23:25:48.368Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "TRASLADO"}
 LOG  [2026-12-05T23:25:48.778Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "TRASLADO"}
 LOG  [2026-12-05T23:25:49.304Z] 🟢 [UBICACION] geocerca iniciada {"radius": 200, "regions": 1, 
"sessionId": 1, "siteId": 2}
 LOG  [2026-12-05T23:26:08.717Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "TRASLADO"}
 LOG  [2026-12-05T23:26:09.067Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "TRASLADO"}
 LOG  [2026-12-05T23:36:02.929Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "TRASLADO"}
 LOG  [2026-12-05T23:36:03.140Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "TRASLADO"}
 LOG  [2026-12-05T23:36:03.277Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "TRASLADO"}
 LOG  [2026-12-05T23:36:03.319Z] 🟢 [UBICACION] geocerca iniciada {"radius": 200, "regions": 2, 
"sessionId": 1, "siteId": 2}
 WARN  [2026-12-05T23:36:03.423Z] 🟡 [INTENCION_RECHAZADA] ARRIVAL_CONFIRMED rechazada: ILLEGAL_
TRANSITION {"detail": undefined, "origin": "GEOFENCE"}
 LOG  [2026-12-05T23:36:03.451Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ACTIVA"}
 LOG  [2026-12-05T23:36:03.562Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ACTIVA"}
 LOG  [2026-12-05T23:36:24.523Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "TRASLADO"}
 LOG  [2026-12-05T23:36:24.716Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "TRASLADO"}
 LOG  [2026-12-05T23:36:24.835Z] 🟢 [UBICACION] geocerca iniciada {"radius": 200, "regions": 1, 
"sessionId": 1, "siteId": 2}
 WARN  [2026-12-05T23:36:25.055Z] 🟠 [MUTEX] ARRIVAL_CONFIRMED rechazada: candado de GEOFENCE
 WARN  [2026-12-05T23:36:25.082Z] 🟠 [MUTEX] ARRIVAL_CONFIRMED rechazada: candado de GEOFENCE
 LOG  [2026-12-05T23:36:25.351Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ACTIVA"}
 LOG  [2026-12-05T23:36:25.497Z] 🟢 [UBICACION] geocerca iniciada {"radius": 200, "regions": 2, 
"sessionId": 1, "siteId": 2}
 LOG  [2026-12-05T23:36:33.724Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "TRASLADO"}
 LOG  [2026-12-05T23:36:33.925Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "TRASLADO"}
 LOG  [2026-12-05T23:36:34.004Z] 🟢 [UBICACION] geocerca iniciada {"radius": 200, "regions": 1, 
"sessionId": 1, "siteId": 2}
 WARN  [2026-12-05T23:36:34.227Z] 🟠 [MUTEX] ARRIVAL_CONFIRMED rechazada: candado de GEOFENCE
 WARN  [2026-12-05T23:36:34.281Z] 🟠 [MUTEX] ARRIVAL_CONFIRMED rechazada: candado de GEOFENCE
 LOG  [2026-12-05T23:36:34.554Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ACTIVA"}
 LOG  [2026-12-05T23:36:34.727Z] 🟢 [UBICACION] geocerca iniciada {"radius": 200, "regions": 2, 
"sessionId": 1, "siteId": 2}
 LOG  [2026-12-05T23:36:35.083Z] 🟢 [SERVICIOS_ACTIVOS] Servicio en primer plano activo {"platfo
rm": "android", "status": "ACTIVA"}
 LOG  [2026-12-05T23:36:44.566Z] 🟠 [MONITOREO_DETENIDO] Servicio en primer plano detenido
› Stopped server
~/.../in_shift/dual-tracker $
