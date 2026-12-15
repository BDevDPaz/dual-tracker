# LISTA DE VERIFICACIÓN DE AUDITORÍA TÉCNICA OBLIGATORIA
## Dual Tracker - Auditoría de Conformidad contra la Rama `main`

### Objetivo

Determinar si la implementación actual de Dual Tracker cumple realmente con su propósito fundamental:

> Convertir una jornada laboral en un expediente laboral verificable, autocontenido, trazable, resistente a disputas y verificable independientemente, sin depender de confianza en el trabajador, el empleador, servidores externos o los desarrolladores.

---

# INSTRUCCIONES OBLIGATORIAS

Para **cada sección** y **cada respuesta**:

- [ ] Clasificar como:
  - IMPLEMENTADO
  - PARCIALMENTE IMPLEMENTADO
  - NO IMPLEMENTADO
  - NO ENCONTRADO

- [ ] Identificar archivos involucrados.
- [ ] Identificar clases, funciones, servicios, repositorios, stores, reducers y hooks relacionados.
- [ ] Explicar el flujo real encontrado en código.
- [ ] Citar evidencia en:
  - AGENT.md
  - CHANGELOG.md
  - PROJECT_STATE.md
  - rama main
  - tests automatizados

- [ ] Identificar discrepancias entre:
  - documentación
  - estado declarado
  - implementación real

- [ ] Identificar riesgos.
- [ ] Identificar deuda técnica.
- [ ] Identificar supuestos no verificables.

- [ ] Si no existe evidencia verificable, responder:

> No encontré evidencia verificable en la rama main.

---

# PREGUNTA OBLIGATORIA (Para todas las secciones)

> Mostrar la evidencia verificable encontrada en la rama `main`, indicando archivos exactos, implementación real, pruebas asociadas y diferencias respecto a AGENT.md, CHANGELOG.md y PROJECT_STATE.md.

---

# 1. FUENTE DE VERDAD

### Verificación

- [ ] El teléfono es la única fuente de verdad.
- [ ] No hay dependencia de servidores.
- [ ] No hay sincronización obligatoria.
- [ ] Ningún sistema externo puede reescribir hechos.
- [ ] No existen canales ocultos de modificación.

### Pregunta crítica

> ¿Qué mecanismos impiden técnica y no conceptualmente que una fuente externa sobrescriba hechos históricos?

---

# 2. INICIO DE JORNADA

### Verificación

- [ ] La geocerca no crea jornadas.
- [ ] La geocerca solo informa proximidad.
- [ ] El registro manual queda identificado.
- [ ] Configurar destinos no genera tiempo pagable.

### Pregunta crítica

> ¿Qué evento crea realmente una jornada según el código?

---

# 3. GEOCERCAS

### Verificación

- [ ] Solo generan hechos.
- [ ] No ejecutan decisiones laborales.
- [ ] Registran precisión.
- [ ] Manejan errores GPS.
- [ ] Se destruyen correctamente.

### Pregunta crítica

> ¿Qué impide que una geocerca altere directamente el estado laboral?

---

# 4. MÁQUINA DE ESTADOS

### Verificación

- [ ] Estados existentes.
- [ ] Transiciones permitidas.
- [ ] Transiciones prohibidas.
- [ ] Validaciones.

### Pregunta crítica

> ¿Existe una máquina de estados formal o el comportamiento está distribuido en múltiples lugares?

---

# 5. SALIDAS Y DECISIONES

### Verificación

- [ ] La salida preserva la primera hora.
- [ ] La salida no cierra automáticamente.
- [ ] La salida abre una decisión.

### Pregunta crítica

> ¿Qué garantiza que la primera salida nunca sea reemplazada por eventos posteriores?

---

# 6. ALMUERZO

### Verificación

- [ ] Descuento único por día.
- [ ] Sin dobles descuentos.
- [ ] Recuperación ante errores.

### Pregunta crítica

> ¿Cómo puede demostrarse que jamás se descontará dos veces el mismo almuerzo?

---

# 7. TRASLADOS

### Verificación

- [ ] Tramo pagado independiente.
- [ ] Destino obligatorio.
- [ ] Recuperación de traslados incompletos.

### Pregunta crítica

> ¿Qué evidencia demuestra que un traslado ocurrió realmente?

---

# 8. LIBRO APPEND-ONLY

### Verificación

- [ ] Sin UPDATE destructivos.
- [ ] Sin DELETE de hechos.
- [ ] Persistencia inmutable.

### Pregunta crítica

> ¿Qué impide modificar un hecho histórico ya registrado?

---

# 9. CADENA CRIPTOGRÁFICA

### Verificación

- [ ] Hash por evento.
- [ ] Encadenamiento.
- [ ] Verificación.

### Pregunta crítica

> ¿Qué ocurre si se altera un único evento intermedio?

---

# 10. ENMIENDAS

### Verificación

- [ ] Conservación del hecho original.
- [ ] Justificación obligatoria.
- [ ] Autor identificable.
- [ ] Cuarentena.

### Pregunta crítica

> ¿Puede una corrección ocultar el hecho original?

---

# 11. CLASE DE INTEGRIDAD

### Verificación

- [ ] Válida.
- [ ] Manual.
- [ ] Automática.
- [ ] Conflicto.

### Pregunta crítica

> ¿Qué reglas determinan realmente la clasificación?

---

# 12. CONFLICTOS

### Verificación

- [ ] Duda → conflicto.
- [ ] Persistencia de conflictos.
- [ ] Trazabilidad.

### Pregunta crítica

> ¿Puede un conflicto desaparecer sin dejar evidencia?

---

# 13. EVIDENCIA VS PAGO

### Verificación

- [ ] Variables que afectan pago.
- [ ] Variables meramente informativas.

### Pregunta crítica

> ¿Qué evidencia garantiza que la calidad GPS nunca altera el pago?

---

# 14. CIERRE DE JORNADA

### Verificación

- [ ] Validaciones previas.
- [ ] Manejo de estados incompletos.
- [ ] Manejo de conflictos.

### Pregunta crítica

> ¿Qué condiciones impiden un cierre inválido?

---

# 15. SELLADO SEMANAL

### Verificación

- [ ] Construcción del sello.
- [ ] Congelación de reglas.
- [ ] Integridad posterior.

### Pregunta crítica

> ¿Puede recalcularse una semana con reglas distintas después del sellado?

---

# 16. COMPROBANTE ESPEJO

### Verificación

- [ ] Mismo documento.
- [ ] Misma evidencia.
- [ ] Misma verificación.

### Pregunta crítica

> ¿Cómo se demuestra que trabajador y empleador poseen exactamente el mismo expediente?

---

# 17. APROVISIONAMIENTO DEL EMPLEADOR

### Verificación

- [ ] Códigos firmados.
- [ ] Un solo uso.
- [ ] Protección del PIN.

### Pregunta crítica

> ¿Cómo se detecta un código manipulado o reutilizado?

---

# 18. RECUPERACIÓN ANTE FALLOS

### Verificación

- [ ] Reinicios.
- [ ] Cierres forzados.
- [ ] Falta de almacenamiento.
- [ ] Procesos terminados.

### Pregunta crítica

> ¿Qué evidencia puede perderse ante una interrupción inesperada?

---

# 19. DOCUMENTACIÓN VS IMPLEMENTACIÓN

### Verificación

- [ ] Lo documentado y ausente.
- [ ] Lo implementado y no documentado.
- [ ] Contradicciones.

### Pregunta crítica

> ¿Cuál es la diferencia real entre la visión declarada y la implementación actual?

---

# 20. DEMOSTRABILIDAD DE LAS LEYES FUNDAMENTALES DEL SISTEMA

### Verificación

- [ ] Identificar todas las leyes oficialmente definidas.
- [ ] Ubicar sus fuentes documentales.
- [ ] Ubicar sus implementaciones.
- [ ] Ubicar sus pruebas.

### Matriz obligatoria

| Ley | Documento fuente | Implementación | Tests | Estado |
|------|------|------|------|------|

### Pregunta crítica

> ¿Qué leyes están declaradas pero no pueden demostrarse técnicamente?

---

# 21. CAPACIDAD DE RECONSTRUCCIÓN FORENSE

### Verificación

- [ ] Reconstrucción de jornada.
- [ ] Reconstrucción semanal.
- [ ] Reconstrucción de correcciones.
- [ ] Reconstrucción de conflictos.

### Pregunta crítica

> Si desaparece la base de datos operativa y solo queda el expediente sellado, ¿qué puede reconstruirse exactamente?

---

# 22. DEFENSA ANTE DISPUTAS

### Verificación

- [ ] Evidencia del trabajador.
- [ ] Evidencia del empleador.
- [ ] Simetría de información.

### Pregunta crítica

> ¿Qué argumentos podrían utilizarse para impugnar el expediente?

---

# 23. CADENA DE CUSTODIA DE LA EVIDENCIA

### Verificación

- [ ] Origen.
- [ ] Secuencia.
- [ ] Persistencia.
- [ ] Trazabilidad.

### Pregunta crítica

> ¿Cómo demuestra el sistema que la evidencia presentada es exactamente la capturada originalmente?

---

# 24. RESISTENCIA A ERRORES HUMANOS

### Verificación

- [ ] Errores del trabajador.
- [ ] Errores del empleador.
- [ ] Mecanismos de mitigación.

### Pregunta crítica

> ¿Qué errores humanos pueden generar consecuencias económicas incorrectas?

---

# 25. PUNTOS DE CONFIANZA OCULTOS

### Verificación

- [ ] Dependencia del reloj.
- [ ] Dependencia del GPS.
- [ ] Dependencia del SO.
- [ ] Dependencia de librerías.

### Pregunta crítica

> ¿Qué componentes deben ser creídos porque no existe verificación independiente?

---

# 26. SUPERFICIE DE MANIPULACIÓN

### Verificación

- [ ] Tiempo.
- [ ] Fecha.
- [ ] Ubicación.
- [ ] Expedientes.
- [ ] Estados.

### Pregunta crítica

> ¿Qué evidencias deja cada intento de manipulación?

---

# 27. INVARIANTES DEL SISTEMA

### Verificación

Identificar y demostrar:

- [ ] Un hecho nunca desaparece.
- [ ] Una jornada requiere creación.
- [ ] Una corrección conserva el original.
- [ ] Un conflicto no se convierte silenciosamente en válido.
- [ ] Un expediente sellado no cambia.

### Pregunta crítica

> ¿Dónde y cómo se valida cada invariante fundamental?

---

# 28. COHERENCIA ENTRE FILOSOFÍA Y CÓDIGO

### Verificación

Para cada principio oficial del producto:

- [ ] Ubicar la regla.
- [ ] Ubicar la implementación.
- [ ] Ubicar la validación.
- [ ] Ubicar las pruebas.

### Pregunta crítica

> ¿Qué principios fundacionales de Dual Tracker dependen actualmente de confianza y no de mecanismos verificables?

---

# 29. MATRIZ DE AFIRMACIONES DEL PRODUCTO

## Objetivo

Auditar cada afirmación pública del producto.

### Matriz

| Afirmación | Fuente | Evidencia en código | Tests | Estado |
|------------|----------|----------|----------|----------|
| El teléfono es la fuente de verdad | | | | |
| La geocerca no decide | | | | |
| Evidencia sobre conveniencia | | | | |
| Duda → conflicto | | | | |
| Libro append-only | | | | |
| Expediente verificable | | | | |

### Pregunta crítica

> ¿Qué afirmaciones del producto aparecen en documentación o material de diseño pero no pueden demostrarse técnicamente?

---

# 30. MATRIZ DE DEPENDENCIAS DE CONFIANZA

## Objetivo

Identificar exactamente dónde sigue existiendo confianza.

### Matriz

| Elemento | Verificable | Requiere confianza | Mitigación |
|-----------|-----------|-----------|-----------|
| Reloj del dispositivo | | | |
| GPS | | | |
| Android | | | |
| SQLite | | | |
| Hardware | | | |

### Pregunta crítica

> ¿Qué partes del modelo de evidencia siguen dependiendo de confianza externa?

---

# 31. BRECHAS ENTRE VISIÓN E IMPLEMENTACIÓN

## Objetivo

Identificar diferencias entre:

- visión del producto,
- documentación,
- implementación actual.

### Matriz

| Elemento | Visión | Implementación | Brecha |
|-----------|-----------|-----------|-----------|
| | | | |

### Pregunta crítica

> ¿Qué impide afirmar hoy que Dual Tracker ya cumple completamente su visión de producto?

---

# PREGUNTA DEFINITIVA (CIERRE DE AUDITORÍA)

> Si mañana un trabajador, un empleador, un auditor externo, una autoridad laboral o un juez recibieran únicamente el expediente sellado, el comprobante espejo y el verificador criptográfico, ¿qué hechos podrían demostrar por sí mismos sin necesidad de confiar en la aplicación, en los desarrolladores, en el trabajador o en el empleador?

**Todo aquello que no pueda responderse satisfactoriamente mediante evidencia verificable debe considerarse una brecha pendiente entre la promesa de Dual Tracker y su implementación real.**

---

# PREGUNTA FINAL DE AUDITORÍA (OBLIGATORIA)

> Basándose exclusivamente en AGENT.md, CHANGELOG.md, PROJECT_STATE.md, la rama main, los tests automatizados y el código fuente real:

1. ¿Qué partes del sistema son objetivamente verificables?
2. ¿Qué partes siguen dependiendo de confianza?
3. ¿Qué afirmaciones del producto no pudieron demostrarse?
4. ¿Qué contradicciones existen entre visión e implementación?
5. ¿Qué riesgos impiden afirmar conformidad total con los principios fundamentales de Dual Tracker?
6. ¿Qué nivel de alineación existe entre:
   - visión del producto,
   - documentación,
   - implementación,
   - pruebas automatizadas?

---

# PREGUNTA DEFINITIVA DE CONFORMIDAD

> Utilizando únicamente la evidencia contenida dentro del expediente sellado, su comprobante espejo y el mecanismo de verificación criptográfica, ¿qué afirmaciones laborales pueden verificarse independientemente y cuáles requieren confiar en el sistema, el trabajador, el empleador o terceros?

### Criterio de evaluación

Todo aquello que:

1. No pueda verificarse independientemente.
2. No pueda reconstruirse a partir de la evidencia.
3. No pueda rastrearse hasta su origen.
4. No pueda justificarse mediante código y pruebas.

debe considerarse una brecha abierta respecto al objetivo fundamental de Dual Tracker.

---
