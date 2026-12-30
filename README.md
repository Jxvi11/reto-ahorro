# Reto de ahorro 2027

Web para registrar los 52 ingresos del reto y ver lo acumulado. Cada persona elige su cantidad inicial (de 1 a 50 €) y la web calcula el total: con 1 € son 1.378 €, con 5 € son 6.890 €. HTML, CSS y JavaScript sin compilación, datos en Supabase y alojamiento en GitHub Pages.

## 1. Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En **SQL Editor**, pega entero `supabase/esquema.sql` y pulsa **Run**.
3. En **Authentication > Users > Add user**, crea un usuario por persona con correo y contraseña y marca **Auto Confirm User**. Cada uno tendrá su propio reto y podrá cambiar su nombre y su contraseña desde el botón de perfil.
4. En **Authentication > Sign In / Providers**, desactiva **Allow new users to sign up**. Así nadie más puede registrarse.

## 2. Códigos

En `config.js`:

```js
window.CONFIG = {
  SUPABASE_URL: "https://TU-PROYECTO.supabase.co",
  SUPABASE_KEY: "sb_publishable_..."
};
```

La clave *publishable* es pública por diseño: los datos los protegen el inicio de sesión y las políticas RLS del esquema. No pongas nunca la clave `sb_secret_...` ni la `service_role`.

Con los campos vacíos, la web funciona como demo y no guarda nada.

## 3. GitHub Pages

En el repositorio: **Settings > Pages > Deploy from a branch > main > / (root) > Save**. La dirección será `https://jxvi11.github.io/NOMBRE-DEL-REPO/`.

## Copias

El plan gratuito de Supabase pausa los proyectos con poca actividad en 7 días. Si ocurre, reanúdalo desde su panel. En **Ajustes > Descargar copia en CSV** puedes guardar tus ingresos.
