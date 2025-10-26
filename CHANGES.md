# Lista de Cambios Específicos

## Archivos Modificados

### 1. src/lib/n8n.ts
**Líneas cambiadas:** ~40 líneas
**Tipo:** MODIFICACIÓN MAYOR
**Impacto:** Alto - Cambia arquitectura de backend

**Cambios:**
- ❌ Removida llamada a `supabase.functions.invoke('n8n-chat')`
- ✅ Agregada llamada directa a Flask backend via `fetch()`
- ✅ Agregado `VITE_API_URL` environment variable
- ✅ Agregado fallback a `https://temosai-backend.onrender.com`
- ✅ Agregado `top_k: 20` (antes implícito ~5)
- ✅ Agregado mapeo de respuesta Flask → ChatResponse format
- ✅ Agregados console.logs para debugging

---

### 2. src/pages/Chat.tsx
**Líneas cambiadas:** ~5 líneas
**Tipo:** MODIFICACIÓN MENOR
**Impacto:** Bajo - Solo UI

**Cambios:**
- ✅ Agregado `whitespace-pre-wrap` a snippets de fuentes
- ✅ Mejorado formato visual de fragmentos citados
- ✅ Agregado `font-mono` para mejor legibilidad

**Antes:**
```tsx
<div className="text-muted-foreground text-xs mt-1">
  {citation.snippet}
</div>
```

**Después:**
```tsx
<div className="text-muted-foreground text-xs mt-1 space-y-2 whitespace-pre-wrap font-mono">
  {citation.snippet}
</div>
```

---

### 3. vite.config.ts
**Líneas cambiadas:** ~15 líneas
**Tipo:** MODIFICACIÓN MEDIA
**Impacto:** Medio - Desarrollo local

**Cambios:**
- ✅ Agregado proxy para `/api` → `http://localhost:5001`
- ✅ Agregado proxy para `/health` → `http://localhost:5001`
- ✅ Agregado `host: "::"` para acceso desde red local
- ✅ Agregado `build.rollupOptions.output.manualChunks: undefined`

**Razón:**
- Permite desarrollo local con backend Flask en puerto 5001
- Sin proxy, tendría que usar CORS en desarrollo

---

### 4. package.json
**Líneas cambiadas:** 3 líneas
**Tipo:** MODIFICACIÓN MENOR
**Impacto:** Alto - Deploy

**Cambios:**
- ✅ Agregado `"engines": { "node": "22.x" }`
- ❌ Removido `"@vitejs/plugin-react-swc": "^3.11.0"`
- ✅ Mantiene `"@vitejs/plugin-react": "^5.1.0"`

**Razón:**
- Vercel requiere Node 22.x (18.x descontinuado)
- SWC causaba errores de platform bindings en Vercel

---

### 5. .gitignore
**Líneas cambiadas:** Mínimas
**Tipo:** MODIFICACIÓN TRIVIAL
**Impacto:** Ninguno

**Cambios:**
- Posibles ajustes menores en formato

---

## Archivos Nuevos

### 6. vercel.json
**Tipo:** NUEVO
**Impacto:** Alto - Deploy

```json
{
  "buildCommand": "npm install && npm run build",
  "outputDirectory": "dist",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

**Razón:**
- Configurar build command custom
- Habilitar SPA routing (todas las rutas → index.html)

---

### 7. .env.example
**Tipo:** NUEVO
**Impacto:** Medio - Documentación

```
VITE_API_URL=http://localhost:5001
```

**Razón:**
- Documentar variable de entorno requerida
- Template para desarrollo local

---

## Resumen de Impacto

| Archivo | Líneas Δ | Impacto | Categoría |
|---------|----------|---------|-----------|
| src/lib/n8n.ts | ~40 | 🔴 Alto | Backend Integration |
| src/pages/Chat.tsx | ~5 | 🟢 Bajo | UI/UX |
| vite.config.ts | ~15 | 🟡 Medio | Development |
| package.json | 3 | 🔴 Alto | Deploy |
| .gitignore | 1-2 | ⚪ Ninguno | Config |
| vercel.json | +10 | 🔴 Alto | Deploy |
| .env.example | +1 | 🟡 Medio | Docs |

**Total líneas cambiadas:** ~75 líneas
**Total archivos afectados:** 7 archivos
**Porcentaje del codebase:** <1%

---

## Dependencias Afectadas

### Removidas
- ❌ `@vitejs/plugin-react-swc` (causaba errores nativos)

### Sin Cambios
- ✅ Todas las demás 66 dependencias mantienen versiones idénticas
- ✅ shadcn/ui components sin cambios
- ✅ React, Vite, TypeScript versiones idénticas
- ✅ Supabase client sin cambios (solo no se usa Edge Function)

---

## Testing

### Pruebas necesarias después de aplicar cambios:

1. **Development:**
   ```bash
   npm run dev
   # Verificar que proxy funciona con backend local
   ```

2. **Build:**
   ```bash
   npm run build
   # Verificar que build con Node 22.x funciona
   ```

3. **Production:**
   - Deploy a Vercel
   - Verificar variable `VITE_API_URL` configurada
   - Probar chat end-to-end

---

## Rollback

Para revertir a texar-frontend original:

```bash
# 1. Revertir n8n.ts
git checkout origin/main -- src/lib/n8n.ts

# 2. Revertir vite.config.ts
git checkout origin/main -- vite.config.ts

# 3. Remover archivos nuevos
rm vercel.json .env.example

# 4. Actualizar package.json
# Remover "engines", agregar "@vitejs/plugin-react-swc"

# 5. Configurar n8n + Edge Functions
# ... seguir guía de texar-frontend
```

---

## Notas Adicionales

### Compatibilidad Backward
- ✅ Este frontend puede volver a texar-frontend restaurando solo 4 archivos
- ✅ Toda la estructura de componentes es idéntica
- ✅ Supabase client sigue configurado (solo no se usa)

### Compatibilidad Forward
- ⚠️ texar-frontend no puede usar temos-backend sin modificar n8n.ts
- ⚠️ Requiere configurar `VITE_API_URL` en todas las plataformas

---

Generado: 2025-10-26
Versión: 1.0
