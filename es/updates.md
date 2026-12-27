# Novedades de Chat Memo: funciones, mejoras y correcciones

> Consulta las novedades de la app de escritorio y de la extensión de Chat Memo.

- Canonical: https://chatmemo.ai/es/updates

## Desktop App

### v1.0.20 (26 de diciembre de 2026)

- Se ha corregido un problema que impedía guardar algunas conversaciones y mensajes de Antigravity y Grok Bot.
- Se ha corregido un problema que impedía importar algunas conversaciones del historial de ChatGPT.
- Hemos mejorado la visualización de las imágenes en las respuestas de Codex. Ahora puedes abrir la imagen original mediante un enlace al archivo local.
- La conexión entre aplicaciones de IA es más estable. Hemos mejorado la reconexión tras los cortes de red y el cambio de equipo, y reducido el consumo de datos en segundo plano.

### v1.0.19 (22 de diciembre de 2026)

- Ahora puedes iniciar sesión con Google en un clic. Si antes recibías códigos en Gmail, usa la misma cuenta de Google para acceder a tu cuenta de siempre.
- Se ha corregido un problema que impedía a Chat Memo detectar algunas conversaciones de Grok Bot en Windows.

### v1.0.18 (16 de diciembre de 2026)

- **Compatibilidad automática con el proxy del sistema**: El inicio de sesión, la interoperabilidad remota con IA y la sincronización de Grok Bot ahora siguen automáticamente el proxy de tu sistema, igual que tu navegador.
- **Antigravity sincroniza chats del modo Gemini Code**: La copia de seguridad de Antigravity ahora también sincroniza las conversaciones del modo Gemini Code.
- **Guardado más fiable y reconexión más estable**: Si falla la lectura de un chat concreto, el resto sigue guardándose con normalidad. La reconexión de la extensión es más estable y los avisos de la barra superior son más claros.

### v1.0.17 (4 de diciembre de 2026)

- **Almacenamiento local más estable y copias e importaciones más rápidas**: Mejoramos la lectura y escritura de datos locales. Ahora la aplicación se recupera automáticamente tras cierres inesperados, fallos de índice o archivos bloqueados sin afectar a las conversaciones guardadas, y las copias en lote e importaciones de historial tardan menos. También incluye varias correcciones menores.

### v1.0.16 (2 de diciembre de 2026)

- Se han corregido algunos errores.

### v1.0.15 (29 de noviembre de 2026)

- **Importa tu historial de ChatGPT y Gemini**: Importa tus conversaciones desde el ZIP oficial de ChatGPT o desde un ZIP de Google Takeout con la actividad de Gemini en formato JSON. Al terminar, verás cuántos mensajes de Gemini se omitieron porque no se pudo determinar a qué conversación pertenecían.
- **Encuentra mensajes por el nombre del archivo adjunto**: Busca un archivo adjunto por su nombre original o usa Recall para encontrar el mensaje que lo contiene. Las imágenes, los vídeos y los archivos aparecen en el orden en que se enviaron. Si falta el original, su nombre sigue visible siempre que se conozca.
- **Fórmulas en los chats importados de DeepSeek**: Las fórmulas ya se muestran correctamente en los chats importados de DeepSeek. Para ver el cambio en un chat que ya habías importado, basta con volver a abrirlo.
- **Reanuda las copias de seguridad locales interrumpidas**: Cuando se hace una copia de seguridad local de muchas conversaciones, se guardan de una en una. Si la copia se interrumpe, puede continuar donde se quedó. La sincronización automática de ZCode omite las conversaciones que no han cambiado.

### v1.0.14 (26 de noviembre de 2026)

- **Los chats web de ChatGPT y Gemini conservan las imágenes y el formato**: Los chats nuevos de ChatGPT y Gemini en la web guardan las imágenes y las fórmulas en su posición original.
- Gemini en la web vuelve a leer el texto de los chats mediante MCP
- Importa archivos ZIP de mayor tamaño exportados desde DeepSeek en la web

### v1.0.13 (23 de noviembre de 2026)

- **Guarda tus conversaciones de Antigravity y úsalas con otras herramientas de IA**: Chat Memo ya puede guardar automáticamente tus conversaciones tanto en la aplicación de escritorio de Antigravity como en su herramienta de línea de comandos, agy.
- **Descargas más rápidas en China continental**: En China continental, el sitio web y las versiones recientes de la aplicación de escritorio dan prioridad a los servidores de descarga locales. Con una conexión rápida, puedes descargar una actualización en cuestión de segundos.

### v1.0.12 (23 de noviembre de 2026)

- **Copias de seguridad de las conversaciones de Antigravity**: Activa la copia de seguridad de Antigravity en Conexiones para buscar y leer tanto las conversaciones principales como las preguntas que surgen al margen de ellas. Con Pro también puedes consultar desde Antigravity los recuerdos que has guardado en Chat Memo.
- **Selección de fuentes para las consultas remotas**: Al consultar tus recuerdos desde una IA remota, puedes elegir entre las fuentes agrupadas por tu biblioteca local.
- **Descarga de actualizaciones y reinicio**: Si cambias de red, puedes volver a intentar la descarga de la actualización. Si tarda más de un minuto o falla, también puedes descargarla desde el sitio web oficial. En Mac, corregimos un bloqueo que podía producirse al reiniciar para actualizar después de abrir el menú de Chat Memo desde la barra de menús.

### v1.0.11 (19 de noviembre de 2026)

- **Importa tu historial de chats web**: Ahora puedes importar tu historial de conversaciones de la versión web de DeepSeek desde la página Conexiones. Añadiremos más plataformas próximamente.
- La extensión guarda imágenes y fórmulas en los chats de DeepSeek
- Nueva guía para conectar Gemini con Chat Memo

### v1.0.10 (16 de noviembre de 2026)

- Añadimos el modo oscuro. En Ajustes, puedes elegir entre Sistema, Claro y Oscuro.
- Cuando la actualización esté lista, puedes abrir el cuadro de actualización desde la notificación del sistema. Las notas se muestran en el idioma de la aplicación.
- Simplificamos el aviso de sincronización del historial de Grok Bot para que sea más fácil ver el resultado y qué imágenes no se guardaron.
- Puedes desactivar el guardado automático aunque la fuente esté sin conexión. La leyenda del gráfico de actividad ahora resume el periodo seleccionado.
- Corregimos un problema que podía impedir que la aplicación se cerrara si el registro de diagnóstico dejaba de responder durante mucho tiempo.

### v1.0.9 (13 de noviembre de 2026)

- **Copias de conversaciones de Grok Bot**: Ya puedes guardar las conversaciones de Grok Bot y autorizar la sincronización del historial.
- **Pagos internacionales**: Ya están disponibles los pagos internacionales. Puedes recomendar Chat Memo a tus amigos en el extranjero.
- **Canjea códigos por Pro**: Canjea códigos en la app para añadir tiempo a tu plan Pro.
- **Guía para conectar Claude en la web**: Añadimos instrucciones para conectar Claude en la web.
- **Inicio automático al iniciar sesión**: Añadimos el inicio automático al iniciar sesión para seguir guardando conversaciones después de reiniciar.
- **Mejoras en las indicaciones y la ayuda**: Mejoramos los mensajes de actualización, inicio de sesión y Pro, así como la página de contacto con soporte.

### v1.0.8 (9 de noviembre de 2026)

Guía para compartir contexto entre distintas IA y mejoras en la visualización de conversaciones.

- **Guía para compartir contexto entre distintas IA**: Nueva guía para compartir contexto entre distintas IA, con pasos más detallados para conectar Manus, ChatGPT y Grok Bot.
- **Visualización de conversaciones de Claude Code**: Mejoramos el análisis de las conversaciones de Claude Code para mostrar las imágenes y las referencias a archivos de forma más completa.
- **Volver a sincronizar una conversación**: Si una conversación no se muestra con el formato correcto, haz clic en «⋯» en la esquina superior derecha de la página de detalles y selecciona «Volver a sincronizar esta conversación».

### v1.0.7 (7 de noviembre de 2026)

Copias más completas y navegación más fluida.

- **Copias de conversaciones y visualización**: Mejoramos las copias de conversaciones de Codex, DeepSeek y otras fuentes, con una visualización más completa de imágenes, vídeos y referencias a archivos.
- **Navegación más fluida**: Abrir y recorrer los registros es más fluido cuando tienes muchas conversaciones.
- **Estado de la copia de seguridad**: Durante la copia de seguridad, el icono de actualización de la esquina superior derecha sigue girando para indicar que está en curso.
- **Indicaciones de conexión más claras**: Si la extensión del navegador no se conecta, se muestran mensajes más claros sobre la causa y cómo solucionarlo.
- **Volver a comprar tras un reembolso**: Se corrige un problema que impedía volver a comprar después de un reembolso.

### v1.0.6 (5 de noviembre de 2026)

Ya está disponible la versión oficial de Chat Memo para escritorio.

- **Copia automática de conversaciones**: Guarda automáticamente las conversaciones de los agentes de escritorio y servicios de IA web que conectes.
- **Sigue la conversación con otra IA**: Lleva el contexto de una conversación a otra IA y sigue hablando del mismo tema.
- **Conversaciones guardadas en tu equipo**: Chat Memo guarda las copias de tus conversaciones en tu propio equipo.
- **Busca en segundos y recupera el contexto relevante**: Encuentra conversaciones por palabra clave y permite que la IA recupere los fragmentos pertinentes cuando los necesite.

## Browser Extension

### v2.2.2 (27 de diciembre de 2026)

- Se corrigió un problema que impedía guardar automáticamente las conversaciones en el modo Codex de ChatGPT.

### v2.2.1 (22 de diciembre de 2026)

Tras actualizar, recarga los chats abiertos. Para guardar mensajes anteriores, vuelve a abrir el chat y desplázate hacia arriba.

- **Se restableció el guardado automático de chats nuevos en los sitios afectados**: Tras un cambio en la web de Gemini, algunos chats dejaron de guardarse. Ahora se guardan automáticamente los chats nuevos y los anteriores al volver a abrirlos.
- **Menos intentos seguidos de reconexión con la aplicación de escritorio**: Si la aplicación de escritorio no está disponible, la extensión aumenta gradualmente el tiempo entre intentos de conexión.

### v2.2.0 (4 de diciembre de 2026)

Chat Memo ahora sincroniza en tiempo real el formato completo, las fórmulas y las imágenes en todas las plataformas de IA compatibles, e incorpora soporte completo para el modo oscuro.

- **Sincronización en tiempo real del formato completo e imágenes en todas las plataformas de IA**: Chat Memo ahora sincroniza el formato completo en tiempo real en todas las plataformas de IA compatibles: ChatGPT, Claude, DeepSeek, Gemini, Doubao, Kimi, Qianwen (incluido Qianwen Go) y Yuanbao. Conserva tal cual el diseño, las tablas, el código, las fórmulas y las imágenes de la web junto con los títulos sincronizados; al volver a abrir chats antiguos, completa automáticamente el formato y las imágenes. Posiblemente la mejor herramienta del planeta para guardar el formato de las conversaciones web con IA.
- **Soporte completo para el modo oscuro**: La extensión y la etiqueta flotante ahora ofrecen soporte completo para el modo oscuro, a juego con Chat Memo Desktop. Sigue la apariencia del sistema de forma predeterminada y puedes cambiar entre Claro y Oscuro en cualquier momento en Configuración → Apariencia.

### v2.1.2 (25 de noviembre de 2026)

- **Guarda imágenes, fórmulas y formato en los chats web de ChatGPT y Gemini**: Chat Memo ahora guarda automáticamente los chats nuevos de las versiones web de ChatGPT y Gemini con su formato. Las imágenes se mantienen en su sitio, las fórmulas se pueden leer tal como aparecen, las tablas conservan sus filas y columnas y el código mantiene la sangría. A lo largo del próximo mes iremos incorporando esta función a otras plataformas de IA. Queremos que Chat Memo sea la mejor extensión de navegador del mundo para guardar las conversaciones de IA tal como se ven en la web.

### v2.1.1 (23 de noviembre de 2026)

- **Se corrigió la vinculación desde la barra lateral en ChatGPT**: Si has iniciado sesión en ChatGPT, al hacer clic en «Vincular» en la barra lateral de la extensión se abre la aplicación de escritorio de Chat Memo para continuar la vinculación.

### v2.1.0 (19 de noviembre de 2026)

- **La sincronización de chats web ya guarda tablas e imágenes**: ¡El texto en negrita, las tablas, el código y las imágenes accesibles se guardan automáticamente! Empezamos con DeepSeek y tenemos previsto ampliar la compatibilidad a otras plataformas durante los próximos uno o dos meses. ¿Quieres actualizar un chat guardado? Abre la conversación original y sigue hablando o desplázate hasta la parte que quieras actualizar. La extensión actualizará en el registro existente los mensajes que vuelva a leer.
- **Haz copias de seguridad en tiempo real con Chat Memo Desktop**: Chat Memo Desktop ya está disponible. Conecta la extensión a la aplicación de escritorio para guardar automáticamente una copia de tus chats web en una carpeta de tu ordenador. Con Pro puedes conectar tus chats de la web y de agentes de IA de escritorio, y continuar una conversación en otra IA.
- **Importa conversaciones exportadas desde servicios de IA web**: Importa una exportación oficial de DeepSeek en la aplicación de escritorio para recuperar los chats anteriores a la instalación de la extensión. La extensión guarda automáticamente los mensajes nuevos, y puedes consultar y buscar todas las conversaciones desde la aplicación de escritorio.

### v2.0.0 (5 de noviembre de 2026)

Interfaz renovada y conexión con Chat Memo para escritorio. Cambia de IA y continúa la conversación.

- **Interfaz renovada**: La barra lateral y el indicador flotante de guardado se renuevan para facilitar la consulta de conversaciones y la gestión de conexiones.
- **Conecta con Chat Memo para escritorio**: Guarda una copia de tus conversaciones en tu ordenador para que las IA conectadas puedan consultarlas y usarlas. Cambia de IA y retoma donde lo dejaste.
- **Guardado más fiable**: Correcciones y mejoras en el guardado, su confirmación, la recuperación de actualizaciones interrumpidas y la descarga de la aplicación de escritorio. Las nuevas capturas solo incluyen tus mensajes y el texto de las respuestas de la IA.
- **Captura de Google AI Mode en pausa**: La captura de nuevas conversaciones de Google AI Mode se desactiva temporalmente. Los registros existentes se pueden seguir consultando y exportando.

### v1.5.3 (19 de octubre de 2026)

Restablece el guardado tras el rediseño del sitio web de Claude y agrega compatibilidad con Claude Code en la web.

- **Se restablece el guardado de Claude**: Las conversaciones dejaron de guardarse tras el reciente rediseño del sitio web de Claude. Chat Memo ya es compatible con el nuevo diseño.
- **Compatibilidad con Claude Code en la web**: Las sesiones de claude.ai/code ahora se guardan automáticamente. Solo se guardan tus mensajes y las respuestas de texto de Claude, no el uso de herramientas ni los cambios de código.

### v1.5.2 (30 de septiembre de 2026)

Agrega compatibilidad con ChatGPT dot y Claude Cowork, y corrige el guardado en el sitio web rediseñado de ChatGPT y un fallo que impedía iniciar el guardado automático en algunos navegadores.

- **Se restablece el guardado de ChatGPT**: Las conversaciones dejaron de guardarse tras el reciente rediseño del sitio web de ChatGPT. Chat Memo ya es compatible con el nuevo diseño y, al cambiar de conversación en la misma pestaña, cada una se guarda en su propio registro. Las conversaciones que no se guardaron durante este periodo vuelven a guardarse cuando las abres de nuevo.
- **Se corrige que el guardado automático no se iniciara en algunos navegadores**: En algunos navegadores, la versión 1.5.0 no lograba iniciarse y no se guardaba nada en ninguna plataforma. Ya está corregido.
- **Se corrigen las respuestas de Claude que no se guardaban**: Las respuestas de Claude que incluían búsqueda web, uso de herramientas o razonamiento podían quedar sin guardar por completo. Ahora se guardan.
- **Compatibilidad con Claude Cowork**: Las conversaciones de Claude Cowork ahora se guardan automáticamente.
- **Compatibilidad con ChatGPT dot**: Tus conversaciones con ChatGPT dot ahora se guardan automáticamente.

### v1.5.1 (29 de septiembre de 2026)

Corrige el guardado en el sitio web rediseñado de ChatGPT y un fallo que impedía iniciar el guardado automático en algunos navegadores, y agrega compatibilidad con Claude Cowork.

- **Se restablece el guardado de ChatGPT**: Las conversaciones dejaron de guardarse tras el reciente rediseño del sitio web de ChatGPT. Chat Memo ya es compatible con el nuevo diseño y, al cambiar de conversación en la misma pestaña, cada una se guarda en su propio registro. Las conversaciones que no se guardaron durante este periodo vuelven a guardarse cuando las abres de nuevo.
- **Se corrige que el guardado automático no se iniciara en algunos navegadores**: En algunos navegadores, la versión 1.5.0 no lograba iniciarse y no se guardaba nada en ninguna plataforma. Ya está corregido.
- **Se corrigen las respuestas de Claude que no se guardaban**: Las respuestas de Claude que incluían búsqueda web, uso de herramientas o razonamiento podían quedar sin guardar por completo. Ahora se guardan.
- **Compatibilidad con Claude Cowork**: Las conversaciones de Claude Cowork ahora se guardan automáticamente.

### v1.5.0 (25 de septiembre de 2026)

Incorpora interfaces en japonés y español y controles de guardado automático por plataforma. También mejora la disposición en paneles laterales estrechos y el guardado de conversaciones.

- **Interfaces en japonés y español**: Si el idioma de la interfaz de Chrome es japonés o español, Chat Memo muestra la interfaz en ese idioma. El texto original de las conversaciones guardadas no cambia; los idiomas de interfaz no admitidos usan el inglés como alternativa.
- **Control del guardado automático por plataforma**: Puedes pausar o activar el guardado automático para cada una de las nueve plataformas desde Configuración de plataformas. Si desactivas el interruptor principal, todas quedan en pausa sin perder sus preferencias individuales; la etiqueta flotante sigue mostrando el estado de pausa.
- **Estado más claro de la conversación actual**: La biblioteca marca el registro correspondiente a la página abierta y muestra cuándo está pausado el guardado automático. Si una conversación tiene varios registros locales, puedes revisarlos; las copias existentes no se fusionan ni eliminan automáticamente.
- **Mejor diseño en paneles estrechos y lectura de varios idiomas**: La búsqueda, la selección múltiple, la exportación y los filtros de fecha se adaptan a paneles laterales más estrechos. Los títulos y contenidos que mezclan sistemas de escritura también se muestran de forma más uniforme.
- **Mejor guardado de Google AI Mode**: Chat Memo identifica registros locales a partir del contenido de la conversación para reducir duplicados cuando cambia el enlace de origen. Si el contenido se divide en ramas distintas, cada una se guarda por separado y se conserva el registro original.
- **Corrección al cambiar entre conversaciones de Gemini**: Se corrigió un caso en el que, al cambiar de conversación de Gemini dentro de la misma pestaña, el contenido de la conversación anterior podía guardarse en el registro nuevo.

### v1.4.3 (11 de septiembre de 2026)

Añade el guardado automático de Google AI Mode, corrige mensajes con enlaces de ChatGPT y respuestas recientes de Tencent Yuanbao que no se guardaban, y mantiene coherente el estado de eliminación entre páginas.

- **Compatibilidad con Google AI Mode**: Ahora las conversaciones de Google AI Mode se pueden guardar automáticamente en Chat Memo, filtrar, exportar y volver a abrir en su página original.
- **Corrección de contenido omitido**: Se corrigió la omisión de mensajes del usuario con enlaces en ChatGPT y de respuestas del modo de búsqueda profunda más reciente de Tencent Yuanbao.
- **Estado más coherente después de eliminar registros**: Al eliminar o vaciar registros, los paneles laterales abiertos vuelven a la biblioteca y la página de origen abierta ya no recrea de inmediato las entradas eliminadas.

### v1.4.0 (8 de septiembre de 2026)

Guarda las conversaciones con IA de forma más fiable y protege mejor tus datos. Corrige problemas de guardado en ChatGPT, Doubao y otras plataformas. Si una conversación antigua deja de guardarse tras la actualización, elimina su registro de Chat Memo y vuelve a intentarlo.

- **Correcciones importantes del guardado**: Se corrigieron problemas de sincronización en Doubao, ChatGPT y otras plataformas. Si una conversación antigua no se guardaba o dejó de sincronizarse, elimina su registro de Chat Memo y vuelve a capturarla.
- **Las eliminaciones en la web ya no se sincronizan**: Para mejorar la estabilidad de la sincronización, eliminar manualmente mensajes en una página web ya no los elimina de Chat Memo.
- **Guardado automático para todas las capturas**: Se retiró el modo de guardado manual. Todavía puedes pausar el guardado automático en Configuración.
- **Copias de seguridad y notas de actualización**: Esta actualización incluye una migración de datos. Chat Memo guarda automáticamente una copia local antes de migrar. Tras actualizar desde la versión 1.3.3, puedes descargar esa copia y los documentos Markdown desde Configuración → Copia de seguridad de datos.

### v1.3.3 (16 de junio de 2026)

Refuerza la conservación de los datos locales para reducir aún más el riesgo de perder conversaciones guardadas.

- **Mayor protección de los datos**: Solicita almacenamiento persistente y elimina los límites de cuota para las conversaciones guardadas localmente, para evitar que el navegador las borre automáticamente cuando escasea el espacio. Todos los datos permanecen en tu dispositivo.

### v1.3.2 (16 de junio de 2026)

Corrige un problema que impedía sincronizar las respuestas de IA en Doubao.

- **Corrección de respuestas de Doubao**: Un cambio en la estructura de las respuestas de Doubao hacía que solo se guardaran los mensajes del usuario. Se adaptó la captura para volver a guardar correctamente las respuestas de la IA.

### v1.3.1 (13 de abril de 2026)

Corrige problemas de compatibilidad con Doubao y mejora la confirmación después de copiar.

- **Corrección de Doubao**: Se corrigió un fallo de guardado provocado por la eliminación del atributo data-testid en una actualización de Doubao, usando atributos semánticos más estables.
- **Mejora al copiar**: Se corrigió la falta de confirmación después de copiar conversaciones en algunos navegadores.

### v1.3.0 (22 de marzo de 2026)

Añade compatibilidad con Qwen, corrige problemas de DeepSeek y Gemini y mejora la carga de datos.

- **Compatibilidad con Qwen**: Se añadió el guardado automático de conversaciones de Qwen mediante selectores semánticos estables para mejorar la compatibilidad a largo plazo.
- **Corrección de DeepSeek**: Se corrigió un fallo del guardado automático causado por un cambio en la estructura de la página de DeepSeek.
- **Corrección de Gemini**: Se eliminó el texto de accesibilidad adicional que aparecía al principio de los mensajes del usuario en Gemini con interfaz en chino.
- **Carga de datos más fiable**: Un solo registro dañado ya no impide cargar todas las conversaciones. En su lugar, las conversaciones afectadas muestran una advertencia.

### v1.2.0 (25 de diciembre de 2025)

Una sorpresa de fin de año: compatibilidad con Kimi, una etiqueta flotante renovada, mejoras importantes para distintos navegadores y una guía para empezar.

- **Compatibilidad con Kimi**: Ahora puedes guardar automáticamente conversaciones de Kimi, lo que amplía la compatibilidad con plataformas de IA.
- **Etiqueta flotante renovada**: Se rediseñó la etiqueta flotante para ofrecer una apariencia más cuidada y una interacción más fluida.
- **Mejor compatibilidad con navegadores**: La interfaz de la extensión ahora funciona correctamente en navegadores como Dia y Quark, entre otros.
- **Guía de uso**: Al hacer clic en la extensión desde una página interna del navegador, aparece una guía de Chat Memo para ayudarte a empezar.

### v1.1.2 (29 de noviembre de 2025)

Añade compatibilidad con Kimi, corrige problemas de Doubao y mejora considerablemente la compatibilidad con navegadores.

- **Nueva plataforma de IA**: Se añadió compatibilidad con Kimi para guardar automáticamente sus conversaciones.
- **Corrección de Doubao**: Se corrigió un fallo que impedía guardar mensajes de Doubao de forma fiable.
- **Mejor compatibilidad con navegadores**: Se optimizó la interfaz de la extensión para que funcione correctamente en navegadores como Dia y Quark, entre otros.

### v1.1.0 (12 de agosto de 2025)

Añade compatibilidad con Doubao y Claude, mejora la lectura de mensajes largos y corrige problemas de exportación y fechas de conversación.

- **Nuevas plataformas de IA**: Ahora puedes guardar automáticamente conversaciones de Doubao y Claude.
- **Mensajes largos plegables**: Los mensajes largos se pueden plegar en la vista de detalles para facilitar la lectura y mejorar el rendimiento.
- **Mejoras de exportación**: Se mejoraron los estilos y la compatibilidad de idiomas de la función de exportación.
- **Corrección de las fechas de conversación**: Se corrigió un problema que cambiaba las fechas de las conversaciones recientes al volver a abrir sus páginas originales.

### v1.0.10 (24 de julio de 2025)

Añade filtros y exportación de varias conversaciones, mejora la etiqueta flotante y corrige problemas de estabilidad y compatibilidad de idiomas.

- **Filtros y exportación múltiple**: Ahora puedes filtrar conversaciones por plataforma y período, seleccionar varias y exportarlas según necesites.
- **La etiqueta flotante se oculta en los bordes**: Al arrastrarla hacia un borde de la pantalla, aparecen indicaciones visuales. Al soltarla, queda parcialmente oculta.
- **Visualización más estable**: Se corrigieron problemas de visualización de iconos en redes internacionales con poca conectividad.
- **Corrección de nombres de archivo exportados**: Se amplió la compatibilidad de caracteres de los archivos exportados para incluir hiragana, katakana y coreano, y se corrigió la codificación de nombres de ZIP al exportar en japonés.
- **Corrección del modo de guardado manual**: Se evitó que actualizar la página activara el guardado automático mientras estaba seleccionado el modo manual.

### v1.0.9 (6 de julio de 2025)

Mejora la gestión de registros: ahora puedes editar títulos directamente en la lista y contar con una mayor protección de los datos guardados.

- **Editar títulos desde la lista**: Ahora puedes cambiar los títulos directamente en la lista de conversaciones.
- **Mejoras de interacción**: Se mejoraron las interacciones de las tarjetas de registro y las páginas de detalles.
- **Mayor protección de los datos**: Se reforzó la persistencia para evitar que el navegador borre los datos automáticamente.

### v1.0.8 (3 de julio de 2025)

Gracias a la sugerencia de @James, ya puedes combinar tus conversaciones y exportarlas en un solo archivo para usarlas más fácilmente con otras plataformas de IA 🥰

- **Exportación en un solo archivo**: Se añadió la opción de combinar conversaciones en un solo documento al exportarlas.

### v1.0.7 (2 de julio de 2025)

Ajustes en el texto de la etiqueta flotante y mejoras de compatibilidad con Gemini. Las conversaciones de Gemini también se guardan en situaciones con varias cuentas. Gracias a @William y LUCIFER por sus comentarios 🙌

- **Mejora del texto de la etiqueta**: Se cambió «Auto Memorizing» por «Auto Memory» en la etiqueta flotante para evitar confusiones.
- **Mayor compatibilidad con Gemini**: Se añadió compatibilidad con los formatos de URL `/*/*/app/*` y `/*/*/gem/*/*`.

### v1.0.6 (1 de julio de 2025)

Añade una guía de primera instalación para ayudarte a empezar.

- **Guía de instalación**: Se añadió una página de guía que aparece al descargar e instalar la extensión por primera vez.

### v1.0.5 (30 de junio de 2025)

¡Primera versión pública de Chat Memo! Esperamos que disfrutes usándola.

- **Búsqueda por palabras clave**: Se añadió una búsqueda por palabras clave para encontrar contenido en todas tus conversaciones.
- **Corrección de Gemini**: Se corrigieron problemas de Gemini para evitar que se pierdan mensajes al actualizar la página.
- **Cambio de nombre**: El producto pasó a llamarse oficialmente «Chat Memo» para reflejar mejor su propósito.
- **Acceso al sitio oficial**: Se añadió un enlace al sitio oficial.
- **Mejoras de interfaz**: Se ajustaron detalles de la interfaz.
