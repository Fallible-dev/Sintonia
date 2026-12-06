# Sintonía

Reproductor de música local con DJ automático y cabina de dos platos. Todo funciona en tu ordenador: no usa cuentas ni servicios externos y nunca modifica tus archivos de audio.

## Dos modos

**Reproductor.** Biblioteca con canciones, álbumes, artistas, estilos y listas (las propias y tus `.m3u` / `.m3u8`, sin repetir las que están copiadas en varias carpetas); «me gusta», añadidas hace poco, historial y más escuchadas. Los paneles laterales se ensanchan arrastrando su borde. Reproduce de seguido lo que estás viendo, con aleatorio, repetir, cola reordenable, onda navegable, teclas multimedia y recuerdo de la sesión.

**Cabina.** Dos platos con onda, EQ de tres bandas, volumen y crossfader. Al dar a ▶ en un plato mientras suena el otro, entra ya sincronizado de tempo y fase, de modo que dos canciones pueden sonar una encima de otra. Los graves se reparten solos según el crossfader. «Mezclar ya» hace la transición por ti.

El **Auto DJ** funciona en los dos modos: elige la siguiente canción y hace la mezcla.

**Visualizador** (tecla V): espectro en tiempo real a pantalla central, en blanco y negro, con tres estilos (clic para cambiar), frecuencia bajo el cursor y pantalla completa con doble clic.

## Qué analiza

| Dato | Cómo |
|---|---|
| BPM y rejilla de beats | Envolvente de ataques, autocorrelación y ajuste fino plegando la pista sobre el periodo del beat |
| Tonalidad (Camelot) | Cromagrama con corrección de afinación y perfiles de Krumhansl |
| Puntos de corte | Fin de la intro y comienzo de la outro a partir de la energía total y de graves |
| Energía (1–10) | Sonoridad, actividad rítmica y brillo, en deciles de tu biblioteca |
| Sonoridad | Para igualar el volumen entre canciones |
| Estilo | Los géneros de las etiquetas se agrupan en 14 familias; las canciones sin género se clasifican por parecido sonoro con las etiquetadas |

## Cómo elige y cómo mezcla

1. **Primero el estilo.** Solo se consideran canciones de una familia afín, entre el 25 % más parecido de sonido y con energía cercana. Un tema de tekno no salta a un cantautor aunque coincidan BPM y tonalidad.
2. **Después, tempo y tonalidad** (rueda Camelot) ordenan lo que ha pasado el filtro. El tempo real cercano puntúa más que el doble o la mitad.
3. Si escuchas una lista, un álbum o un estilo, elige dentro de eso. En Ajustes se cambia a toda la biblioteca y se regula la coherencia (libre, normal, estricta).
4. **Mezcla sincronizada** cuando las dos pistas tienen tempo estable y están a menos de un 8 %. Dura lo que elijas en Ajustes (por defecto 64 beats, unos 30 s) y va en tres tramos: la entrante entra en fase y sin graves; las dos suenan a pleno volumen, y la que ya sonaba conserva sus graves hasta el final (las intros no suelen traer bombo ni bajo); en el último tramo la saliente pierde brillo, se apaga y entran los graves de la nueva. En Ajustes se puede volver al intercambio a mitad de mezcla. Empieza antes de la outro si hace falta, se acorta a la mitad si las tonalidades chocan y nunca ocupa más del 40 % de una pista. Si no se puede sincronizar, **fundido** sobre la outro.
5. Con el Auto DJ apagado no se mezcla: cada canción suena entera (fundido opcional en Ajustes).

La columna **Mezcla** muestra esa misma puntuación respecto a lo que suena. Si un género está mal, clic derecho → «Cambiar género…» lo corrige solo dentro de Sintonía.

## Uso

Requisitos: Python 3.10+, `ffmpeg` en el PATH y `pip install -r requirements.txt`.

```
python cabina.py
```

En Windows: `Crear acceso directo.bat` pone un icono «Sintonía» en el Escritorio que la abre como una aplicación, sin consola y en su propia ventana (ejecuta `pythonw cabina.py --app`). Para cerrarla del todo, Ajustes → Cerrar Sintonía. `Cabina.bat` hace lo mismo con consola visible, útil si algo falla. También se puede abrir a mano `http://localhost:8770` en Chrome o Edge. El primer análisis va en segundo plano y se puede pausar; lo que suena se analiza con prioridad.

Atajos: espacio, ←/→ (5 s), Ctrl+←/→ (anterior/siguiente), ↑/↓/Enter, L (me gusta), D (Auto DJ), V (visualizador), S (aleatorio), R (repetir), M (silenciar), Q (cola), C (Reproductor/Cabina), / (buscar).

Datos y configuración en `~/.cabina`.

## Límites conocidos

- La tonalidad y el estilo estimado son aproximados; el tempo puede salir al doble o a la mitad en algunos estilos.
- No detecta el primer tiempo del compás, solo los beats.
- En Cabina no hay bucles ni cambio de tono independiente del tempo.

## Licencia

MIT. Véase `LICENSE`.
