# AlquilaFácil · Frontend

Interfaz web de una plataforma SaaS para administrar el alquiler de cuartos.

Backend: [backend-alquilafacil](https://github.com/alexander1106/backend-alquilafacil)

**Stack:** Angular 20 (componentes standalone y signals) · TypeScript · RxJS · Karma/Jasmine · nginx

## Qué incluye

- **Panel del propietario:** dashboard, propiedades, habitaciones con fotos, inquilinos, contratos imprimibles, pagos, gastos, mantenimiento, reportes, notificaciones y búsqueda global.
- **Panel del superadmin:** métricas del negocio, propietarios, planes, ciudades, cobro de suscripciones y soporte.
- **Catálogo público** de habitaciones disponibles.
- **Botones de demo** en la portada para recorrer el sistema sin registrarse.

## Cómo ejecutarlo

Necesitas Node 22 y el [backend](https://github.com/alexander1106/backend-alquilafacil) corriendo en `http://localhost:7000`.

```bash
npm install
npm start          # http://localhost:4200
```

## Tests y compilación

```bash
npx ng test --watch=false --browsers=ChromeHeadless
npx ng build       # producción
```

## Estructura

```
src/app/core/      → servicios (uno por recurso), modelos, guards e interceptor de sesión
src/app/features/  → páginas: public, admin, super-admin, landing
src/app/shared/    → componentes reutilizables
```

## Producción

El `Dockerfile` compila la aplicación y la sirve con nginx, que reenvía `/api/` y `/uploads/` a un servicio llamado `backend` en el puerto 7000 (ver `nginx.conf`).
