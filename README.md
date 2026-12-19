# Valyria Parfums

Tienda web de perfumes con catálogo, panel de administración (`/admin`) y registro de visitas.
Está hecha con Next.js. La portada es `public/index.html`, con sus estilos y su código en `public/assets/`.

## Probar en la computadora

Requiere Node.js 22.

```
npm install
npm run dev
```

Luego abra http://localhost:3000.

## Variables de entorno

En la computadora van en un archivo `.env.local`, que no se sube a GitHub. Aquí solo están los nombres:

- `ADMIN_PASSWORD`: contraseña del panel. Sin ella, nadie puede entrar.
- `SESSION_SECRET`: firma las sesiones del panel.
- `BLOB_READ_WRITE_TOKEN`: guarda datos y fotos en Vercel Blob. Sin ella, se guardan en carpetas locales.
- `DATABASE_URL`: base de datos de visitas (Postgres en Neon).
- `LOCAL_PG`: con valor `1`, usa una base de datos local de prueba para las visitas.
- `NEXT_PUBLIC_SITE_URL`: dirección pública del sitio (opcional).
