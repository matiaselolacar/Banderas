# BANDERAS

Juego web de preguntas para identificar países por sus banderas.

## Incluye
- 10 preguntas por partida, 10 segundos por pregunta.
- 5 puntos si se responde con más de 5 segundos restantes; 3 puntos con 5 o menos; 0 por error o tiempo agotado.
- 4 opciones por pregunta.
- Selección aleatoria y control local para no repetir banderas hasta recorrer el banco.
- Ranking acumulado Top 10 mediante Supabase.

## 1. Probar localmente
Abrí `index.html` con un servidor local (por ejemplo, la extensión Live Server de VS Code). El banco se carga desde REST Countries y las banderas desde las URLs de sus imágenes.

## 2. Crear Supabase
1. Creá un proyecto nuevo en Supabase, independiente de cualquier otro juego.
2. Entrá a **SQL Editor** y ejecutá todo el contenido de `supabase.sql`.
3. En **Project Settings > API**, copiá Project URL y la clave `anon` / publishable.
4. Pegá ambos valores en `CONFIG` al comienzo de `app.js`.

La clave anon/publishable está diseñada para uso público en el navegador. Nunca pegues una `service_role` o secret key en el frontend.

## 3. Publicar
Subí estos archivos a un repositorio nuevo de GitHub y conectalo a un proyecto nuevo de Vercel. No necesita build command; el directorio de salida es la raíz (`.`).

## Nota sobre el banco
El juego carga países independientes desde REST Countries. El historial de países vistos se guarda en el navegador del jugador. Cuando se recorren todos, el ciclo vuelve a empezar. Para evitar repetir preguntas entre dispositivos o jugadores distintos se necesitaría un banco y control de partidas centralizado en Supabase.
